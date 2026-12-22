/*
 * AsciiLive – gemeinsame ASCII-Render-Engine für alle Wallpaper.
 * Lizenz: CC BY-NC-SA 4.0
 *
 * Ein Wallpaper ruft AsciiLive.run({...}) auf und schreibt in jedem Frame
 * Zeichen in ein Raster. Die Engine kümmert sich um:
 *   - Raster-Größe (Spalten/Zeilen) passend zum Monitor und zur Schriftgröße
 *   - schnelles Zeichnen über einen Glyph-Atlas (statt tausender fillText-Aufrufe)
 *   - optionalen Glow (Bloom) über eine weichgezeichnete Kopie
 *   - FPS-Limit, Geschwindigkeit, Pausieren (vom Host gesteuert)
 *   - Eigenschaften (Properties) aus wallpaper.json + URL (?p={json})
 *
 * Minimal-Beispiel:
 *   AsciiLive.run({
 *     init(s)  { },                          // einmal (und bei Größenänderung)
 *     frame(s, t, dt) {                      // jeden Frame
 *       s.text(2, 2, "Hallo Welt", s.color("#7CFC8A"), 1);
 *     }
 *   });
 */
(function () {
  "use strict";

  const query = new URLSearchParams(location.search);
  const PREVIEW = query.get("preview") === "1";
  /** Standbild: kurz vorrechnen, dann anhalten, bis setPaused(false) kommt (Galerie: erst beim Darüberfahren abspielen). */
  const STILL = query.get("still") === "1";

  const AW = (window.AsciiLive = {
    paused: false,
    preview: PREVIEW,
    version: "1.0.0",
    /** Sprache der App (de/en/tr/es/fr), kommt als ?lang= von der App. */
    lang: (query.get("lang") || (navigator.language || "de").slice(0, 2)).toLowerCase(),
    setPaused(p) {
      AW.paused = !!p;
      if (!AW.paused && AW._wake) AW._wake();
    },
  });

  // ---------------------------------------------------------------- Audio (vom Host)
  // Die Windows-App schickt bei Audio-Wallpapern ca. 30x pro Sekunde Frequenzbänder (0..1).
  AW.audio = null;
  AW.audioAt = 0;
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (e) => {
      const d = e.data;
      if (d && d.type === "audio" && d.bands) { AW.audio = d.bands; AW.audioAt = performance.now(); }
    });
  }
  // Die Galerie pausiert Vorschauen, die gerade nicht zu sehen sind
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (d && d.asciilive === "pause") AW.setPaused(!!d.paused);
    if (d && d.asciilive === "theme") AW.setTheme(d.theme);
  });

  // ---------------------------------------------------------------- Maus
  // Drei Quellen, ein Zustand:
  //  - die Windows-App (Wallpaper hinter den Symbolen bekommt selbst keine Mausereignisse): {type:"mouse", x, y, inside, down} in Gerätepixeln
  //  - die Galerie (Vorschauen): {asciilive:"mouse", fx, fy, inside, down} als Anteil 0..1
  //  - normale Mausereignisse (Browser, Testfenster)
  // Im Wallpaper steht er als s.mouse bereit (siehe AsciiLive.run).
  const M = (AW.mouse = { px: 0, py: 0, fx: 0.5, fy: 0.5, useF: false, inside: false, down: false, moved: -1e9, clicks: [] });
  function mouseInput(inside, down, setPos) {
    const wasDown = M.down;
    if (inside) { setPos(); M.moved = performance.now(); }
    M.inside = !!inside;
    M.down = !!down && !!inside;
    if (M.down && !wasDown) M.clicks.push(1);
  }
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (e) => {
      const d = e.data;
      if (d && d.type === "mouse") mouseInput(d.inside, d.down, () => { M.useF = false; M.px = d.x; M.py = d.y; });
    });
  }
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (d && d.asciilive === "mouse") mouseInput(d.inside, d.down, () => { M.useF = true; M.fx = d.fx; M.fy = d.fy; });
  });
  const domPos = (e) => () => { const r = PREVIEW ? 1 : (window.devicePixelRatio || 1); M.useF = false; M.px = e.clientX * r; M.py = e.clientY * r; };
  window.addEventListener("pointermove", (e) => mouseInput(true, M.down, domPos(e)));
  window.addEventListener("pointerdown", (e) => mouseInput(true, true, domPos(e)));
  window.addEventListener("pointerup", (e) => mouseInput(true, false, domPos(e)));
  document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) mouseInput(false, false); });
  window.addEventListener("blur", () => { M.down = false; });

  /** true, wenn in den letzten 1,5 s Audiodaten vom Host kamen. */
  AW.hasAudio = () => AW.audio !== null && performance.now() - AW.audioAt < 1500;

  // ---------------------------------------------------------------- Hilfen
  /** Deterministischer Zufall (mulberry32). */
  AW.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /** 2D Value-Noise + fbm, ausreichend für organische Formen. */
  AW.noise = function (seed) {
    const r = AW.rng(seed || 1337);
    const P = new Uint8Array(512);
    const V = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const sm = (t) => t * t * (3 - 2 * t);
    function n2(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]];
      const c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]];
      const u = sm(xf), v = sm(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    n2.fbm = function (x, y, oct) {
      let s = 0, amp = 0.5, f = 1, norm = 0;
      for (let i = 0; i < (oct || 4); i++) { s += amp * n2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2; }
      return s / norm;
    };
    return n2;
  };

  AW.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  AW.lerp = (a, b, t) => a + (b - a) * t;

  function hexToRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.round(AW.clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  }
  AW.hexToRgb = hexToRgb;
  AW.rgbToHex = rgbToHex;

  /** Erzeugt n Farben als Verlauf über die angegebenen Stützfarben. */
  AW.gradient = function (stops, n) {
    const rgb = stops.map(hexToRgb);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i / Math.max(1, n - 1)) * (rgb.length - 1);
      const k = Math.min(rgb.length - 2, Math.floor(t));
      const f = t - k;
      out.push(rgbToHex(
        AW.lerp(rgb[k][0], rgb[k + 1][0], f),
        AW.lerp(rgb[k][1], rgb[k + 1][1], f),
        AW.lerp(rgb[k][2], rgb[k + 1][2], f)));
    }
    return out;
  };

  /** Mischt eine Farbe mit Weiß (amt>0) oder Schwarz (amt<0). */
  AW.shade = function (hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const tgt = amt > 0 ? 255 : 0;
    const a = Math.abs(amt);
    return rgbToHex(AW.lerp(r, tgt, a), AW.lerp(g, tgt, a), AW.lerp(b, tgt, a));
  };

  // ---------------------------------------------------------------- Farbthemen
  // Ein Thema färbt jedes Wallpaper um: Helligkeit → Verlauf aus der Themenfarbe. Kommt als ?theme= von der
  // App (Name oder #rrggbb, z. B. die Windows-Akzentfarbe) oder per Nachricht von der Galerie.
  AW.themes = { amber: "#ffb020", green: "#37ff6b", ice: "#6cc8ff", rose: "#ff6fa8", violet: "#a988ff", mono: "#dcdce2" };
  let themeLut = null; // 256 Farben, Index = Helligkeit; null = Originalfarben
  AW.theme = "";
  function buildTheme(v) {
    v = String(v || "").toLowerCase();
    const hex = AW.themes[v] || (/^#[0-9a-f]{6}$/.test(v) ? v : "");
    AW.theme = hex ? v : "";
    if (!hex) { themeLut = null; return; }
    // sehr dunkle Farben (Akzentfarbe) anheben, sonst wäre alles schwarz
    let c = hexToRgb(hex);
    const m = Math.max(c[0], c[1], c[2]);
    if (m < 170) c = c.map((x) => (m ? x * 170 / m : 170));
    themeLut = [];
    for (let i = 0; i < 256; i++) {
      const k = i / 255;
      if (k < 0.62) { const f = Math.pow(k / 0.62, 0.95); themeLut.push([c[0] * f, c[1] * f, c[2] * f]); }
      else { const f = (k - 0.62) / 0.38 * 0.72; themeLut.push(c.map((x) => x + (255 - x) * f)); }
      themeLut[i] = themeLut[i].map(Math.round);
    }
  }
  // Mischung aus Leuchtdichte und Maximum: so bleiben auch kräftige Blau- und Rottöne sichtbar
  const lumOf = (r, g, b) => (0.5 * (0.299 * r + 0.587 * g + 0.114 * b) + 0.5 * Math.max(r, g, b)) | 0;
  const themed = (rgb) => (themeLut ? themeLut[lumOf(rgb[0], rgb[1], rgb[2])] : rgb);
  AW.setTheme = (v) => { buildTheme(v); if (AW._retheme) AW._retheme(); };
  buildTheme(query.get("theme"));

  /** Standort von der App (?loc=Breite,Länge), falls der Nutzer die automatische Erkennung eingeschaltet hat. */
  AW.location = (function () {
    const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(query.get("loc") || "");
    return m ? { lat: +m[1], lon: +m[2] } : null;
  })();

  // ---------------------------------------------------------------- Props
  async function loadProps(extraDefaults) {
    const props = Object.assign({ fontSize: 14, fps: 30, speed: 1, glow: 0.35, background: "#000000" }, extraDefaults || {});
    try {
      const res = await fetch("wallpaper.json", { cache: "no-store" });
      if (res.ok) {
        const manifest = await res.json();
        const defs = manifest.properties || {};
        for (const k in defs) if ("default" in defs[k]) props[k] = defs[k].default;
      }
    } catch (_) { /* file:// oder offline – dann nur JS-Defaults */ }
    const p = query.get("p");
    if (p) {
      try { Object.assign(props, JSON.parse(p)); } catch (e) { console.warn("AsciiLive: ungültige Props", e); }
    }
    return props;
  }

  // ---------------------------------------------------------------- Glyph-Atlas
  function makeAtlas(font, cw, ch, dpr) {
    const size = 2048;
    const canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext("2d");
    const perRow = Math.floor(size / cw);
    const maxSlots = perRow * Math.floor(size / ch);
    const map = new Map();
    let next = 0;
    function reset() { ctx.clearRect(0, 0, size, size); map.clear(); next = 0; }
    function slot(code, colorIdx, colorStr) {
      const key = colorIdx * 0x110000 + code;
      let s = map.get(key);
      if (s !== undefined) return s;
      if (next >= maxSlots) reset();
      s = next++;
      const x = (s % perRow) * cw, y = Math.floor(s / perRow) * ch;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = colorStr;
      ctx.fillText(String.fromCodePoint(code), x + cw / 2, y + ch / 2 + dpr * 0.5);
      ctx.restore();
      map.set(key, s);
      return s;
    }
    return { canvas, ctx, slot, perRow, reset };
  }

  // ---------------------------------------------------------------- Hauptschleife
  AW.run = async function (def) {
    const props = await loadProps(def.props);
    const fpsMax = parseFloat(query.get("fpsMax"));
    if (fpsMax > 0) props.fps = Math.min(+props.fps || 30, fpsMax); // Leistungsprofil der App
    if (PREVIEW) {
      props.fontSize = Math.max(5, Math.round(props.fontSize * 0.45));
      props.fps = Math.min(props.fps, 12);
    }

    const bgHex = props.background || "#000000";
    let bgRGB = themed(hexToRgb(bgHex)), bgCss = rgbToHex(...bgRGB);
    const paintPage = () => { for (const el of [document.documentElement, document.body]) el.style.cssText = "margin:0;height:100%;overflow:hidden;background:" + bgCss; };
    paintPage();

    let main = document.createElement("canvas");
    const glowCanvas = document.createElement("canvas");
    const base = "position:fixed;left:0;top:0;width:100%;height:100%;display:block;";
    main.style.cssText = base;
    // Leuchten: ein winziges Bild (1 Pixel pro Zelle), vom Browser weich hochskaliert und weichgezeichnet.
    // Kostet fast nichts – früher wurde dafür das ganze Bild kopiert.
    glowCanvas.style.cssText = base + "filter:blur(" + (PREVIEW ? 2 : 6) + "px) brightness(1.5);mix-blend-mode:screen;pointer-events:none;";
    document.body.appendChild(main);
    document.body.appendChild(glowCanvas);
    const gctx = glowCanvas.getContext("2d");
    const scratch = document.createElement("canvas").getContext("2d"); // nur zum Messen der Schrift

    const fontStack = '"Cascadia Mono", "Cascadia Code", Consolas, "DejaVu Sans Mono", "Courier New", monospace';

    // Farbregister: Wallpaper holen sich einen Index pro Farbe.
    const colors = [];    // angezeigte Farbe (nach Farbthema)
    const colorRGB = [];
    const colorSrc = [];  // Originalfarbe des Wallpapers
    const colorIndex = new Map();
    function color(hex) {
      hex = hex.toLowerCase();
      let i = colorIndex.get(hex);
      if (i === undefined) { i = colors.length; const src = hexToRgb(hex), c = themed(src); colorSrc.push(src); colorRGB.push(c); colors.push(themeLut ? rgbToHex(c[0], c[1], c[2]) : hex); colorIndex.set(hex, i); }
      return i;
    }

    const s = {
      props, cols: 0, rows: 0, cw: 0, ch: 0, preview: PREVIEW,
      /**
       * Maus in Zellen: x, y; px, py in Gerätepixeln; inside (über dem Desktop / Fenster),
       * active (in den letzten 4 s bewegt), down, vx/vy (Zellen pro Sekunde), clicks (Klicks seit dem letzten Frame, je {x, y}).
       */
      mouse: { x: 0, y: 0, px: 0, py: 0, inside: false, active: false, down: false, vx: 0, vy: 0, clicks: [] },
      chars: null, fg: null, alpha: null,
      color,
      clear() { s.chars.fill(32); s.alpha.fill(0); },
      inBounds(x, y) { return x >= 0 && y >= 0 && x < s.cols && y < s.rows; },
      /** Setzt ein Zeichen. c: String (1 Zeichen) oder Codepoint; col: Farbindex; a: 0..1 */
      put(x, y, c, col, a) {
        x |= 0; y |= 0;
        if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) return;
        const i = y * s.cols + x;
        s.chars[i] = typeof c === "number" ? c : c.codePointAt(0);
        s.fg[i] = col;
        s.alpha[i] = a === undefined ? 1 : a;
      },
      get(x, y) {
        if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) return 32;
        return s.chars[(y | 0) * s.cols + (x | 0)];
      },
      text(x, y, str, col, a) {
        let i = 0;
        for (const c of str) { if (c !== " ") s.put(x + i, y, c, col, a); i++; }
      },
    };

    let dpr = 1, W = 0, H = 0, font = "";
    // Echtfarben-Modus (z. B. für Fotos): jede Zelle hat eine eigene RGB-Farbe in s.rgba.
    const RGB = def.colorMode === "rgb";
    let glowImg = null;

    // ================================================================ WebGL-Renderer
    // Ein einziger Zeichenaufruf pro Frame: Der Shader schlägt für jedes Pixel die Zelle nach,
    // holt das Zeichen aus einem (weißen) Glyph-Atlas und färbt es mit der Zellfarbe ein.
    const wantGL = query.get("renderer") !== "canvas" && !PREVIEW; // Vorschauen: zu viele WebGL-Kontexte vermeiden
    let gl = wantGL ? main.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" }) : null;
    const ctx = gl ? null : main.getContext("2d", { alpha: false });
    AW.renderer = gl ? "webgl" : "canvas";
    let G = null; // GL-Zustand

    const VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
    const FS = [
      "#ifdef GL_FRAGMENT_PRECISION_HIGH", "precision highp float;", "#else", "precision mediump float;", "#endif",
      "uniform sampler2D uCells, uColors, uAtlas;",
      "uniform vec2 uGrid, uCell, uAtlasSize, uCanvas;",
      "uniform float uPerRow; uniform vec3 uBg;",
      "void main(){",
      "  vec2 px = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y);",
      "  vec2 cell = floor(px / uCell);",
      "  vec2 cuv = (cell + 0.5) / uGrid;",
      "  vec4 c = texture2D(uCells, cuv);",
      "  if (c.b < 0.008) { gl_FragColor = vec4(uBg, 1.0); return; }",
      "  float slot = floor(c.r * 255.0 + 0.5) + floor(c.g * 255.0 + 0.5) * 256.0;",
      "  vec2 sp = vec2(mod(slot, uPerRow), floor(slot / uPerRow));",
      "  vec2 auv = (sp * uCell + (px - cell * uCell)) / uAtlasSize;",
      "  float g = texture2D(uAtlas, auv).a;",
      "  vec3 col = texture2D(uColors, cuv).rgb;",
      "  gl_FragColor = vec4(mix(uBg, col, g * c.b), 1.0);",
      "}",
    ].join("\n");

    function glInit() {
      const sh = (type, src) => {
        const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
        return o;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const tex = (unit) => {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      G = { prog, cells: tex(0), colors: tex(1), atlas: tex(2), u: {} };
      for (const n of ["uCells", "uColors", "uAtlas", "uGrid", "uCell", "uAtlasSize", "uCanvas", "uPerRow", "uBg"]) G.u[n] = gl.getUniformLocation(prog, n);
      gl.uniform1i(G.u.uCells, 0); gl.uniform1i(G.u.uColors, 1); gl.uniform1i(G.u.uAtlas, 2);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    }

    function glLayout() {
      const n = s.cols * s.rows;
      G.cellBuf = new Uint8Array(n * 4);
      G.colBuf = new Uint8Array(n * 4);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.cells);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.cols, s.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.cellBuf);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.colors);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.cols, s.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.colBuf);
      // Atlas: weiße Zeichen, Platz für einige tausend verschiedene Zeichen
      G.atlasSize = 2048;
      G.perRow = Math.floor(G.atlasSize / s.cw);
      G.maxSlots = G.perRow * Math.floor(G.atlasSize / s.ch);
      G.slots = new Map(); G.next = 0;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, G.atlasSize, G.atlasSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      G.glyph = document.createElement("canvas");
      G.glyph.width = s.cw; G.glyph.height = s.ch;
      G.gctx = G.glyph.getContext("2d");
      gl.viewport(0, 0, W, H);
      gl.uniform2f(G.u.uGrid, s.cols, s.rows);
      gl.uniform2f(G.u.uCell, s.cw, s.ch);
      gl.uniform2f(G.u.uAtlasSize, G.atlasSize, G.atlasSize);
      gl.uniform2f(G.u.uCanvas, W, H);
      gl.uniform1f(G.u.uPerRow, G.perRow);
      gl.uniform3f(G.u.uBg, bgRGB[0] / 255, bgRGB[1] / 255, bgRGB[2] / 255);
    }

    function glSlot(code) {
      let slot = G.slots.get(code);
      if (slot !== undefined) return slot;
      if (G.next >= G.maxSlots) { G.slots.clear(); G.next = 0; }
      slot = G.next++;
      const g = G.gctx;
      g.clearRect(0, 0, s.cw, s.ch);
      g.font = font; g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = "#ffffff";
      g.fillText(String.fromCodePoint(code), s.cw / 2, s.ch / 2 + dpr * 0.5);
      gl.activeTexture(gl.TEXTURE2);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, (slot % G.perRow) * s.cw, Math.floor(slot / G.perRow) * s.ch, gl.RGBA, gl.UNSIGNED_BYTE, G.glyph);
      G.slots.set(code, slot);
      return slot;
    }

    if (gl) {
      try { glInit(); }
      catch (e) {
        console.warn("WebGL nicht nutzbar, nutze Canvas:", e);
        gl = null; AW.renderer = "canvas";
        const fresh = document.createElement("canvas"); // ein Canvas mit WebGL kann kein 2D mehr
        fresh.style.cssText = base; main.replaceWith(fresh); main = fresh;
      }
      main.addEventListener("webglcontextlost", (e) => { e.preventDefault(); recover("webgl"); });
    }
    const ctx2d = ctx || (gl ? null : main.getContext("2d", { alpha: false }));

    // ================================================================ Canvas-2D-Rückfall
    let atlas = null, colorImg = null, whiteIdx = 0;
    const colorCanvas = document.createElement("canvas");
    const cctx = colorCanvas.getContext("2d");

    // ================================================================ Absturz-Schutz
    // Stürzt der Grafikprozess ab (Treiber, zu wenig Grafikspeicher …), sind alle Zeichenflächen leer:
    // Vorschauen zeigen nur noch den unscharfen Leucht-Layer, Wallpaper bleiben weiß oder schwarz.
    // Dann die Seite neu laden. Passiert das öfter, auf den sparsameren Canvas-Renderer wechseln.
    let recovering = false;
    function recover(why) {
      if (recovering) return;
      recovering = true;
      console.warn("AsciiLive: Zeichenfläche verloren (" + why + "), lade neu");
      let n = 0;
      try {
        const now = Date.now();
        const hist = JSON.parse(sessionStorage.getItem("aw-lost") || "[]").filter((t) => now - t < 120000);
        hist.push(now); n = hist.length;
        sessionStorage.setItem("aw-lost", JSON.stringify(hist));
      } catch (e) { /* kein Speicher */ }
      setTimeout(() => {
        const u = new URL(location.href);
        if (n >= 3 && !PREVIEW) u.searchParams.set("renderer", "canvas");
        location.replace(u.toString());
      }, 1000 + Math.random() * 1000);
    }
    const lost = (c) => !!(c && c.isContextLost && c.isContextLost());
    setInterval(() => {
      if (recovering) return;
      if ((gl && gl.isContextLost()) || lost(ctx2d) || lost(gctx) || lost(atlas && atlas.ctx) || lost(G && G.gctx)) recover("2d");
    }, 2000);
    for (const c of [main, glowCanvas]) c.addEventListener("contextlost", () => recover("2d"));

    function layout() {
      // Vorschauen in einfacher Auflösung: spart viel Grafikspeicher bei 36 gleichzeitigen Vorschauen
      dpr = PREVIEW ? 1 : (window.devicePixelRatio || 1);
      W = Math.max(1, Math.floor(window.innerWidth * dpr));
      H = Math.max(1, Math.floor(window.innerHeight * dpr));
      main.width = W; main.height = H;

      const px = Math.max(4, Math.round(props.fontSize * dpr));
      font = px + "px " + fontStack;
      scratch.font = font;
      const mw = scratch.measureText("M").width;
      s.cw = Math.max(3, Math.round(mw));
      s.ch = Math.max(5, Math.round(px * 1.18));
      s.cols = Math.ceil(W / s.cw);
      s.rows = Math.ceil(H / s.ch);
      const n = s.cols * s.rows;
      s.chars = new Uint32Array(n).fill(32);
      s.fg = new Uint16Array(n);
      s.alpha = new Float32Array(n);
      glowCanvas.width = s.cols; glowCanvas.height = s.rows;
      glowImg = gctx.createImageData(s.cols, s.rows);
      if (RGB) {
        whiteIdx = color("#ffffff");
        s.fg.fill(whiteIdx);
        if (gl) s.rgba = new Uint8ClampedArray(n * 4);
        else {
          colorCanvas.width = s.cols; colorCanvas.height = s.rows;
          colorImg = cctx.createImageData(s.cols, s.rows);
          s.rgba = colorImg.data;
        }
      }
      if (gl) glLayout();
      else atlas = makeAtlas(font, s.cw, s.ch, dpr);
      if (def.init) def.init(s);
    }

    function render() {
      const { cols, rows, chars, fg, alpha } = s;
      const n = cols * rows;
      const glow = +props.glow || 0;
      const gd = glowImg.data;
      const doGlow = glow > 0.01;

      if (gl) {
        const cb = G.cellBuf, kb = G.colBuf, rgba = s.rgba;
        let lastCode = -1, lastSlot = 0;
        for (let i = 0, o = 0; i < n; i++, o += 4) {
          const a = alpha[i], c = chars[i];
          if (a <= 0.02 || c === 32) { cb[o + 2] = 0; if (doGlow) gd[o] = gd[o + 1] = gd[o + 2] = 0; continue; }
          const slot = c === lastCode ? lastSlot : (lastCode = c, lastSlot = glSlot(c));
          cb[o] = slot & 255; cb[o + 1] = slot >> 8; cb[o + 2] = a >= 1 ? 255 : (a * 255) | 0;
          let r, g, b;
          if (RGB) {
            r = rgba[o]; g = rgba[o + 1]; b = rgba[o + 2];
            if (themeLut) { const q = themeLut[lumOf(r, g, b)]; r = q[0]; g = q[1]; b = q[2]; }
          }
          else { const rgb = colorRGB[fg[i]]; r = rgb[0]; g = rgb[1]; b = rgb[2]; }
          kb[o] = r; kb[o + 1] = g; kb[o + 2] = b;
          if (doGlow) { const k = a * 0.6; gd[o] = r * k; gd[o + 1] = g * k; gd[o + 2] = b * k; }
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, cb);
        gl.activeTexture(gl.TEXTURE1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, kb);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        const ctx = ctx2d, cw = s.cw, ch = s.ch;
        ctx.globalAlpha = 1;
        ctx.fillStyle = bgCss;
        ctx.fillRect(0, 0, W, H);
        const perRow = atlas.perRow, img = atlas.canvas;
        let lastA = -1;
        for (let y = 0, i = 0; y < rows; y++) {
          const py = y * ch;
          for (let x = 0; x < cols; x++, i++) {
            const o = i * 4;
            const a = alpha[i];
            const c = chars[i];
            if (a <= 0.02 || c === 32) { if (doGlow) gd[o] = gd[o + 1] = gd[o + 2] = 0; continue; }
            const ci = RGB ? whiteIdx : fg[i];
            const slot = atlas.slot(c, ci, colors[ci]);
            const qa = a >= 1 ? 1 : Math.round(a * 32) / 32;
            if (qa !== lastA) { ctx.globalAlpha = qa; lastA = qa; }
            ctx.drawImage(img, (slot % perRow) * cw, ((slot / perRow) | 0) * ch, cw, ch, x * cw, py, cw, ch);
            if (doGlow) {
              const k = a * 0.6;
              if (RGB) { const q = themeLut ? themeLut[lumOf(s.rgba[o], s.rgba[o + 1], s.rgba[o + 2])] : null; gd[o] = (q ? q[0] : s.rgba[o]) * k; gd[o + 1] = (q ? q[1] : s.rgba[o + 1]) * k; gd[o + 2] = (q ? q[2] : s.rgba[o + 2]) * k; }
              else { const rgb = colorRGB[fg[i]]; gd[o] = rgb[0] * k; gd[o + 1] = rgb[1] * k; gd[o + 2] = rgb[2] * k; }
            }
          }
        }
        if (RGB) {
          let img2 = colorImg;
          if (themeLut) { // Kopie einfärben, das Wallpaper arbeitet mit den Originalfarben weiter
            img2 = cctx.createImageData(cols, rows);
            for (let o = 0; o < img2.data.length; o += 4) { const q = themeLut[lumOf(colorImg.data[o], colorImg.data[o + 1], colorImg.data[o + 2])]; img2.data[o] = q[0]; img2.data[o + 1] = q[1]; img2.data[o + 2] = q[2]; img2.data[o + 3] = colorImg.data[o + 3]; }
          }
          cctx.putImageData(img2, 0, 0);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "multiply";
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(colorCanvas, 0, 0, cols * cw, rows * ch);
          ctx.globalCompositeOperation = "source-over";
        }
      }
      if (doGlow) {
        for (let o = 3; o < gd.length; o += 4) gd[o] = 255;
        gctx.putImageData(glowImg, 0, 0);
        glowCanvas.style.opacity = AW.clamp(glow, 0, 1);
        glowCanvas.style.display = "block";
      } else {
        glowCanvas.style.display = "none";
      }
    }

    /** Farbthema im laufenden Betrieb wechseln */
    AW._retheme = () => {
      for (let i = 0; i < colorSrc.length; i++) { colorRGB[i] = themed(colorSrc[i]); colors[i] = rgbToHex(...colorRGB[i]); }
      bgRGB = themed(hexToRgb(bgHex)); bgCss = rgbToHex(...bgRGB);
      paintPage();
      if (gl) gl.uniform3f(G.u.uBg, bgRGB[0] / 255, bgRGB[1] / 255, bgRGB[2] / 255);
      else if (atlas) atlas.reset();
      if (s.chars) render();
    };

    layout();
    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { layout(); if (AW.paused) AW._step(60, 0.05); }, 150);
    });

    let simT = 0, last = performance.now(), acc = 0;
    const frameMs = 1000 / AW.clamp(+props.fps || 30, 1, 144);
    let raf = 0;

    function updateMouse(now, dt) {
      const m = s.mouse;
      const px = M.useF ? M.fx * s.cols * s.cw : M.px, py = M.useF ? M.fy * s.rows * s.ch : M.py;
      const x = px / s.cw, y = py / s.ch;
      const k = Math.min(1, dt * 12);
      m.vx += ((x - m.x) / dt - m.vx) * k; m.vy += ((y - m.y) / dt - m.vy) * k;
      if (!M.inside) m.vx = m.vy = 0;
      m.x = x; m.y = y; m.px = px; m.py = py;
      m.inside = M.inside; m.down = M.down;
      m.active = M.inside && now - M.moved < 4000;
      m.clicks = M.clicks.map(() => ({ x, y }));
      M.clicks.length = 0;
    }

    function tick(now) {
      raf = 0;
      if (AW.paused) { last = now; return; } // Schleife ruht, bis setPaused(false)
      const elapsed = now - last;
      acc += elapsed;
      last = now;
      if (acc >= frameMs - 1) {
        const dt = Math.min(0.1, (acc / 1000)) * (+props.speed || 1);
        acc = 0;
        simT += dt;
        updateMouse(now, Math.max(0.001, dt));
        def.frame(s, simT, dt);
        s.mouse.clicks = [];
        render();
      }
      raf = requestAnimationFrame(tick);
    }
    AW._wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    // Messwerkzeug: n Frames, Zeit für Szenenlogik und Zeichnen getrennt (ms pro Frame)
    AW._bench = (n, dt) => {
      let tf = 0, tr = 0, cells = 0;
      for (let i = 0; i < n; i++) {
        const a = performance.now(); simT += dt; def.frame(s, simT, dt);
        const b = performance.now(); render(); const c = performance.now();
        tf += b - a; tr += c - b;
      }
      for (let i = 0; i < s.alpha.length; i++) if (s.alpha[i] > 0.02 && s.chars[i] !== 32) cells++;
      return { frame: tf / n, render: tr / n, cells, cols: s.cols, rows: s.rows };
    };
    AW._ready = true;
    // Zum Testen/Aufnehmen: n Schritte simulieren und einmal zeichnen.
    AW._step = (n, dt) => { for (let i = 0; i < n; i++) { simT += dt; def.frame(s, simT, dt); } render(); };
    if (STILL) { AW.paused = true; AW._step(60, 0.05); }
    raf = requestAnimationFrame(tick);

    document.addEventListener("visibilitychange", () => { if (!document.hidden) AW._wake(); });
  };
})();
