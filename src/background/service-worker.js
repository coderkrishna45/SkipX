'use strict';

importScripts('../shared/constants.js', '../shared/storage.js');

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await SkipX.storage.getSettings();
  await SkipX.storage.saveSettings(settings);
});

chrome.runtime.onMessage.addListener((message, sender) => {
  if (!message || message.type !== 'UPDATE_BADGE') {
    return;
  }
  const tabId = sender && sender.tab && sender.tab.id;
  if (typeof tabId !== 'number') {
    return;
  }

  if (!message.hasVideo) {
    if (sender.frameId === 0) {
      chrome.action.setBadgeText({ tabId, text: '' });
    }
    return;
  }

  const label = SkipX.formatSpeed(message.speed);
  chrome.action.setBadgeText({ tabId, text: label });
  chrome.action.setBadgeBackgroundColor({
    tabId,
    color: message.isAdActive ? '#F59E0B' : '#4F46E5',
  });
});
