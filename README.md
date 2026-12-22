<div align="center">

<img src="docs/assets/ember-icon.svg" width="96" height="96" alt="Ember logo">

# Ember

**A lightweight replay buffer and clip library for Windows.**<br>
Press a key, keep the last minutes of your game — then trim, tag and share them without leaving the app.

[![Latest release](https://img.shields.io/github/v/release/0x7839332f/ember?label=release&color=ff873d)](https://github.com/0x7839332f/ember/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/license-GPL--3.0--or--later-ffb32e)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011%20x64-2b2730)
![Encoder](https://img.shields.io/badge/encoder-NVIDIA%20NVENC-76b900)

[Download](https://github.com/0x7839332f/ember/releases/latest) · [Features](#features) · [Building](#building-from-source) · [License](#license) · [Türkçe](README.tr.md)

<img src="docs/assets/screenshot-library.png" alt="Ember clip library" width="900">

</div>

## Why Ember

Ember runs a headless [libobs](https://github.com/obsproject/obs-studio) engine in the background and keeps a rolling buffer of your screen or game in RAM or on disk. When something good happens, press **F8** and the last 30 seconds to 5 minutes are written to an MP4 — no OBS window, no profiles to set up, no account, no telemetry.

## Features

**Capture**
- Replay buffer in **RAM or on disk**, 30 s – 5 min, encoded with **NVIDIA NVENC** (CQP or 5–250 Mbps CBR).
- **Display + Game** mode follows you between the desktop and fullscreen games; game hook with automatic Windows Graphics Capture fallback.
- **Separate audio tracks per application** (game, Discord, browser, microphone…), so you can mute a voice chat after the fact.
- Crash-safe: disk sessions are checkpointed every few seconds and can be recovered after a power loss or a Windows restart.

**Library**
- Clips sorted into **game folders**, with search, favourites, tags, date and length filters.
- **Hover to preview** — cards play muted and follow your pointer like a scrub bar.
- Selection mode with total size, **Ctrl+A**, bulk tagging and Recycle Bin delete/restore.
- Storage overview in the status bar, low-disk warning and optional cleanup of old non-favourite clips.

**Editing and sharing**
- Built-in viewer with speed control (0.25×–2×) and frame stepping.
- Trim editor with a real filmstrip, per-track volume and waveform.
- **Fast** (keyframe copy) or **precise** (frame-accurate NVENC) export, plus **Discord-ready** presets that fit 10, 50 or 500 MB.
- Send selected clips to your own video editor as a new project.

**App**
- Turkish and English interface, tray mode, start with Windows.
- Signed, verified auto-updates from GitHub Releases — no account or token needed.

## Requirements

| | |
|---|---|
| OS | Windows 10 or Windows 11, x64 (keeping Ember's own sounds out of recordings needs Windows 11 or Windows 10 build 20348+) |
| GPU | NVIDIA GPU with NVENC and a current driver |
| Disk | ~700 MB for the app, plus space for your clips |

AMD and Intel encoders are not supported yet.

## Installation

1. Download **`Ember-x.y.z-Setup.exe`** from the [latest release](https://github.com/0x7839332f/ember/releases/latest).
2. Run it. Installation is per-user and needs no administrator rights.
3. Windows SmartScreen may warn because the installer is not code-signed yet — choose **More info → Run anyway**. App updates themselves are verified with a cryptographic signature.

Ember keeps its settings in `%APPDATA%\Ember` and your clips in `Videos\Ember` by default. Uninstalling removes the app but never your clips or settings.

## Usage

| Action | Default |
|---|---|
| Save a clip | **F8** (works in the background) |
| Open settings | **Ctrl + ,** |
| Select all visible clips | **Ctrl + A** |
| Step one frame in the viewer | **,** / **.** |
| Keyboard shortcuts | **?** |

Closing the window minimises Ember to the tray; use **Quit** from the tray icon to exit. Quitting this way is what keeps your buffer safe.

## Building from source

Ember is an Electron app (`src/`) with a native capture service (`tools/native-capture/`).

```powershell
npm install
node tools/build-ui.js      # generates src/index.html from the UI template
npm start                   # runs the development build
npm test                    # unit and behaviour tests
```

- Native engine: see [tools/native-capture/README.md](tools/native-capture/README.md) (Visual Studio C++ Build Tools and the Windows SDK are required).
- Installer: `tools/build-installer.ps1` builds the setup (`tools/installer`, C# with Windows’ built-in LZMS compression).
- More detail on the capture pipeline, recovery and updates (in Turkish): [docs/technical-notes.tr.md](docs/technical-notes.tr.md).

## Privacy

Ember works entirely offline except for checking GitHub Releases for updates. It does not collect telemetry, upload clips or require an account. Diagnostics stay on your machine in `%APPDATA%\Ember\diagnostics`.

## License

Copyright © 2026 0x7839332f.

Ember is free software: you can redistribute it and/or modify it under the terms of the **GNU General Public License, version 3 or (at your option) any later version**. See [LICENSE](LICENSE).

Ember bundles [OBS Studio's libobs](https://github.com/obsproject/obs-studio) (GPL-2.0-or-later) and FFmpeg, which is why Ember itself is released under the GPL. Ember is an independent project and is not affiliated with or endorsed by the OBS Project, NVIDIA or any game publisher. All third-party components and their licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
