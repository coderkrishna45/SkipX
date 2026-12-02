# SkipX – Smart Video Speed Controller

A Manifest V3 Chrome Extension for controlling video playback speed (`0.5x`–`16x`) across YouTube, Disney+ Hotstar, SonyLIV, Prime Video, Netflix, and any HTML5 video site.

## Implemented Features
- **Speed Control (`0.5x` to `16x`)**: Slider, step buttons, and quick presets (`1x`, `2x`, `5x`, `8x`, `10x`, `16x`).
- **Floating Draggable Controller**: Shadow DOM pill overlay (stays isolated from host CSS and moves into fullscreen automatically) with Dark/Light/Auto theme support.
- **Smart Ad Mode**: Uses `MutationObserver` + platform heuristics to detect video ads and boost speed (`10x`–`16x`), then restores your normal speed when content resumes.
- **Per-Website Speed Memory**: Automatically remembers and restores your preferred speed per hostname via `chrome.storage.sync`.
- **Click-to-Toggle Boost**: Switch between normal speed and boost speed with one click or shortcut (`B`).
- **Customizable Keyboard Shortcuts**: Default keys (`D` faster, `S` slower, `R` reset `1x`, `B` boost toggle, `V` show/hide overlay, `P` Picture-in-Picture) — all customizable in Settings.
- **Time Saved Analytics**: Tracks cumulative time saved and ads accelerated per website.
- **Picture-in-Picture (PiP)**: One-click PiP toggle from the floating controller or popup.

## Load Unpacked in Chrome
1. Open `chrome://extensions` in Google Chrome (or Edge/Brave).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `c:\3_PROJECTS\speedExtension`.
4. Open YouTube, Hotstar, SonyLIV, Prime Video, or Netflix and play any video.

## Run Tests
```bash
node --test
```
