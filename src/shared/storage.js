(function (root) {
  'use strict';

  const SkipX = (root.SkipX = root.SkipX || {});
  const constants =
    typeof module !== 'undefined' && module.exports && !SkipX.DEFAULT_SETTINGS
      ? require('./constants')
      : SkipX;

  const SETTINGS_KEY = 'skipx_settings';
  const STATS_KEY = 'skipx_stats';

  /**
   * Deep-merge stored settings with defaults so missing or corrupted fields stay safe.
   * @param {object} raw
   * @returns {object}
   */
  function normalizeSettings(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const shortcuts = {};
    for (const action of Object.keys(constants.DEFAULT_SHORTCUTS)) {
      const def = constants.DEFAULT_SHORTCUTS[action];
      const custom = input.shortcuts && input.shortcuts[action];
      shortcuts[action] =
        custom && typeof custom === 'object' && custom.key
          ? {
              key: String(custom.key).toLowerCase(),
              ctrl: Boolean(custom.ctrl),
              alt: Boolean(custom.alt),
              shift: Boolean(custom.shift),
            }
          : { ...def };
    }

    const siteSpeeds = {};
    if (input.siteSpeeds && typeof input.siteSpeeds === 'object') {
      for (const [host, val] of Object.entries(input.siteSpeeds)) {
        const cleanHost = constants.normalizeHostname(host);
        if (cleanHost) {
          siteSpeeds[cleanHost] = constants.clampSpeed(val);
        }
      }
    }

    const sitePositions = {};
    if (input.sitePositions && typeof input.sitePositions === 'object') {
      for (const [host, pos] of Object.entries(input.sitePositions)) {
        const cleanHost = constants.normalizeHostname(host);
        if (
          cleanHost &&
          pos &&
          typeof pos === 'object' &&
          Number.isFinite(pos.x) &&
          Number.isFinite(pos.y)
        ) {
          sitePositions[cleanHost] = { x: Math.round(pos.x), y: Math.round(pos.y) };
        }
      }
    }

    const theme = ['dark', 'light', 'auto'].includes(input.theme)
      ? input.theme
      : constants.DEFAULT_SETTINGS.theme;

    return {
      defaultSpeed: constants.clampSpeed(
        input.defaultSpeed !== undefined ? input.defaultSpeed : constants.DEFAULT_SETTINGS.defaultSpeed
      ),
      boostSpeed: constants.clampSpeed(
        input.boostSpeed !== undefined ? input.boostSpeed : constants.DEFAULT_SETTINGS.boostSpeed
      ),
      adSpeed: Math.max(
        2,
        constants.clampSpeed(
          input.adSpeed !== undefined ? input.adSpeed : constants.DEFAULT_SETTINGS.adSpeed
        )
      ),
      smartAdMode:
        typeof input.smartAdMode === 'boolean'
          ? input.smartAdMode
          : constants.DEFAULT_SETTINGS.smartAdMode,
      rememberPerSite:
        typeof input.rememberPerSite === 'boolean'
          ? input.rememberPerSite
          : constants.DEFAULT_SETTINGS.rememberPerSite,
      showOverlay:
        typeof input.showOverlay === 'boolean'
          ? input.showOverlay
          : constants.DEFAULT_SETTINGS.showOverlay,
      overlayExpanded:
        typeof input.overlayExpanded === 'boolean'
          ? input.overlayExpanded
          : constants.DEFAULT_SETTINGS.overlayExpanded,
      theme,
      speedStep:
        Number.isFinite(Number(input.speedStep)) && Number(input.speedStep) > 0
          ? Math.min(2, Math.max(0.05, Number(input.speedStep)))
          : constants.DEFAULT_SETTINGS.speedStep,
      siteSpeeds,
      sitePositions,
      shortcuts,
    };
  }

  /**
   * Normalize time-saved statistics.
   * @param {object} raw
   * @returns {object}
   */
  function normalizeStats(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const bySite = {};
    if (input.bySite && typeof input.bySite === 'object') {
      for (const [host, seconds] of Object.entries(input.bySite)) {
        const cleanHost = constants.normalizeHostname(host);
        if (cleanHost && Number.isFinite(Number(seconds)) && Number(seconds) > 0) {
          bySite[cleanHost] = Number(seconds);
        }
      }
    }
    return {
      totalTimeSavedSeconds: Math.max(0, Number(input.totalTimeSavedSeconds) || 0),
      adsBoostedCount: Math.max(0, Math.floor(Number(input.adsBoostedCount) || 0)),
      bySite,
    };
  }

  function hasChromeStorage(area) {
    return (
      typeof chrome !== 'undefined' &&
      chrome.storage &&
      chrome.storage[area] &&
      typeof chrome.storage[area].get === 'function'
    );
  }

  function storageGet(area, key) {
    return new Promise((resolve) => {
      if (!hasChromeStorage(area)) {
        resolve(undefined);
        return;
      }
      try {
        chrome.storage[area].get([key], (result) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(undefined);
            return;
          }
          resolve(result ? result[key] : undefined);
        });
      } catch (_err) {
        resolve(undefined);
      }
    });
  }

  function storageSet(area, key, value) {
    return new Promise((resolve) => {
      if (!hasChromeStorage(area)) {
        resolve(false);
        return;
      }
      try {
        chrome.storage[area].set({ [key]: value }, () => {
          resolve(!(chrome.runtime && chrome.runtime.lastError));
        });
      } catch (_err) {
        resolve(false);
      }
    });
  }

  async function getSettings() {
    let raw = await storageGet('sync', SETTINGS_KEY);
    if (raw === undefined) {
      raw = await storageGet('local', SETTINGS_KEY);
    }
    return normalizeSettings(raw);
  }

  async function saveSettings(partialOrFull) {
    const current = await getSettings();
    const merged = normalizeSettings({
      ...current,
      ...partialOrFull,
      siteSpeeds:
        partialOrFull && partialOrFull.siteSpeeds !== undefined
          ? partialOrFull.siteSpeeds
          : current.siteSpeeds,
      sitePositions:
        partialOrFull && partialOrFull.sitePositions !== undefined
          ? partialOrFull.sitePositions
          : current.sitePositions,
      shortcuts:
        partialOrFull && partialOrFull.shortcuts !== undefined
          ? { ...current.shortcuts, ...partialOrFull.shortcuts }
          : current.shortcuts,
    });
    const synced = await storageSet('sync', SETTINGS_KEY, merged);
    if (!synced) {
      await storageSet('local', SETTINGS_KEY, merged);
    }
    return merged;
  }

  async function setSiteSpeed(hostname, speed) {
    const cleanHost = constants.normalizeHostname(hostname);
    const settings = await getSettings();
    const clamped = constants.clampSpeed(speed);
    if (!cleanHost || !settings.rememberPerSite) {
      return settings;
    }
    const nextSiteSpeeds = { ...settings.siteSpeeds, [cleanHost]: clamped };
    return saveSettings({ siteSpeeds: nextSiteSpeeds });
  }

  async function setSitePosition(hostname, pos) {
    const cleanHost = constants.normalizeHostname(hostname);
    if (!cleanHost || !pos) return null;
    const settings = await getSettings();
    const nextSitePositions = {
      ...settings.sitePositions,
      [cleanHost]: { x: Math.round(pos.x), y: Math.round(pos.y) },
    };
    return saveSettings({ sitePositions: nextSitePositions });
  }

  async function getStats() {
    const raw = await storageGet('local', STATS_KEY);
    return normalizeStats(raw);
  }

  async function addTimeSaved(hostname, deltaSeconds, adsBoostedDelta) {
    const cleanHost = constants.normalizeHostname(hostname);
    const addSec = Math.max(0, Number(deltaSeconds) || 0);
    const addAds = Math.max(0, Math.floor(Number(adsBoostedDelta) || 0));
    if (addSec === 0 && addAds === 0) {
      return getStats();
    }
    const stats = await getStats();
    const nextBySite = { ...stats.bySite };
    if (cleanHost && addSec > 0) {
      nextBySite[cleanHost] = (nextBySite[cleanHost] || 0) + addSec;
    }
    const updated = {
      totalTimeSavedSeconds: stats.totalTimeSavedSeconds + addSec,
      adsBoostedCount: stats.adsBoostedCount + addAds,
      bySite: nextBySite,
    };
    await storageSet('local', STATS_KEY, updated);
    return updated;
  }

  async function resetStats() {
    const fresh = { ...constants.DEFAULT_STATS, bySite: {} };
    await storageSet('local', STATS_KEY, fresh);
    return fresh;
  }

  const storageApi = {
    SETTINGS_KEY,
    STATS_KEY,
    normalizeSettings,
    normalizeStats,
    getSettings,
    saveSettings,
    setSiteSpeed,
    setSitePosition,
    getStats,
    addTimeSaved,
    resetStats,
  };

  SkipX.storage = storageApi;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = storageApi;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
