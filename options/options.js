'use strict';

(function () {
  const els = {
    savePill: document.getElementById('savePill'),
    defaultSpeedInput: document.getElementById('defaultSpeedInput'),
    boostSpeedInput: document.getElementById('boostSpeedInput'),
    speedStepSelect: document.getElementById('speedStepSelect'),
    themeSelect: document.getElementById('themeSelect'),
    showOverlayInput: document.getElementById('showOverlayInput'),
    rememberSiteInput: document.getElementById('rememberSiteInput'),
    smartAdInput: document.getElementById('smartAdInput'),
    adSpeedSlider: document.getElementById('adSpeedSlider'),
    adSpeedLabel: document.getElementById('adSpeedLabel'),
    shortcutsList: document.getElementById('shortcutsList'),
    resetShortcutsBtn: document.getElementById('resetShortcutsBtn'),
    totalTimeSaved: document.getElementById('totalTimeSaved'),
    totalAdsBoosted: document.getElementById('totalAdsBoosted'),
    siteStatsList: document.getElementById('siteStatsList'),
    savedSitesList: document.getElementById('savedSitesList'),
    resetStatsBtn: document.getElementById('resetStatsBtn'),
    clearSitesBtn: document.getElementById('clearSitesBtn'),
  };

  let settings = null;
  let stats = null;
  let saveToastTimer = null;
  let recordingAction = null;

  function resolveTheme(themeSetting) {
    if (themeSetting === 'light' || themeSetting === 'dark') return themeSetting;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark';
  }

  function showSavedToast() {
    els.savePill.classList.add('visible');
    clearTimeout(saveToastTimer);
    saveToastTimer = setTimeout(() => {
      els.savePill.classList.remove('visible');
    }, 1200);
  }

  async function updateSettings(patch) {
    settings = await SkipX.storage.saveSettings(patch);
    render();
    showSavedToast();
  }

  function renderShortcuts() {
    els.shortcutsList.innerHTML = '';
    for (const action of Object.keys(SkipX.SHORTCUT_LABELS)) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';

      const label = document.createElement('span');
      label.textContent = SkipX.SHORTCUT_LABELS[action];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shortcut-key';
      if (recordingAction === action) {
        btn.classList.add('recording');
        btn.textContent = 'Press key…';
      } else {
        btn.textContent = SkipX.formatShortcut(settings.shortcuts[action]);
      }

      btn.addEventListener('click', () => {
        recordingAction = recordingAction === action ? null : action;
        renderShortcuts();
      });

      row.append(label, btn);
      els.shortcutsList.appendChild(row);
    }
  }

  function renderStats() {
    els.totalTimeSaved.textContent = SkipX.formatDuration(stats.totalTimeSavedSeconds);
    els.totalAdsBoosted.textContent = String(stats.adsBoostedCount || 0);

    els.siteStatsList.innerHTML = '';
    const entries = Object.entries(stats.bySite || {}).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-msg';
      empty.textContent = 'No playback time saved yet. Watch videos at >1x to track savings!';
      els.siteStatsList.appendChild(empty);
      return;
    }

    for (const [host, seconds] of entries.slice(0, 8)) {
      const row = document.createElement('div');
      row.className = 'list-row';
      const hostEl = document.createElement('span');
      hostEl.textContent = host;
      const valEl = document.createElement('strong');
      valEl.textContent = SkipX.formatDuration(seconds);
      row.append(hostEl, valEl);
      els.siteStatsList.appendChild(row);
    }
  }

  function renderSavedSites() {
    els.savedSitesList.innerHTML = '';
    const entries = Object.entries(settings.siteSpeeds || {}).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-msg';
      empty.textContent = 'No per-website speeds saved yet.';
      els.savedSitesList.appendChild(empty);
      return;
    }

    for (const [host, speed] of entries) {
      const row = document.createElement('div');
      row.className = 'list-row';

      const hostEl = document.createElement('span');
      hostEl.textContent = host;

      const right = document.createElement('div');
      right.className = 'list-row-right';

      const speedEl = document.createElement('strong');
      speedEl.textContent = SkipX.formatSpeed(speed);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-remove';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', async () => {
        const nextSites = { ...settings.siteSpeeds };
        delete nextSites[host];
        await updateSettings({ siteSpeeds: nextSites });
      });

      right.append(speedEl, removeBtn);
      row.append(hostEl, right);
      els.savedSitesList.appendChild(row);
    }
  }

  function render() {
    document.body.setAttribute('data-theme', resolveTheme(settings.theme));
    els.defaultSpeedInput.value = String(settings.defaultSpeed);
    els.boostSpeedInput.value = String(settings.boostSpeed);
    els.speedStepSelect.value = String(settings.speedStep);
    els.themeSelect.value = settings.theme;
    els.showOverlayInput.checked = Boolean(settings.showOverlay);
    els.rememberSiteInput.checked = Boolean(settings.rememberPerSite);
    els.smartAdInput.checked = Boolean(settings.smartAdMode);
    els.adSpeedSlider.value = String(settings.adSpeed);
    els.adSpeedLabel.textContent = SkipX.formatSpeed(settings.adSpeed);

    renderShortcuts();
    renderStats();
    renderSavedSites();
  }

  async function init() {
    settings = await SkipX.storage.getSettings();
    stats = await SkipX.storage.getStats();
    render();

    els.defaultSpeedInput.addEventListener('change', () => {
      updateSettings({ defaultSpeed: Number(els.defaultSpeedInput.value) });
    });

    els.boostSpeedInput.addEventListener('change', () => {
      updateSettings({ boostSpeed: Number(els.boostSpeedInput.value) });
    });

    els.speedStepSelect.addEventListener('change', () => {
      updateSettings({ speedStep: Number(els.speedStepSelect.value) });
    });

    els.themeSelect.addEventListener('change', () => {
      updateSettings({ theme: els.themeSelect.value });
    });

    els.showOverlayInput.addEventListener('change', () => {
      updateSettings({ showOverlay: els.showOverlayInput.checked });
    });

    els.rememberSiteInput.addEventListener('change', () => {
      updateSettings({ rememberPerSite: els.rememberSiteInput.checked });
    });

    els.smartAdInput.addEventListener('change', () => {
      updateSettings({ smartAdMode: els.smartAdInput.checked });
    });

    els.adSpeedSlider.addEventListener('input', () => {
      els.adSpeedLabel.textContent = SkipX.formatSpeed(Number(els.adSpeedSlider.value));
    });

    els.adSpeedSlider.addEventListener('change', () => {
      updateSettings({ adSpeed: Number(els.adSpeedSlider.value) });
    });

    els.resetShortcutsBtn.addEventListener('click', () => {
      recordingAction = null;
      updateSettings({ shortcuts: { ...SkipX.DEFAULT_SHORTCUTS } });
    });

    els.clearSitesBtn.addEventListener('click', () => {
      updateSettings({ siteSpeeds: {} });
    });

    els.resetStatsBtn.addEventListener('click', async () => {
      stats = await SkipX.storage.resetStats();
      renderStats();
      showSavedToast();
    });

    document.addEventListener('keydown', (e) => {
      if (!recordingAction) return;
      if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        recordingAction = null;
        renderShortcuts();
        return;
      }

      const action = recordingAction;
      recordingAction = null;
      updateSettings({
        shortcuts: {
          ...settings.shortcuts,
          [action]: {
            key: e.key.toLowerCase(),
            ctrl: e.ctrlKey,
            alt: e.altKey,
            shift: e.shiftKey,
          },
        },
      });
    });
  }

  init();
})();
