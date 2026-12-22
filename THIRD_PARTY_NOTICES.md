# Third-party notices

Ember is Copyright © 2026 0x7839332f and is licensed under the GNU General Public License v3.0 or later (see [LICENSE](LICENSE)).

Ember includes or downloads the following third-party components. Each remains under its own license and belongs to its respective authors. Where a component's license requires source code to be available, the source is linked below; the complete source of Ember itself is this repository.

| Component | Version | License | Source | Where it is used |
|---|---|---|---|---|
| [OBS Studio / libobs](https://obsproject.com) | 33.0.1 | GPL-2.0-or-later | [obsproject/obs-studio@33.0.1](https://github.com/obsproject/obs-studio/tree/33.0.1) (headers vendored in [`tools/native-capture/vendor/obs-33.0.1`](tools/native-capture/vendor/obs-33.0.1/COPYING)) | Capture engine (`Ember.Capture.exe`) and its runtime in `engine/obs`, taken from the official OBS Studio 33.0.1 Windows release |
| [FFmpeg](https://ffmpeg.org) | MSYS2 UCRT64 shared build | GPL-3.0-or-later build (see [`tools/LICENSE-FFmpeg.txt`](tools/LICENSE-FFmpeg.txt)) | [ffmpeg.org/download](https://ffmpeg.org/download.html), build recipe: [msys2/MINGW-packages](https://github.com/msys2/MINGW-packages/tree/master/mingw-w64-ffmpeg) | Thumbnails, previews, waveforms and clip export (`ffmpeg.exe`, `ffprobe.exe` and their DLLs) |
| [Electron](https://www.electronjs.org) | 44.10.1 | MIT | [electron/electron](https://github.com/electron/electron) | Application shell; Chromium and its dependencies are listed in `LICENSES.chromium.html` next to `Ember.exe` |
| [nlohmann/json](https://github.com/nlohmann/json) | 3.11 | MIT | [nlohmann/json](https://github.com/nlohmann/json) | JSON handling in the capture engine ([license](tools/native-capture/vendor/json-LICENSE.MIT)) |
| [Lucide](https://lucide.dev) | — | ISC (portions MIT, from Feather) | [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | Interface icons ([license](src/LICENSE-lucide.txt)) |
| [Nunito](https://github.com/googlefonts/nunito) | Variable | SIL Open Font License 1.1 | [googlefonts/nunito](https://github.com/googlefonts/nunito) | Interface font ([license](src/fonts/OFL-Nunito.txt)) |
| [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) | Variable, via Fontsource 5.3.1 | SIL Open Font License 1.1 | [marcologous/hanken-grotesk](https://github.com/marcologous/hanken-grotesk) | Font of the new interface in `src/ui` ([license](src/ui/fonts/OFL-HankenGrotesk.txt)) |
| [Preact](https://preactjs.com) | 10.29.8 | MIT | [preactjs/preact](https://github.com/preactjs/preact) | New interface in `src/ui`; `hooks.module.js` only has its import path changed ([license](src/ui/vendor/LICENSE-preact.txt)) |
| [htm](https://github.com/developit/htm) | 3.1.1 | Apache-2.0 | [developit/htm](https://github.com/developit/htm) | Templates of the new interface in `src/ui` ([license](src/ui/vendor/LICENSE-htm.txt)) |
| [GitHub CLI](https://cli.github.com) | 2.103.3 | MIT | [cli/cli](https://github.com/cli/cli) | Optional sign-in for private update channels ([license](tools/github/LICENSE)) |
| [NSIS](https://nsis.sourceforge.io) | 3.12 | zlib/libpng and others | [nsis.sourceforge.io](https://nsis.sourceforge.io) | Builds the Windows installer; only its runtime stub is part of the setup file |
| Microsoft Visual C++ Redistributable | 14.x | Microsoft Software License Terms | [Microsoft](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist) | `msvcp140.dll`, `vcruntime140.dll`, `vcruntime140_1.dll` shipped with the capture engine as permitted for redistribution |

## Written offer for source code

Binary releases of Ember include GPL-licensed components (libobs and FFmpeg). The corresponding source code is available at the links above at no charge. If a link stops working, open an issue in this repository and the exact sources used for a release will be provided for at least three years after that release.

## Trademarks

"OBS", "NVIDIA", "NVENC", "GeForce", "Windows", "Discord" and the names of games shown in Ember are trademarks of their respective owners. Ember is not affiliated with or endorsed by them.
