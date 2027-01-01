# Creating your own wallpapers

An AsciiLive wallpaper is a folder with three files:

```
my-wallpaper/
├─ wallpaper.json   name, description, adjustable properties
├─ index.html       loads the engine and your script
└─ main.js          your animation
```

## Your first wallpaper in 2 minutes

1. Copy `wallpapers/_vorlage` (the template) to `Documents\AsciiLive\wallpapers\my-wallpaper` (folder name **without** a leading `_` – folders starting with `_` are ignored).
2. Change the name in `wallpaper.json`.
3. In the gallery, click **Settings → Reload**.

Alternatively, work directly in the repo under `wallpapers/` and test in the browser with `python tools/devserver.py`.

## The engine (`_shared/ascii.js`)

```js
AsciiLive.run({
  props: { fontSize: 14, color: "#ffcc00" },   // defaults (wallpaper.json takes precedence)
  init(s) { /* once + on resize */ },
  frame(s, t, dt) { /* every frame: draw */ },
});
```

| `s.` | Meaning |
|---|---|
| `cols`, `rows` | grid size in characters |
| `cw`, `ch` | cell size in device pixels (use pixels for round shapes) |
| `props` | current properties (from wallpaper.json + gallery) |
| `preview` | `true` in the small gallery preview |
| `clear()` | clear the grid |
| `put(x, y, char, colorIndex, alpha)` | set one character (`alpha` 0..1) |
| `text(x, y, "Text", colorIndex, alpha)` | write text |
| `color("#rrggbb")` | returns a color index (best created up front in `init`) |
| `mouse` | `{ x, y }` in cells, `px`, `py` in pixels, `inside`, `active` (moved in the last 4 s), `down`, `vx`/`vy`, `clicks` (clicks since the last frame, each `{x, y}`), `wheel` (notches of the mouse wheel since the last frame, up is positive, needs `"wheel": true`) – only filled when `"mouse": true` is set |
| `chars`, `fg`, `alpha` | raw buffers (`Uint32Array`/`Uint16Array`/`Float32Array`) for fast loops |

Helpers on `AsciiLive.`: `rng(seed)`, `noise(seed)` (with `.fbm(x, y, octaves)`), `gradient([colors], n)`, `shade(color, ±amount)`, `clamp`, `lerp`, and `lang` (the app language: `de`, `en`, `tr`, `es` or `fr`).

The engine handles automatically: FPS limit (`fps`), speed (`speed` scales `t` and `dt`), glow (`glow`), background color (`background`), character size (`fontSize`), pausing, resizing and recovering from graphics crashes.

**Performance tip:** create colors up front as a gradient, e.g. `pal = AsciiLive.gradient(["#000", "#f80", "#fff"], 32).map(s.color)`, then use `pal[i]`. Every character is rendered once into a glyph atlas and only copied afterwards.

## Properties in `wallpaper.json`

```json
{
  "name": "My wallpaper",
  "description": "What it shows.",
  "author": "You",
  "version": "1.0.0",
  "tags": ["nature"],
  "entry": "index.html",
  "properties": {
    "color":  { "type": "color",  "label": "Color", "default": "#ffcc00" },
    "amount": { "type": "slider", "label": "Amount", "min": 0, "max": 5, "step": 0.1, "default": 1 },
    "stars":  { "type": "bool",   "label": "Stars", "default": true },
    "mode":   { "type": "select", "label": "Mode", "default": "a",
                "options": [ { "value": "a", "label": "Variant A" }, { "value": "b", "label": "Variant B" } ] },
    "title":  { "type": "text",   "label": "Text", "default": "Hello" }
  }
}
```

The gallery builds the controls from this automatically. The values arrive in the wallpaper as `s.props.color` etc. For testing in the browser you can also set them via URL: `index.html?p={"amount":3}`.

### Translations

Name, description, property labels and select options can be translated per language. The top-level texts are the German defaults; missing languages fall back to them.

```json
"i18n": {
  "en": {
    "name": "My wallpaper",
    "description": "…",
    "labels": { "speed": "Speed" },
    "options": { "mode": { "a": "Variant A" } }
  }
}
```

## Scene building blocks (`_shared/scene.js`)

For landscapes there are ready-made building blocks in `AsciiScene` (include it in `index.html` after `ascii.js`):

| Function | Purpose |
|---|---|
| `sky(s, { pal, density, clouds, t })` | sky with gradient and drifting clouds |
| `makeStars` / `drawStars` | twinkling stars |
| `disc(s, x, y, r, pal, { craters, phase, halo })` | moon, sun, planets (in pixels) |
| `peaks(...)`, `ridge(...)` + `fillRidge(...)` | mountain ranges and hills |
| `pine(...)`, `roundTree(...)` | conifers and deciduous trees |
| `new Rain(...)`, `new Snow(...)`, `new Fireflies(...)` | particle systems |
| `reflect(s, { line, t })` | water reflection of the rows above |
| `mist(...)`, `bolt(...)` | mist bands, lightning |

Good examples to learn from: `polarlicht`, `bergsee`, `torii`.

**Audio:** with `"audio": true` in `wallpaper.json`, the app sends 48 frequency bands (0..1) about 30 times per second. They are available as `AsciiLive.audio`; `AsciiLive.hasAudio()` tells whether data is currently arriving (see `musik/main.js`).

**Mouse:** with `"mouse": true` in `wallpaper.json`, the app passes the cursor position on (see the README). `AsciiScene.pointer(s, t, dt)` returns a pointer that follows the real mouse and wanders on its own when there is none – use it so the wallpaper never stands still (see `teich/main.js` or `schwarm/main.js`).

**Mouse wheel:** add `"wheel": true` next to `"mouse": true` if your wallpaper scrolls something. `s.mouse.wheel` then counts the notches since the last frame. Without `ascii.js`, listen for the message yourself:

```js
window.chrome.webview.addEventListener("message", (e) => {
  const d = e.data;                                       // { type: "mouse", inside: true, down: false, x: 100, y: 200, wheel: -120 }
  if (d.type === "mouse" && d.wheel) list.scrollTop -= d.wheel;
});
```

`wheel` is 120 per notch, positive when you turn it up, and only part of the message when the wheel has moved while the cursor is over the desktop. On Linux, the wheel arrives as a normal browser event, as long as no icon window lies on top of the wallpaper.

**Color themes:** they need no work on your side. The engine maps every color from `s.color()` (and the background) to the chosen theme by its brightness. To test one, add `?theme=amber` (`green`, `ice`, `rose`, `violet`, `mono`) or `?theme=%23ff8844`.

**Location:** a bool property named `autoPlace` tells the app that the wallpaper wants the position. If the user switches it on and Windows allows it, `AsciiLive.location` is `{ lat, lon }` (rounded to 0.1°), otherwise `null` (see `live-wetter/main.js`).

**Hiding:** `"hidden": true` in `wallpaper.json` hides a wallpaper in the app without deleting it.

## Drawn piece by piece (`_shared/sketch.js`)

`AsciiSketch` turns a scene into a drawing that appears stroke by stroke, stays for a while, fades and starts again. Every pixel remembers when it is painted, so the running cost is small. Include `ascii.js`, `cells.js` and `sketch.js`, and look at `zeichnung-kirschzweig` or `zeichnung-rose` for complete examples.

## Internet access and other files

Since version 1.7.1, the app serves wallpapers from your own folder with a strict Content-Security-Policy. They can load their own files, `../_shared/…`, `data:` and `blob:` addresses, but nothing from the internet and nothing from neighboring wallpaper folders. If your wallpaper needs live data, turn on **Settings → Advanced → Your own wallpapers: allow internet** (applies to all wallpapers in the folder, `https:` and `wss:` only). Frames, pop-ups, downloads, WebRTC and permission requests are always blocked.

## Glowing creatures and games (`_shared/rig.js`, `_shared/play.js`)

`AsciiRig` draws single characters that sit exactly on a shape instead of in a grid: they lie on a body part, turn with it and are lit by it. A strong glow and faded code in the background come for free. Your script only moves the body parts, the graphics card does the rest, so even large creatures need very little CPU.

```js
AW.run({
  props: { fontSize: 16, glow: 0.6, speed: 1 },
  init(s) { R = AsciiRig(s, { bg: "#040814", tint: "#2a5cff" }); },
  frame(s, t, dt) {
    if (!R.ok) return;                                   // no WebGL
    s.clear(); R.begin(t);
    const [x, y] = R.mouse();                            // units: picture height = 1000
    R.cap([x, y], [x + 120, y], 30, 12, [0.4, 0.8, 1], { k: 0.8 });   // body part from A to B with two radii
    R.free(x, y - 60, 14, t, "*", 1, 1, 1, 1);           // loose character: x, y, size, rotation, character, r, g, b, alpha
    R.end();
  },
});
```

Always call `cap` and `patch` in the same order and number, frame by frame. More: `patch` (wings, fins), `still` (landscape), `line` (chains of characters that grow and fade), `mirror` (reflection in water), `cam` (3D points). The header of `rig.js` describes them all; `skorpion`, `falter` and `leuchtbaum` are good examples.

`AsciiPlay` builds on it for 3D games: round bodies, boxes and sparks in any number, a camera with `hit(mouseX, mouseY, height)` for the point under the cursor, large text, a stored best score and the usual flow of a game (demo, play, game over). Include `ascii.js`, `rig.js` and `play.js`, and look at `spiel-turm`. Set `"mouse": true` in `wallpaper.json`, and `"game": true` for games, so that the app reads the mouse more often.

## Sharing your wallpaper

Put the folder into `community/wallpapers/<name>/` in a pull request, or [send it as a ZIP](https://github.com/samet04/AsciiLive/issues/new?template=wallpaper.yml). Accepted wallpapers appear on the website and on the **Community** page of the app. Rules:

Community wallpapers run without internet access and never get system sound (`"audio": true` is ignored), system data or the location. Allowed file types: `.html`, `.js`, `.json`, `.css`, `.png`, `.jpg`, `.webp`, `.gif`, `.svg` (without scripts), `.txt`, `.md`, `.woff2`, `.mp4`, `.webm`.

- folder name: lowercase letters, digits and `-`
- load only your own files and `../_shared/…`; community wallpapers have no internet access in the app
- raise `version` in `wallpaper.json` when you change something, so that others see the update

## Photo wallpapers

The easiest way is **"Import photo"** in the gallery. For more control, create a folder with `photo.jpg` and write in `main.js`:

```js
AsciiPhoto({
  image: "photo.jpg",
  fit: "cover",                                         // or "contain" for portrait images
  effects: [
    { type: "water",  rect: [0, 0.75, 1, 1] },          // [left, top, right, bottom] as fractions 0..1
    { type: "clouds", rect: [0, 0, 1, 0.5], minLum: 0.4 },
    { type: "mist",   rect: [0.2, 0.1, 1, 0.45], strength: 0.8 },
  ],
});
```

For this, `index.html` also includes `../_shared/photo.js` (just like the photo import does). Available effects:
`water` (waves + glitter), `clouds` (drifting clouds), `mist` (mist), `fall` (waterfall),
`foam` (spray), `float` (gentle floating, e.g. balloons), `rustle` (rustling leaves). `minLum`, `maxLum`
and `maxSat` limit an effect to bright/dark or grey parts of the image. All photo wallpapers share
the properties from `_shared/photo-template.json` (character set, color, brightness, animation …).

## Video wallpapers

The easiest way is **"Import video"** in the gallery, or dropping a file onto the window. MP4, MOV, WebM, MKV, AVI, WMV,
GIF and animated WebP are accepted. Large videos are converted to H.264 with at most 720 lines while importing.
By hand: copy the folder `wallpapers/_video`, put your `video.mp4` next to it and save `_shared/video-template.json` as `wallpaper.json`
(without the `_info` entry). `main.js` only contains:

```js
AsciiVideo({ src: "video.mp4" });
```

## Wallpapers with their own editor

A wallpaper can be designed in the gallery's editor (like `kacheln`, "My desktop"):

- `"editor": true` in `wallpaper.json` shows the **Design in the editor** button.
- A property with `"type": "layout"` holds the layout as a JSON string; it is hidden in the normal settings.
- Opened with `?edit=1`, the wallpaper posts `{asciilive: "schema", schema}` to the gallery (available tiles, their fields and a default layout), receives `{asciilive: "layout", layout}` on every change and reports `{asciilive: "boxes", boxes: [{id, x0, y0, x1, y1}]}` (fractions 0..1) so the editor can draw selection frames.
- `"audioTile": "spectrum"` / `"systemTile": "system"`: the app only captures audio or sends system data (`{type: "system", cpu, ram, ramUsed, ramTotal, disk, battery, charging}`) while the layout contains a tile of that type.
- `"mediaTile": "nowplaying"`: the app sends `{type: "media", title, artist, album, playing, pos, dur, art}` for the current song (`art` is a 24 × 24 RGB image, base64, only sent when the song changes). `"pomodoroTile": "pomodoro"`: the app sends `{type: "pomodoro", running, elapsed}` (milliseconds).

`kacheln/tiles.js` shows how a tile is built: it draws relative to (0, 0), the wallpaper measures and centres it.

## Without the engine

A wallpaper doesn't have to use the engine – any web page works (Canvas, WebGL, CSS …). So AsciiLive can pause it, the page should provide `window.AsciiLive = { setPaused(p) { … } }`.

## Effects

The gallery adds the sliders `fxScan`, `fxCurve`, `fxChroma`, `fxVignette`, `fxGrain` and `fxGlitch` (0 to 1, default 0) to every wallpaper, so you
do not need to add anything. To ship a wallpaper with an effect switched on, add the property to your `wallpaper.json` with its own `default`.
A wallpaper can also put a canvas behind the characters: set `s.under = canvas` and a property `under` (0 to 1).

## Shader wallpapers

With `../_shared/deep.js` and `../_shared/shader.js` a wallpaper can be a single fragment shader (WebGL2). `p.y` runs from -1 to 1, `p.x` from `-uAspect` to `uAspect`:

```js
AsciiShader({ still: 10, fragment: `
uniform vec3 color; uniform float size;   // properties from wallpaper.json arrive as uniforms
vec3 scene(vec2 p) {
  return color * smoothstep(size, 0.0, length(p) + 0.2 * fbm(p * 3.0 + uTime * 0.2));
}` });
```

`still` is the time in seconds shown in the gallery preview. See `wallpapers/tinte` or `wallpapers/lavalampe` for complete examples.
The gallery also offers a character look (`look`) for every wallpaper without its own `charset` property.
