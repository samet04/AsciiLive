# Guide

Everything AsciiLive can do, in detail. For a quick overview, see the [README](../README.md).

[Wallpapers](#wallpapers) · [My desktop](#my-desktop) · [Playlist](#playlist) · [Shortcuts](#keyboard-shortcuts) · [Lock screen](#lock-screen) · [Mouse](#mouse-interaction) · [Live data](#live-data) · [Performance](#performance) · [Updates](#updates) · [Files](#files-and-folders)

## Wallpapers

| Category | Scenes |
|---|---|
| **Landscapes** | Northern lights · Mountain lake at sunrise · Desert at night · Lighthouse on the coast · Rice terraces in the rain · Volcano at night · Jungle waterfall · Ocean at night · Caravan at sunset · Pirate ship in a storm |
| **Cozy** | Rainy window · Cabin in a snowstorm · Campfire under the stars · Candle · Fireplace · Aquarium |
| **Japan** | Cherry blossom & Fuji · Torii in the water · Bamboo forest in the wind · Koi pond · Neon alley in the rain |
| **City & sci-fi** | Rainy night · Cyberpunk skyline · Night train · Ringed planet · Black hole · Synthwave · Space station |
| **Nature** | Firefly meadow · Underwater · Autumn forest in the mist · Thunderstorm over the prairie · Constellations |
| **Live & interactive** | My desktop · Time-of-day landscape · Live weather · Tree of seasons · Music visualizer · Clock |
| **Mouse-interactive** | Pond at night · Firefly swarm · Magnetic field · Cave with a flashlight · Fireworks · Cat · Gravity |
| **Animations** | Digital rain · Hyperspace · Torus · Game of Life · Plasma · Your text |

Every wallpaper has its own settings for things like colors, speed, character size and glow. Changes apply live on the desktop. You can also import a photo and turn it into an animated ASCII wallpaper, or [write your own](CUSTOM-WALLPAPERS.md).

AsciiLive keeps running in the system tray. Left-click the icon to open the gallery, right-click for the menu: pause, change the wallpaper per monitor, check for updates, exit.

## My desktop

A wallpaper you design yourself. Select it in the gallery and click **Design in the editor**: add tiles, drag them into place, resize them at the corner and pick a style for each one. **Save & apply** puts the result on the desktop.

| Tile | Options |
|---|---|
| **Clock** | digital (blocks, 7-segment, modern, bold, monospace, serif) or analog (classic, minimal, all numbers) · 12/24 h · seconds · blinking colon |
| **Date** | five formats · normal, spaced, uppercase or large |
| **Calendar** | month view with today marked · week starts Monday or Sunday |
| **Weather** | any location via [Open-Meteo](https://open-meteo.com) · °C/°F · icon · 3-day forecast |
| **Countdown** | to any date and time · days or days:h:m:s |
| **Progress** | day, week, month and year as bars |
| **System monitor** | CPU, memory, system drive and battery |
| **Music spectrum** | reacts to system audio · bars, line or dots |
| **Text** | your own text, several lines, small or large |

Every tile also has a size, colors and an optional frame (panel, line, rounded, double, ASCII). Backgrounds: starry sky, gradient, dot grid, rain, waves, digital rain or empty.

**Character set.** By default everything is drawn with plain ASCII (`# + . - = | o`). Switch the background option *Character set* to **Unicode** for solid blocks (`█ ░`), box-drawing frames (`┌─┐ ╭─╮ ╔═╗`), dots, the degree sign and katakana in the digital rain. Dates and weather words use the letters of your language either way.

The preview in the editor is true to scale for the selected monitor. System data and audio are only collected while a system monitor or spectrum tile is actually on the desktop.

## Playlist

Select a wallpaper and click **Add to playlist** below the apply button. The **Playlist** entry in the sidebar shows all entries; drag them to change the order.

| Option | |
|---|---|
| **Playlist on** | starts with the current entry right away |
| **Change** | at every start of AsciiLive · every 5, 15 or 30 minutes · hourly · every 3 or 12 hours · daily |
| **Shuffle** | random order, never the same wallpaper twice in a row |
| **Different per monitor** | with several screens, each monitor shows a different entry |

Choosing a wallpaper by hand keeps it for a full interval before the playlist continues. The playlist doesn't switch while AsciiLive is paused.

## Keyboard shortcuts

They work anywhere in Windows, even when the gallery is closed.

| Action | Default |
|---|---|
| Next wallpaper | <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>→</kbd> |
| Previous wallpaper | <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>←</kbd> |
| Pause / resume | <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>P</kbd> |
| Open gallery | <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>G</kbd> |
| Set lock screen | not assigned |

Next and previous step through the playlist when it has at least two entries, otherwise through the whole library. To change a shortcut, click it in **Settings → Keyboard shortcuts** and press a new combination with Ctrl, Alt, Shift or Win. If another program already uses it, it is marked as *in use*.

## Lock screen

**Settings → Lock screen → Set now** takes a still image of the wallpaper on your main monitor at full resolution and sets it as the Windows lock screen. With **Automatically on every change**, this happens a few seconds after every wallpaper change, including changes by the playlist. It is also available in the tray menu and as a shortcut.

Windows uses this as the *Picture* lock screen, which switches Windows Spotlight off. Only the latest image is kept, in `%APPDATA%\AsciiLive\lockscreen`.

## Mouse interaction

Wallpapers sit behind the desktop icons, so Windows never sends them mouse events. AsciiLive reads the cursor position about 30 times per second (`GetCursorPos`, no global hook) and passes it on, but only

- while a wallpaper with `"mouse": true` is running and not paused, and
- where the desktop itself is under the cursor. Over other windows, the wallpaper sees no mouse.

Clicks still reach the desktop icons normally. Without a mouse, the interactive wallpapers move on their own; in the gallery, they react as soon as you hover over the preview.

## Live data

| Wallpaper | Source | Notes |
|---|---|---|
| Time-of-day landscape | PC clock | Sunrise and sunset from date and latitude/longitude (adjustable), real moon phase. "Time-lapse" shows a whole day in 2 minutes. |
| Live weather | [Open-Meteo](https://open-meteo.com), no account or key | Enter your location in the settings. Updates every 15 minutes; only the place name or coordinates are sent. Needs internet. |
| Tree of seasons | PC date | Smooth transitions through the year; the season can also be fixed. |
| Music visualizer | System audio via WASAPI loopback ([NAudio](https://github.com/naudio/NAudio)) | Reads only what plays through your speakers, never the microphone. Runs only while the wallpaper is visible; nothing is stored. |
| Clock | PC clock | Large time with date in the app language, 12/24-hour format. |

## Performance

- **GPU renderer.** The whole character grid is drawn in a single WebGL draw call (glyph atlas + shader). Average frame time dropped from about 49 ms with Canvas 2D to about 1.5 ms. Without WebGL, AsciiLive falls back to Canvas 2D.
- **Caching.** Mountains, trees and noise patterns are computed once, clouds and mist at most about 10 times per second.
- **Profiles.** Saver 15 FPS · Balanced 24 FPS (default) · Smooth 30 FPS · Maximum 60 FPS.
- **Gallery.** Previews are still images and only play while you hover over them. Closing the gallery after setting things up is the most efficient.
- **Live usage.** *Settings → Performance* shows the CPU and memory of AsciiLive and all its WebView2 processes with a one-minute CPU graph. It is only measured while the settings are open.

### When does it pause?

Once per second, AsciiLive checks each monitor separately:

- **Fullscreen:** a window covers the whole monitor (game, video, presentation).
- **Covered:** visible windows of other programs together cover at least 96 % of the work area.
- **Battery** (optional): the laptop runs without a power supply.

Minimized windows, windows on other virtual desktops, transparent overlays and the gallery itself don't count. As soon as the desktop is visible again, the wallpaper resumes.

## Updates

AsciiLive checks for a new version at startup and every 6 hours, with a single request to the GitHub API for the [latest release](https://github.com/samet04/AsciiLive/releases). No other data is sent. If there is one, a small window offers **Download**, **Later** and **Skip this version**. You can turn the check off in the settings or run it by hand with **Check now**.

## Screen saver, clips, pets

- **Settings → Screen saver** makes any wallpaper your Windows screen saver.
- **Save clip** below the apply button saves the wallpaper as MP4 or GIF in `Videos\AsciiLive`. The ascii//live logo is part of every clip.
- **Settings → Pet** puts a cat or goldfish on your main monitor.
- **Across all** at the top of the gallery shows one image across all monitors.

## Something doesn't work?

**Settings → Help with problems → Create support file** puts `AsciiLive-Support.txt` on your desktop. It holds your version of Windows or Linux, graphics card, monitors, settings and the app's logs. Attach it to an [issue](https://github.com/samet04/AsciiLive/issues/new?template=bug.yml).

- Your location, weather place, notes, own texts, media titles and user name are left out, and the names of your own wallpapers are replaced by a code. It is a plain text file, so you can check it before you send it. Nothing is ever sent automatically.
- **Debug log** in the same place records in detail what the app does. Turn it on, repeat what goes wrong, then create the support file. Turn it off again afterwards.
- If the gallery doesn't open, use **Create support file** in the menu of the tray icon. If the app doesn't start at all, run `AsciiLive.exe --support` on Windows or `asciilive --support` on Linux.

## Uninstalling on Windows

Uninstall AsciiLive in the Windows settings under **Apps**. The app, its shortcuts, the browser cache and the logs are removed. Your settings and your own wallpapers stay for a later installation. To get rid of them too, turn on *Also delete settings and custom wallpapers*; your own wallpapers then go to the Recycle Bin. Clips in `Videos\AsciiLive` are never deleted.

## Files and folders

| What | Where |
|---|---|
| Settings | `%APPDATA%\AsciiLive\settings.json` |
| Logs | `%APPDATA%\AsciiLive\logs\` |
| Your own wallpapers | `Documents\AsciiLive\wallpapers\` |
| WebView2 cache | `%LOCALAPPDATA%\AsciiLive\WebView2\` |
