/*
 * AsciiLive – Video-Wallpaper: rechnet ein Video (oder GIF) live in ASCII-Zeichen um.
 * Lizenz: CC BY-NC-SA 4.0
 *
 * Verwendung in main.js:   AsciiVideo({ src: "video.mp4" });
 *
 * Eigenschaften (alle auch in der Galerie einstellbar): charset, customChars, colorMode, tint, brightness, contrast,
 * palette, dither, under, shimmer, saturation, gamma, cut, edges, smooth, autoLevels, invert, fit, zoom, posX, posY, mirror, start, end, fade, volume, speed.
 * Der Editor der Galerie steuert die Vorschau per Nachricht: {asciilive:"props"|"video", …} (siehe unten).
 */
(function () {
  "use strict";
  const AW = window.AsciiLive, query = new URLSearchParams(location.search);
  const EDIT = query.has("edit"), STILL = query.get("still") === "1", QUIET = EDIT || query.get("preview") === "1";
  const SX = 2, SY = 4; // Bildpunkte pro Zeichen
  const CHARSETS = {
    form: " .`'\",:;-_~^=+*<>/\\|()[]{}icvlrxzsoeantujJLTYVXCOUAHKNZS0Q8&%B@#MW$",
    fein: " .'`^\",:;Il!i~+_-?][}{1)(|tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    klassisch: " .:-=+*#%@", bloecke: " ░▒▓█", binaer: " 01", zahlen: " 1742350698", buchstaben: " ilcvjtrsxzoeaunkhbdpqgwmTLYJCVXZSUOAKHENRDGQBWM", punkte: " ·•●",
  };
  // Selbst gezeichnete Muster der Engine (16 Stärken) und Mischungen
  const row = (k) => Array.from({ length: 16 }, (_, i) => AW.glyph[k] + i);
  const PATTERNS = { raster: "dot", rauten: "diamond", kreuz: "cross", schraffur: "slash", linien: "line", mosaik: "tile" };
  const MIXED = [" .:;+=xX#@", " .,ilIT8BM", " '-~/<%&$@", " ._oc0O6Q9"].map((x) => [...x].map((c) => c.charCodeAt(0)));
  // Farbpaletten. map: Helligkeit -> Farbe (dunkel nach hell), sonst: nächste Farbe der Liste
  const PALETTES = {
    handheld: { map: 1, c: ["#1d3d23", "#3f6b35", "#86a83a", "#cfe07a"] },
    zweifarbig: { map: 1, c: ["#26262a", "#f4f1e8"] },
    waerme: { map: 1, c: ["#1b1464", "#5a189a", "#b5179e", "#ef3b36", "#ff8c1a", "#ffd23f", "#fff8d6"] },
    synthwave: { map: 1, c: ["#2b1a6b", "#6a2bd9", "#d13bd1", "#ff5fa2", "#ff9f6b", "#8ff5ff"] },
    risodruck: { map: 1, c: ["#1f3fa8", "#5b56c4", "#ff5a6e", "#ff9d8a", "#fbeedb"] },
    heimcomputer: { c: ["#41389c", "#7a70ce", "#8b3a32", "#c46f66", "#5da14f", "#9fdf8f", "#6fb9c4", "#8b4798", "#8e5a2a", "#c9d184", "#626262", "#9f9f9f", "#ffffff"] },
    konsole: { c: ["#24346b", "#7a2b56", "#118a55", "#a85a3c", "#6a655c", "#c4c6ca", "#fff3ea", "#f2264f", "#ff9f1c", "#ffe838", "#2fd64a", "#38aef5", "#8a80a8", "#ff7cab", "#ffcfac"] },
    neon4: { c: ["#00e5e5", "#ff3df2", "#ffffff", "#5a5a66"] },
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const paletteCache = {};
  function paletteOf(name) {
    const d = PALETTES[name]; if (!d) return null;
    if (paletteCache[name]) return paletteCache[name];
    const c = d.c.map(AW.hexToRgb), near = d.map ? null : new Uint8Array(4096);
    if (near) for (let i = 0; i < 4096; i++) { const r = (i >> 8) * 17, g = ((i >> 4) & 15) * 17, b = (i & 15) * 17; let bd = 1e9; c.forEach((q, k) => { const e = (q[0] - r) ** 2 * 0.3 + (q[1] - g) ** 2 * 0.55 + (q[2] - b) ** 2 * 0.25; if (e < bd) { bd = e; near[i] = k; } }); }
    return (paletteCache[name] = { c, near });
  }
  const noise = (x, y, t) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(t, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ERR = { de: "Dieses Video kann nicht abgespielt werden.", en: "This video cannot be played.", tr: "Bu video oynatılamıyor.", es: "Este vídeo no se puede reproducir.", fr: "Cette vidéo ne peut pas être lue." };
  const num = (v, d) => (v == null || v === "" || isNaN(+v) ? d : +v);
  const clamp = AW.clamp;

  // ---------------------------------------------------------------- Quellen
  /** Zwei Player im Wechsel: Der zweite steht schon am Anfang bereit, dadurch läuft die Schleife ohne Ruckler. */
  function videoSource(url, onFrame, onError) {
    const make = () => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.disablePictureInPicture = true; v.src = url; v.addEventListener("seeked", onFrame); return v; };
    let a = make(), b = null, ready = false, want = false, rate = 1, vol = 0, from = 0, to = 0, fade = 0, blending = false;
    a.addEventListener("error", () => { if (!ready) onError(); }, { once: true });
    const go = (v) => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    const setup = () => { for (const v of [a, b]) if (v) { v.playbackRate = rate; v.muted = !vol; } a.volume = vol; };
    const src = {
      ready: new Promise((ok) => a.addEventListener("loadeddata", () => { ready = true; ok(); }, { once: true })),
      get w() { return a.videoWidth; }, get h() { return a.videoHeight; }, get time() { return a.currentTime; },
      get duration() { return isFinite(a.duration) ? a.duration : 0; }, get stamp() { return a.currentTime + (blending ? b.currentTime * 7 : 0); },
      play() { want = true; setup(); go(a); if (blending) go(b); }, pause() { want = false; a.pause(); if (b) b.pause(); },
      seek(t) { blending = false; if (b) b.pause(); a.currentTime = clamp(t, 0, Math.max(0, src.duration - 0.04)); },
      config(o) { from = o.from; to = o.to; fade = Math.min(o.fade, (to - from) * 0.45); rate = clamp(o.rate, 0.1, 4); vol = QUIET ? 0 : clamp(o.volume, 0, 1); setup(); if (b && !blending) b.currentTime = from; },
      /** Schleife weiterführen; liefert die Mischung 0..1 des zweiten Players */
      step() {
        if (!want || !(to > from)) return 0;
        const t = a.currentTime;
        if (t < from - 0.25) { a.currentTime = from; return 0; }
        if (!b && t > from + 0.2) { b = make(); b.addEventListener("loadedmetadata", () => { b.currentTime = from; }, { once: true }); setup(); }
        const left = to - t;
        if (fade > 0.02 && b && b.readyState >= 2 && left < fade && !blending) { blending = true; b.volume = 0; go(b); }
        const mix = blending ? clamp(1 - left / fade, 0, 1) : 0;
        if (vol && blending) { a.volume = vol * (1 - mix); b.volume = vol * mix; }
        if (left <= 0.02 || a.ended) {
          if (b && b.readyState >= 2) { const old = a; a = b; b = old; setup(); if (!blending) go(a); old.pause(); old.currentTime = from; }
          else { a.currentTime = from; go(a); }
          blending = false; return 0;
        }
        return mix;
      },
      draw(ctx, x, y, w, h, mix) { ctx.drawImage(a, x, y, w, h); if (mix > 0 && b) { const g = ctx.globalAlpha; ctx.globalAlpha = g * mix; ctx.drawImage(b, x, y, w, h); ctx.globalAlpha = g; } },
    };
    return src;
  }

  /** GIF und animiertes WebP */
  async function imageSource(blob, onFrame) {
    const dec = new ImageDecoder({ data: await blob.arrayBuffer(), type: blob.type });
    await dec.tracks.ready; await dec.completed;
    const n = dec.tracks.selectedTrack.frameCount, f = [];
    let total = 0;
    for (let i = 0; i < n && i < 1500; i++) { const { image } = await dec.decode({ frameIndex: i }); const bmp = await createImageBitmap(image); const d = Math.max(0.02, (image.duration || 100000) / 1e6); f.push({ bmp, at: total }); total += d; image.close(); }
    let t = 0, want = false, last = 0, from = 0, to = total, rate = 1, fade = 0;
    const at = (x) => { let k = 0; while (k < f.length - 1 && f[k + 1].at <= x + 1e-4) k++; return f[k].bmp; };
    return {
      ready: Promise.resolve(), w: f[0].bmp.width, h: f[0].bmp.height, duration: total, get time() { return t; }, get stamp() { return t; },
      play() { want = true; last = performance.now(); }, pause() { want = false; }, seek(x) { t = clamp(x, 0, total); onFrame(); },
      config(o) { from = o.from; to = o.to; rate = o.rate; fade = Math.min(o.fade, (to - from) * 0.45); },
      step() { if (!want) return 0; const now = performance.now(); t += (now - last) / 1000 * rate; last = now; if (t >= to || t < from) t = from + (t > to ? (t - to) % Math.max(0.05, to - from) : 0); const l = to - t; return fade > 0.02 && l < fade ? 1 - l / fade : 0; },
      draw(ctx, x, y, w, h, mix) { ctx.drawImage(at(t), x, y, w, h); if (mix > 0) { const g = ctx.globalAlpha; ctx.globalAlpha = g * mix; ctx.drawImage(at(from + fade - (to - t)), x, y, w, h); ctx.globalAlpha = g; } },
    };
  }

  /** Form jedes Zeichens als Deckung in 2 x 4 Feldern messen (wie in deep.js) */
  function shapes(set, cw, ch) {
    const k = 4, c = document.createElement("canvas"); c.width = cw * k; c.height = ch * k;
    const g = c.getContext("2d", { willReadFrequently: true }), out = []; let max = 0;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.font = (ch * k) / 1.18 + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';
    for (const z of set) {
      g.clearRect(0, 0, c.width, c.height); g.fillText(z, c.width / 2, c.height / 2);
      const d = g.getImageData(0, 0, c.width, c.height).data, v = new Float32Array(8), n = new Float32Array(8); let m = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = Math.min(3, (y * SY / c.height) | 0) * 2 + (x * 2 >= c.width ? 1 : 0); v[i] += d[(y * c.width + x) * 4 + 3] / 255; n[i]++; }
      for (let i = 0; i < 8; i++) { v[i] /= n[i]; m += v[i] / 8; }
      max = Math.max(max, m); out.push({ code: z.codePointAt(0), v, m });
    }
    for (const o of out) { for (let i = 0; i < 8; i++) o.v[i] /= max || 1; o.m /= max || 1; }
    return out;
  }

  window.AsciiVideo = async function (cfg) {
    const cells = new Uint16Array(1 << 24); // Merkliste: Helligkeitsmuster -> Zeichen
    let src = null, S = null, G = null, failed = false, dirty = true, compare = null, cmp = null, mix = 0, lastStamp = -1, lo = 0, hi = 1, first = true;
    const poke = () => { dirty = true; if (AW.paused && AW._ready && S) AW._step(1, 0); };

    // Adresse: im Browser-Modus der Galerie darf eine blob:-Adresse übergeben werden
    const own = query.get("src"), url = own && own.startsWith("blob:") ? own : cfg.src;
    const isImage = /\.(gif|webp)$/i.test(cfg.src || "") || query.get("kind") === "image";

    AW.realtime = true; // die Clip-Aufnahme lässt das Video mitlaufen
    AW.run({
      colorMode: "rgb",
      props: Object.assign({
        charset: "form", customChars: "", colorMode: "original", tint: "#37ff6b", brightness: 1.15, contrast: 1.1, saturation: 1.3, gamma: 1.35, cut: 0.04, edges: 0.4, smooth: 0, palette: "keine", dither: 0.6, under: 0, shimmer: 0,
        autoLevels: true, invert: false, fit: "cover", zoom: 1, posX: 0.5, posY: 0.5, mirror: false, start: 0, end: 1, fade: 0, volume: 0, fontSize: 9, glow: 0.45, speed: 1, fps: 30,
      }, cfg.props || {}),

      init(s) {
        S = s;
        const w = s.cols * SX, h = s.rows * SY, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        G = { w, h, ctx: cv.getContext("2d", { willReadFrequently: true }), set: null, key: null, cache: cells, lut: new Uint8Array(256) };
        G.ctx.imageSmoothingQuality = "low"; first = true; dirty = true;
      },

      frame(s) {
        const p = s.props, C = s.cols, R = s.rows;
        if (failed) { s.clear(); const m = AW.text("novideo", ERR[AW.lang]) || ERR.en; s.alpha.fill(0); [...m].forEach((c, k) => { const i = (R >> 1) * C + ((C - m.length) >> 1) + k; if (s.chars[i] !== undefined) { s.chars[i] = c.codePointAt(0); s.alpha[i] = 1; s.rgba.set([200, 200, 205, 255], i * 4); } }); return; }
        if (!src || !src.w) { s.clear(); s.alpha.fill(0); return; }
        mix = src.step();
        if (!dirty && src.stamp === lastStamp && !(num(p.shimmer, 0) > 0 && !AW.paused)) return; // kein neues Videobild: nichts zu tun
        lastStamp = src.stamp;

        // ---- Bildausschnitt
        const ctx = G.ctx, W = C * s.cw, H = R * s.ch, ia = src.w / src.h, k = (p.fit === "contain" ? Math.min(W / ia, H) : Math.max(W / ia, H)) * clamp(num(p.zoom, 1), 0.2, 8);
        const dh = p.fit === "stretch" ? H * num(p.zoom, 1) : k, dw = p.fit === "stretch" ? W * num(p.zoom, 1) : k * ia, ox = (W - dw) * num(p.posX, 0.5), oy = (H - dh) * num(p.posY, 0.5);
        const box = [ox / W, oy / H, dw / W, dh / H];
        const sm = dirty || first ? 0 : clamp(num(p.smooth, 0), 0, 0.95);
        first = false; dirty = false;
        const paint = (g, w, h) => { g.save(); if (p.mirror) { g.translate(w, 0); g.scale(-1, 1); } src.draw(g, (p.mirror ? 1 - box[0] - box[2] : box[0]) * w, box[1] * h, box[2] * w, box[3] * h, mix); g.restore(); };
        if (!sm) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, G.w, G.h); }
        ctx.globalAlpha = 1 - sm; paint(ctx, G.w, G.h); ctx.globalAlpha = 1;
        const px = ctx.getImageData(0, 0, G.w, G.h).data;

        // ---- Zeichensatz und Helligkeitskurve
        const custom = String(p.customChars || ""), kind = p.charset, pattern = PATTERNS[kind], special = pattern || kind === "braille" || kind === "gemischt", chars = p.charset === "eigene" ? (custom.trim() ? " " + custom : CHARSETS.fein) : CHARSETS[p.charset] || CHARSETS.form, key = chars + s.cw + "x" + s.ch;
        if (G.key !== key && !special) {
          G.key = key; G.cache.fill(0); G.set = shapes([...new Set([...chars])], s.cw, s.ch);
          if (p.charset !== "form") { if (p.charset === "eigene") G.set.sort((a, b) => a.m - b.m); G.ramp = p.charset === "eigene" ? G.set.map((o) => o.code) : [...chars].map((c) => c.codePointAt(0)); }
        }
        if (p.autoLevels !== false) { // Helligkeitsumfang langsam nachführen, damit nichts flackert
          const hist = new Uint32Array(64); let n = 0, a = 0, l = 0, h = 63;
          for (let i = 0; i < px.length; i += 52) { hist[(px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 10]++; n++; }
          for (; l < 63 && (a += hist[l]) < n * 0.01; l++); for (a = 0; h > 0 && (a += hist[h]) < n * 0.01; h--);
          const L = Math.min(l / 63, 0.35), H1 = Math.max(h / 63, L + 0.3), q = G.lv ? 0.06 : 1; G.lv = true;
          lo += (L - lo) * q; hi += (H1 - hi) * q;
        } else { lo = 0; hi = 1; }
        const con = num(p.contrast, 1.1), bri = num(p.brightness, 1), gam = 1 / clamp(num(p.gamma, 1), 0.2, 4), cut = clamp(num(p.cut, 0), 0, 0.9), lut = G.lut;
        for (let i = 0; i < 256; i++) { let v = clamp((i / 255 - lo) / (hi - lo), 0, 1); if (p.invert) v = 1 - v; v = clamp((Math.pow(v, gam) - 0.5) * con + 0.5, 0, 1) * bri; v = v <= cut ? 0 : (v - cut) / (1 - cut); lut[i] = clamp(v, 0, 1) * 255; }

        // ---- Zellen
        const out = s.chars, al = s.alpha, rgba = s.rgba, st = G.w * 4, sat = num(p.saturation, 1.2), ed = clamp(num(p.edges, 0), 0, 1) * 2.4, braille = kind === "braille", mixed = kind === "gemischt", tile = kind === "mosaik", form = !special && (kind === "form" || !CHARSETS[kind] && kind !== "eigene"), ramp = pattern ? row(pattern) : G.ramp,
          pal = paletteOf(p.palette), dith = clamp(num(p.dither, 0.6), 0, 1), shim = clamp(num(p.shimmer, 0), 0, 1) * 90, beat = performance.now() / 160, mono = p.colorMode === "einfarbig", grey = p.colorMode === "grau";
        const tr = parseInt(String(p.tint || "#37ff6b").slice(1), 16), tR = (tr >> 16) & 255, tG = (tr >> 8) & 255, tB = tr & 255, lv = G.v || (G.v = new Float32Array(8));
        for (let y = 0, i = 0; y < R; y++) for (let x = 0; x < C; x++, i++) {
          let r = 0, g = 0, b = 0, sum = 0;
          for (let q = 0, n = 0; q < SY; q++) { let o = (y * SY + q) * st + x * 8; for (let e = 0; e < 2; e++, o += 4, n++) { const a = px[o], c = px[o + 1], d = px[o + 2]; r += a; g += c; b += d; const l = lut[(a * 77 + c * 150 + d * 29) >> 8]; lv[n] = l; sum += l; } }
          let m = sum / 8;
          if (shim && m > 6) { const h = noise(x, y, 1), a = (noise(x, y, (beat + h * 8) | 0) - 0.5) * shim; m = clamp(m + a, 4, 255); for (let n = 0; n < 8; n++) lv[n] += a; }
          const by = BAYER[(y & 3) * 4 + (x & 3)];
          if (m < 3) { out[i] = 32; al[i] = 0; continue; }
          if (braille) {
            let bits = 0;
            for (let n = 0; n < 8; n++) if (m + (lv[n] - m) * (1 + ed) > BAYER[((y * 4 + (n >> 1)) & 3) * 4 + ((x * 2 + (n & 1)) & 3)] * 250) bits |= 1 << n;
            if (!bits) { out[i] = 32; al[i] = 0; continue; }
            out[i] = AW.glyph.braille + bits;
          } else if (form) {
            let ky = 0;
            for (let n = 0; n < 8; n++) { const v = m + (lv[n] - m) * (1 + ed); ky |= (v <= 0 ? 0 : v >= 255 ? 7 : (v * 7 / 255 + 0.5) | 0) << (n * 3); }
            if (!ky) { out[i] = 32; al[i] = 0; continue; }
            out[i] = G.cache[ky] || (G.cache[ky] = match(ky));
          } else {
            let v = m;
            if (ed) { const e = Math.max(Math.abs(lv[0] + lv[1] - lv[6] - lv[7]), Math.abs(lv[0] + lv[2] + lv[4] + lv[6] - lv[1] - lv[3] - lv[5] - lv[7]) / 2); v = Math.min(255, m + e * ed * 0.22); }
            const rp = mixed ? MIXED[(noise(x, y, 3) * 4) | 0] : ramp;
            out[i] = rp[clamp((v / 256 * rp.length) | 0, 0, rp.length - 1)];
          }
          al[i] = 1;
          // Die Helligkeit steckt schon im Zeichen, deshalb leuchtet die Farbe kräftiger als im Video
          const o = i * 4, t = tile ? m / 255 : 0.55 + 0.45 * Math.sqrt(m / 255);
          if (pal && !pal.near) { const n = pal.c.length, q = pal.c[clamp((m / 255 * n + (by - 0.5) * dith * 1.6) | 0, 0, n - 1)]; rgba[o] = q[0]; rgba[o + 1] = q[1]; rgba[o + 2] = q[2]; }
          else if (mono && !pal) { rgba[o] = tR * t; rgba[o + 1] = tG * t; rgba[o + 2] = tB * t; }
          else if (grey && !pal) { rgba[o] = rgba[o + 1] = rgba[o + 2] = 255 * t; }
          else {
            r /= 8; g /= 8; b /= 8; if (p.invert) { r = 255 - r; g = 255 - g; b = 255 - b; }
            const l = r * 0.3 + g * 0.59 + b * 0.11; r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
            const f = 255 * t / Math.max(r, g, b, 14); r *= f; g *= f; b *= f;
            if (pal) { const e = (by - 0.5) * dith * 110, q = pal.c[pal.near[(clamp(r + e, 0, 255) >> 4) << 8 | (clamp(g + e, 0, 255) >> 4) << 4 | clamp(b + e, 0, 255) >> 4]]; r = q[0]; g = q[1]; b = q[2]; }
            rgba[o] = r; rgba[o + 1] = g; rgba[o + 2] = b;
          }
          rgba[o + 3] = 255;
        }

        // ---- Originalbild hinter den Zeichen, in der Farbe des Looks
        if (num(p.under, 0) > 0) {
          if (!G.under) { G.under = document.createElement("canvas"); G.under.width = Math.min(1280, Math.round(W)); G.under.height = Math.max(1, Math.round(G.under.width * innerHeight / innerWidth)); }
          const c = G.under, g = c.getContext("2d"), th = AW.theme && (AW.themes[AW.theme] || AW.theme);
          g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); paint(g, c.width, c.height);
          if (p.invert) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
          const hue = th || (mono ? p.tint : grey ? "#808080" : pal && !pal.near ? PALETTES[p.palette].c[PALETTES[p.palette].c.length >> 1] : null);
          if (hue) { g.globalCompositeOperation = "color"; g.fillStyle = hue; g.fillRect(0, 0, c.width, c.height); }
          g.globalCompositeOperation = "source-over"; s.under = c;
        } else s.under = null;

        // ---- Vorher/Nachher: links bis zur Trennlinie das Originalvideo
        if (compare != null) {
          if (!cmp) { cmp = document.createElement("canvas"); cmp.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;"; document.body.appendChild(cmp); }
          const w = Math.min(1920, Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))), h = Math.round(w * innerHeight / innerWidth);
          if (cmp.width !== w || cmp.height !== h) { cmp.width = w; cmp.height = h; }
          const g = cmp.getContext("2d"), cx = Math.round(w * compare);
          g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, cx, h); g.clip(); g.fillStyle = "#000"; g.fillRect(0, 0, cx, h); paint(g, w, h); g.restore();
        } else if (cmp) { cmp.remove(); cmp = null; }
      },
    });

    function match(key) {
      const v = [], set = G.set; let m = 0, best = 0, bd = 1e9;
      for (let i = 0; i < 8; i++) { v[i] = ((key >> (i * 3)) & 7) / 7; m += v[i] / 8; }
      for (let k = 0; k < set.length; k++) { const o = set[k]; let d = (o.m - m) * (o.m - m) * 10; for (let i = 0; i < 8; i++) { const e = o.v[i] - v[i]; d += e * e; } if (d < bd) { bd = d; best = o.code; } }
      return best;
    }

    // ---------------------------------------------------------------- Laden und Abspielen
    const configure = () => { const p = S.props, d = src.duration; let a = clamp(num(p.start, 0), 0, 0.99) * d, b = clamp(num(p.end, 1), 0, 1) * d; if (b - a < 0.1) b = Math.min(d, a + 0.1); src.config({ from: a, to: Math.max(b, 0), fade: num(p.fade, 0), rate: num(p.speed, 1), volume: num(p.volume, 0) }); return a; };
    const sync = () => { if (!src || failed) return; if (AW.paused) src.pause(); else src.play(); };
    const oldPause = AW.setPaused; AW.setPaused = (v) => { oldPause(v); sync(); };
    const tell = (o) => { if (EDIT && parent !== window) parent.postMessage(Object.assign({ asciilive: "video" }, o), "*"); };
    try {
      if (isImage || !STILL) {
        // Als Blob laden: So klappt das Springen im Video immer, auch über den Dateizugriff der App
        const res = await fetch(url), big = +(res.headers.get("content-length") || 0) > 9e8;
        if (isImage) { const bl = await res.blob(); src = await imageSource(bl.type ? bl : new Blob([bl], { type: /webp$/i.test(url) ? "image/webp" : "image/gif" }), poke); }
        else if (big) { if (res.body) res.body.cancel(); src = videoSource(url, poke, fail); }
        else src = videoSource(URL.createObjectURL(new Blob([await res.blob()], { type: /\.webm$/i.test(cfg.src) ? "video/webm" : "video/mp4" })), poke, fail);
      } else src = videoSource(url, poke, fail);
      const timer = setTimeout(() => { if (!src.w) fail(); }, 20000);
      await src.ready; clearTimeout(timer);
    } catch (e) { console.warn("Video:", e); fail(); return; }
    function fail() { failed = true; tell({ error: true }); poke(); }
    while (!S) await new Promise((r) => setTimeout(r, 20));
    const from = configure();
    if (STILL) src.seek(from + (src.duration * num(S.props.end, 1) - from) * 0.3); else if (from > 0) src.seek(from);
    tell({ ready: true, duration: src.duration, w: src.w, h: src.h });
    sync(); poke();
    if (EDIT) setInterval(() => tell({ time: src.time, playing: !AW.paused }), 80);

    // ---------------------------------------------------------------- Nachrichten vom Editor
    window.addEventListener("message", (e) => {
      const d = e.data; if (!d || typeof d !== "object") return;
      if (d.asciilive === "props" && d.values) {
        const size = S.props.fontSize; Object.assign(S.props, d.values); G.lv = false;
        const t = src.time, a = configure(); if (t < a - 0.05 || t > src.duration * num(S.props.end, 1) + 0.05) src.seek(a);
        if (S.props.fontSize !== size) window.dispatchEvent(new Event("resize")); else poke();
      } else if (d.asciilive === "video") {
        if ("compare" in d) { compare = d.compare == null ? null : clamp(+d.compare, 0, 1); poke(); }
        if ("seek" in d) src.seek(+d.seek);
      }
    });
  };
})();
