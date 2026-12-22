<div align="center">

[![ascii//live – live wallpapers for Windows, made entirely of characters](docs/title.jpg)](https://samet04.github.io/AsciiLive/)

[**Download**](https://github.com/samet04/AsciiLive/releases/latest) &nbsp;·&nbsp;
[**Live demo**](https://samet04.github.io/AsciiLive/) &nbsp;·&nbsp;
[Video](https://samet04.github.io/AsciiLive/#video) &nbsp;·&nbsp;
[Guide](docs/GUIDE.md) &nbsp;·&nbsp;
[Development](docs/DEVELOPMENT.md)

[![Release](https://img.shields.io/github/v/release/samet04/AsciiLive?style=flat-square&label=release&labelColor=1a1a1c&color=3f3f46)](https://github.com/samet04/AsciiLive/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/samet04/AsciiLive/total?style=flat-square&label=downloads&labelColor=1a1a1c&color=3f3f46)](https://github.com/samet04/AsciiLive/releases)
[![Windows 10 and 11](https://img.shields.io/badge/windows-10%20%7C%2011-3f3f46?style=flat-square&labelColor=1a1a1c)](#install)
[![License](https://img.shields.io/badge/license-CC%20BY--NC--SA%204.0-3f3f46?style=flat-square&labelColor=1a1a1c)](LICENSE)

</div>

<br>

AsciiLive puts animated scenes behind your desktop icons: landscapes, cozy rooms, rain, space. Every one of them is drawn with nothing but text characters. It is free, needs no account and pauses by itself when you play or work in fullscreen.

## Install

1. Download [**AsciiLive-Setup-win-x64.exe**](https://github.com/samet04/AsciiLive/releases/latest/download/AsciiLive-Setup-win-x64.exe) and run it. No admin rights needed.
2. Pick a wallpaper in the gallery and click **Set as wallpaper**.

Prefer portable? Unzip [AsciiLive-win-x64.zip](https://github.com/samet04/AsciiLive/releases/latest/download/AsciiLive-win-x64.zip) anywhere and run `AsciiLive.exe`.

<sub>For Windows 10 and 11, 64-bit. Uses the Microsoft Edge WebView2 Runtime, which Windows 11 and up-to-date Windows 10 already include. The installer isn't signed, so Windows may ask first: <i>More info → Run anyway</i>.</sub>

## Wallpapers

52 scenes in eight categories. [Try them in your browser](https://samet04.github.io/AsciiLive/#wallpapers) or see the [full list](docs/GUIDE.md#wallpapers).

![Overview of the wallpapers](docs/wallpapers.jpg)

## Features

| | |
|---|---|
| **[Tile editor](docs/GUIDE.md#my-desktop)** | Build your own wallpaper from a clock, calendar, weather, countdown, system monitor and more. |
| **[Playlist](docs/GUIDE.md#playlist)** | Changes the wallpaper on a schedule, in order or shuffled. |
| **[Mouse interaction](docs/GUIDE.md#mouse-interaction)** | Ripples, fireflies that follow the pointer, fireworks on click. Your icons stay clickable. |
| **[Live data](docs/GUIDE.md#live-data)** | Scenes that follow the time of day, the weather, the seasons or your music. |
| **Multiple monitors** | A different wallpaper on every screen. |
| **[Shortcuts](docs/GUIDE.md#keyboard-shortcuts)** | Next, previous, pause and gallery from anywhere in Windows. |
| **[Lock screen](docs/GUIDE.md#lock-screen)** | A still image of your current wallpaper. |
| **[Light on resources](docs/GUIDE.md#performance)** | Drawn on the GPU, paused when covered, with an FPS limit. |
| **Your own** | Import a photo, or [write a wallpaper](docs/CUSTOM-WALLPAPERS.md) in HTML and JavaScript. |

Available in English, German, Turkish, Spanish and French, in light and dark.

![The gallery in dark and light mode](docs/gallery.jpg)

## Build

```powershell
git clone https://github.com/samet04/AsciiLive.git
cd AsciiLive
dotnet run --project src/AsciiLive
```

Requires the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0). Everything else is in [Development](docs/DEVELOPMENT.md): the installer, the project structure and how the desktop embedding works.

## Contributing

Ideas, bug reports and new wallpapers are welcome as an [issue](https://github.com/samet04/AsciiLive/issues) or pull request.

Planned next: automatic location for the live weather, and sharing wallpapers and tile layouts as a file.

## License

[CC BY-NC-SA 4.0](LICENSE). You may share and modify AsciiLive with credit and under the same license, but not commercially. [NAudio](https://github.com/naudio/NAudio) (MIT) and [WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) (BSD-3-Clause) keep their own licenses.
