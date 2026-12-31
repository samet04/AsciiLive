# Native Rust wallpaper engine — design

Date: 2026-12-31 · Status: approved approach (user picked A, "as efficient as possible", advanced-user toggle)

## Intent and why

The AsciiLive Rust rewrite currently runs wallpapers as JS on V8 (upstream preview). The user wants a
fully native rendering path — no V8/JS behind a wallpaper — as efficiently as possible, with the
video→ASCII feature working, and an advanced-user toggle to choose the engine.

## Goals

- Native Rust wallpaper path coexisting with the V8 scene path (`View` gains a Rust variant).
- Efficiency: CPU computes only the character/color grid per cell; GPU draws all glyphs from one
  atlas texture via instanced quads — one draw call per frame, no per-frame CPU frame buffer.
- Video→ASCII works end-to-end: decode via Windows Media Foundation, luminance→glyph ramp, loop.
- Settings toggle `nativeEngine`: `auto` (default) | `on` | `off`.
- Headless CLI `--native <id> [--video PATH]` with the same stats/PNG flags as `--render`.

## Non-goals

- Porting all 128 wallpapers (incremental, after the path proves itself).
- Compositor layering (glow/weather/clock) over native frames — later, once frames exist as textures.
- Linux/Android. Gallery UI button for video import (settings + CLI first).

## Constraints

- No new heavy dependencies: `skrifa` + `swash` already in the crate (glyph rasterization);
  `windows` crate extended with Media Foundation features; no ffmpeg.
- Reuse `engine/egl.rs` + `engine/gl.rs` (GLES3 via ANGLE). `gl.rs` already exposes instancing,
  VAOs, buffer and texture upload — no plumbing gaps found.
- Windows only; per-monitor host windows unchanged.

## Approaches

- **A (chosen): CPU simulation + glyph atlas + GPU instanced quads.** Cheapest CPU work per frame,
  single draw call, compositor-ready textures, reuses proven EGL/GL plumbing.
- **B: GPU-only shaders.** Best for particle/plasma effects, but glyph-centric wallpapers still need
  a glyph texture; shader plumbing buys nothing for the first port.
- **C: feed pre-rasterized frames into the existing Scene/compositor channel API.** Most
  integration-ready but couples native code to V8-era messages and adds indirection; the compositor
  can adopt native textures later without blocking this.

## Decisions (builder calls)

- Present via EGL window surface on the host hwnd; atlas texture + instanced quads
  (`VertexAttribDivisor(1)`), premultiplied-alpha blend, per-frame clear.
- Glyph atlas rasterized once per cell size from system font files (Consolas, falling back to
  MS Gothic for katakana); cached; missing glyphs render as a box.
- Video→ASCII: `IMFSourceReader`, sample at the wallpaper's frame rate; luminance→glyph index;
  frame color tints glyphs; loops at EOF; source path from settings value or `--video`.
- `nativeEngine` toggle: `auto` uses the native implementation when one exists for the id, else V8;
  `rust/<id>` ids always take the native path.
- Tests: seeded simulation determinism, atlas dimensions/content, luminance→glyph mapping, CLI smoke.

## What the builder decides

Charset per wallpaper, MF attribute details, and the order of desktop `View::Rust` wiring
(headless verification first).