(function (root) {
  'use strict';

  const SkipX = (root.SkipX = root.SkipX || {});
  const constants =
    typeof module !== 'undefined' && module.exports && !SkipX.normalizeHostname
      ? require('../shared/constants')
      : SkipX;

  /**
   * Check whether a DOM element is actually visible in the layout.
   * Prevents false positives from empty or hidden ad placeholder containers.
   * @param {Element|null} el
   * @returns {boolean}
   */
  function isElementVisible(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') {
      return false;
    }
    if (el.hidden) {
      return false;
    }
    if (typeof root.getComputedStyle === 'function') {
      const style = root.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
        return false;
      }
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  /**
   * Platform-specific and generic ad-detection heuristics.
   * Separated into a pure evaluator so it can be unit-tested in Node with mock docs.
   * @param {Document} doc
   * @param {string} hostname
   * @param {HTMLVideoElement|null} primaryVideo
   * @returns {{ isAd: boolean, reason: string }}
   */
  function detectAdState(doc, hostname, primaryVideo) {
    if (!doc || typeof doc.querySelector !== 'function') {
      return { isAd: false, reason: '' };
    }

    const host = constants.normalizeHostname(hostname || '');

    // 1. YouTube & YouTube Music
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      const ytPlayer = doc.querySelector('#movie_player, .html5-video-player');
      if (ytPlayer) {
        if (
          ytPlayer.classList.contains('ad-showing') ||
          ytPlayer.classList.contains('ad-interrupting')
        ) {
          return { isAd: true, reason: 'youtube-player-class' };
        }
      }
      const ytAdOverlay = doc.querySelector(
        '.ytp-ad-player-overlay, .ytp-ad-player-overlay-layout, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-preview-container, .ytp-ad-text'
      );
      if (ytAdOverlay && isElementVisible(ytAdOverlay)) {
        return { isAd: true, reason: 'youtube-ad-overlay' };
      }
    }

    // 2. Disney+ Hotstar
    if (host.includes('hotstar.com')) {
      const hsAd = doc.querySelector(
        '.ad-playing, [data-testid="ad-banner"], [data-testid="ad-timer"], [data-testid*="ad-label"], .shaka-ad-container, [class*="ad-container" i], [class*="AdContainer"]'
      );
      if (hsAd && isElementVisible(hsAd)) {
        return { isAd: true, reason: 'hotstar-ad-ui' };
      }
    }

    // 3. SonyLIV
    if (host.includes('sonyliv.com')) {
      const sonyAd = doc.querySelector(
        '[class*="ad-badge" i], [class*="adBadge" i], [class*="adContainer" i], [data-testid*="ad-"], .vjs-ad-playing, .ima-ad-container'
      );
      if (sonyAd && isElementVisible(sonyAd)) {
        return { isAd: true, reason: 'sonyliv-ad-ui' };
      }
    }

    // 4. Prime Video
    if (host.includes('primevideo.com') || host.includes('amazon.')) {
      const primeAd = doc.querySelector(
        '.atvwebplayersdk-ad-timer-text, [class*="adTimer" i], [class*="ad-marker" i], [data-testid*="ad-countdown" i]'
      );
      if (primeAd && isElementVisible(primeAd)) {
        return { isAd: true, reason: 'prime-ad-ui' };
      }
    }

    // 5. JioCinema / Zee5 / Generic Google IMA / Video.js / JW Player
    const genericAdSelectors = [
      '.ima-ad-container',
      '.vjs-ad-playing',
      '.jw-flag-ads',
      '[class*="ad-showing" i]',
      '[class*="ad-playing" i]',
      '[data-ad-playing="true"]',
      '[aria-label="Advertisement"]',
      '[aria-label*="Ad playing" i]',
    ];

    for (const sel of genericAdSelectors) {
      const el = doc.querySelector(sel);
      if (el && isElementVisible(el)) {
        // For IMA containers, ensure it actually has an active video/iframe or visible badge inside
        if (sel === '.ima-ad-container') {
          const inner = el.querySelector('video, iframe, [class*="ad"]');
          if (!inner || !isElementVisible(inner)) {
            continue;
          }
        }
        return { isAd: true, reason: `generic:${sel}` };
      }
    }

    // 6. Player-scoped text/label heuristic (only inside the video player's immediate wrapper)
    if (primaryVideo && typeof primaryVideo.closest === 'function') {
      const playerRoot =
        primaryVideo.closest(
          '[class*="player" i], [id*="player" i], [data-testid*="player" i]'
        ) || primaryVideo.parentElement;

      if (playerRoot && typeof playerRoot.querySelectorAll === 'function') {
        const badgeCandidates = playerRoot.querySelectorAll(
          '[class*="ad" i], [data-testid*="ad" i], [aria-label*="ad" i]'
        );
        for (const node of badgeCandidates) {
          if (!isElementVisible(node)) continue;
          const text = (node.textContent || '').trim();
          // Strict short-label match to avoid false positives on movie titles/descriptions
          if (
            text.length > 0 &&
            text.length <= 45 &&
            /^(ad\s*[•·:\-0-9]|advertisement|sponsored|skip\s*ad|ad\s+in\s+\d)/i.test(text)
          ) {
            return { isAd: true, reason: 'player-badge-text' };
          }
        }
      }
    }

    return { isAd: false, reason: '' };
  }

  class AdDetector {
    /**
     * @param {{ getVideo: () => HTMLVideoElement|null, onChange: (isAd: boolean, reason: string) => void }} options
     */
    constructor(options) {
      this.getVideo = options.getVideo;
      this.onChange = options.onChange;
      this.isAdPlaying = false;
      this.lastReason = '';
      this.observer = null;
      this.pollTimer = null;
      this.checkScheduled = false;
      this.enabled = true;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      if (!this.enabled && this.isAdPlaying) {
        this.isAdPlaying = false;
        this.lastReason = '';
        this.onChange(false, 'disabled');
      } else if (this.enabled) {
        this.checkNow();
      }
    }

    start() {
      if (this.observer) return;

      const scheduleCheck = () => {
        if (this.checkScheduled || !this.enabled) return;
        this.checkScheduled = true;
        setTimeout(() => {
          this.checkScheduled = false;
          this.checkNow();
        }, 80);
      };

      if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        this.observer = new MutationObserver(scheduleCheck);
        this.observer.observe(document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'hidden', 'data-ad-playing', 'aria-label'],
        });
      }

      this.pollTimer = setInterval(() => {
        if (this.enabled) {
          this.checkNow();
        }
      }, 500);

      this.checkNow();
    }

    stop() {
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    }

    checkNow() {
      if (!this.enabled) return false;
      const video = this.getVideo ? this.getVideo() : null;
      const host = typeof location !== 'undefined' ? location.hostname : '';
      const result = detectAdState(document, host, video);

      if (result.isAd !== this.isAdPlaying) {
        this.isAdPlaying = result.isAd;
        this.lastReason = result.reason;
        this.onChange(result.isAd, result.reason);
      }
      return result.isAd;
    }
  }

  SkipX.adDetector = {
    isElementVisible,
    detectAdState,
    AdDetector,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SkipX.adDetector;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
