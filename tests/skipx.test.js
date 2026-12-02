'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const constants = require('../src/shared/constants');
const storage = require('../src/shared/storage');
const adDetector = require('../src/content/ad-detector');
const controllerHelpers = require('../src/content/controller');

test('manifest.json is valid Manifest V3 and references existing files', () => {
  const rootDir = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.short_name, 'SkipX');
  assert.ok(fs.existsSync(path.join(rootDir, manifest.action.default_popup)));
  assert.ok(fs.existsSync(path.join(rootDir, manifest.options_page)));
  assert.ok(fs.existsSync(path.join(rootDir, manifest.background.service_worker)));

  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(rootDir, iconPath)), `Missing icon: ${iconPath}`);
  }
  for (const cs of manifest.content_scripts) {
    for (const jsPath of cs.js) {
      assert.ok(fs.existsSync(path.join(rootDir, jsPath)), `Missing script: ${jsPath}`);
    }
  }
});

test('clampSpeed, formatSpeed, and formatDuration work accurately', () => {
  assert.equal(constants.clampSpeed(0.1), 0.5);
  assert.equal(constants.clampSpeed(25), 16);
  assert.equal(constants.clampSpeed(1.3333), 1.33);
  assert.equal(constants.clampSpeed('invalid'), 1.0);

  assert.equal(constants.formatSpeed(1), '1x');
  assert.equal(constants.formatSpeed(1.25), '1.25x');
  assert.equal(constants.formatSpeed(16), '16x');

  assert.equal(constants.formatDuration(45), '45s');
  assert.equal(constants.formatDuration(125), '2m 5s');
  assert.equal(constants.formatDuration(3665), '1h 1m');
});

test('normalizeHostname strips www and whitespace', () => {
  assert.equal(constants.normalizeHostname('WWW.YouTube.com '), 'youtube.com');
  assert.equal(constants.normalizeHostname('hotstar.com'), 'hotstar.com');
  assert.equal(constants.normalizeHostname(''), '');
});

test('matchesShortcut and formatShortcut handle modifiers correctly', () => {
  const binding = { key: 'b', ctrl: false, alt: true, shift: false };
  assert.equal(constants.formatShortcut(binding), 'Alt+B');
  assert.equal(
    constants.matchesShortcut(
      { key: 'B', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false },
      binding
    ),
    true
  );
  assert.equal(
    constants.matchesShortcut(
      { key: 'b', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false },
      binding
    ),
    false
  );
});

test('normalizeSettings sanitizes invalid input and clamps site speeds', () => {
  const normalized = storage.normalizeSettings({
    defaultSpeed: 99,
    boostSpeed: 0.1,
    adSpeed: 1,
    theme: 'invalid-theme',
    siteSpeeds: {
      'www.youtube.com': 2.5,
      'hotstar.com': 20,
    },
    shortcuts: {
      speedUp: { key: 'ArrowUp', shift: true },
    },
  });

  assert.equal(normalized.defaultSpeed, 16);
  assert.equal(normalized.boostSpeed, 0.5);
  assert.equal(normalized.adSpeed, 2);
  assert.equal(normalized.theme, 'dark');
  assert.equal(normalized.siteSpeeds['youtube.com'], 2.5);
  assert.equal(normalized.siteSpeeds['hotstar.com'], 16);
  assert.equal(normalized.shortcuts.speedUp.key, 'arrowup');
  assert.equal(normalized.shortcuts.speedUp.shift, true);
  assert.equal(normalized.shortcuts.speedDown.key, 's');
});

test('computeTimeSaved calculates time saved for speeds > 1x', () => {
  assert.equal(controllerHelpers.computeTimeSaved(1, 1.0), 0);
  assert.equal(controllerHelpers.computeTimeSaved(1, 0.5), 0);
  assert.equal(controllerHelpers.computeTimeSaved(1, 2.0), 1);
  assert.equal(controllerHelpers.computeTimeSaved(1, 16.0), 15);
  // Caps elapsed tick at 2.5s to avoid tab-sleep jumps
  assert.equal(controllerHelpers.computeTimeSaved(60, 2.0), 2.5);
});

test('detectAdState identifies YouTube and Hotstar ads without false positives', () => {
  function makeEl({ classes = [], width = 100, height = 40, hidden = false } = {}) {
    return {
      hidden,
      classList: { contains: (c) => classes.includes(c) },
      getBoundingClientRect: () => ({ width, height }),
      querySelector: () => null,
    };
  }

  const ytAdDoc = {
    querySelector: (sel) => {
      if (sel.includes('#movie_player')) return makeEl({ classes: ['ad-showing'] });
      return null;
    },
  };
  assert.deepEqual(adDetector.detectAdState(ytAdDoc, 'www.youtube.com', null), {
    isAd: true,
    reason: 'youtube-player-class',
  });

  const ytCleanDoc = {
    querySelector: () => makeEl({ classes: ['playing-mode'], width: 0, height: 0 }),
  };
  assert.deepEqual(adDetector.detectAdState(ytCleanDoc, 'youtube.com', null), {
    isAd: false,
    reason: '',
  });

  const hotstarHiddenAdDoc = {
    querySelector: () => makeEl({ width: 0, height: 0 }),
  };
  assert.deepEqual(adDetector.detectAdState(hotstarHiddenAdDoc, 'hotstar.com', null), {
    isAd: false,
    reason: '',
  });

  const hotstarVisibleAdDoc = {
    querySelector: (sel) =>
      sel.includes('.ad-playing') ? makeEl({ width: 120, height: 30 }) : null,
  };
  assert.deepEqual(adDetector.detectAdState(hotstarVisibleAdDoc, 'www.hotstar.com', null), {
    isAd: true,
    reason: 'hotstar-ad-ui',
  });
});
