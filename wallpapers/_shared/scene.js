/*
 * AsciiLive – Bausteine für Landschafts- und Stimmungsszenen.
 * Lizenz: CC BY-NC-SA 4.0
 *
 * Wird nach ascii.js eingebunden und stellt window.AsciiScene bereit:
 *   Himmel mit Verlauf, Sterne, Mond, Bergkämme, Nadelbäume, Regen, Schnee,
 *   Glühwürmchen, Wasserspiegelung, Nebel – alles im Zeichenraster.
 */
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const AS = (window.AsciiScene = {});

  /** Schneller Ganzzahl-Hash → 0..1 */
  AS.hash = function (x, y, z) {
    let h = (x * 374761393 + y * 668265263 + (z | 0) * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // ---------------------------------------------------------------- Caches
  // Viele Teile einer Szene ändern sich nie (Berge, Zufallsmuster) oder nur langsam (Wolken, Nebel).
  // Sie werden einmal berechnet und dann pro Frame nur noch kopiert. Der Cache hängt am Zeichenpuffer
  // und verschwindet automatisch bei einer Größenänderung (neuer Puffer).
  const caches = new WeakMap();
  function cacheOf(s) {
    let c = caches.get(s.chars);
    if (!c) { c = new Map(); caches.set(s.chars, c); }
    return c;
  }
  /** Feste Zufallswerte 0..1 pro Zelle (statt jedes Mal neu zu hashen). */
  AS.hashField = function (s, seed) {
    const c = cacheOf(s), key = "h" + seed;
    let f = c.get(key);
    if (!f) {
      f = new Float32Array(s.cols * s.rows);
      for (let y = 0, i = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++, i++) f[i] = AS.hash(x, y, seed);
      c.set(key, f);
    }
    return f;
  };
  /** Feld, das höchstens alle `every` Sekunden neu berechnet wird (für langsam ziehende Wolken/Nebel). */
  function slowField(s, key, t, every, compute) {
    const c = cacheOf(s);
    let e = c.get(key);
    if (!e || Math.abs(t - e.t) >= every) {
      if (!e) e = { t, f: new Float32Array(s.cols * s.rows) };
      e.t = t;
      compute(e.f);
      c.set(key, e);
    }
    return e.f;
  }
  AS._cacheOf = cacheOf;

  /**
   * Zeiger für Maus-Wallpaper: folgt der echten Maus, solange sie über dem Desktop bewegt wird.
   * Sonst wandert er von selbst (Vorschau, Maus woanders), damit das Wallpaper nie stillsteht.
   * Rückgabe { x, y (Zellen), px, py (Pixel), real (echte Maus) }. auto(t) → [fx, fy] als Anteil 0..1 (optional).
   */
  const pointers = new WeakMap();
  AS.pointer = function (s, t, dt, auto) {
    let p = pointers.get(s);
    if (!p) { p = { x: s.cols / 2, y: s.rows / 2, px: 0, py: 0, real: false }; pointers.set(s, p); }
    const m = s.mouse || {};
    let tx, ty;
    if (m.active) { tx = m.x; ty = m.y; }
    else {
      const a = auto ? auto(t) : [0.5 + 0.32 * Math.sin(t * 0.21) + 0.08 * Math.sin(t * 0.57), 0.5 + 0.27 * Math.sin(t * 0.29 + 1.3) + 0.06 * Math.cos(t * 0.71)];
      tx = a[0] * s.cols; ty = a[1] * s.rows;
    }
    const k = m.active ? Math.min(1, dt * 25) : Math.min(1, dt * 1.8);
    p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
    p.px = (p.x + 0.5) * s.cw; p.py = (p.y + 0.5) * s.ch;
    p.real = !!m.active;
    return p;
  };
  AS.slowField = slowField;

  /** Palette aus Farbstopps als Farbindizes. */
  AS.pal = (s, stops, n) => AW.gradient(stops, n || 24).map(s.color);
  AS.pick = (pal, v) => pal[Math.max(0, Math.min(pal.length - 1, (v * (pal.length - 0.001)) | 0))];

  /**
   * Himmel als lockeres Zeichenraster mit Farbverlauf (oben → unten) und optionalen Wolken.
   * o: { y0, y1, pal, density (0..1), clouds (0..1), cloudPal, t, wind, chars }
   */
  AS.sky = function (s, o) {
    const n = AS._noise || (AS._noise = AW.noise(9001));
    const y0 = o.y0 || 0, y1 = o.y1 == null ? s.rows : o.y1;
    const dens = o.density == null ? 0.25 : o.density;
    const chars = o.chars || ".:-";
    const t = o.t || 0, wind = o.wind == null ? 0.02 : o.wind;
    const C = s.cols, hf = AS.hashField(s, 7);
    let cf = null;
    if (o.clouds) cf = slowField(s, "sky" + y0 + "_" + y1 + "_" + wind, t, 0.12, (f) => {
      for (let y = y0; y < y1; y++) for (let x = 0; x < C; x++) f[y * C + x] = n.fbm(x * 0.025 - t * wind, y * 0.09, 4);
    });
    for (let y = y0; y < y1; y++) {
      const v = (y - y0) / Math.max(1, y1 - y0);
      const ci = AS.pick(o.pal, v);
      for (let x = 0; x < C; x++) {
        const h = hf[y * C + x];
        let cl = 0;
        if (cf) cl = Math.max(0, cf[y * C + x] - (0.62 - o.clouds * 0.25)) * 2.2;
        if (cl > 0.05) {
          s.put(x, y, cl > 0.5 ? "@" : cl > 0.3 ? "%" : cl > 0.15 ? "~" : "-", AS.pick(o.cloudPal || o.pal, Math.min(1, cl * 1.2)), Math.min(1, 0.25 + cl));
          continue;
        }
        if (h > dens * (0.5 + v)) continue;
        s.put(x, y, chars[(h * 997 | 0) % chars.length], ci, Math.min(1, (0.25 + v * 0.45) * (o.alpha || 1)));
      }
    }
  };

  /** Sterne erzeugen und zeichnen. */
  AS.makeStars = function (s, rnd, density, yMax) {
    const out = [];
    const n = Math.round(s.cols * (yMax || s.rows) * (density || 0.01));
    for (let i = 0; i < n; i++) out.push({ x: (rnd() * s.cols) | 0, y: (rnd() * (yMax || s.rows)) | 0, ph: rnd() * 6.28, sp: 0.4 + rnd() * 2, b: 0.3 + rnd() * 0.7, c: rnd() < 0.15 ? "+" : rnd() < 0.05 ? "*" : "." });
    return out;
  };
  AS.drawStars = function (s, stars, t, col, fade) {
    const f = fade == null ? 1 : fade;
    if (f <= 0.01) return;
    for (const st of stars) {
      if (s.get(st.x, st.y) !== 32) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * st.sp + st.ph);
      s.put(st.x, st.y, st.c, col, st.b * (0.3 + 0.7 * tw) * f);
    }
  };

  /** Runde Scheibe (Mond/Sonne/Planet) in Pixelkoordinaten, schattiert. */
  AS.disc = function (s, cx, cy, r, pal, o) {
    o = o || {};
    const chars = o.chars || " .:-=+*%#@";
    const n = o.craters ? (AS._noise2 || (AS._noise2 = AW.noise(4711))) : null;
    const lx = o.lx == null ? -0.4 : o.lx, ly = o.ly == null ? -0.3 : o.ly;
    const x0 = Math.floor((cx - r) / s.cw), x1 = Math.ceil((cx + r) / s.cw);
    const y0 = Math.floor((cy - r) / s.ch), y1 = Math.ceil((cy + r) / s.ch);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = ((x + 0.5) * s.cw - cx) / r, dy = ((y + 0.5) * s.ch - cy) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      let l = o.flat ? 1 - Math.sqrt(d2) * 0.4 : AW.clamp(0.25 + 0.75 * (nz * 0.7 - dx * lx * -1 * 0.4 - dy * ly * -1 * 0.4), 0, 1);
      if (n) l *= 0.75 + 0.4 * n.fbm(dx * 2.5 + 3, dy * 2.5 + 7, 3);
      if (o.phase != null) { // Sichel: Schatten von rechts
        const sx = dx - o.phase;
        if (sx * sx + dy * dy < 1) l *= 0.12;
      }
      l = AW.clamp(l, 0, 1);
      if (l < 0.05) continue;
      s.put(x, y, chars[Math.min(chars.length - 1, 1 + ((l * (chars.length - 1)) | 0))], AS.pick(pal, l), 0.5 + 0.5 * l);
    }
    if (o.halo) {
      const hr = r * (1 + o.halo);
      for (let y = Math.floor((cy - hr) / s.ch); y <= Math.ceil((cy + hr) / s.ch); y++)
        for (let x = Math.floor((cx - hr) / s.cw); x <= Math.ceil((cx + hr) / s.cw); x++) {
          const d = Math.hypot(((x + 0.5) * s.cw - cx), ((y + 0.5) * s.ch - cy)) / r;
          if (d <= 1 || d > 1 + o.halo || s.get(x, y) !== 32) continue;
          if (AS.hash(x, y, 3) < 0.5) s.put(x, y, ".", AS.pick(pal, 0.5), (1 + o.halo - d) / o.halo * 0.5);
        }
    }
  };

  /** Bergkamm: liefert pro Spalte die oberste Zeile (Float). */
  AS.ridge = function (s, seed, base, amp, freq, sharp) {
    const n = AW.noise(seed);
    const raw = new Float32Array(s.cols);
    let mn = 1e9, mx = -1e9;
    for (let x = 0; x < s.cols; x++) {
      let v = 0, a = 0.5, f = freq || 0.02, norm = 0;
      for (let o = 0; o < 5; o++) {
        let nv = n(x * f, seed * 0.37 + o * 7.1);
        if (sharp) { nv = 1 - Math.abs(nv * 2 - 1); nv *= nv; }
        v += nv * a; norm += a; a *= 0.5; f *= 2.1;
      }
      raw[x] = v / norm;
      mn = Math.min(mn, raw[x]); mx = Math.max(mx, raw[x]);
    }
    // auf volle Höhe strecken, damit jeder Kamm seine Amplitude auch nutzt
    const out = new Float32Array(s.cols);
    for (let x = 0; x < s.cols; x++) out[x] = base - ((raw[x] - mn) / Math.max(1e-6, mx - mn)) * amp;
    return out;
  };

  /**
   * Gebirgskette aus einzelnen Gipfeln mit gleichmäßigen Hängen (wirkt natürlicher als reines Rauschen).
   * base: Zeile des Bergfußes, hMin/hMax: Gipfelhöhe in Zeilen, count: Anzahl Gipfel.
   */
  AS.peaks = function (s, seed, base, hMin, hMax, count) {
    const rnd = AW.rng(seed), n = AW.noise(seed + 1);
    const C = s.cols, out = new Float32Array(C).fill(base);
    const slope0 = s.cw / s.ch;          // 45° im Bild
    const peaks = [];
    for (let k = 0; k < count; k++) peaks.push({ x: (k + 0.2 + rnd() * 0.6) / count * C * 1.2 - C * 0.1, h: hMin + rnd() * (hMax - hMin), sl: slope0 * (0.6 + rnd() * 0.7), sr: slope0 * (0.6 + rnd() * 0.7) });
    for (let x = 0; x < C; x++) {
      let top = 0;
      for (const p of peaks) {
        const dx = x - p.x;
        top = Math.max(top, p.h - Math.abs(dx) * (dx < 0 ? p.sl : p.sr));
      }
      out[x] = base - top - (n.fbm(x * 0.15, seed, 3) - 0.5) * 2.2;
    }
    return out;
  };

  /**
   * Fläche unter einem Kamm füllen. o: { pal, chars, alpha, light (Funktion x,y→0..1), yEnd, edgeChar }
   */
  const ridgeCache = new WeakMap();
  AS.fillRidge = function (s, top, o) {
    // Statische Flächen (Standard) werden gecacht: Schlüssel = Kamm-Array + Palette + Zeichen.
    if (!o.dynamic) {
      let byTop = ridgeCache.get(top);
      if (!byTop) { byTop = new Map(); ridgeCache.set(top, byTop); }
      const key = (o.pal[0] + "," + o.pal[o.pal.length - 1] + "," + o.pal.length) + "|" + (o.chars || "") + "|" + o.yEnd + "|" + o.edgeChar + "|" + o.alpha + "|" + (o.key || "") + "|" + s.cols + "x" + s.rows;
      let rec = byTop.get(key);
      if (!rec || rec.buf !== s.chars) {
        const tmp = { cols: s.cols, rows: s.rows, list: [] };
        const fake = { cols: s.cols, rows: s.rows, cw: s.cw, ch: s.ch, put(x, y, c, col, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) return; tmp.list.push(y * s.cols + x, c.codePointAt(0), col, a); } };
        drawRidge(fake, top, o);
        rec = { buf: s.chars, idx: new Int32Array(tmp.list.length / 4), code: new Uint32Array(tmp.list.length / 4), col: new Uint16Array(tmp.list.length / 4), a: new Float32Array(tmp.list.length / 4) };
        for (let k = 0, j = 0; k < tmp.list.length; k += 4, j++) { rec.idx[j] = tmp.list[k]; rec.code[j] = tmp.list[k + 1]; rec.col[j] = tmp.list[k + 2]; rec.a[j] = tmp.list[k + 3]; }
        if (byTop.size > 40) byTop.clear();
        byTop.set(key, rec);
      }
      const { idx, code, col, a } = rec, ch = s.chars, fg = s.fg, al = s.alpha;
      for (let j = 0; j < idx.length; j++) { const i = idx[j]; ch[i] = code[j]; fg[i] = col[j]; al[i] = a[j]; }
      return;
    }
    drawRidge(s, top, o);
  };
  function drawRidge(s, top, o) {
    const chars = o.chars || ".:;=+x";
    const yEnd = o.yEnd == null ? s.rows : o.yEnd;
    for (let x = 0; x < s.cols; x++) {
      const t0 = Math.max(0, Math.floor(top[x]));
      for (let y = t0; y < yEnd; y++) {
        const h = AS.hash(x, y, 11);
        let l = o.light ? o.light(x, y, y - top[x]) : 0.5;
        l = AW.clamp(l + (h - 0.5) * 0.15, 0, 1);
        let c;
        if (y === t0 && o.edge !== false) {
          const dl = (top[x - 1] == null ? top[x] : top[x - 1]) - (top[x + 1] == null ? top[x] : top[x + 1]);
          c = dl > 0.6 ? "/" : dl < -0.6 ? "\\" : (o.edgeChar || "_");
        } else c = chars[Math.min(chars.length - 1, (l * chars.length) | 0)];
        if (c === " ") continue;
        s.put(x, y, c, AS.pick(o.pal, l), (o.alpha == null ? 0.9 : o.alpha) * (0.55 + 0.45 * l));
      }
    }
  }

  /** Nadelbaum (Tanne) mit Spitze bei (x, yTop), Höhe h Zeilen. */
  AS.pine = function (s, x, yTop, h, col, trunkCol, a, sway) {
    a = a == null ? 1 : a;
    for (let k = 0; k < h; k++) {
      const y = yTop + k;
      const w = Math.max(0, Math.round((k / h) * h * 0.55 * (0.75 + 0.25 * ((k % 3) / 2))));
      const off = Math.round((sway || 0) * (1 - k / h));
      for (let dx = -w; dx <= w; dx++) {
        const ch = k === 0 ? "^" : dx === -w ? "/" : dx === w ? "\\" : ((k + dx) & 1 ? "^" : "*");
        s.put(x + dx + off, y, ch, col, a);
      }
    }
    s.put(x, yTop + h, "|", trunkCol || col, a);
  };

  /** Laub-/Rundbaum als Blob mit Stamm. */
  const treeCache = new Map();
  AS.roundTree = function (s, x, yBase, h, pal, trunkCol, t, seed) {
    const key = x + "," + yBase + "," + h + "," + pal[0] + "," + pal.length + "," + trunkCol + "," + (seed || 1);
    let rec = treeCache.get(key);
    if (!rec || rec.buf !== s.chars) {
      const list = [];
      const fake = { cols: s.cols, rows: s.rows, cw: s.cw, ch: s.ch, put(px, py, c, col, a) { px |= 0; py |= 0; if (px < 0 || py < 0 || px >= s.cols || py >= s.rows) return; list.push(py * s.cols + px, c.codePointAt(0), col, a); } };
      drawRoundTree(fake, x, yBase, h, pal, trunkCol, 0, seed);
      rec = { buf: s.chars, list };
      if (treeCache.size > 300) treeCache.clear();
      treeCache.set(key, rec);
    }
    const L = rec.list;
    for (let k = 0; k < L.length; k += 4) { const i = L[k]; s.chars[i] = L[k + 1]; s.fg[i] = L[k + 2]; s.alpha[i] = L[k + 3]; }
  };
  function drawRoundTree(s, x, yBase, h, pal, trunkCol, t, seed) {
    const r = h * 0.32;
    for (let y = Math.round(yBase - h); y <= yBase - h * 0.38; y++) {
      const dy = (y - (yBase - h * 0.7)) / r;
      const half = Math.sqrt(Math.max(0, 1 - dy * dy)) * r * (s.ch / s.cw) * 0.8;
      for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
        const hh = AS.hash(x + dx, y, seed || 1);
        if (hh < 0.12) continue;
        const l = AW.clamp(0.55 - dy * 0.3 - dx / (r * 4) + (hh - 0.5) * 0.3 + 0.08 * Math.sin((t || 0) * 1.3 + hh * 6), 0, 1);
        s.put(x + dx, y, "%&8@#o*"[(hh * 70 | 0) % 7], AS.pick(pal, l), 0.6 + 0.4 * l);
      }
    }
    for (let y = Math.round(yBase - h * 0.45); y <= yBase; y++) { s.put(x - 1, y, "(", trunkCol, 0.8); s.put(x, y, "#", trunkCol, 1); s.put(x + 1, y, ")", trunkCol, 0.8); }
  }

  /** Partikelsystem für Regen. */
  AS.Rain = function (s, rnd, amount) {
    this.drops = [];
    const n = Math.round(s.cols * s.rows * 0.02 * (amount == null ? 1 : amount));
    for (let i = 0; i < n; i++) this.drops.push({ x: rnd() * s.cols, y: rnd() * s.rows, z: 0.3 + rnd() * 0.7 });
    this.rnd = rnd;
  };
  AS.Rain.prototype.draw = function (s, dt, o) {
    const wind = o.wind || 0, speed = o.speed || 35, floor = o.floor == null ? s.rows : o.floor;
    const ch = wind > 0.3 ? "/" : wind < -0.3 ? "\\" : "|";
    for (const d of this.drops) {
      d.y += speed * d.z * dt; d.x += wind * 10 * d.z * dt;
      const fl = typeof floor === "number" ? floor : floor[(d.x | 0)] || s.rows;
      if (d.y >= fl) {
        if (o.splash && this.rnd() < 0.3) o.splash(d.x, fl - 1);
        d.y = -this.rnd() * 6; d.x = this.rnd() * (s.cols + 20) - 10; continue;
      }
      if (d.x < 0) d.x += s.cols; else if (d.x >= s.cols) d.x -= s.cols;
      const col = o.colorAt ? o.colorAt(d.x, d.y, d.z) : o.col;
      s.put(d.x, d.y, d.z < 0.5 ? "'" : ch, col, (o.alpha || 0.6) * (0.4 + d.z * 0.6));
      if (d.z > 0.75) s.put(d.x - wind * 0.6, d.y - 1, ch, col, (o.alpha || 0.6) * 0.5);
    }
  };

  /** Partikelsystem für Schnee. */
  AS.Snow = function (s, rnd, amount) {
    this.flakes = [];
    const n = Math.round(s.cols * s.rows * 0.012 * (amount == null ? 1 : amount));
    for (let i = 0; i < n; i++) this.flakes.push({ x: rnd() * s.cols, y: rnd() * s.rows, z: 0.3 + rnd() * 0.7, ph: rnd() * 6.28 });
    this.rnd = rnd;
  };
  AS.Snow.prototype.draw = function (s, t, dt, o) {
    const wind = o.wind || 0, floor = o.floor == null ? s.rows : o.floor;
    for (const f of this.flakes) {
      f.y += (2 + f.z * 4) * dt * (o.speed || 1);
      f.x += (wind * 6 * f.z + Math.sin(t * 1.3 + f.ph) * 0.8) * dt;
      const fl = typeof floor === "number" ? floor : floor[(f.x | 0)] || s.rows;
      if (f.y >= fl) { if (o.land) o.land(f.x | 0); f.y = -1; f.x = this.rnd() * s.cols; continue; }
      if (f.x < 0) f.x += s.cols; else if (f.x >= s.cols) f.x -= s.cols;
      s.put(f.x, f.y, f.z > 0.8 ? "*" : f.z > 0.5 ? "+" : ".", o.col, 0.4 + f.z * 0.6);
    }
  };

  /** Glühwürmchen / schwebende Lichtpunkte. */
  AS.Fireflies = function (s, rnd, n, area) {
    this.list = [];
    this.area = area || [0, 0, s.cols, s.rows];
    for (let i = 0; i < n; i++) this.list.push({ x: this.area[0] + rnd() * (this.area[2] - this.area[0]), y: this.area[1] + rnd() * (this.area[3] - this.area[1]), ph: rnd() * 6.28, sp: 0.5 + rnd() * 1.5, vx: 0, vy: 0 });
    this.rnd = rnd;
  };
  AS.Fireflies.prototype.draw = function (s, t, dt, pal) {
    const [x0, y0, x1, y1] = this.area;
    for (const f of this.list) {
      f.vx += (this.rnd() - 0.5) * dt * 6; f.vy += (this.rnd() - 0.5) * dt * 3;
      f.vx *= 0.97; f.vy *= 0.97;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < x0 || f.x > x1) f.vx *= -1, f.x = AW.clamp(f.x, x0, x1);
      if (f.y < y0 || f.y > y1) f.vy *= -1, f.y = AW.clamp(f.y, y0, y1);
      const glow = Math.max(0, Math.sin(t * f.sp + f.ph));
      if (glow < 0.15) continue;
      s.put(f.x, f.y, glow > 0.8 ? "*" : glow > 0.5 ? "+" : ".", AS.pick(pal, glow), 0.4 + 0.6 * glow);
      if (glow > 0.7) for (const [dx, dy] of [[-1, 0], [1, 0]]) if (s.get(f.x + dx, f.y + dy) === 32) s.put(f.x + dx, f.y + dy, ".", AS.pick(pal, 0.3), glow * 0.35);
    }
  };

  /**
   * Wasserspiegelung: kopiert Zeilen oberhalb der Wasserlinie gespiegelt nach unten,
   * mit Wellenversatz und Abdunklung. Muss nach dem Zeichnen der Szene aufgerufen werden.
   * o: { line, y1, t, amp, dim, tint (Farbindex oder null), waveChars }
   */
  AS.reflect = function (s, o) {
    const C = s.cols, line = o.line, y1 = o.y1 == null ? s.rows : o.y1, t = o.t || 0;
    const amp = o.amp == null ? 1.2 : o.amp, dim = o.dim == null ? 0.55 : o.dim;
    for (let y = line; y < y1; y++) {
      const d = y - line;
      const srcY = line - 1 - Math.round(d * (o.squash || 1));
      if (srcY < 0) break;
      const off = Math.round(Math.sin(y * 0.9 + t * 1.6) * amp * (0.4 + d / (y1 - line)) + Math.sin(y * 0.33 - t * 0.9) * amp * 0.6);
      for (let x = 0; x < C; x++) {
        const sx = x + off;
        const i = y * C + x;
        if (sx < 0 || sx >= C) continue;
        const j = srcY * C + sx;
        const a = s.alpha[j];
        if (a > 0.02 && s.chars[j] !== 32) {
          s.chars[i] = AS.hash(x, y, (t * 3) | 0) < 0.15 ? 126 : s.chars[j];
          s.fg[i] = o.tint != null && AS.hash(x, y, 5) < 0.3 ? o.tint : s.fg[j];
          s.alpha[i] = a * dim * (1 - d / (y1 - line) * 0.5);
        } else if (o.waveCol != null && AS.hash(x + ((t * 2) | 0), y, 9) < 0.08) {
          s.chars[i] = 126; s.fg[i] = o.waveCol; s.alpha[i] = 0.25;
        }
      }
    }
  };

  /** Nebelband über einen Zeilenbereich. */
  AS.mist = function (s, y0, y1, t, col, strength, speed) {
    const n = AS._noise3 || (AS._noise3 = AW.noise(1234));
    const C = s.cols, Y0 = Math.max(0, y0), Y1 = Math.min(s.rows, y1);
    const mf = slowField(s, "mist" + y0 + "_" + y1 + "_" + (speed || 0.1), t, 0.1, (f) => {
      for (let y = Y0; y < Y1; y++) for (let x = 0; x < C; x++) f[y * C + x] = n.fbm(x * 0.03 - t * (speed || 0.1), y * 0.25, 3);
    });
    for (let y = Y0; y < Y1; y++) for (let x = 0; x < C; x++) {
      const m = mf[y * C + x];
      const fade = 1 - Math.abs((y - y0) / (y1 - y0) * 2 - 1);
      const a = (m - 0.45) * 2.2 * (strength || 1) * fade;
      if (a <= 0.05) continue;
      if (s.get(x, y) !== 32 && a < 0.35) continue;
      s.put(x, y, a > 0.5 ? "≈" : a > 0.3 ? "~" : "-", col, Math.min(0.85, a));
    }
  };

  /** Blitz: verzweigter Pfad von oben nach unten. Gibt Liste von [x,y,char] zurück. */
  AS.bolt = function (rnd, x, y0, y1, spread) {
    const pts = [];
    function go(x, y, len, depth) {
      for (let k = 0; k < len && y < y1; k++) {
        const dx = rnd() < 0.5 ? -1 : 1;
        x += dx * (rnd() < 0.7 ? 1 : 2);
        pts.push([x, y, dx < 0 ? "/" : "\\"]);
        y++;
        if (depth < 3 && rnd() < 0.06) go(x, y, (len - k) * 0.5, depth + 1);
      }
    }
    go(x, y0, y1 - y0, 0);
    return pts;
  };
})();
