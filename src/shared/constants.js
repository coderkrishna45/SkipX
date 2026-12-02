(function (root) {
  'use strict';

  const SkipX = (root.SkipX = root.SkipX || {});

  const MIN_SPEED = 0.5;
  const MAX_SPEED = 16.0;
  const SPEED_STEP = 0.25;
  const PRESET_SPEEDS = [1, 2, 5, 8, 10, 16];

  const DEFAULT_SHORTCUTS = {
    speedUp: { key: 'd', ctrl: false, alt: false, shift: false },
    speedDown: { key: 's', ctrl: false, alt: false, shift: false },
    resetSpeed: { key: 'r', ctrl: false, alt: false, shift: false },
    toggleBoost: { key: 'b', ctrl: false, alt: false, shift: false },
    toggleOverlay: { key: 'v', ctrl: false, alt: false, shift: false },
    togglePip: { key: 'p', ctrl: false, alt: false, shift: false },
  };

  const SHORTCUT_LABELS = {
    speedUp: 'Increase Speed',
    speedDown: 'Decrease Speed',
    resetSpeed: 'Reset to 1x',
    toggleBoost: 'Toggle Normal / Boost',
    toggleOverlay: 'Show / Hide Controller',
    togglePip: 'Toggle Picture-in-Picture',
  };

  const DEFAULT_SETTINGS = {
    defaultSpeed: 1.0,
    boostSpeed: 10.0,
    adSpeed: 16.0,
    smartAdMode: true,
    rememberPerSite: true,
    showOverlay: true,
    overlayExpanded: false,
    theme: 'dark',
    speedStep: SPEED_STEP,
    siteSpeeds: {},
    sitePositions: {},
    shortcuts: DEFAULT_SHORTCUTS,
  };

  const DEFAULT_STATS = {
    totalTimeSavedSeconds: 0,
    adsBoostedCount: 0,
    bySite: {},
  };

  /**
   * Clamp a playback speed to [MIN_SPEED, MAX_SPEED] and round to 2 decimals.
   * @param {number} value
   * @returns {number}
   */
  function clampSpeed(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return 1.0;
    }
    const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, num));
    return Math.round(clamped * 100) / 100;
  }

  /**
   * Format a speed number into a compact display label (e.g. "1x", "1.25x", "16x").
   * @param {number} speed
   * @returns {string}
   */
  function formatSpeed(speed) {
    const clamped = clampSpeed(speed);
    return `${Number(clamped.toFixed(2))}x`;
  }

  /**
   * Format elapsed saved seconds into human-readable text.
   * @param {number} totalSeconds
   * @returns {string}
   */
  function formatDuration(totalSeconds) {
    const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    if (secs < 60) {
      return `${secs}s`;
    }
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    if (mins < 60) {
      return remSecs > 0 ? `${mins}m ${remSecs}s` : `${mins}m`;
    }
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  }

  /**
   * Normalize hostnames so www.youtube.com and youtube.com share settings.
   * @param {string} hostname
   * @returns {string}
   */
  function normalizeHostname(hostname) {
    if (!hostname || typeof hostname !== 'string') {
      return '';
    }
    return hostname.trim().toLowerCase().replace(/^www\./, '');
  }

  /**
   * Check whether a KeyboardEvent matches a configured shortcut binding.
   * @param {KeyboardEvent} event
   * @param {{key: string, ctrl?: boolean, alt?: boolean, shift?: boolean}} binding
   * @returns {boolean}
   */
  function matchesShortcut(event, binding) {
    if (!event || !binding || !binding.key) {
      return false;
    }
    if (event.metaKey) {
      return false;
    }
    const eventKey = (event.key || '').toLowerCase();
    const targetKey = String(binding.key).toLowerCase();
    return (
      eventKey === targetKey &&
      Boolean(event.ctrlKey) === Boolean(binding.ctrl) &&
      Boolean(event.altKey) === Boolean(binding.alt) &&
      Boolean(event.shiftKey) === Boolean(binding.shift)
    );
  }

  /**
   * Render a shortcut binding as a readable string (e.g. "Alt+B").
   * @param {{key: string, ctrl?: boolean, alt?: boolean, shift?: boolean}} binding
   * @returns {string}
   */
  function formatShortcut(binding) {
    if (!binding || !binding.key) {
      return 'Unset';
    }
    const parts = [];
    if (binding.ctrl) parts.push('Ctrl');
    if (binding.alt) parts.push('Alt');
    if (binding.shift) parts.push('Shift');
    const keyLabel = binding.key === ' ' ? 'Space' : binding.key.length === 1 ? binding.key.toUpperCase() : binding.key;
    parts.push(keyLabel);
    return parts.join('+');
  }

  const exportsObj = {
    MIN_SPEED,
    MAX_SPEED,
    SPEED_STEP,
    PRESET_SPEEDS,
    DEFAULT_SHORTCUTS,
    SHORTCUT_LABELS,
    DEFAULT_SETTINGS,
    DEFAULT_STATS,
    clampSpeed,
    formatSpeed,
    formatDuration,
    normalizeHostname,
    matchesShortcut,
    formatShortcut,
  };

  Object.assign(SkipX, exportsObj);

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
