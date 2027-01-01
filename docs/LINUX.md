# AsciiLive for Linux

The Linux app shows the same 147 wallpapers and the same gallery as the Windows app. The code is in [`linux/`](../linux).

![AsciiLive on Ubuntu with GNOME, on KDE Plasma and on i3](linux.jpg)

[Install](#install) · [Which desktops work](#which-desktops-work) · [Sway, Hyprland, COSMIC and similar](#sway-hyprland-cosmic-and-similar) · [What is different](#what-is-different) · [Optional programs](#optional-programs) · [Files](#files) · [Build](#build) · [How it works](#how-it-works)

> [!NOTE]
> The Linux version is new and was tested in virtual sessions, not on many real machines. If something looks wrong, please open an issue with your distribution, desktop and whether you use X11 or Wayland.

## Install

**Ubuntu, Linux Mint, Debian, Pop!_OS, Zorin**

Download **`AsciiLive-linux-amd64.deb`** from the [latest release](https://github.com/samet04/AsciiLive/releases/latest), then open it or run:

```bash
sudo apt install ./AsciiLive-linux-amd64.deb
```

**Every other distribution**

Download **`AsciiLive-linux-x86_64.AppImage`**, make it executable and start it:

```bash
chmod +x AsciiLive-linux-x86_64.AppImage
./AsciiLive-linux-x86_64.AppImage
```

| Distribution | From | Package |
|---|---|---|
| Ubuntu, Kubuntu, Xubuntu | 22.04 | `.deb` |
| Linux Mint | 21 | `.deb` |
| Debian | 12 | `.deb` |
| Pop!_OS, Zorin OS | Pop 22.04, Zorin 17 | `.deb` |
| Fedora, Bazzite, Nobara | supported versions | AppImage |
| Arch, Manjaro, EndeavourOS, CachyOS | current | AppImage |
| openSUSE | Tumbleweed, Leap 15.6 | AppImage |

Tested on Ubuntu 24.04. The other versions follow from what the app needs and are not tested one by one. Not supported: ARM, 32-bit systems and distributions with musl such as Alpine. On NixOS, use `appimage-run`.

Both need a 64-bit PC (x86-64). On Ubuntu 24.04 and later, prefer the `.deb`: Ubuntu does not let an AppImage use the browser sandbox, so the AppImage runs without it there.

The gallery opens on the first start. Pick a wallpaper and click **Set as wallpaper**. AsciiLive keeps running when you close the gallery. To get back: the icon in the panel, a right-click on the wallpaper, or start AsciiLive again. *Start when I log in* is in the settings.

To quit, use the menu or run `asciilive --quit`. Your normal wallpaper is back right away.

## Which desktops work

| Desktop | | Desktop icons | Mouse effects | Pauses when covered |
|---|---|---|---|---|
| **GNOME, Ubuntu** (Wayland) | tested with 46 | stay visible and usable | yes, but not while the desktop icons extension is on (Ubuntu's default) | not for Wayland windows |
| **GNOME, Ubuntu** (X11) | tested with 46 | stay visible and usable | yes | yes |
| **KDE Plasma** (X11 and Wayland) | tested with Plasma 5.27, Plasma 6 should work | covered by the wallpaper | yes | yes on X11 |
| **Xfce** | tested | covered by the wallpaper | yes | yes |
| **i3, Openbox** | tested | – | yes | yes |
| **bspwm, awesome, dwm, qtile and other X11 window managers** | should work | – | yes | yes |
| **Cinnamon, MATE, LXQt** | should work | covered by the wallpaper | yes | yes on X11 |
| **Sway** | tested with 1.9, needs [two packages](#sway-hyprland-cosmic-and-similar) | – | yes | the compositor decides |
| **Hyprland, COSMIC, niri, river, labwc, Wayfire** | should work, needs [two packages](#sway-hyprland-cosmic-and-similar) | – | yes | the compositor decides |

*Covered* means: while a wallpaper runs, you see it instead of the icons. They are back as soon as you turn it off.

On Wayland, programs can't see the windows of other programs. AsciiLive therefore can't tell there whether a window covers the desktop. The frame limit and the pause on battery work everywhere, and you can pause by hand at any time.

In the GNOME overview (Super key) you see your normal wallpaper.

## Sway, Hyprland, COSMIC and similar

These desktops have no desktop windows, but layers. A small helper draws the wallpaper on the background layer. It needs WebKitGTK and gtk-layer-shell with their Python bindings:

```bash
# Arch, Manjaro, EndeavourOS
sudo pacman -S --needed python-gobject gtk-layer-shell webkit2gtk-4.1

# Fedora
sudo dnf install python3-gobject gtk-layer-shell webkit2gtk4.1

# Debian, Ubuntu
sudo apt install python3-gi gir1.2-gtklayershell-0.1 gir1.2-webkit2-4.1
```

Then start AsciiLive again. If another wallpaper program such as `swaybg`, `hyprpaper` or `swww` covers it, stop that program.

To start it with the session:

```
# ~/.config/sway/config
exec asciilive --hidden

# ~/.config/hypr/hyprland.conf
exec-once = asciilive --hidden
```

With the AppImage, use its full path instead of `asciilive`. If the wallpaper stays black on an NVIDIA card, start AsciiLive with `WEBKIT_DISABLE_DMABUF_RENDERER=1`.

## What is different

Almost everything from the [README](../README.md#features) works: tile editor, playlist, color themes, day and night, focus mode, mixing, weather, depth, pets, clips, photo and video import, community gallery, a wallpaper per monitor, connecting phone and PC, 13 languages.

- **Right-click the wallpaper** for the gallery, pause, the next wallpaper and focus mode. Useful on GNOME, which has no tray icons.
- **Not available:** lock screen picture, screen saver, automatic location. For the weather, enter your place.
- **Shortcuts** work on X11 only. The defaults differ, because `Ctrl+Alt+Arrow` switches workspaces on many desktops: `Ctrl+Alt+Page Down` / `Page Up` for next and previous, `Ctrl+Alt+P` pause, `Ctrl+Alt+G` gallery, `Ctrl+Alt+M` pomodoro. On Wayland, use the system settings and `asciilive` to open the gallery.
- **One image across all monitors** is not available on Sway, Hyprland and similar.
- **Updates:** AsciiLive tells you about a new version and opens the download page. It does not install it by itself.

## Optional programs

AsciiLive runs without them, but uses them if they are there:

| Program | For |
|---|---|
| `parec` (package `pulseaudio-utils`) or `pw-record` (PipeWire) | the music visualizer reacts to what is playing. It records the output, never the microphone |
| `busctl` (part of systemd) | the *Now playing* tile |
| `ffmpeg` | imports formats such as AVI or WMV and shrinks large videos, which saves a lot of power |

## Files

| What | Where |
|---|---|
| Settings, logs | `~/.config/AsciiLive/` |
| Your own wallpapers | `Documents/AsciiLive/wallpapers/` |
| Community wallpapers | `Documents/AsciiLive/community/` |
| Saved clips | `Videos/AsciiLive/` |

Uninstall with `sudo apt remove asciilive`, or delete the AppImage. The files above stay until you delete them. To remove the settings, logs, browser cache and the autostart entry as well:

```bash
rm -r ~/.config/AsciiLive
rm -f ~/.config/autostart/asciilive.desktop
```

Something doesn't work? **Settings → Help with problems → Create support file** collects everything needed for an [issue](https://github.com/samet04/AsciiLive/issues/new?template=bug.yml), without personal data. If the app doesn't start, run `asciilive --support`.

## Build

Requires Node.js 20 or later.

```bash
cd linux
npm ci
npm start         # run from the source
npm test
npm run dist      # AppImage and deb in linux/dist
```

| Variable | |
|---|---|
| `ASCIILIVE_MODE=window` | shows the wallpaper in a normal window |
| `ASCIILIVE_MODE=x11` or `layer` | chooses the technique yourself |
| `ASCIILIVE_DEBUG=1` | writes the log to the terminal too |
| `ASCIILIVE_PYTHON` | another Python for the helper |

## How it works

The app uses [Electron](https://www.electronjs.org/), so the wallpapers are drawn by the same engine as on Windows. There is no second copy of the gallery or the wallpapers: the build takes them from `ui/` and `wallpapers/`.

| File | |
|---|---|
| `src/main.js` | start options, single instance |
| `src/app.js` | monitors, playlist, focus mode, weather, menu, messages from the gallery |
| `src/hosts.js` | one wallpaper per monitor, as a window or as a layer |
| `src/desktop.js` | X11: marks the window as part of the desktop, finds out where it is covered |
| `src/layer.py` | the helper for Sway, Hyprland and similar |
| `src/server.js` | serves the files, locks the network, strict rules for wallpapers from others |
| `src/sensors.js` | system values, music, now playing |
| `src/preload.js` | the bridge between page and app |

A window of the type `_NET_WM_WINDOW_TYPE_DESKTOP` stays below all others on every X11 desktop. GNOME and KDE honor it on Wayland too, through XWayland. Window managers that don't know this type get a window they don't manage, at the very bottom.
