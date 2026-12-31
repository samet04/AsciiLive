# Native Wallpaper Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fully native Rust wallpaper rendering path (no V8/JS) with video→ASCII as its first wallpaper, an advanced-user engine toggle, and headless CLI verification.

**Architecture:** Native wallpapers are Rust structs producing a character/color grid per frame; a shared GL renderer draws all glyphs from one cached atlas texture via instanced quads (single draw call) over an EGL surface on the host window (or a pbuffer headless). The app's `View` enum gains a `Rust` variant selected by a `nativeEngine` settings toggle; video decoding uses Windows Media Foundation behind the `windows` crate.

**Tech Stack:** Rust (edition 2024), existing `engine/egl.rs` + `engine/gl.rs` (GLES3/ANGLE), `skrifa`+`swash` (glyph rasterization), `windows` crate + Media Foundation features (video decode), `tiny-skia` untouched.

**Spec:** `docs/superpowers/specs/2026-12-31-native-wallpaper-engine-design.md`

## Global Constraints

- No new heavy dependencies: `skrifa`, `swash` already in `native/Cargo.toml`; extend `windows` crate features only (`Win32_Media_MediaFoundation`, `Win32_Media_MediaEngine`); no ffmpeg.
- Windows only; per-monitor host windows and the `View { Native, Web }` message style unchanged — the new variant speaks the same `Msg` language.
- Efficiency: CPU fills only the grid; one instanced draw call per frame; no per-frame CPU frame buffer; decoder streams with a bounded queue (no full-clip decode).
- Default settings: `nativeEngine: "auto"`, `performance` untouched (24 fps cap still applies to native frames).
- Commit as `Tino Kortelainen <tino.kortelainen@gmail.com>`; conventional-commit subjects.

## Review Focus

- Unsupported/missing video file → clear error message, app keeps running (test: decode error path returns Err with message; CLI prints FEHLER line).
- Video EOF → seamless loop, no black frame (test: sampler wraps frame index modulo frame count).
- Font without a needed glyph (katakana on a Latin-only font) → box glyph, never panic (test: atlas maps missing char to box index).
- Resize/DPR: grid dimensions derive from window size × dpi; stale grid after WM_SIZE → no out-of-bounds draw (test: grid resize reallocates; renderer clamps instance count).
- `nativeEngine: "off"` or unknown mode → V8 path unchanged; `rust/<id>` always native (test: routing function).
- Paused/covered → native frames stop consuming CPU (test: sampler tick with paused flag yields no grid advance).

---

### Task 1: Grid types and luminance→glyph ramp

**Files:**
- Create: `native/src/engine/native/mod.rs`
- Modify: `native/src/engine/mod.rs` (add `pub mod native;`)
- Test: inline `#[cfg(test)]` in `native/src/engine/native/mod.rs`

**Interfaces:**
- Consumes: nothing.
- Produces: `pub struct Grid { pub cols: u32, pub rows: u32, pub chars: Vec<u16>, pub rgba: Vec<u32> }` with `Grid::new(cols, rows)`, `Grid::resize(cols, rows)`; `pub fn glyph_for_luminance(l: u8) -> u16` (dark→dense ramp, returns a charset index); `pub const GLYPH_RAMP: &str` (the ordered character set used by index).

- [ ] **Step 1: Write the failing test** — in `mod.rs` tests: `Grid::new(4, 3)` has `chars.len() == 12` and `rgba.len() == 12`; `resize` reallocates and zeroes; `glyph_for_luminance(0)` != `glyph_for_luminance(255)`; ramp length matches `GLYPH_RAMP.chars().count()` and is monotonic in luminance buckets.
- [ ] **Step 2: Run to verify fail** — `cargo test --release -p` … actually: `cd native; cargo test native::` Expected: compile fail (module missing).
- [ ] **Step 3: Implement** types + ramp per signatures above; ramp = dark-to-light ASCII order (e.g. `" .:-=+*#%@"`-style, exact chars chosen by implementer, length = ramp length).
- [ ] **Step 4: Run to verify pass** — `cd native; cargo test native::` PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(engine): native wallpaper grid and glyph ramp"`.

### Task 2: Video sampler (timing + loop, pure)

**Files:**
- Create: `native/src/engine/native/video.rs`
- Modify: `native/src/engine/native/mod.rs` (`pub mod video;`)
- Test: inline tests in `video.rs`

**Interfaces:**
- Consumes: `Grid`, `glyph_for_luminance` (Task 1).
- Produces: `pub struct Frame { pub rgb: Vec<u8>, pub w: u32, pub h: u32 }`; `pub struct Sampler { pub frames: usize, pub pos: usize }` with `Sampler::new(n_frames)`, `Sampler::next() -> usize` (advances with loop wrap), `pub fn frame_to_grid(f: &Frame, grid: &mut Grid, cell: u32)` (downsamples `f` into `grid` chars via ramp + rgba tint); `pub fn paused_tick(s: &mut Sampler) -> bool` semantics: when paused, `next()` does not advance.

- [ ] **Step 1: Write the failing test** — synthetic `Frame` (checkerboard luminance): `frame_to_grid` fills `grid.chars` with ramp indices (dark cell → darker ramp index than bright cell); `Sampler::new(3).next()` sequence is 0,1,2,0 (wrap); paused flag stops advancement.
- [ ] **Step 2: Run to verify fail** — `cd native; cargo test video::` compile fail.
- [ ] **Step 3: Implement** per signatures; downsampling averages each cell block; luminance = `(r*299+g*587+b*114)/1000`; tint = frame pixel color scaled.
- [ ] **Step 4: Run to verify pass** — `cd native; cargo test video::` PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(engine): video frame sampler with loop and pause"`.

### Task 3: Glyph atlas rasterization (pure bitmap, no GL)

**Files:**
- Create: `native/src/engine/native/atlas.rs`
- Modify: `native/src/engine/native/mod.rs` (`pub mod atlas;`)
- Test: inline tests in `atlas.rs`

**Interfaces:**
- Consumes: `GLYPH_RAMP` + charset extension (Task 1); `swash`/`skrifa` for rasterization.
- Produces: `pub struct Atlas { pub cell: u32, pub w: u32, pub h: u32, pub rgba: Vec<u8>, pub index: std::collections::HashMap<u32, u16> }` with `Atlas::build(cell: u32, chars: &[char], font_paths: &[&str]) -> Atlas`; box glyph for missing chars at a fixed index.

- [ ] **Step 1: Write the failing test** — `Atlas::build(8, &['A','B','あ'], &[<test font or system chain>])`: `w*h == cell*cell*chars.len()` layout row; glyph bitmap for 'A' has some non-zero alpha; a char absent from the font maps to the box index and its bitmap is a box outline (non-zero border pixels).
- [ ] **Step 2: Run to verify fail** — `cd native; cargo test atlas::` compile fail.
- [ ] **Step 3: Implement** — load first existing font from `font_paths` (default chain: `C:/Windows/Fonts/consola.ttf`, `C:/Windows/Fonts/msgothic.ttc`); rasterize each char centered in its cell via skrifa+swash; single-row atlas texture layout.
- [ ] **Step 4: Run to verify pass** — `cd native; cargo test atlas::` PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(engine): glyph atlas rasterization with box fallback"`.

### Task 4: Instance buffer layout + GL renderer

**Files:**
- Create: `native/src/engine/native/render.rs`
- Modify: `native/src/engine/native/mod.rs` (`pub mod render;`)
- Test: inline tests in `render.rs`

**Interfaces:**
- Consumes: `Grid` (1), `Atlas` (3), `engine::egl::egl()`, `engine::gl::Gl`.
- Produces: `pub fn instance_data(grid: &Grid, atlas: &Atlas) -> Vec<u32>` (per cell: atlas index + packed color, packed for a single interleaved instance buffer); `pub struct Renderer { ... }` with `Renderer::new(gl: &Gl, atlas: &Atlas, windowed: Option<isize>) -> Result<Renderer, String>`, `Renderer::resize(w: u32, h: u32, cell: u32)`, `Renderer::draw(grid: &Grid)`, `Renderer::shot() -> (u32, u32, Vec<u8>)` (readback for `--png`).

- [ ] **Step 1: Write the failing test** — `instance_data` length == `cols*rows` and per-cell packing round-trips (index + rgba unpack equals input); zero grid → empty vec.
- [ ] **Step 2: Run to verify fail** — `cd native; cargo test render::` compile fail.
- [ ] **Step 3: Implement** — static quad vertex buffer per grid size (built on `resize`); per-frame `BufferSubData` of instance data; shader: vertex = quad corner × cell size + instance offset, uv from atlas index; fragment samples atlas × instance color; premultiplied blend; `Viewport`+clear per frame; windowed = EGL window surface on hwnd, headless = pbuffer.
- [ ] **Step 4: Run to verify pass** — `cd native; cargo test render::` PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(engine): instanced glyph renderer over EGL"`.

### Task 5: Media Foundation video decode

**Files:**
- Modify: `native/Cargo.toml` (windows features: `Win32_Media_MediaFoundation`, `Win32_Media_MediaEngine`)
- Create: `native/src/engine/native/mf.rs`
- Modify: `native/src/engine/native/mod.rs` (`pub mod mf;`)
- Test: inline test in `mf.rs` (error path only; decode verified by Task 6 CLI smoke)

**Interfaces:**
- Consumes: `Frame` (Task 2).
- Produces: `pub fn decode_stream(path: &str, cell: u32, cols: u32, rows: u32, fps: f64) -> Result<std::sync::mpsc::Receiver<Frame>, String>` (background thread streams decoded frames, bounded queue of 4, downscales to grid resolution during decode, loops handled by consumer sampler).

- [ ] **Step 1: Write the failing test** — `decode_stream("nonexistent.mp4", …)` returns `Err` containing a message (not panic); `decode_stream` on a tiny generated GIF-as-video is skipped (mp4 only) — test asserts Err for missing file only.
- [ ] **Step 2: Run to verify fail** — `cd native; cargo test mf::` compile fail.
- [ ] **Step 3: Implement** — `MFCreateSourceReaderFromURL` (file URI), set output media type RGB32, `ReadSample` loop in a thread, scale via `IMFVideoProcessor`? No — keep simple: request RGB32 at native size, downscale into cell grid here (cheaper channel), push `Frame` into bounded queue; on EOF send a sentinel the consumer treats as loop (sampler wraps).
- [ ] **Step 4: Run to verify pass** — `cd native; cargo test mf::` PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(engine): Media Foundation frame stream for video wallpapers"`.

### Task 6: Native wallpaper host + CLI `--native`

**Files:**
- Create: `native/src/engine/native/wallpaper.rs` (the video→ASCII wallpaper struct wiring sampler+mf+renderer)
- Modify: `native/src/engine/native/mod.rs` (`pub mod wallpaper; pub fn run_native(id: &str, opts) -> …`)
- Modify: `native/src/main.rs` (add `--native <id> [--video PATH]` branch next to `--render`)
- Test: CLI smoke (verification step)

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: `pub struct VideoAscii { … }` implementing `pub trait Native: Send { fn id(&self) -> &str; fn resize(&mut self, w: u32, h: u32, dpr: f64); fn tick(&mut self, dt: f64, paused: bool); fn grid(&self) -> &Grid; }` and `pub fn spawn(id: &str, video: Option<&str>, window: Option<isize>, size: (i32, i32)) -> Result<Box<dyn Native>, String>`. The caller (CLI or app) owns the `Renderer` and draws from `grid()`.

- [x] **Step 1: Write the failing test** — in `wallpaper.rs` tests: `spawn("video", None, None, (960, 540))` returns `Err` whose message names the missing video source; `spawn("nope", Some("x.mp4"), None, (960, 540))` returns `Err` naming the unknown id.
- [x] **Step 2: Implement** `VideoAscii` (sampler + mf stream + renderer; tick advances sampler, grid from frames); `spawn` registry (`"video"` → VideoAscii); `main.rs` branch mirrors `--render`: init engine, spawn with pbuffer, run `--seconds`, print stats (fps, ms/frame), `--png` via `shot()`.
- [x] **Step 3: Verify** — generate a tiny test mp4 (Media Foundation can also encode? No — use any mp4 on disk or `ffmpeg` absent; instead test with a GIF-backed path? Keep: verify with a real mp4 if one exists under `wallpapers/_video/`, else skip and note) — run: `cd native; .\target\release\AsciiLive.exe --native video --video <path> --seconds 2 --png smoke\native.png`; Expected: stats line, exit 0, PNG non-empty showing ASCII glyphs.
- [x] **Step 4: Commit** — `git commit -m "feat(engine): video-to-ascii native wallpaper with CLI"`.

### Task 7: App wiring, toggle, and routing

**Files:**
- Modify: `native/src/settings.rs` (default `nativeEngine: "auto"`)
- Modify: `native/src/win/mod.rs` (`enum View { Native(Scene), Rust(Box<dyn …>), Web(Web) }`, apply/pause/size routing, `nativeEngine` handling, `rust/<id>` ids)
- Test: inline test in `win/mod.rs` for the routing decision function `pub fn choose_native(id: &str, mode: &str, available: bool) -> bool`

**Interfaces:**
- Consumes: Tasks 1–6 (`spawn`, id strings).
- Produces: `pub fn choose_native(id: &str, mode: &str, available: bool) -> bool`; pinned semantics: `off` → false always; `auto` → native only for `rust/` ids when `available`; `on` → native for any id when `available` (apply errors later if the impl is missing).

- [x] **Step 1: Write the failing test** — pin all cases: `("rust/video","auto",true)==true`; `("builtin/matrix","auto",true)==false`; `("builtin/matrix","auto",false)==false`; `("rust/video","off",true)==false`; `("builtin/matrix","off",false)==false`; `("builtin/matrix","on",true)==true`; `("rust/video","on",true)==true`; `("rust/video","on",false)==false`.
- [x] **Step 2: Run to verify fail** — `cd native; cargo test choose_native` compile fail.
- [x] **Step 3: Implement** routing + View::Rust lifecycle (size/pause/stop forwarded), settings default, library id passthrough for `rust/` prefix.
- [x] **Step 4: Run to verify pass** — `cd native; cargo test choose_native` PASS; full `cargo test --release` PASS.
- [x] **Step 5: Verify desktop** — run app with `--data %TEMP%\nat-test` and settings `{"nativeEngine":"auto","monitorWallpapers":{"\\\\.\\DISPLAY2":"rust/video"}}` + `--video` value; screenshot DISPLAY2 shows ASCII video; exit clean.
- [x] **Step 6: Commit + push** — `git commit -m "feat(win): native view routing and nativeEngine toggle"; git push origin main rust`.
