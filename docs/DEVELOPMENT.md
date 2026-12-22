# Development

How AsciiLive is built and how it works inside. For making wallpapers, see [Custom wallpapers](CUSTOM-WALLPAPERS.md).

[Build](#build) · [Installer](#installer) · [Without Windows](#without-windows) · [Project structure](#project-structure) · [Desktop embedding](#desktop-embedding) · [Translations](#translations) · [Releasing](#releasing)

## Build

Requires the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0). Visual Studio 2022, VS Code or Rider work too.

```powershell
git clone https://github.com/samet04/AsciiLive.git
cd AsciiLive
dotnet run --project src/AsciiLive              # start
dotnet run --project src/AsciiLive -- --dev     # with DevTools (F12) in gallery and wallpapers
```

Self-contained `.exe` that runs without .NET installed:

```powershell
dotnet publish src/AsciiLive/AsciiLive.csproj -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true `
  -o dist/AsciiLive
```

## Installer

AsciiLive has its own installer in `installer/Setup`. It uses .NET Framework 4.8, which is already part of Windows 10 and 11, so it adds almost nothing to the download. The window is drawn entirely by hand. The app files are attached to the end of the setup `.exe` as a ZIP; without that attachment, the same program works as the uninstaller.

```powershell
dotnet build installer/Setup/AsciiLiveSetup.csproj -c Release -o dist/setup-stub
pwsh tools/pack-installer.ps1 -Stub dist/setup-stub/AsciiLiveSetup.exe -Source dist/AsciiLive -Version 1.3.0 -Out dist/AsciiLive-Setup-win-x64.exe
# or: python tools/pack_installer.py dist/setup-stub/AsciiLiveSetup.exe dist/AsciiLive 1.3.0 dist/AsciiLive-Setup-win-x64.exe
```

It installs into `%LOCALAPPDATA%\Programs\AsciiLive` without admin rights, adds a Start menu entry and optionally a desktop shortcut and autostart, registers itself under *Settings → Apps*, and asks a running AsciiLive to close before updating.

| Switch | |
|---|---|
| `/S` | installs or uninstalls silently |
| `--preview <folder>` | renders all pages as PNG files, also with Mono on Linux |

## Without Windows

Wallpapers are plain web pages. With the dev server, the gallery runs in any browser:

```bash
python tools/devserver.py
# http://localhost:8080/ui/gallery.html
# a single wallpaper: http://localhost:8080/wallpapers/kirschbluete/index.html
```

## Project structure

```
AsciiLive/
├─ src/AsciiLive/            C# app (.NET 8, WinForms + WebView2)
│  ├─ Program.cs             entry point, single instance, error handling
│  ├─ TrayApp.cs             tray icon, control flow, monitors, re-embedding after Explorer restarts
│  ├─ Audio/                 system audio → frequency bands for the music visualizer
│  ├─ Desktop/               embedding behind the icons, pause detection, mouse tracking, Win32 calls
│  ├─ Host/                  wallpaper window per monitor, shared WebView2 environment, crash recovery
│  ├─ Gallery/               gallery window (bridge between the HTML UI and the app)
│  ├─ Features/              keyboard shortcuts, usage measurement, lock screen
│  ├─ Updates/               update check and update window
│  ├─ Wallpapers/            library (folders with wallpaper.json) and photo import
│  └─ Settings/              settings.json, autostart, app texts (Loc.cs)
├─ ui/                       gallery UI (HTML/CSS/JS)
├─ wallpapers/
│  ├─ _shared/ascii.js       ASCII render engine used by all wallpapers
│  ├─ _shared/scene.js       scene building blocks: sky, stars, mountains, trees, rain, snow, pointer …
│  ├─ _shared/livescape.js   live landscape (time, sun position, moon phase, weather)
│  ├─ _shared/photo.js       photo → animated ASCII art
│  ├─ _vorlage/              template for your own wallpapers
│  └─ kirschbluete/, teich/, matrix/, …   built-in scenes and animations
├─ installer/Setup/          own installer and uninstaller (.NET Framework 4.8)
├─ site/                     project website (GitHub Pages)
├─ tools/                    dev server, translation scripts, installer and website builds
└─ docs/                     documentation and images
```

## Desktop embedding

Windows has no official API for animated wallpapers. AsciiLive uses the same approach as Wallpaper Engine and Lively: the undocumented message `0x052C`, sent to the `Progman` window, makes Explorer create a separate `WorkerW` window for the wallpaper.

| | Windows 10, Windows 11 up to 23H2 | Windows 11 24H2 and later |
|---|---|---|
| Icons (`SHELLDLL_DefView`) live in | their own top-level `WorkerW` | `Progman` |
| AsciiLive attaches to | the next `WorkerW` behind it | `Progman`, directly below `SHELLDLL_DefView` |

This is detected automatically. If the desktop doesn't look right on a particular build, switch the mode in the settings (Classic / 24H2+ / 24H2+ Layered / Test window). When Explorer restarts, AsciiLive re-embeds itself after a few seconds. On exit, the normal Windows wallpaper is restored.

## Translations

| What | File |
|---|---|
| Gallery | `tools/i18n/ui_strings.py` → `python tools/i18n/build_ui.py` generates `ui/i18n.js` |
| Wallpaper names, descriptions, settings, categories | `tools/i18n/translations.py` → `python tools/i18n/apply_i18n.py` writes the `"i18n"` block into every `wallpaper.json` |
| Tray menu, dialogs, messages | `src/AsciiLive/Settings/Loc.cs` |

To add a language, add a column in all three files, run both scripts and add the code to `Loc.Supported` and `ALL`/`LANGS`. Wallpapers receive the language as `?lang=` and can read it from `AsciiLive.lang`.

## Releasing

Raise `<Version>` in `src/AsciiLive/AsciiLive.csproj`, push, and create a release with the matching tag, e.g. `v1.3.0`. The GitHub Action builds `AsciiLive-win-x64.zip` and `AsciiLive-Setup-win-x64.exe` and attaches both. The release text appears in the update window. Installed copies download the installer, portable copies the ZIP.
