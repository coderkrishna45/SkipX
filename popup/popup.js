'use strict';

(function () {
  const els = {
    siteHost: document.getElementById('siteHost'),
    themeBtn: document.getElementById('themeBtn'),
    optionsBtn: document.getElementById('optionsBtn'),
    speedValue: document.getElementById('speedValue'),
    statusBadge: document.getElementById('statusBadge'),
    stepDownBtn: document.getElementById('stepDownBtn'),
    stepUpBtn: document.getElementById('stepUpBtn'),
    speedSlider: document.getElementById('speedSlider'),
    presetButtons: Array.from(document.querySelectorAll('.preset-btn')),
    boostBtn: document.getElementById('boostBtn'),
    boostBtnLabel: document.getElementById('boostBtnLabel'),
    pipBtn: document.getElementById('pipBtn'),
    smartAdToggle: document.getElementById('smartAdToggle'),
    smartAdSub: document.getElementById('smartAdSub'),
    overlayToggle: document.getElementById('overlayToggle'),
    rememberSiteToggle: document.getElementById('rememberSiteToggle'),
    timeSavedStat: document.getElementById('timeSavedStat'),
    adsBoostedStat: document.getElementById('adsBoostedStat'),
  };

  let activeTabId = null;
  let activeHostname = '';
  let settings = null;
  let tabState = null;

  function resolveTheme(themeSetting) {
    if (themeSetting === 'light' || themeSetting === 'dark') {
      return themeSetting;
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark';
  }

  function sendTabMessage(payload) {
    return new Promise((resolve) => {
      if (typeof activeTabId !== 'number') {
        resolve(null);
        return;
      }
      try {
        chrome.tabs.sendMessage(activeTabId, payload, (response) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(response || null);
        });
      } catch (_err) {
        resolve(null);
      }
    });
  }

  function render(stats) {
    document.body.setAttribute('data-theme', resolveTheme(settings.theme));
    els.siteHost.textContent = activeHostname || 'Browser Tab';

    const currentSpeed = tabState
      ? tabState.speed
      : settings.rememberPerSite && activeHostname && settings.siteSpeeds[activeHostname]
        ? settings.siteSpeeds[activeHostname]
        : settings.defaultSpeed;

    els.speedValue.textContent = SkipX.formatSpeed(currentSpeed);
    els.speedSlider.value = String(SkipX.clampSpeed(currentSpeed));

    for (const btn of els.presetButtons) {
      const val = Number(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(val - currentSpeed) < 0.01);
    }

    els.boostBtnLabel.textContent = `Boost (${SkipX.formatSpeed(settings.boostSpeed)})`;
    els.boostBtn.classList.toggle('active', Boolean(tabState && tabState.isBoosted));
    els.pipBtn.disabled = !(tabState && tabState.hasVideo);

    if (tabState && tabState.isAdActive) {
      els.statusBadge.textContent = 'Ad Boost';
      els.statusBadge.className = 'status-badge ad';
    } else if (tabState && tabState.hasVideo) {
      els.statusBadge.textContent = 'Video Active';
      els.statusBadge.className = 'status-badge active';
    } else {
      els.statusBadge.textContent = 'No Video';
      els.statusBadge.className = 'status-badge muted';
    }

    els.smartAdToggle.checked = Boolean(settings.smartAdMode);
    els.smartAdSub.textContent = `Auto-boosts ads to ${SkipX.formatSpeed(settings.adSpeed)}`;
    els.overlayToggle.checked = Boolean(settings.showOverlay);
    els.rememberSiteToggle.checked = Boolean(settings.rememberPerSite);

    if (stats) {
      els.timeSavedStat.textContent = SkipX.formatDuration(stats.totalTimeSavedSeconds);
      els.adsBoostedStat.textContent = String(stats.adsBoostedCount || 0);
    }
  }

  async function applySpeed(nextSpeed) {
    const clamped = SkipX.clampSpeed(nextSpeed);
    if (tabState && tabState.hasVideo) {
      const updated = await sendTabMessage({ type: 'SET_SPEED', speed: clamped });
      if (updated) {
        tabState = updated;
      }
    } else if (settings.rememberPerSite && activeHostname) {
      settings = await SkipX.storage.setSiteSpeed(activeHostname, clamped);
    } else {
      settings = await SkipX.storage.saveSettings({ defaultSpeed: clamped });
    }
    const stats = await SkipX.storage.getStats();
    render(stats);
  }

  async function init() {
    settings = await SkipX.storage.getSettings();
    const stats = await SkipX.storage.getStats();

    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (tab) {
      activeTabId = tab.id;
      try {
        const url = new URL(tab.url || '');
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          activeHostname = SkipX.normalizeHostname(url.hostname);
        }
      } catch (_err) {
        activeHostname = '';
      }
      tabState = await sendTabMessage({ type: 'GET_STATE' });
    }

    render(stats);

    els.speedSlider.addEventListener('input', () => {
      applySpeed(Number(els.speedSlider.value));
    });

    els.stepDownBtn.addEventListener('click', () => {
      const cur = Number(els.speedSlider.value) || 1;
      applySpeed(cur - (settings.speedStep || 0.25));
    });

    els.stepUpBtn.addEventListener('click', () => {
      const cur = Number(els.speedSlider.value) || 1;
      applySpeed(cur + (settings.speedStep || 0.25));
    });

    for (const btn of els.presetButtons) {
      btn.addEventListener('click', () => {
        applySpeed(Number(btn.dataset.speed));
      });
    }

    els.boostBtn.addEventListener('click', async () => {
      if (tabState && tabState.hasVideo) {
        const updated = await sendTabMessage({ type: 'TOGGLE_BOOST' });
        if (updated) tabState = updated;
        render(await SkipX.storage.getStats());
      } else {
        applySpeed(settings.boostSpeed);
      }
    });

    els.pipBtn.addEventListener('click', async () => {
      await sendTabMessage({ type: 'TOGGLE_PIP' });
    });

    els.smartAdToggle.addEventListener('change', async () => {
      settings = await SkipX.storage.saveSettings({ smartAdMode: els.smartAdToggle.checked });
      await sendTabMessage({ type: 'GET_STATE' }).then((res) => {
        if (res) tabState = res;
      });
      render(await SkipX.storage.getStats());
    });

    els.overlayToggle.addEventListener('change', async () => {
      settings = await SkipX.storage.saveSettings({ showOverlay: els.overlayToggle.checked });
      render(await SkipX.storage.getStats());
    });

    els.rememberSiteToggle.addEventListener('change', async () => {
      settings = await SkipX.storage.saveSettings({
        rememberPerSite: els.rememberSiteToggle.checked,
      });
      render(await SkipX.storage.getStats());
    });

    els.themeBtn.addEventListener('click', async () => {
      const current = resolveTheme(settings.theme);
      const nextTheme = current === 'dark' ? 'light' : 'dark';
      settings = await SkipX.storage.saveSettings({ theme: nextTheme });
      render(await SkipX.storage.getStats());
    });

    els.optionsBtn.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }

  init();
})();
