# SkipX – Smart Video Speed Controller

[![Latest Release](https://img.shields.io/github/v/release/coderkrishna45/SkipX?label=Download%20Release)](https://github.com/coderkrishna45/SkipX/releases/latest)

A lightweight **Manifest V3** browser extension (Chrome / Microsoft Edge / Brave) for controlling HTML5 video playback speed (`0.5x`–`16x`) across YouTube, SonyLIV, Disney+ Hotstar, Prime Video, Netflix, and any HTML5 video site — featuring **Smart Ad Mode**, per-website speed memory, customizable shortcuts, and time-saved analytics.

## Features
- **Speed Control (`0.5x` to `16x`)**: Fine-grained slider, `+`/`−` step controls, and one-click presets (`1x`, `2x`, `5x`, `8x`, `10x`, `16x`).
- **Floating Draggable Controller**: Isolated Shadow DOM pill overlay that stays visible in fullscreen, remembers position per site, and supports Dark / Light / System Auto themes.
- **Smart Ad Mode**: Uses `MutationObserver` and visibility-checked platform heuristics to detect video ads, boost speed up to `16x`, and automatically restore your normal playback speed when content resumes.
- **Per-Website Speed Memory**: Automatically saves and restores your preferred speed for each domain via `chrome.storage.sync`.
- **Click-to-Toggle Boost**: Instantly switch between normal speed and your custom boost speed (`B` shortcut or `⚡` button).
- **Customizable Keyboard Shortcuts**: Default keys (`D` faster, `S` slower, `R` reset `1x`, `B` boost toggle, `V` show/hide overlay, `P` Picture-in-Picture) — all rebindable in Settings.
- **Time Saved Analytics**: Tracks cumulative time saved and ads accelerated per website in `chrome.storage.local`.
- **Picture-in-Picture (PiP)**: Quick PiP toggle from both the floating overlay and popup.

## Screenshots

| Extension Popup (Live on YouTube) | Settings – Playback & Smart Ad Mode |
|---|---|
| ![SkipX Popup](docs/overlay.png) | ![SkipX Playback and Smart Ad Settings](docs/settings.png) |

| Settings – Shortcuts, Analytics & Saved Sites |
|---|
| ![SkipX Shortcuts and Analytics](docs/settings2.png) |

## Installation (Load Unpacked)
1. Download the latest ZIP from **[GitHub Releases](https://github.com/coderkrishna45/SkipX/releases/latest)** and extract it (or clone this repository):
   ```bash
   git clone https://github.com/coderkrishna45/SkipX.git
   ```
2. Open `chrome://extensions` (Chrome/Brave) or `edge://extensions` (Microsoft Edge).
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the extracted `SkipX` folder.
5. Open YouTube, SonyLIV, Hotstar, Prime Video, or Netflix and play any video.

## Run Tests
Requires Node.js 18+:
```bash
node --test
```

## Privacy
SkipX runs 100% locally in your browser and collects zero user data. See [PRIVACY.md](PRIVACY.md) for full details.
