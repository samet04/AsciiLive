![ascii//live](docs/title.jpg)

# ascii//live

**Source-available live wallpapers for Windows – made entirely of ASCII characters.**
Like Wallpaper Engine, except every background is built from animated characters, and you can extend everything yourself.

![51 wallpapers](docs/wallpapers.jpg)

## Features

- **51 built-in ASCII live wallpapers** in eight categories:
  - *Landscapes*: Northern lights, Mountain lake at sunrise, Desert at night, Lighthouse on the coast, Rice terraces in the rain, Volcano at night, Jungle waterfall, Ocean at night, Caravan at sunset, Pirate ship in a storm
  - *Cozy*: Rainy window, Cabin in a snowstorm, Campfire under the stars, Candle, Fireplace, Aquarium
  - *Japan*: Cherry blossom & Fuji, Torii in the water, Bamboo forest in the wind, Koi pond, Neon alley in the rain
  - *City & sci-fi*: Rainy night, Cyberpunk skyline, Night train, Ringed planet, Black hole, Synthwave, Space station
  - *Nature*: Firefly meadow, Underwater, Misty autumn forest, Thunderstorm over the prairie, Constellations
  - *Live & interactive*: Time-of-day landscape (real time, sun position, moon phase), Live weather (the real weather at your location), Seasons tree (real date), Music visualizer (reacts to system audio), Clock
  - *Mouse-interactive*: Pond at night, Firefly swarm, Magnetic field, Cave with a flashlight, Fireworks, Cat, Gravity
  - *Animations*: Digital rain, Hyperspace, Torus, Game of Life, Plasma, Your text (characters fall and form your own words)
- **Mouse interaction**: some wallpapers react to your mouse on the desktop – ripples, fireflies following the pointer, a flashlight, fireworks on click. Digital rain parts around the pointer, koi swim towards it. Desktop icons keep working as usual
- **Import your own photos**: "Import photo" turns any image into an animated ASCII wallpaper (category "My photos")
- **A different wallpaper on every monitor**: pick a monitor at the top of the gallery (or "All") and apply
- **Gallery with live previews**: a clean, minimal interface with sidebar, search and detail panel; click to select, double-click to apply
- **5 languages**: English, German, Turkish, Spanish, French – follows Windows or can be chosen in the settings (gallery, tray menu, messages, wallpaper names and settings)
- **Light and dark**: follows Windows, or set light or dark
- **Per-wallpaper settings**: colors, speed, character size, glow and more – applied live on the desktop
- **Behind the desktop icons**: icons and the right-click menu keep working
- **Windows 10 and 11**, including the new desktop layout from **Windows 11 24H2**
- **Multiple monitors**: one wallpaper window per screen, matching its resolution and DPI
- **Light on resources**: pauses per monitor when a program runs fullscreen there or windows cover the desktop (e.g. a maximized window); FPS limit per wallpaper; recovers automatically if the graphics process crashes
- **Runs in the system tray**, optional autostart with Windows
- **Custom wallpapers** in HTML/JavaScript with a small ASCII engine – see [docs/CUSTOM-WALLPAPERS.md](docs/CUSTOM-WALLPAPERS.md)

![Gallery in dark and light mode](docs/gallery.jpg)

## Quick start

1. Unzip `AsciiLive-win-x64.zip` (from GitHub Releases or the Actions build).
2. Run `AsciiLive.exe` → the gallery opens.
3. With several screens, choose the monitor at the top (or "All").
4. Click a wallpaper, adjust its settings, click **"Set as wallpaper"**.

Requirement: the **Microsoft Edge WebView2 Runtime**. It is already installed on Windows 11 and up-to-date Windows 10; if not, the app tells you.

The app then keeps running in the system tray. Left-click the icon to open the gallery, right-click for a menu (pause, change wallpaper per monitor, exit).

## Building from source

Requires the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) (Visual Studio 2022, VS Code or Rider work too).

Clone the repository (or use "Code → Download ZIP") and run in its folder:

```powershell
dotnet run --project src/AsciiLive              # start
dotnet run --project src/AsciiLive -- --dev     # with DevTools (F12) in gallery and wallpapers
```

Self-contained `.exe` (runs without .NET installed):

```powershell
dotnet publish src/AsciiLive/AsciiLive.csproj -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true `
  -o dist/AsciiLive
```

`dist/AsciiLive` then contains `AsciiLive.exe` plus the `ui` and `wallpapers` folders. GitHub Actions (`.github/workflows/build.yml`) builds a ZIP on every push; a tag such as `v1.0.0` also creates a release.

### Developing wallpapers without Windows

Wallpapers are plain web pages. With the small dev server the gallery also runs in a normal browser (Windows, macOS or Linux):

```bash
python tools/devserver.py
# → http://localhost:8080/ui/gallery.html
# → a single wallpaper: http://localhost:8080/wallpapers/kirschbluete/index.html
```

## Project structure

```
AsciiLive/
├─ src/AsciiLive/            C# app (.NET 8, WinForms + WebView2)
│  ├─ Program.cs             entry point, single instance, error handling
│  ├─ TrayApp.cs             tray icon, control flow, monitors, re-embedding after Explorer restarts
│  ├─ Audio/AudioSpectrum.cs system audio → frequency bands for the music visualizer
│  ├─ Desktop/
│  │  ├─ DesktopEmbedder.cs  embedding behind the desktop icons (WorkerW / Progman)
│  │  ├─ DesktopVisibilityWatcher.cs  pausing when a monitor's desktop is covered
│  │  └─ NativeMethods.cs    Win32 calls
│  ├─ Host/                  wallpaper window per monitor, shared WebView2 environment, crash recovery
│  ├─ Gallery/GalleryForm.cs gallery window (bridge between the HTML UI and the app)
│  ├─ Wallpapers/            library (folders with wallpaper.json) and photo import
│  └─ Settings/              settings.json, autostart, app texts (Loc.cs)
├─ ui/                       gallery UI (HTML/CSS/JS)
├─ wallpapers/
│  ├─ _shared/ascii.js       ASCII render engine used by all wallpapers
│  ├─ _shared/scene.js       scene building blocks: sky, stars, mountains, trees, rain, snow, reflections …
│  ├─ _shared/livescape.js   live landscape (time, sun position, moon phase, weather)
│  ├─ _shared/photo.js       photo → animated ASCII art (effects: water, clouds, mist, …)
│  ├─ _vorlage/              template for your own wallpapers
│  └─ kirschbluete/, regennacht/, matrix/, …   built-in scenes and animations
├─ tools/devserver.py        dev server for the browser (?lang=en&theme=light for testing)
├─ tools/i18n/               translations: ui_strings.py, translations.py, build_ui.py, apply_i18n.py
└─ docs/                     documentation and images
```

## How the embedding works

Windows has no official API for animated wallpapers. AsciiLive uses the same approach as Wallpaper Engine and Lively: the undocumented message `0x052C` sent to the `Progman` window makes Explorer create a separate `WorkerW` window for the wallpaper.

| | Windows 10 / Windows 11 up to 23H2 | Windows 11 24H2 and later |
|---|---|---|
| Icons (`SHELLDLL_DefView`) live in | their own top-level `WorkerW` | `Progman` |
| AsciiLive attaches to | the next `WorkerW` behind it | `Progman`, directly **below** `SHELLDLL_DefView` |

This is detected automatically. If the desktop doesn't look right on a particular build, the mode can be switched in the settings (Classic / 24H2+ / 24H2+ Layered / Test window). When Explorer restarts, AsciiLive re-embeds itself after a few seconds. On exit, the normal Windows wallpaper is restored.

## Files and folders at runtime

| What | Where |
|---|---|
| Settings | `%APPDATA%\AsciiLive\settings.json` |
| Error log | `%APPDATA%\AsciiLive\error.log` |
| Custom wallpapers | `Documents\AsciiLive\wallpapers\` |
| WebView2 cache | `%LOCALAPPDATA%\AsciiLive\WebView2\` |

## Live wallpapers

| Wallpaper | Data source | Notes |
|---|---|---|
| Time-of-day landscape | PC clock | Sunrise/sunset from date + latitude/longitude (adjustable), real moon phase. "Time-lapse" shows a whole day in 2 minutes. |
| Live weather | [Open-Meteo](https://open-meteo.com) (free, no account or key) | Enter your location in the settings. Updates every 15 minutes; only the place name or coordinates are sent. Needs internet. |
| Seasons tree | PC date | Smooth transitions through the year; the season can also be fixed. |
| Music visualizer | System audio via WASAPI loopback ([NAudio](https://github.com/naudio/NAudio), MIT) | **Only what plays through your speakers is read** – no microphone. Capture only runs while the wallpaper is visible, and nothing is stored. Without sound, a demo plays. |

## Updates

AsciiLive checks for a new version at startup and every 6 hours. It does this with a single request to the GitHub API for the latest release of [samet04/AsciiLive](https://github.com/samet04/AsciiLive/releases), and no other data is sent. If a newer version exists, a small window appears with three choices:

- **Download** opens the `AsciiLive-win-x64.zip` of the new release in the browser.
- **Later** asks again on the next start.
- **Skip this version** stays quiet until an even newer version comes out.

The check can be turned off in the settings, and "Check now" (also in the tray menu) runs it by hand. To publish an update, raise `<Version>` in `src/AsciiLive/AsciiLive.csproj` and create a release with the matching tag (e.g. `v1.2.0`). The GitHub Action builds and attaches the ZIP.

## Mouse interaction

Wallpapers sit behind the desktop icons, so Windows never sends them mouse events. Like Wallpaper Engine and Lively, AsciiLive reads the cursor position about 30 times per second (`GetCursorPos`, no global hook) and passes it on – but only

- while a wallpaper with `"mouse": true` is running and not paused, and
- where the desktop itself is under the cursor (the window there belongs to `Progman`/`WorkerW`); over other windows, the wallpaper sees no mouse.

Clicks are detected from the left mouse button state and still reach the desktop icons normally. Without a mouse, the interactive wallpapers move on their own; in the gallery, they already react when you hover over the preview.

## Performance

- **WebGL renderer:** the whole character grid is drawn on the GPU with a single draw call (glyph atlas + shader). Compared to the earlier canvas renderer, the average frame time dropped from ~49 ms to ~1.5 ms. Without WebGL it falls back to Canvas 2D automatically (or force it with `?renderer=canvas`).
- **Caching:** mountains, trees and noise patterns are computed once and then only copied; clouds and mist are recomputed at most ~10 times per second.
- **Performance profile** (settings): Saver 15 FPS · Balanced 24 FPS (default) · Smooth 30 FPS · Maximum 60 FPS.
- **Gallery:** previews outside the visible area and in a minimized gallery are paused. Closing the gallery after setting things up is the most efficient – the app keeps running in the tray.
- Pauses in fullscreen, when the desktop is covered and (optionally) on battery.

## When does it pause?

Once per second, AsciiLive checks each monitor separately:

- **Fullscreen**: a window covers the whole monitor (game, video, presentation) → pause.
- **Covered**: visible windows of other programs together cover at least 96 % of the work area (e.g. one maximized window or several side by side) → pause.

Minimized windows, windows on other virtual desktops, transparent overlays (e.g. from games or graphics drivers) and the gallery itself don't count. Both checks can be turned off in the settings. As soon as the desktop is visible again, the wallpaper resumes.

## Translations

All texts live in three places:

| What | File |
|---|---|
| Gallery | `tools/i18n/ui_strings.py` → `python tools/i18n/build_ui.py` generates `ui/i18n.js` |
| Wallpaper names, descriptions, settings, categories | `tools/i18n/translations.py` → `python tools/i18n/apply_i18n.py` writes the `"i18n"` block into every `wallpaper.json` |
| Tray menu, dialogs, messages | `src/AsciiLive/Settings/Loc.cs` |

To add a language: add a column in all three files, run both scripts and add the code to `Loc.Supported` and `ALL`/`LANGS`. Wallpapers receive the language as `?lang=` and can read it from `AsciiLive.lang`.

## Ideas for the future

- Wallpaper playlist / automatic change over time
- Automatic location detection for live weather
- Installer (e.g. with Inno Setup or WiX)

## License

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) – see [LICENSE](LICENSE).

- **Attribution:** if you share or modify AsciiLive, credit the project and link to the license.
- **NonCommercial:** no commercial use, e.g. no selling.
- **ShareAlike:** modified versions must be released under the same license.

The built-in animations are original implementations of well-known effects (fire simulation, Game of Life, torus projection, plasma, etc.). Third-party libraries keep their own licenses: [NAudio](https://github.com/naudio/NAudio) (MIT) and [WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) (BSD-3-Clause).
