(function (root) {
  'use strict';

  const SkipX = (root.SkipX = root.SkipX || {});
  const constants =
    typeof module !== 'undefined' && module.exports && !SkipX.clampSpeed
      ? require('../shared/constants')
      : SkipX;

  /**
   * Pure helper for calculating time saved over a playback interval.
   * @param {number} elapsedSeconds
   * @param {number} playbackRate
   * @returns {number}
   */
  function computeTimeSaved(elapsedSeconds, playbackRate) {
    const dt = Math.min(2.5, Math.max(0, Number(elapsedSeconds) || 0));
    const rate = Number(playbackRate) || 1;
    if (rate <= 1.0) {
      return 0;
    }
    return dt * (rate - 1.0);
  }

  /**
   * Recursively collect all <video> elements, including inside open shadow roots.
   * @param {ParentNode} rootNode
   * @param {Set<HTMLVideoElement>} out
   */
  function collectVideos(rootNode, out) {
    if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return;
    const directVideos = rootNode.querySelectorAll('video');
    for (const v of directVideos) {
      out.add(v);
    }
    const allElements = rootNode.querySelectorAll('*');
    for (const el of allElements) {
      if (el.shadowRoot) {
        collectVideos(el.shadowRoot, out);
      }
    }
  }

  /**
   * Pick the primary active video on the page (preferring playing, visible, largest area).
   * @param {Set<HTMLVideoElement>} videos
   * @returns {HTMLVideoElement|null}
   */
  function pickPrimaryVideo(videos) {
    let best = null;
    let bestScore = -1;

    for (const video of videos) {
      if (!video || !video.isConnected) continue;
      const rect = video.getBoundingClientRect();
      const area = Math.max(0, rect.width) * Math.max(0, rect.height);
      const isPlaying = !video.paused && !video.ended && video.readyState >= 2;
      const hasSource = Boolean(video.currentSrc || video.src || video.readyState > 0);
      if (area === 0 && !isPlaying) continue;

      let score = area;
      if (isPlaying) score += 1e9;
      if (hasSource) score += 1e6;
      if (score > bestScore) {
        bestScore = score;
        best = video;
      }
    }
    return best;
  }

  function isEditableTarget(target) {
    if (!target) return false;
    const tag = (target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return Boolean(target.closest && target.closest('[contenteditable="true"]'));
  }

  class VideoSpeedController {
    constructor() {
      this.hostname = constants.normalizeHostname(
        typeof location !== 'undefined' ? location.hostname : ''
      );
      this.settings = { ...constants.DEFAULT_SETTINGS };
      this.videos = new Set();
      this.watchedVideos = new WeakSet();
      this.primaryVideo = null;

      this.currentSpeed = 1.0;
      this.normalSpeedBeforeBoost = 1.0;
      this.isBoosted = false;
      this.isAdActive = false;
      this.preAdSpeed = 1.0;
      this.applyingRate = false;

      this.pendingTimeSaved = 0;
      this.lastTickAt = Date.now();
      this.flushTimer = null;
      this.tickTimer = null;
      this.domObserver = null;

      this.overlay = null;
      this.adDetector = null;
    }

    async init() {
      this.settings = await SkipX.storage.getSettings();
      const siteSpeed =
        this.settings.rememberPerSite && this.settings.siteSpeeds[this.hostname]
          ? this.settings.siteSpeeds[this.hostname]
          : this.settings.defaultSpeed;

      this.currentSpeed = constants.clampSpeed(siteSpeed);
      this.normalSpeedBeforeBoost = this.currentSpeed;

      this.overlay = new SkipX.SpeedOverlay({
        onSetSpeed: (speed) => this.setUserSpeed(speed),
        onStepSpeed: (dir) =>
          this.setUserSpeed(this.currentSpeed + dir * (this.settings.speedStep || 0.25)),
        onToggleBoost: () => this.toggleBoost(),
        onToggleSmartAd: () => this.toggleSmartAdMode(),
        onTogglePip: () => this.togglePip(),
        onToggleExpanded: (expanded) => {
          SkipX.storage.saveSettings({ overlayExpanded: expanded });
        },
        onHideOverlay: () => this.setOverlayVisible(false),
        onPositionChange: (pos) => {
          SkipX.storage.setSitePosition(this.hostname, pos);
        },
      });
      this.overlay.mount();

      if (this.settings.sitePositions[this.hostname]) {
        this.overlay.setPosition(this.settings.sitePositions[this.hostname]);
      }

      this.adDetector = new SkipX.adDetector.AdDetector({
        getVideo: () => this.primaryVideo,
        onChange: (isAd) => this.handleAdStateChange(isAd),
      });
      this.adDetector.setEnabled(this.settings.smartAdMode);

      this.scanVideos();
      this.adDetector.start();
      this.observeDom();
      this.bindGlobalEvents();
      this.startTimers();
      this.syncOverlay();
      this.notifyBadge();
    }

    observeDom() {
      if (typeof MutationObserver === 'undefined' || !document.documentElement) return;
      let scheduled = false;
      this.domObserver = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        setTimeout(() => {
          scheduled = false;
          this.scanVideos();
        }, 250);
      });
      this.domObserver.observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
    }

    scanVideos() {
      const found = new Set();
      collectVideos(document, found);

      for (const video of found) {
        this.videos.add(video);
        if (!this.watchedVideos.has(video)) {
          this.watchedVideos.add(video);
          this.attachVideoListeners(video);
        }
      }

      // Prune disconnected video elements
      for (const video of Array.from(this.videos)) {
        if (!video.isConnected) {
          this.videos.delete(video);
        }
      }

      const nextPrimary = pickPrimaryVideo(this.videos);
      if (nextPrimary !== this.primaryVideo) {
        this.primaryVideo = nextPrimary;
        if (this.primaryVideo) {
          this.applyRateToAll(this.currentSpeed);
        }
        this.syncOverlay();
        this.notifyBadge();
      } else if (this.primaryVideo) {
        // Ensure active rate matches target (handles dynamic src swaps on SPAs)
        if (Math.abs(this.primaryVideo.playbackRate - this.currentSpeed) > 0.01) {
          this.applyRateToVideo(this.primaryVideo, this.currentSpeed);
        }
      }
    }

    attachVideoListeners(video) {
      const enforce = () => {
        if (this.applyingRate) return;
        if (Math.abs(video.playbackRate - this.currentSpeed) > 0.01) {
          this.applyRateToVideo(video, this.currentSpeed);
        }
      };

      video.addEventListener('play', enforce);
      video.addEventListener('playing', enforce);
      video.addEventListener('loadedmetadata', enforce);
      video.addEventListener('ratechange', () => {
        if (this.applyingRate) return;
        // Re-assert our speed if the player itself tried to snap back to 1.0x
        if (Math.abs(video.playbackRate - this.currentSpeed) > 0.01) {
          setTimeout(() => enforce(), 30);
        }
      });
    }

    applyRateToVideo(video, targetRate) {
      if (!video) return;
      const clamped = constants.clampSpeed(targetRate);
      this.applyingRate = true;
      try {
        video.playbackRate = clamped;
      } catch (_err) {
        // Fallback if a strict player rejects >8x or >4x
        try {
          video.playbackRate = Math.min(8, clamped);
        } catch (_err2) {
          // ignore
        }
      } finally {
        this.applyingRate = false;
      }
    }

    applyRateToAll(targetRate) {
      for (const video of this.videos) {
        if (video.isConnected) {
          this.applyRateToVideo(video, targetRate);
        }
      }
    }

    setUserSpeed(speed, showToast = false) {
      const clamped = constants.clampSpeed(speed);
      this.currentSpeed = clamped;
      if (!this.isAdActive) {
        this.normalSpeedBeforeBoost = clamped;
        this.isBoosted = Math.abs(clamped - this.settings.boostSpeed) < 0.01 && clamped > 1.0;
        if (this.settings.rememberPerSite && this.hostname) {
          SkipX.storage.setSiteSpeed(this.hostname, clamped);
        }
      }
      this.applyRateToAll(clamped);
      this.syncOverlay();
      this.notifyBadge();
      if (showToast && this.overlay) {
        this.overlay.showToast(`SkipX: ${constants.formatSpeed(clamped)}`);
      }
    }

    toggleBoost(showToast = false) {
      if (this.isAdActive) {
        // Exit ad boost override manually
        this.setUserSpeed(this.preAdSpeed, showToast);
        return;
      }
      if (!this.isBoosted) {
        this.normalSpeedBeforeBoost = this.currentSpeed;
        this.isBoosted = true;
        this.currentSpeed = constants.clampSpeed(this.settings.boostSpeed);
      } else {
        this.isBoosted = false;
        this.currentSpeed = constants.clampSpeed(
          Math.abs(this.normalSpeedBeforeBoost - this.settings.boostSpeed) < 0.01
            ? this.settings.defaultSpeed
            : this.normalSpeedBeforeBoost
        );
      }
      this.applyRateToAll(this.currentSpeed);
      this.syncOverlay();
      this.notifyBadge();
      if (showToast && this.overlay) {
        this.overlay.showToast(
          this.isBoosted
            ? `Boost ON: ${constants.formatSpeed(this.currentSpeed)}`
            : `Normal: ${constants.formatSpeed(this.currentSpeed)}`
        );
      }
    }

    handleAdStateChange(isAd) {
      if (isAd && !this.settings.smartAdMode) return;
      if (isAd && !this.isAdActive) {
        this.preAdSpeed = this.currentSpeed;
        this.isAdActive = true;
        this.currentSpeed = constants.clampSpeed(this.settings.adSpeed);
        this.applyRateToAll(this.currentSpeed);
        this.syncOverlay();
        this.notifyBadge();
        SkipX.storage.addTimeSaved(this.hostname, 0, 1);
        if (this.overlay) {
          this.overlay.showToast(`Ad Detected → ${constants.formatSpeed(this.currentSpeed)}`);
        }
      } else if (!isAd && this.isAdActive) {
        this.isAdActive = false;
        this.currentSpeed = constants.clampSpeed(this.preAdSpeed || this.settings.defaultSpeed);
        this.applyRateToAll(this.currentSpeed);
        this.syncOverlay();
        this.notifyBadge();
        if (this.overlay) {
          this.overlay.showToast(`Content Resumed → ${constants.formatSpeed(this.currentSpeed)}`);
        }
      }
    }

    async toggleSmartAdMode() {
      const next = !this.settings.smartAdMode;
      this.settings = await SkipX.storage.saveSettings({ smartAdMode: next });
      if (this.adDetector) {
        this.adDetector.setEnabled(next);
      }
      if (!next && this.isAdActive) {
        this.isAdActive = false;
        this.currentSpeed = constants.clampSpeed(this.preAdSpeed || this.settings.defaultSpeed);
        this.applyRateToAll(this.currentSpeed);
      }
      this.syncOverlay();
      this.notifyBadge();
    }

    async setOverlayVisible(visible) {
      this.settings = await SkipX.storage.saveSettings({ showOverlay: Boolean(visible) });
      this.syncOverlay();
    }

    async togglePip() {
      const video = this.primaryVideo;
      if (!video || !document.pictureInPictureEnabled) return false;
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else {
          await video.requestPictureInPicture();
        }
        return true;
      } catch (_err) {
        return false;
      }
    }

    bindGlobalEvents() {
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.defaultPrevented || isEditableTarget(event.target)) return;
          if (!this.primaryVideo) return;

          const shortcuts = this.settings.shortcuts || constants.DEFAULT_SHORTCUTS;
          if (constants.matchesShortcut(event, shortcuts.speedUp)) {
            event.preventDefault();
            this.setUserSpeed(this.currentSpeed + (this.settings.speedStep || 0.25), true);
          } else if (constants.matchesShortcut(event, shortcuts.speedDown)) {
            event.preventDefault();
            this.setUserSpeed(this.currentSpeed - (this.settings.speedStep || 0.25), true);
          } else if (constants.matchesShortcut(event, shortcuts.resetSpeed)) {
            event.preventDefault();
            this.setUserSpeed(1.0, true);
          } else if (constants.matchesShortcut(event, shortcuts.toggleBoost)) {
            event.preventDefault();
            this.toggleBoost(true);
          } else if (constants.matchesShortcut(event, shortcuts.toggleOverlay)) {
            event.preventDefault();
            this.setOverlayVisible(!this.settings.showOverlay);
          } else if (constants.matchesShortcut(event, shortcuts.togglePip)) {
            event.preventDefault();
            this.togglePip();
          }
        },
        true
      );

      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, areaName) => {
          if (areaName === 'sync' || areaName === 'local') {
            if (changes[SkipX.storage.SETTINGS_KEY]) {
              this.settings = SkipX.storage.normalizeSettings(
                changes[SkipX.storage.SETTINGS_KEY].newValue
              );
              if (this.adDetector) {
                this.adDetector.setEnabled(this.settings.smartAdMode);
              }
              this.syncOverlay();
            }
          }
        });
      }

      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
          if (!msg || !msg.type) return;
          const isTopFrame = window.top === window.self;
          if (!isTopFrame && !this.primaryVideo) {
            return;
          }
          if (msg.type === 'GET_STATE') {
            sendResponse(this.getPublicState());
            return true;
          }
          if (msg.type === 'SET_SPEED') {
            this.setUserSpeed(msg.speed);
            sendResponse(this.getPublicState());
            return true;
          }
          if (msg.type === 'TOGGLE_BOOST') {
            this.toggleBoost();
            sendResponse(this.getPublicState());
            return true;
          }
          if (msg.type === 'TOGGLE_SMART_AD') {
            this.toggleSmartAdMode().then(() => sendResponse(this.getPublicState()));
            return true;
          }
          if (msg.type === 'TOGGLE_OVERLAY') {
            this.setOverlayVisible(
              msg.visible !== undefined ? msg.visible : !this.settings.showOverlay
            ).then(() => sendResponse(this.getPublicState()));
            return true;
          }
          if (msg.type === 'TOGGLE_PIP') {
            this.togglePip().then((ok) => sendResponse({ ok, ...this.getPublicState() }));
            return true;
          }
        });
      }

      const flushNow = () => this.flushTimeSaved();
      window.addEventListener('pagehide', flushNow);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          flushNow();
        }
      });
    }

    startTimers() {
      this.lastTickAt = Date.now();
      this.tickTimer = setInterval(() => {
        const now = Date.now();
        const dt = (now - this.lastTickAt) / 1000;
        this.lastTickAt = now;

        const video = this.primaryVideo;
        if (video && !video.paused && !video.ended && video.readyState >= 2) {
          this.pendingTimeSaved += computeTimeSaved(dt, video.playbackRate);
        }
      }, 1000);

      this.flushTimer = setInterval(() => {
        this.flushTimeSaved();
      }, 5000);
    }

    async flushTimeSaved() {
      if (this.pendingTimeSaved <= 0.1) return;
      const toFlush = this.pendingTimeSaved;
      this.pendingTimeSaved = 0;
      await SkipX.storage.addTimeSaved(this.hostname, toFlush, 0);
    }

    getPublicState() {
      return {
        hostname: this.hostname,
        hasVideo: Boolean(this.primaryVideo),
        speed: this.currentSpeed,
        isBoosted: this.isBoosted,
        isAdActive: this.isAdActive,
        smartAdMode: this.settings.smartAdMode,
        showOverlay: this.settings.showOverlay,
        theme: this.settings.theme,
        boostSpeed: this.settings.boostSpeed,
        adSpeed: this.settings.adSpeed,
      };
    }

    syncOverlay() {
      if (!this.overlay) return;
      this.overlay.update({
        speed: this.currentSpeed,
        boosted: this.isBoosted,
        isAdActive: this.isAdActive,
        smartAdMode: this.settings.smartAdMode,
        expanded: this.settings.overlayExpanded,
        visible: this.settings.showOverlay,
        theme: this.settings.theme,
        hasVideo: Boolean(this.primaryVideo),
      });
    }

    notifyBadge() {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
        return;
      }
      try {
        chrome.runtime.sendMessage({
          type: 'UPDATE_BADGE',
          hasVideo: Boolean(this.primaryVideo),
          speed: this.currentSpeed,
          isAdActive: this.isAdActive,
        });
      } catch (_err) {
        // ignore if service worker is waking up
      }
    }
  }

  SkipX.controllerHelpers = {
    computeTimeSaved,
    pickPrimaryVideo,
    isEditableTarget,
    VideoSpeedController,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SkipX.controllerHelpers;
  } else if (typeof document !== 'undefined') {
    const controller = new VideoSpeedController();
    SkipX.instance = controller;
    controller.init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
