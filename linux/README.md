# AsciiLive for COSMIC Wayland

This experimental Linux host runs 71 original [AsciiLive](https://github.com/samet04/AsciiLive) scenes from the parent repository. It adds a native GTK 4 gallery and a click-through background surface. WebKitGTK runs the original JavaScript locally. No browser extension, local server, admin privileges at runtime, or changes to the compositor are required.

## Run

Use a Wayland session with layer shell and a systemd user manager. On Pop!_OS 26.04 the dependencies are available as distribution packages.

```sh
sudo apt install python3-gi python3-cairo python3-gi-cairo gir1.2-gtk-4.0 gir1.2-gtk4layershell-1.0 libgtk4-layer-shell0 gir1.2-webkit-6.0
./linux/asciilive
```

Choose a scene and click **Apply wallpaper**. The wallpaper continues when the gallery closes. Use **Stop wallpaper** or run `./linux/asciilive --stop` to return to the underlying desktop. Startup at login is unchanged. Avoid running other animated backgrounds simultaneously.

To try a single scene in the foreground, run `./linux/asciilive --play koi --fps 12` and press Ctrl+C to stop. Use `--ambient` to avoid cursor tracking, or `--on-battery` to allow animation on battery power.

## Implementation and limits

- On systems with an accessible Intel render node at 0000:00:02.0 the launcher requests Mesa acceleration and WebGL at 30 FPS by default. Other systems use a software fallback at 15 FPS without the expensive CSS glow. To force this path, close the gallery and run `ASCIILIVE_RENDERER=software ./linux/asciilive`. The gallery pauses its preview when inactive. WebKit uses ephemeral storage. The host loads the upstream scripts in their original order and supplies the local JSON defaults in memory. It overrides FPS and restricts the page's network access with a content security policy.
- Only the first monitor and first advertised output are targeted. The optional cursor-only Wayland session uses ext-image-copy-capture-v1 position events. It requests no screen frames, clicks, or keystrokes. Mouse reaction depends on the individual wallpaper. Koi Pond follows motion. Click-only interactions remain unavailable behind the desktop. On unsupported compositors the animation continues without tracking.
- The catalog omits the additional WebGL-only collections, interactive games, and several scenes requiring additional host integrations. No audio capture, video import, Windows widgets, or online weather services are provided.
- The managed wallpaper runs as `asciilive-wallpaper.service` with limits of 768 MiB RAM and 32 MiB swap. Software rendering can use significant CPU. Close the preview and reduce FPS if needed. The gallery and direct foreground runs are outside this service.
- An optional local launcher can pass space-separated systemd user unit names in `ASCIILIVE_ALTERNATIVES` and a trusted executable path in `ASCIILIVE_RESTORE` to resume a previous wallpaper on stop. The helper receives the previously active unit name as its sole argument.

## Checks

Run `./linux/asciilive --test` for the catalog or `./linux/asciilive --test --desktop koi torii` for a temporary full-size check. The test advances the scene simulation to exercise covered windows. Each test samples the scene's own canvas twice, checks contrast and JavaScript errors, and injects a pointer message. A changing image shows that animation runs. It does not prove every scene reacts to motion.

On a 1920 × 1080 Intel HD 630 COSMIC Wayland laptop, all 71 scenes produced nonblank previews. Separate timed samples of the original scene update loop measured 29.8–30 FPS for Cave, Fireplace, Magnetic Field and Koi Pond at a 30 FPS target. These are engine timings, not display presentation measurements. The accelerated Cave renderer used about 358–364 MiB after warmup during a two-minute test. The discrete GPU was not needed. Resource use varies by machine and wallpaper. Longer runs, suspend and multiple monitors still need testing.

## Attribution

Original AsciiLive project and wallpapers © 2026 AsciiLive contributors, [source](https://github.com/samet04/AsciiLive). This fork adds the Linux gallery, renderer host, cursor bridge, launcher and tests. The wallpaper source files are unchanged. The adaptation is distributed under the same [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) terms. See [LICENSE](../LICENSE) for details. This fork is independent of the upstream project.
