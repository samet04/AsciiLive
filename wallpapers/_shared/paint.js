/* AsciiPaint – gemalte Pixel-Art-Landschaften aus Zeichen.
 * Lizenz: CC BY-NC-SA 4.0
 *
 * Eine Szene wird beim Start einmal gemalt: Jede Zelle bekommt Material, Helligkeit, Schneefläche, Wind und Tiefe. Die Farbe kommt erst
 * auf der Grafikkarte dazu, aus einer Palette pro Material und Jahreszeit. So lassen sich Jahreszeit, Tageszeit, Wetter und Licht stufenlos
 * ändern, ohne neu zu malen, und der Prozessor hat fast nichts zu tun.
 *
 *   AsciiPaint({ props: {...}, line: 120, ramps: { gras: { fr: "#..,#..", so: ..., he: ..., wi: ... } }, paint(P, M) { ... } });
 *
 * Einheiten beim Malen: x = 0 in der Mitte, y von oben nach unten, das Bild ist 180 hoch (hochkant kommen oben Himmel und unten Vordergrund dazu).
 */
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, min, max, abs, sqrt, floor, round, hypot, PI, exp, pow } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = (h) => { const n = parseInt(h.trim().replace("#", ""), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const SEASONS = ["fr", "so", "he", "wi"], RAMP = 16;
  // Zeichen je Oberfläche: Feld, Laub, Wasser, Wasserfall, Gras, Holz und Stein, Himmel, Licht
  const SETS = ["#%8&B@WM", "&%@8*o#a", "~=-~=~-=", "|!|:|i|l", "\\/|vY/\\w", "=#H=N#TE", ".:-.'::.", "@#%&@W8M"];

  // ---------------------------------------------------------------- Rauschen (gleich bei jedem Start)
  const hash = (x, y, s) => { let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1274126177 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const vn = (x, y, s) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), u), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v); };
  const fbm = (x, y, s, n) => { let a = 0.5, r = 0, t = 0; for (let i = 0; i < (n || 4); i++) { r += a * vn(x, y, (s || 0) + i * 17); t += a; a *= 0.5; x = x * 2.03 + 3.1; y = y * 2.03 + 1.7; } return r / t; };
  const ridge = (x, y, s, n) => { let a = 0.5, r = 0, t = 0; for (let i = 0; i < (n || 5); i++) { const v = 1 - abs(vn(x, y, s + i * 31) * 2 - 1); r += a * v * v; t += a; a *= 0.52; x = x * 2.05 + 5.3; y = y * 2.05 + 2.9; } return r / t; };
  function rand(seed) { let a = seed | 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------------------------------------------------------------- Malkasten
  function painter(C, R, U, top, seed) {
    const n = C * R, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4), WU = C / U, L = [-0.52, -0.66, 0.54], r = rand(seed || 7), lamps = [];
    const P = {
      C, R, U, W: WU, top, bottom: top + R / U, a, b, r, vn, fbm, ridge, hash, lerp, sm, clamp, lamps, light: L,
      cx: (x) => (x + WU / 2) * U, cy: (y) => (y - top) * U,
      /** jede Zelle eines Rechtecks: f(x, y, index, spalte, zeile) */
      each(x0, y0, x1, y1, f) { const a0 = max(0, floor(P.cx(x0))), a1 = min(C - 1, Math.ceil(P.cx(x1))), b0 = max(0, floor(P.cy(y0))), b1 = min(R - 1, Math.ceil(P.cy(y1))); for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) f((i + 0.5) / U - WU / 2, (j + 0.5) / U + top, j * C + i, i, j); },
      /** Material, Helligkeit 0..1, Schnee 0..1, Wind 0..1, Tiefe 0 (nah) .. 1 (fern) */
      set(i, m, s, snow, sway, depth) { const k = i * 4; a[k] = m * 8; a[k + 1] = clamp(s, 0, 1) * 255; a[k + 2] = clamp(snow || 0, 0, 1) * 255; a[k + 3] = clamp(sway || 0, 0, 1) * 255; if (depth != null) b[k] = clamp(depth, 0, 1) * 255; b[k + 1] = 0; b[k + 3] = 0; },
      mat: (i) => a[i * 4] >> 3, extra(i, v) { b[i * 4 + 3] = clamp(v, 0, 1) * 255; }, glow(i, v) { b[i * 4 + 1] = clamp(v, 0, 1) * 255; },
      dim(i, k) { a[i * 4 + 1] = clamp(a[i * 4 + 1] * k, 0, 255); }, snowAt(i, v) { a[i * 4 + 2] = clamp(v, 0, 1) * 255; },
      /** Fläche unter einer Kurve */
      ground(x0, x1, edge, y1, f) { P.each(x0, top, x1, y1, (x, y, i, c, q) => { const e = edge(x); if (y >= e) f(x, y, i, y - e, c, q); }); },
      /** Vieleck */
      poly(pts, f) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); } P.each(x0, y0, x1, y1, (x, y, i, c, q) => { let on = false; for (let k = 0, j = pts.length - 1; k < pts.length; j = k++) { const A = pts[k], B = pts[j]; if ((A[1] > y) !== (B[1] > y) && x < (B[0] - A[0]) * (y - A[1]) / (B[1] - A[1]) + A[0]) on = !on; } if (on) f(x, y, i, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0), c, q); }); },
      /** dicke Linie; f(x, y, i, u entlang, v quer -1..1) */
      line(x0, y0, x1, y1, w0, w1, f) { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6, l = sqrt(l2), w = max(w0, w1) / 2 + 1 / U; P.each(min(x0, x1) - w, min(y0, y1) - w, max(x0, x1) + w, max(y0, y1) + w, (x, y, i, c, q) => { const u = clamp(((x - x0) * dx + (y - y0) * dy) / l2, 0, 1), px = x - x0 - dx * u, py = y - y0 - dy * u, h = max(0.52 / U, lerp(w0, w1, u) / 2), d = hypot(px, py); if (d <= h) f(x, y, i, u, (px * dy - py * dx) / l / h, c, q); }); },

      /** Berge: Grate als Höhenfeld, Licht von links oben */
      peaks(m, edge, base, o) { o = o || {}; const sc = o.scale || 0.03, sd = o.seed || 3; P.ground(-WU / 2, WU / 2, edge, base, (x, y, i, d) => {
        const w = fbm(x * sc * 0.7, y * sc * 0.7, sd + 40, 3) * 0.8, H = (X, Y) => ridge(X * sc + w, Y * sc * 0.62 + w * 0.6, sd, 5), e = 1.4, h = H(x, y), gx = (H(x + e, y) - h) / e / sc, gy = (H(x, y + e) - h) / e / sc;
        const s = clamp(0.50 - gx * 0.34 * (o.k || 1) - gy * 0.10 + (h - 0.5) * 0.35, 0.03, 1), fall = d / (base - (y - d)); P.set(i, m, s * lerp(1, 0.86, fall), clamp((o.snow == null ? 1 : o.snow) * (1.15 - fall * 1.5) + (s - 0.45) * 0.9, 0, 1), 0, o.depth == null ? 0.8 : o.depth); }); },

      /** Felswand: Blöcke mit Fugen, Bändern und hellen Oberkanten. inside(x, y) > 0 = Fels, der Wert ist der Abstand zum Rand */
      rock(m, x0, y0, x1, y1, inside, o) { o = o || {}; const bw = o.bw || 13, bh = o.bh || 9, sd = o.seed || 5, lit = o.lit || 0; P.each(x0, y0, x1, y1, (x, y, i, c, q) => {
        const e = inside(x, y); if (e <= 0) return; const wx = x + (fbm(x * 0.05, y * 0.05, sd, 3) - 0.5) * 16, wy = y + (fbm(x * 0.045, y * 0.07, sd + 9, 3) - 0.5) * 13 + x * (o.tilt || 0);
        const row = floor(wy / bh), ox = hash(row, 3, sd) * bw, col = floor((wx + ox) / bw), u = (wx + ox) / bw - col, v = wy / bh - row, t = hash(col, row, sd + 1), cr = min(u, 1 - u) * bw, cb = min(v, 1 - v) * bh;
        let s = 0.40 + (t - 0.5) * 0.24 + (0.5 - u) * 0.26 + (0.42 - v) * 0.34 + (fbm(x * 0.28, y * 0.42, sd + 2, 3) - 0.5) * 0.42; if (cr < 1.0 && t > 0.25) s -= 0.26; if (v < 0.16) s += 0.18; if (cb < 0.9 && v > 0.5) s -= 0.24; s += lit * (0.5 - (x - x0) / (x1 - x0)) + (e < 1.6 ? 0.10 : 0);
        P.set(i, m, clamp(s, 0.02, 1), v < 0.22 && t > 0.2 ? 0.95 - v * 1.4 : e < 2 ? 0.8 : 0.15 + 0.25 * vn(x * 0.4, y * 0.8, sd), 0, o.depth || 0); if (o.after) o.after(x, y, i, u, v, t, e, c, q); }); },

      /** Laubkrone aus Ballen [x, y, rx, ry]; hinten zuerst. Jeder Ballen ist oben hell und unten dunkel. */
      crown(m, balls, o) { o = o || {}; const rag = o.rag == null ? 0.34 : o.rag, sd = o.seed || 11, dep = o.depth || 0, sway = o.sway == null ? 0.7 : o.sway; let bi = 0; const y0 = min(...balls.map((q) => q[1] - q[3])), y1 = max(...balls.map((q) => q[1] + q[3])); for (const [bx, by, rx, ry] of balls) { bi++; const tone = (hash(bi, 7, sd) - 0.5) * 0.10; P.each(bx - rx * 1.35, by - ry * 1.35, bx + rx * 1.35, by + ry * 1.35, (x, y, i, c, q) => {
        const nx = (x - bx) / rx, ny = (y - by) / ry, leaf = hash(c >> 1, q, sd + bi), d = hypot(nx, ny) + (vn(x * 0.42, y * 0.55, sd + bi) - 0.5) * rag * 1.7 + (leaf - 0.5) * rag * 0.75; if (d > 1) return; const nz = sqrt(max(0, 1 - min(1, nx * nx + ny * ny)));
        let s = 0.44 + 0.46 * (nx * L[0] + ny * L[1] + nz * L[2] * 0.55) + (vn(x * 0.62, y * 0.85, sd + 5) - 0.5) * 0.34 + (hash(c, q, sd) - 0.5) * 0.12 + tone - 0.10 * (y - y0) / (y1 - y0); if (d > 0.80 && ny > 0.1) s -= 0.12; if (d > 0.82 && ny < -0.2) s += 0.10;
        P.set(i, m, clamp(s, 0.02, 1), clamp(0.62 - ny * 0.6 + (leaf - 0.5) * 0.5, 0, 1), sway * (0.35 + 0.65 * (y1 - y) / (y1 - y0 + 1)), dep); }); } },

      /** Stamm mit Ästen. o: mat, spread, depth, levels; liefert die Astspitzen */
      trunk(x, y, h, w, o) { o = o || {}; const tips = [], bark = (x0, y0, x1, y1, w0, w1) => P.line(x0, y0, x1, y1, w0, w1, (X, Y, i, u, v, c, q) => P.set(i, o.mat, clamp(0.44 - v * 0.34 + (vn(X * 1.3 + v, Y * 0.35, 3) - 0.5) * 0.36, 0, 1), v < -0.3 ? 0.55 : 0.1, 0, o.depth || 0));
        const go = (X, Y, a, l, W, lv) => { let px = X, py = Y; const n = lv ? 3 : 5; for (let i = 0; i < n; i++) { a += (r() - 0.5) * (lv ? 0.42 : 0.24) + (lv ? 0 : (o.lean || 0)); const nx = px + cos(a) * l / n, ny = py + sin(a) * l / n, w0 = lerp(W, W * 0.62, i / n), w1 = lerp(W, W * 0.62, (i + 1) / n); bark(px, py, nx, ny, w0, w1); px = nx; py = ny; } tips.push([px, py, lv]); if (lv < (o.levels || 3)) { const k = lv ? 2 : 3; for (let i = 0; i < k; i++) { const q = k === 1 ? 0 : i / (k - 1) * 2 - 1; go(px, py, a + q * (o.spread || 0.62) + (r() - 0.5) * 0.2, l * (0.62 + r() * 0.16), W * 0.58, lv + 1); } } };
        for (const q of [-1, 0.2, 1]) bark(x + q * w * 0.3, y - w * 0.7, x + q * w * 1.05, y + w * 0.12, w * 0.5, w * 0.16); go(x, y, -PI / 2, h, w, 0); return tips.filter((q) => q[2] === (o.levels || 3)); },

      /** Tanne */
      fir(m, x, y, h, w, o) { o = o || {}; const sd = o.seed || floor(x * 13 + y), n = max(4, round(h / 4.2)), sway = o.sway == null ? 0.35 : o.sway; if (o.wood) P.line(x, y - h * 0.2, x, y, w * 0.12, w * 0.14, (X, Y, i, u, v) => P.set(i, o.wood, 0.3 - v * 0.2, 0, 0, o.depth || 0)); P.each(x - w * 0.62, y - h, x + w * 0.62, y - h * 0.06, (X, Y, i, c, q) => {
        const v = (Y - (y - h)) / (h * 0.94); if (v <= 0 || v >= 1) return; const k = v * n, tier = floor(k), f = k - tier, half = w * 0.5 * (pow(v, 0.86) * 0.62 + f * 0.36 * (0.35 + v * 0.65)) + 0.35, dx = X - x + (hash(tier, 1, sd) - 0.5) * w * 0.07, e = half * (0.86 + 0.28 * hash(c, tier, sd)); if (abs(dx) > e) return;
        const s = 0.40 - dx / half * 0.17 - (f - 0.35) * 0.34 + (hash(c, q, sd) - 0.5) * 0.22 + (f > 0.72 ? 0.10 : 0) + (o.tone || 0); P.set(i, m, clamp(s, 0.02, 1), clamp(1.0 - f * 1.15 + (hash(c, q, sd + 1) - 0.5) * 0.5, 0, 1), sway * (1 - v), o.depth || 0); }); },

      /** Wiese: Büschel, Schatten, Blumen */
      meadow(m, x0, x1, edge, y1, o) { o = o || {}; const sd = o.seed || 21; P.ground(x0, x1, (x) => edge(x) - 1.4 * vn(x * 1.1, 2, sd) - (hash(floor(x * U), 5, sd) > 0.72 ? 1.1 : 0), y1, (x, y, i, d, c, q) => {
        if (o.inside && !o.inside(x, y)) return; const big = fbm(x * 0.045, y * 0.10, sd, 3), tuft = vn(x * 0.55, y * 1.15, sd + 3), blade = hash(c, q >> 1, sd); let s = 0.50 + (big - 0.5) * 0.75 + (tuft - 0.5) * 0.34 + (blade - 0.5) * 0.20 - (o.fade == null ? 0.004 : o.fade) * d; if (d < 1.6) s += 0.16;
        const f = o.flowers && blade > 1 - o.flowers * (0.35 + big) && tuft > 0.44; P.set(i, f ? o.bloom : m, f ? 0.45 + hash(c, q, sd + 1) * 0.55 : clamp(s, 0.02, 1), clamp(0.72 + (tuft - 0.5) * 0.6 + (big - 0.5) * 0.5, 0, 1), d < 3 ? 0.25 : 0.10, o.depth || 0); }); },

      /** runder Stein */
      stone(m, x, y, rx, ry, o) { o = o || {}; const sd = o.seed || floor(x * 7 + y * 3); P.each(x - rx * 1.2, y - ry * 1.2, x + rx * 1.2, y + ry * 0.7, (X, Y, i, c, q) => { const nx = (X - x) / rx, ny = (Y - y) / ry, d = hypot(nx, ny * (ny > 0 ? 1.7 : 1)) + (vn(X * 0.5, Y * 0.5, sd) - 0.5) * 0.35; if (d > 1) return; const s = 0.42 + 0.44 * (nx * L[0] + ny * L[1]) + (vn(X * 0.55, Y * 0.75, sd + 1) - 0.5) * 0.34 - (ny > 0.25 ? 0.16 : 0); P.set(i, m, clamp(s, 0.03, 1), clamp(0.55 - ny * 0.9, 0, 1), 0, o.depth || 0); }); },
      /** Busch */
      bush(m, x, y, w, h, o) { const k = max(3, round(w / 6)), q = []; for (let i = 0; i < k; i++) { const u = i / (k - 1) * 2 - 1; q.push([x + u * w * 0.36, y - h * (0.42 + 0.22 * (1 - u * u)) + (r() - 0.5) * h * 0.15, w * 0.24, h * 0.42]); } P.crown(m, q, Object.assign({ sway: 0.25, seed: floor(x * 5 + 77) }, o)); },
      /** Lichtquelle: leuchtet nachts und färbt ihre Umgebung */
      lamp(x, y, rad, power) { lamps.push([x, y, rad, power == null ? 1 : power]); },
      /** leuchtendes Fenster */
      window(x0, y0, x1, y1, m) { P.each(x0, y0, x1 - 0.5 / U, y1 - 0.5 / U, (x, y, i, c, q) => { const u = (x - x0) / (x1 - x0), v = (y - y0) / (y1 - y0), bar = (x1 - x0) * U > 4 && abs(u - 0.5) < 0.6 / ((x1 - x0) * U); P.set(i, m, bar ? 0.1 : 0.62 - v * 0.25, 0, 0); P.glow(i, bar ? 0.25 : 1); }); },
      /** geschwungenes Dach: oben Breite w0, an der Traufe w1 (halb), Ecken hochgezogen */
      roof(m, x, y, w0, w1, h, trim) { P.each(x - w1 - 1, y - 3, x + w1 + 1, y + h + 1, (X, Y, i, c, q) => { const k = abs(X - x) / w1, lift = 3.4 * pow(k, 3.2), v = (Y - y + lift) / h; if (v < 0 || v > 1) return; const half = lerp(w0, w1, pow(v, 1.7)); if (abs(X - x) > half) return; const rib = c % 3 === 0 ? 0.13 : 0, edge = v > 0.84; P.set(i, edge && trim ? trim : m, edge ? 0.74 - (X - x) / w1 * 0.2 : clamp(0.74 - v * 0.42 - (X - x) / w1 * 0.20 - rib + (hash(c, q >> 1, 3) - 0.5) * 0.08, 0.05, 1), edge ? 0.5 : 1, 0, 0); }); P.each(x - w1 * 0.8, y + h, x + w1 * 0.8, y + h + 1.2, (X, Y, i) => P.dim(i, 0.55)); },
      /** hängende Papierlaterne */
      lantern(m, g, x, y, k) { P.line(x, y - 2.6 * k, x, y - k, 0.5, 0.5, (X, Y, i) => P.set(i, m, 0.3, 0, 0, 0)); P.each(x - 1.5 * k, y - 1.7 * k, x + 1.5 * k, y + 1.9 * k, (X, Y, i) => { const u = (X - x) / (1.5 * k), v = (Y - y) / (1.9 * k); if (abs(u) > sqrt(max(0, 1 - v * v * 0.6))) return; const e = abs(v) > 0.78; P.set(i, e ? m : g, e ? 0.35 : 0.8 - abs(u) * 0.3, 0, 0, 0); if (!e) P.glow(i, 1); }); P.lamp(x, y, 14 * k, 0.6); },
      /** Steinlaterne; y = Fuß */
      stoneLamp(m, g, x, y, k) { const box = (a, b, c, d, s) => P.each(x + a * k, y + b * k, x + c * k, y + d * k, (X, Y, i) => P.set(i, m, s - (X - x) / (4 * k) * 0.22, b < -9.5 ? 0.95 : 0.2, 0, 0)); box(-2.4, -1.4, 2.4, 0, 0.6); box(-0.9, -6, 0.9, -1.4, 0.5); box(-2.2, -7, 2.2, -5.8, 0.66); box(-1.9, -10, 1.9, -7, 0.42); P.each(x - 1.1 * k, y - 9.6 * k, x + 1.1 * k, y - 7.4 * k, (X, Y, i) => { P.set(i, g, 0.8, 0, 0, 0); P.glow(i, 1); }); box(-3.3, -11, 3.3, -9.9, 0.72); box(-1.8, -12.2, 1.8, -11, 0.8); P.lamp(x, y - 8.4 * k, 17 * k, 0.7); },
      finish() { // Lampenlicht einmal verteilen
        for (const [lx, ly, rad, pw] of lamps) P.each(lx - rad, ly - rad, lx + rad, ly + rad, (x, y, i) => { const d = hypot(x - lx, (y - ly) * 1.15) / rad; if (d < 1) b[i * 4 + 2] = min(255, b[i * 4 + 2] + pow(1 - d, 2.1) * 255 * pw); }); },
    };
    return P;
  }

  /** Wolkenband (waagerecht nahtlos): rot = Helligkeit, grün = Deckung */
  function clouds(seed) {
    const W = 512, H = 128, d = new Uint8Array(W * H * 4), r = rand(seed), puff = (cx, cy, rx, ry, top, bot, sd) => { for (let y = floor(cy - ry * 1.3); y <= min(bot, cy + ry); y++) for (let x = floor(cx - rx * 1.3); x <= cx + rx * 1.3; x++) { if (y < 0 || y >= H) continue; const nx = (x - cx) / rx, ny = (y - cy) / ry, q = hypot(nx, ny) + (vn(x * 0.19, y * 0.24, sd) - 0.5) * 0.42; if (q > 1) continue; const i = (y * W + ((x % W) + W) % W) * 4, s = clamp(0.60 - ny * 0.42 - nx * 0.20 + (vn(x * 0.15, y * 0.2, sd + 1) - 0.5) * 0.45 - sm(top, bot, y) * 0.30, 0, 1); d[i] = s * 255; d[i + 1] = 255; } };
    for (let k = 0; k < 9; k++) { const cx = (k + r() * 0.7) * W / 9, big = r() ** 1.4, w = 16 + big * 44, bot = 44 + r() * 72, h = w * (0.30 + r() * 0.18), n = 5 + floor(w / 7); for (let i = 0; i < n; i++) { const u = r() * 2 - 1, rr = (1 - u * u * 0.75) * h * (0.45 + r() * 0.4) + 2; puff(cx + u * w * 0.8, bot - rr * 0.6 - (1 - abs(u)) * h * r() * 0.8, rr * 1.45, rr, bot - h * 1.6, bot, k * 9 + i); } }
    for (let k = 0; k < 13; k++) { const cx = r() * W, y = 8 + r() * 104, w = 14 + r() * 34; for (let x = -w; x < w; x++) { const t = 1 - abs(x / w), i = ((y + round(sin(x * 0.2) * 0.8) | 0) * W + (((cx + x | 0) % W) + W) % W) * 4; if (t > hash(x + 99, k, 5) * 0.5 && d[i + 1] === 0) { d[i] = 150; d[i + 1] = 150; } } } // Schleier
    return { W, H, d };
  }

  // ---------------------------------------------------------------- Shader
  const NOISE = `float h2(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fbm(vec2 p){ return vn(p)*0.53+vn(p*2.03+7.1)*0.27+vn(p*4.1+3.7)*0.13+vn(p*8.2+1.3)*0.07; }`;
  const QV = "layout(location=0) in vec2 v; out vec2 q; void main(){ q=v*0.5+0.5; gl_Position=vec4(v,0.0,1.0); }";
  const SCENE = `in vec2 q; layout(location=0) out vec4 o; uniform sampler2D uA,uB,uRamp,uCloud; uniform ivec2 uN; uniform float uT,uU,uTop,uLine,uHor,uSeason,uTurn,uSnow,uNight,uDusk,uLamp,uWind,uMist,uCover,uRain,uFlash,uRays; uniform vec3 uSun,uSkyA,uSkyB,uSkyC,uCloudA,uCloudB,uHaze; uniform vec4 uOrb,uMoon,uMouse; uniform vec4 uRing[4]; uniform vec2 uGust;
    ${NOISE}
    vec3 ramp(float m,float s,int k){ return texelFetch(uRamp,ivec2(int(clamp(s,0.0,1.0)*${RAMP - 1}.0+0.5),int(m)*4+k),0).rgb; }
    vec3 mood(vec3 c,float s){ vec3 n=vec3(dot(c,vec3(0.3,0.55,0.15))); n=mix(n,c,0.42); n=n/(1.0+0.55*n)*vec3(0.37,0.51,0.92)+vec3(0.016,0.026,0.062)+vec3(0.10,0.15,0.30)*smoothstep(0.62,1.0,s)*0.7; vec3 d=c*uSun; d=mix(d,d*vec3(1.16,0.80,0.66)+vec3(0.05,0.0,0.03),uDusk*0.75); return mix(d,n,uNight); }
    vec3 sky(vec2 u,vec2 id){ float y=clamp((u.y-uTop)/(uHor-uTop),0.0,1.0); y=floor(y*26.0+h2(id)*0.9)/26.0; vec3 c=y<0.55?mix(uSkyA,uSkyB,y/0.55):mix(uSkyB,uSkyC,(y-0.55)/0.45);
      if(uNight>0.02){ float s=h2(id*1.7+3.0); if(s>0.991) c+=vec3(0.75,0.82,1.0)*uNight*(0.35+0.65*fract(s*977.0))*(0.65+0.35*sin(uT*(1.0+3.0*fract(s*331.0))+s*900.0))*(1.0-y*0.8)*(1.0-uCover); }
      vec2 d=u-uOrb.xy; float r=length(d); if(uOrb.w>0.0){ c+=uSun*vec3(1.0,0.72,0.42)*uOrb.w*(0.42*exp(-r*0.045)+0.25*exp(-r*0.13)); if(r<uOrb.z) c=mix(vec3(1.0,0.93,0.70),vec3(1.0,0.60,0.34),uDusk)*1.15; }
      d=u-uMoon.xy; r=length(d); if(uMoon.w>0.0){ c+=vec3(0.32,0.42,0.72)*uMoon.w*(0.55*exp(-r*0.06)+0.3*exp(-r*0.2)); if(r<uMoon.z) c=mix(c,vec3(0.98,0.95,0.82)*(0.84+0.22*vn(d*0.42+4.0)),uMoon.w); }
      for(int k=0;k<2;k++){ float z=k==0?0.62:1.0; vec2 cu=vec2((u.x+uT*(k==0?0.55:1.1)*(0.4+uWind)+float(k)*190.0)/z,(u.y-uTop)*0.92/z+(k==0?22.0:0.0)-(k==0?0.0:6.0)); if(cu.y<0.0||cu.y>=127.0) continue; vec4 w=texelFetch(uCloud,ivec2(int(mod(cu.x,512.0)),int(cu.y)),0); if(w.g>0.0){ float a=w.g*(k==0?0.62:0.94)*(1.0-0.55*uNight); vec3 cc=mix(uCloudB,uCloudA,floor(w.r*7.0+h2(id+9.0)*0.5)/7.0); c=mix(c,cc,a); } }
      if(uCover>0.0){ float f=fbm(u*vec2(0.018,0.045)+vec2(uT*0.02,0.0)); vec3 g=mix(uCloudB,uCloudA,0.25+f*0.6); c=mix(c,floor(g*20.0+0.5)/20.0,uCover*0.92); } return c+uFlash*0.5; }
    // Laub im Wind: Zellen wandern waagerecht mit
    ivec2 sway(ivec2 i,vec2 u){ float g=sin(uT*1.1+u.x*0.05+u.y*0.02)*0.62+sin(uT*2.7+u.x*0.13)*0.30; vec2 m=u-uMouse.xy; float near=exp(-dot(m,m)/520.0); float w=(g*(0.55+uWind*1.2)+uGust.x*(0.6+0.4*sin(u.x*0.1+uT*5.0))+uMouse.z*near)*2.1*uU; ivec2 j=clamp(i-ivec2(int(floor(w+0.5)),0),ivec2(0),uN-1); vec4 a=texelFetch(uA,j,0); if(a.a>0.02){ float k=floor(w*a.a+0.5); j=clamp(i-ivec2(int(k),0),ivec2(0),uN-1); if(texelFetch(uA,j,0).a>0.02) return j; } return i; }
    vec3 solid(ivec2 i,vec2 u,out float cls,out float lum){ vec2 id=vec2(i); ivec2 j=sway(i,u); vec4 a=texelFetch(uA,j,0), b=texelFetch(uB,j,0); float m=floor(a.r*255.0/8.0+0.5); cls=6.0; lum=0.0; if(m<0.5) return sky(u,id);
      float n=h2(id+0.5), s=floor((a.g+(n-0.5)*0.055)*11.0+0.5)/11.0; int k=int(uSeason); if(uTurn>vn(id*0.16)*0.72+n*0.28) k=(k+1)&3; vec3 c=ramp(m,s,k); cls=0.0;
      float sn=uSnow*1.06-(1.0-a.b)*1.42-(n-0.5)*0.22; if(sn>0.05&&a.b>0.0){ float w=floor(clamp(s*0.92+0.10+(a.b-0.6)*0.22,0.0,1.0)*9.0+0.5)/9.0; c=mix(c,ramp(3.0,w,3),clamp(sn*4.5,0.0,1.0)); s=w*0.8; }
      if(uRain>0.0) c*=1.0-0.22*uRain; float shade=smoothstep(0.50,0.68,vn(vec2(u.x*0.016+uT*0.012,u.y*0.02+3.0))); c*=1.0-0.20*shade*(1.0-uNight)*(1.0-b.r); vec3 alb=c; c=mood(c,s); lum=b.g;
      float fl=0.90+0.10*sin(uT*7.0+id.x*0.05)*sin(uT*3.1+2.0); c+=(alb*vec3(1.35,0.80,0.34)+vec3(0.13,0.06,0.012))*b.b*uLamp*uLamp*fl*(0.25+0.75*uNight)*1.25; c=mix(c,vec3(1.0,0.76,0.34)*(0.75+0.55*a.g),b.g*(0.12+0.88*uLamp)*step(0.01,uLamp));
      float f=b.r*(0.62+0.30*uCover+0.25*uRain)+max(0.0,uMist-0.6)*(0.32+0.9*b.r); c=mix(c,uHaze,clamp(f,0.0,0.93)); c+=uFlash*0.35*(0.4+s); cls=a.a>0.3?1.0:0.0; return c; }
    float rings(vec2 u){ float w=0.0; for(int k=0;k<4;k++){ float t=uT-uRing[k].z; if(uRing[k].w<0.5||t<0.0||t>5.0) continue; float r=length((u-uRing[k].xy)*vec2(1.0,2.4)), e=r-t*15.0; w+=exp(-e*e*0.10)*exp(-t*0.85)*cos(e*0.9); } return w; }
    void main(){ ivec2 i=ivec2(gl_FragCoord.xy); i.y=uN.y-1-i.y; vec2 id=vec2(i), u=vec2((id.x+0.5)/uU-float(uN.x)/uU*0.5,(id.y+0.5)/uU+uTop); vec4 a=texelFetch(uA,i,0), b=texelFetch(uB,i,0); float m=floor(a.r*255.0/8.0+0.5), cls, lum, n=h2(id+0.5); vec3 c; ivec2 sj=sway(i,u); bool leaf=sj!=i&&texelFetch(uA,sj,0).a>0.02;
      if((m>0.5&&m<1.5)&&!leaf){ // Wasser: Spiegelbild mit Wellen oder Strömung
        float d=max(0.0,u.y-uLine), rg=rings(u), wv=vn(vec2(u.x*0.10+uT*0.22,u.y*0.75-uT*0.30))+vn(vec2(u.x*0.23-uT*0.35,u.y*1.5+uT*0.2))*0.6-0.8; cls=2.0; lum=0.0;
        if(b.a>0.75){ float my=uLine-d*1.04-1.0, off=(wv*(0.7+d*0.045)+rg*5.0)*(0.7+uWind*0.9); vec2 mu=vec2(u.x+off,my+wv*0.5); ivec2 mi=ivec2(int((mu.x+float(uN.x)/uU*0.5)*uU),int((mu.y-uTop)*uU)); mi=clamp(mi,ivec2(0),uN-1); float c1,l1; vec4 ma=texelFetch(uA,mi,0); vec3 r=(ma.r*255.0/8.0>0.5&&ma.r*255.0/8.0<1.6)?uHaze:solid(mi,mu,c1,l1);
          vec3 deep=mood(ramp(1.0,0.30+a.g*0.3,int(uSeason)),0.3); float fr=clamp(0.80-d*0.0042,0.30,0.9); c=mix(deep,r*vec3(0.80,0.90,0.98),fr); float st=smoothstep(0.60,0.80,vn(vec2(u.x*0.07+uT*0.12,u.y*1.35)+vec2(0.0,wv))); c=mix(c,mix(uSkyC,uSkyB,0.4)*1.05,st*0.26); c+=max(0.0,rg)*0.22;
          vec4 L=uNight>0.5?uMoon:uOrb; float gl=exp(-abs(u.x-L.x)*(0.10-0.0004*d))*step(0.62-0.1*vn(vec2(d*0.2,1.0)),vn(vec2(u.x*0.32+uT*0.7,u.y*1.7-uT*0.4)))*L.w; c+=mix(vec3(1.0,0.78,0.45),vec3(0.62,0.72,1.0),uNight)*gl*0.55; }
        else { float fl=b.a*4.0, sp=vn(vec2(u.x*0.13+vn(u*0.12)*2.0-uT*0.5*fl,u.y*0.9-uT*1.1*fl)), e=vn(vec2(u.x*0.33-uT*0.9*fl,u.y*1.7-uT*1.6*fl)); float s=a.g*0.55+sp*0.42+(e>0.72?0.30:0.0)+rg*0.35; s=floor(s*8.0+n*0.7)/8.0; c=mood(ramp(1.0,s,int(uSeason)),s); c+=(c*vec3(2.6,1.6,0.8))*b.b*uLamp; c=mix(c,uHaze,b.r*0.6); }
        float ice=uSnow*1.2-0.35-vn(u*vec2(0.07,0.30)+5.0)*1.25+a.b*0.9; if(ice>0.0&&b.a<0.75) c=mix(c,mood(ramp(3.0,0.55+n*0.12,3),0.6),clamp(ice*3.0,0.0,0.85)); if(uRain>0.0&&h2(vec2(id.x,id.y+floor(uT*9.0)*17.0))>0.992) c+=0.30*uRain; }
      else if((m>1.5&&m<2.5)&&!leaf){ // Wasserfall: Strähnen, die immer schneller fallen; b.a = Fallstrecke 0..1
        float f=b.a, ac=pow(f+0.02,0.62)*88.0; float col=vn(vec2(id.x/uU*0.55,3.0)), s1=vn(vec2(id.x/uU*0.82,ac*0.16-uT*2.1*(0.8+0.4*col))), s2=vn(vec2(id.x/uU*1.9+7.0,ac*0.34-uT*3.3)), s3=vn(vec2(id.x/uU*0.28,ac*0.05-uT*0.7)); float s=a.g*0.34+s1*0.34+s2*0.24+s3*0.20+(f>0.86?(f-0.86)*2.2:0.0); if(f<0.05) s+=0.18; s=floor(s*9.0+n*0.5)/9.0; c=mood(ramp(2.0,s,int(uSeason)),s*0.8); c+=(c*vec3(2.4,1.5,0.8))*b.b*uLamp; c=mix(c,uHaze,b.r*0.6); if(uSnow>0.4&&a.b>0.0&&uSnow*1.1-0.2>1.0-a.b*(0.6+0.4*vn(id*vec2(0.5,0.08)))) c=mix(c,mood(ramp(3.0,0.45+0.4*s,3),0.7),0.8); cls=3.0; lum=0.0; }
      else c=solid(i,u,cls,lum);
      // Gischt und Nebel ziehen; Dichte liegt in b.a (nur außerhalb des Wassers) und als Bodennebel über uMist
      float den=(m>0.5&&m<2.5)?0.0:b.a; if(m>1.5&&m<2.5) den=smoothstep(0.80,1.0,b.a)*0.8; { float y=u.y-uLine; float w=uMist>0.6?0.035:0.10; den=max(den,uMist*exp(-abs(y+3.0)*w)*(uMist>0.6?0.72:0.8)*(m>0.5&&m<2.5?0.6:1.0)); } if(den>0.01){ float p=fbm(vec2(u.x*0.055+sin(uT*0.13)*0.6,u.y*0.095+uT*0.10))*0.75+vn(vec2(u.x*0.16-uT*0.16,u.y*0.21+uT*0.27))*0.35; float k=smoothstep(0.98-den*0.92,1.12-den*0.55,p+den*0.18); k=floor(k*5.0+n*0.8)/5.0; vec3 w=mood(vec3(0.90,0.96,1.0)*(0.80+0.24*p),0.55); c=mix(c,mix(w,uHaze,0.25),clamp(k,0.0,1.0)*0.90); }
      // Lichtstrahlen fallen schräg durch das Laub; nachts bleibt ein Hauch Mondlicht
      if(uRays>0.0){ float y=(u.y-uTop)/(uLine-uTop+30.0), k=u.x+u.y*0.62, w=vn(vec2(k*0.075+uT*0.010,1.7))*0.62+vn(vec2(k*0.21-uT*0.016,8.3))*0.38, ray=smoothstep(0.50,0.80,w)*smoothstep(0.02,0.30,y)*(1.0-smoothstep(0.62,1.12,y)); ray=floor(ray*6.0+n*0.7)/6.0; float day=(1.0-uNight)*(1.0-uCover)*(1.0-uRain); c+=mix(vec3(0.98,0.92,0.62),vec3(1.0,0.62,0.36),uDusk)*ray*0.30*uRays*day*(0.55+0.45*b.r+0.25*(1.0-a.g)); c+=vec3(0.24,0.34,0.62)*ray*0.20*uRays*uNight*(1.0-uCover); }
      o=vec4(c,(cls+0.5)/8.0*0.5+(lum>0.4&&uLamp>0.2?0.5:0.0)); }`;
  const POINT_VS = "layout(location=0) in vec4 p; layout(location=1) in vec4 c; uniform vec4 uV; uniform float uU; out vec4 vC; void main(){ vec2 g=(floor((p.xy-uV.zw)*uU)+0.5*p.z)/uV.xy; gl_Position=vec4(g.x*2.0-1.0,1.0-g.y*2.0,0.0,1.0); gl_PointSize=p.z; vC=c; }", POINT_FS = "in vec4 vC; out vec4 o; void main(){ o=vec4(vC.rgb,vC.a); }";
  const BLUR = "in vec2 q; out vec4 o; uniform sampler2D uS; uniform vec2 uP; uniform float uCut; void main(){ vec3 c=texture(uS,q).rgb*0.227+(texture(uS,q+uP*1.385).rgb+texture(uS,q-uP*1.385).rgb)*0.316+(texture(uS,q+uP*3.231).rgb+texture(uS,q-uP*3.231).rgb)*0.0703; if(uCut>0.0) c*=smoothstep(uCut,uCut+0.35,max(c.r,max(c.g,c.b))); o=vec4(c,1.0); }";
  const FIN = `out vec4 o; uniform sampler2D uS,uG,uAtlas; uniform vec2 uN,uCell,uSize; uniform float uGlow,uTime,uText; uniform vec2 uLean; uniform vec4 uTheme; uniform vec3 uFxA,uFxB; float hx(float n){ return fract(sin(n*91.7)*43758.5); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    vec3 at(vec2 px){ vec2 id=clamp(floor(px/uCell),vec2(0.0),uN-1.0), f=fract(px/uCell); vec4 s=texelFetch(uS,ivec2(int(id.x),int(uN.y)-1-int(id.y)),0); vec3 c=s.rgb; float k=s.a, cls=floor(fract(k*2.0*0.9999)*8.0); if(k>0.5) cls=7.0; float l=dot(c,vec3(0.3,0.55,0.15)), g=texture(uAtlas,(vec2(floor(h2(id)*8.0),cls)+0.06+f*0.88)/8.0).r; float gap=mix(1.0,smoothstep(0.0,0.9,min(min(f.x,1.0-f.x)*uCell.x,min(f.y,1.0-f.y)*uCell.y)),0.24);
      c*=mix(1.0,(0.80+0.56*g)*gap,uText); vec2 uv=vec2(px.x/uSize.x,1.0-px.y/uSize.y); return c+texture(uG,uv).rgb*uGlow; }
    void main(){ vec2 px=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y), e=px/uSize*2.0-1.0; if(uLean.x!=0.0||uLean.y!=0.0) px=(px-uSize*0.5)*0.962+uSize*0.5+uLean; if(uFxA.y>0.0){ vec2 k=e*(1.0+uFxA.y*0.10*dot(e.yx,e.yx)+uFxA.y*0.02); px=(k*0.5+0.5)*uSize; e=k; } if(uFxB.z>0.0){ float tk=floor(uTime*9.0), ro=floor(px.y/uSize.y*38.0); px.x+=step(1.0-uFxB.z*0.30,hx(tk*1.7))*step(0.72,hx(ro+tk*3.1))*(hx(ro*2.3+tk)-0.5)*0.10*uFxB.z*uSize.x; }
      vec3 c=at(px); if(uFxA.z>0.0||uFxB.z>0.0){ float d=(uFxA.z*0.0045+uFxB.z*0.001)*(0.4+length(e))*uSize.x; c.r=at(px+vec2(d,0.0)).r; c.b=at(px-vec2(d,0.0)).b; } c*=1.0-0.20*smoothstep(0.75,1.5,length(e)); c=min(c,1.0);
      if(uTheme.w>0.5){ float l=pow(dot(c,vec3(0.35,0.5,0.15)),0.85); c=l<0.62?uTheme.rgb*pow(l/0.62,0.95):mix(uTheme.rgb,vec3(1.0),(l-0.62)/0.38*0.72); } if(uFxA.x>0.0) c*=1.0-uFxA.x*0.55*step(1.5,mod(gl_FragCoord.y,3.0)); if(uFxB.x>0.0) c*=1.0-uFxB.x*smoothstep(0.35,1.45,length(e)); if(uFxB.y>0.0) c+=(hx(dot(gl_FragCoord.xy,vec2(0.131,0.717))+fract(uTime)*37.0)-0.5)*0.22*uFxB.y; o=vec4(c,1.0); }`;

  let ctx = null;
  function make() {
    if (ctx) return ctx; const canvas = document.createElement("canvas"); canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power", preserveDrawingBuffer: /[?&](preview|clip|still)=1/.test(location.search) }); if (!gl) return null;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setTimeout(() => location.reload(), 2500); });
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, "#version 300 es\nprecision highp float; precision highp int;\n" + src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error("AsciiPaint: " + gl.getShaderInfoLog(o)); return o; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error("AsciiPaint: " + gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = [gl.getUniformLocation(p, a.name), a.type]; }
      return (vals) => { gl.useProgram(p); for (const k in vals) { const q = u[k]; if (!q) continue; const w = vals[k]; switch (q[1]) { case gl.FLOAT: gl.uniform1f(q[0], w); break; case gl.FLOAT_VEC2: gl.uniform2fv(q[0], w); break; case gl.FLOAT_VEC3: gl.uniform3fv(q[0], w); break; case gl.FLOAT_VEC4: gl.uniform4fv(q[0], w); break; case gl.INT_VEC2: gl.uniform2iv(q[0], w); break; default: gl.uniform1i(q[0], w); } } }; };
    const tex = (f, wrap) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const data = (t, w, h, d) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); };
    // Zeichenvorrat: 8 Oberflächen x 8 Zeichen
    const c = document.createElement("canvas"), Z = 32; c.width = c.height = Z * 8; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold " + Z * 1.02 + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace'; SETS.forEach((q, y) => [...q].forEach((z, x) => { g.save(); g.beginPath(); g.rect(x * Z, y * Z, Z, Z); g.clip(); g.translate((x + 0.5) * Z, (y + 0.54) * Z); g.scale(1.45, 1); g.fillText(z, 0, 0); g.restore(); }));
    const atlas = tex(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const full = gl.createVertexArray(); gl.bindVertexArray(full); const fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const MAXP = 1400, pts = new Float32Array(MAXP * 8), pv = gl.createVertexArray(), pb = gl.createBuffer(); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pts.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);
    const cl = clouds(5), cloud = tex(gl.NEAREST, gl.REPEAT); data(cloud, cl.W, cl.H, cl.d);
    const target = (f) => { const o = { t: tex(f), f: gl.createFramebuffer(), w: 0, h: 0 }; o.size = (w, h) => { if (o.w === w && o.h === h) return; o.w = w; o.h = h; data(o.t, w, h, null); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); }; return o; };
    return (ctx = { canvas, gl, data, atlas, full, pts, pv, pb, MAXP, cloud, A: tex(gl.NEAREST), B: tex(gl.NEAREST), ramp: tex(gl.NEAREST), scene: target(gl.LINEAR), g1: target(gl.LINEAR), g2: target(gl.LINEAR), P: { scene: prog(QV, SCENE), point: prog(POINT_VS, POINT_FS), blur: prog(QV, BLUR), fin: prog(QV, FIN) } });
  }

  // ---------------------------------------------------------------- Himmel im Tageslauf: Stunde, oben, Mitte, Horizont, Wolke hell, Wolke dunkel, Dunst
  const DAY = [[0, "070b24", "0e1740", "25356c", "4a5c96", "232f62", "1d2b5c"], [4.6, "0a1030", "1b2454", "48457f", "5c64a0", "2a3468", "2b3468"], [6.2, "2c4a8c", "8a7fb4", "f7b48c", "ffd9c0", "9a7fae", "c9a0b0"], [8, "3f82c8", "7fb6e2", "d6e6ee", "ffffff", "a9bfdc", "bcd3e6"], [13, "3a86d4", "6fb4ea", "c4e4f6", "ffffff", "a6c2e4", "b4d2ec"], [17, "3f7cc4", "88aedb", "f0dcc0", "fff4e2", "b0b0cc", "cfcfd8"], [19, "3a4a92", "b0709c", "ff9c68", "ffc79a", "8c5f92", "d08c8c"], [20.4, "141c4c", "40387c", "9c5c84", "9a78a8", "45407c", "5a4a80"], [22, "080d2a", "101a46", "28386f", "4c5e98", "253266", "1f2d60"], [24, "070b24", "0e1740", "25356c", "4a5c96", "232f62", "1d2b5c"]].map((q) => [q[0], ...q.slice(1).map((h) => rgb(h).map((v) => v / 255))]);
  function skyAt(h) { let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= h) i++; const a = DAY[i], b = DAY[i + 1], t = sm(0, 1, (h - a[0]) / (b[0] - a[0])); return a.slice(1).map((c, k) => c.map((v, j) => lerp(v, b[k + 1][j], t))); }

  const hexTheme = (h) => rgb(h).map((v) => v / 255);

  window.AsciiPaint = function (cfg) {
    const still = /[?&]still=1/.test(location.search), Q = new URLSearchParams(location.search), force = { h: Q.get("hour"), s: Q.get("season") };
    let G = null, P = null, S = null, WW = 0, HH = 0, dpr = 1;
    AW.run({
      colorMode: "rgb", stillAt: cfg.still || 8, props: Object.assign({ fontSize: 24, cell: 5, glow: 0.45, speed: 1, fps: 30, time: "wandel", season: "wandel", weather: "schoen", wind: 0.5, text: 1 }, cfg.props || {}),
      init(s) {
        G = make(); if (!G) return; const { gl, canvas } = G; dpr = min(window.devicePixelRatio || 1, 2); WW = max(2, round(innerWidth * dpr)); HH = max(2, round(innerHeight * dpr)); canvas.width = WW; canvas.height = HH; if (!canvas.parentNode) document.body.appendChild(canvas); AW._shot = canvas;
        // Zellen: fontSize steuert nur den (unsichtbaren) Text darunter, cell die Bildpunkte einer gemalten Zelle
        const small = min(innerWidth, innerHeight), want = max(2, +s.props.cell || 5) * (small < 560 ? max(0.34, small / 560 * 0.86) : 1), R = clamp(round(innerHeight / want), 60, 420), C = max(20, round(innerWidth / (innerHeight / R))), asp = C / R;
        const units = asp < 0.95 ? 150 / asp : 180, U = R / units, top = -(units - 180) * 0.62; // hochkant: mehr Himmel und Vordergrund
        P = painter(C, R, U, top, cfg.seed); const names = Object.keys(cfg.ramps), M = { SKY: 0, WATER: 1, FALL: 2, SNOW: 3 }; let id = 4; for (const k of names) if (M[k] == null) M[k] = id++;
        cfg.paint(P, M); P.finish();
        const rd = new Uint8Array(RAMP * 4 * 32 * 4), base = Object.assign({ WATER: { fr: "123a58,1d5f86,2f86ae,5ab0cf,a4dcea,effcff" }, FALL: { fr: "3d6ea6,5c93c8,86b8e0,b4d9f0,dcf1fb,ffffff", wi: "3c659e,5a88bf,84abd8,aecbea,d4e6f7,f6fbff" }, SNOW: { fr: "5f74ae,7f96c8,a3b8de,c6d6ee,e4eef9,ffffff" } }, cfg.ramps);
        for (const k in M) { if (k === "SKY") continue; const q = base[k]; SEASONS.forEach((z, n) => { const st = (q[z] || (z === "so" ? q.fr : z === "he" ? q.so || q.fr : q.wi || q.he || q.so || q.fr)).split(",").map(rgb); for (let i = 0; i < RAMP; i++) { const f = i / (RAMP - 1) * (st.length - 1), a = min(st.length - 2, floor(f)), t = f - a, o = ((M[k] * 4 + n) * RAMP + i) * 4; for (let j = 0; j < 3; j++) rd[o + j] = lerp(st[a][j], st[a + 1][j], t); rd[o + 3] = 255; } }); }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); G.data(G.A, C, R, P.a); G.data(G.B, C, R, P.b); G.data(G.ramp, RAMP, 128, rd); G.scene.size(C, R); G.g1.size(max(8, C >> 1), max(8, R >> 1)); G.g2.size(max(8, C >> 1), max(8, R >> 1));
        const r = rand(99); S = { M, C, R, U, top, W: C / U, bottom: top + R / U, rings: Array.from({ length: 4 }, () => [0, 0, 0, 0]), rn: 0, gust: 0, mz: 0, burst: [], flash: 0, bolt: 6, last: -1, fl: Array.from({ length: 560 }, () => [r(), r(), r(), r(), r()]), flies: Array.from({ length: 34 }, () => [r(), r(), r(), r()]), birds: Array.from({ length: 5 }, () => [r(), r(), r()]) };
      },
      frame(s, t, dt) {
        if (!G) { s.clear(); s.text(2, 1, "WebGL2 is not available", s.color("#ffffff"), 1); return; } if (G.gl.isContextLost()) return; s.clear();
        const { gl } = G, p = s.props, { M, C, R, U, W } = S, m = s.mouse, u0 = max(0, dt || 0), now = new Date();
        // Uhr und Kalender: echt, im Wandel (ein Tag dauert zwei Minuten, dann kommt die nächste Jahreszeit) oder fest
        const D = 150, tw = t + (cfg.offset || 0) * D; let h, se; const fixH = { morgen: 6.6, tag: 11, abend: 18.7, nacht: 23.5 }, fixS = { fruehling: 0, sommer: 1, herbst: 2, winter: 3 };
        if (p.time === "uhr") h = now.getHours() + now.getMinutes() / 60; else if (fixH[p.time] != null) h = fixH[p.time]; else { const f = (tw / D + 0.02) % 1; h = f < 0.62 ? 6 + f / 0.62 * 14 : (20 + (f - 0.62) / 0.38 * 10) % 24; }
        if (p.season === "echt") { const q = (now.getMonth() + now.getDate() / 31 - 2 + 12) % 12 / 3; se = q; } else if (fixS[p.season] != null) se = fixS[p.season]; else { const q = tw / D, f = q % 1; se = floor(q) % 4 + sm(0.80, 0.98, f) * 0.999; }
        if (still) { h = cfg.stillHour == null ? 10 : cfg.stillHour; se = cfg.stillSeason || 0; } if (force.h != null) h = +force.h; if (force.s != null) se = +force.s; if (AW._when) { h = AW._when[0]; se = AW._when[1]; } // Aufnahme: Stunde und Jahreszeit von außen
        const turn = p.season === "echt" ? sm(0.72, 1, se % 1) : se % 1, si = floor(se) % 4, wt = (k) => (si === k ? 1 - turn : 0) + ((si + 1) % 4 === k ? turn : 0), snow = wt(3), night = clamp(1 - sm(4.9, 6.4, h) + sm(19.4, 21, h), 0, 1), dusk = max(exp(-(((h - 6.3) / 0.8) ** 2)), exp(-(((h - 19) / 1.0) ** 2))), sk = skyAt(h);
        const rain = p.weather === "regen" || p.weather === "gewitter" ? 1 - snow : 0, cover = p.weather === "schoen" ? 0.12 * snow : 0.75 + 0.2 * rain, mist = p.weather === "nebel" ? 1 : 0.16 + 0.30 * exp(-(((h - 6.4) / 1.3) ** 2)), wind = clamp(+p.wind || 0, 0, 1) * (p.weather === "gewitter" ? 1.8 : 1);
        if (p.weather === "gewitter" && rain) { S.bolt -= u0; if (S.bolt < 0) { S.flash = 1; S.bolt = 5 + hash(t * 10 | 0, 1, 2) * 12; } } S.flash *= exp(-u0 * 6);
        const line = cfg.line == null ? 120 : cfg.line, arc = (f) => [lerp(-W * 0.46, W * 0.46, f), line - 14 - sin(f * PI) * (line - S.top) * 0.72], so = clamp((h - 5.4) / 14.6, 0, 1), mf = ((h - 19.2 + 24) % 24) / 10.8, sunP = arc(so), moonP = arc(clamp(mf, 0, 1));
        // Maus: Wind im Laub, Klick = Wellen, Böe und ein Schwarm Blätter
        const mx = m.px / innerWidth * W - W / 2, my = m.py / innerHeight * (R / U) + S.top; S.mz = lerp(S.mz, m.active ? clamp(m.vx * 0.10, -3, 3) : 0, min(1, u0 * 4)); S.gust *= exp(-u0 * 0.9);
        for (const c of m.clicks || []) { void c; S.rings[S.rn++ % 4] = [mx, my, t, 1]; S.gust = (mx < 0 ? 1 : -1) * 1.5; for (let i = 0; i < 46; i++) S.burst.push({ x: mx + (hash(i, t * 9 | 0, 1) - 0.5) * 16, y: my + (hash(i, t * 9 | 0, 2) - 0.5) * 12, vx: (hash(i, t * 9 | 0, 3) - 0.5) * 34 + S.gust * 9, vy: (hash(i, t * 9 | 0, 4) - 0.75) * 30, l: 3 + hash(i, t * 9 | 0, 5) * 3, k: hash(i, 4, 6) }); if (S.burst.length > 220) S.burst.splice(0, 60); }
        if (AW._skip) return;

        // ---- Teilchen: Blüten, Blätter, Schnee, Regen, Glühwürmchen, Vögel
        const F = G.pts; let n = 0; const dot = (x, y, z, c, a) => { if (n >= G.MAXP || a <= 0.01) return; const k = n++ * 8; F[k] = x; F[k + 1] = y; F[k + 2] = max(1, round(z)); F[k + 3] = 0; F[k + 4] = c[0]; F[k + 5] = c[1]; F[k + 6] = c[2]; F[k + 7] = a; }, dim = lerp(1, 0.55, night), H = R / U, px = U > 1.6 ? 2 : 1;
        const tone = [cfg.petal || [1, 0.72, 0.84], [0.75, 0.9, 0.5], cfg.leaf || [1, 0.52, 0.16], [0.95, 0.98, 1]], many = [cfg.petals == null ? 54 : cfg.petals, 8, 70, 330];
        for (let k = 0; k < 4; k++) { const a = wt(k); if (a < 0.03 || (rain && k !== 3)) continue; const c = tone[k].map((v) => v * (k === 3 ? lerp(1, 0.72, night) : dim)), N = floor(many[k] * a * clamp(W / 320, 0.5, 1.4) * (k === 3 && p.weather !== "schoen" ? 1.6 : 1)); for (let i = 0; i < min(N, S.fl.length); i++) { const q = S.fl[i], sp = k === 3 ? 7 + q[2] * 12 : 6 + q[2] * 9, drift = (3 + wind * 14) * (0.5 + q[3]) + S.gust * 14 * q[3], y = (q[1] * (H + 20) + t * sp) % (H + 20) + S.top - 8, x = ((q[0] * (W + 30) + t * drift + sin(t * (0.6 + q[3]) + q[4] * 9) * (k === 3 ? 4 : 9)) % (W + 30) + W + 30) % (W + 30) - W / 2 - 15; let X = x, Y = y; if (m.active) { const dx = X - mx, dy = Y - my, d = hypot(dx, dy); if (d < 24 && d > 0.1) { X += dx / d * (24 - d) * 0.6; Y += dy / d * (24 - d) * 0.6; } } dot(X, Y, (k === 3 ? q[2] > 0.72 : q[2] > 0.45) ? px : max(1, px - 1), c, (0.45 + 0.55 * q[2]) * (k === 3 ? 0.92 : abs(sin(t * 2 + q[4] * 7)) * 0.6 + 0.4)); } }
        if (rain) for (let i = 0; i < S.fl.length; i++) { const q = S.fl[i], y = (q[1] * (H + 10) + t * (150 + q[2] * 60)) % (H + 10) + S.top - 5, x = ((q[0] * W * 1.2 + (y - S.top) * (0.10 + wind * 0.25)) % (W * 1.1)) - W * 0.55; for (let j = 0; j < 2; j++) dot(x + j * 0.2, y + j / U, 1, [0.70, 0.80, 0.95], (0.26 + 0.30 * q[2]) * lerp(1, 0.6, night)); }
        const fly = night * (1 - snow) * (1 - rain) * (0.45 + 0.55 * wt(1)); if (fly > 0.02) for (const q of S.flies) { const x = (q[0] - 0.5) * W + sin(t * 0.33 + q[2] * 9) * 13 + sin(t * 0.9 + q[1] * 20) * 3, y = lerp(line - 6, min(S.bottom, line + 62), q[1]) + cos(t * 0.41 + q[3] * 9) * 7, a = fly * max(0, sin(t * (0.9 + q[2]) + q[3] * 30)) ** 2; dot(x, y, px, [1, 0.95, 0.45], a); dot(x - 1 / U, y - 1 / U, px + 2, [0.85, 0.9, 0.3], a * 0.22); }
        const bird = (1 - night) * (1 - snow * 0.6) * (1 - rain); if (bird > 0.3 && cfg.birds !== 0) S.birds.forEach((q, i) => { const v = 7 + q[2], x = ((q[0] * 26 + t * v + i * 7) % (W * 1.9)) - W * 0.62, y = S.top + (line - S.top) * 0.30 + q[1] * 12 + sin(t * 0.4 + i) * 3, f = sin(t * 7 + i * 1.7) > 0 ? 1 : 0, c = [0.16, 0.18, 0.26]; dot(x, y, 1, c, bird); for (const e of [-1, 1]) { dot(x + e / U, y - f / U, 1, c, bird); dot(x + e * 2 / U, y - (f ? 1.6 : -0.4) / U, 1, c, bird * 0.8); } });
        S.burst = S.burst.filter((b) => (b.l -= u0) > 0); for (const b of S.burst) { b.vx *= exp(-u0 * 0.9); b.vy += (snow > 0.5 ? 8 : 11) * u0; b.vy *= exp(-u0 * 1.1); b.x += (b.vx + sin(t * 3 + b.k * 9) * 5) * u0; b.y += b.vy * u0; const q = tone[snow > 0.5 ? 3 : (turn > 0.5 ? si + 1 : si) % 4]; dot(b.x, b.y, b.k > 0.4 ? px : 1, q.map((v) => v * dim), min(1, b.l)); }

        // ---- Zeichnen
        const pass = (f, w, z) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, z); }, bind = (...a) => a.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }), tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3), sun = [1.03, 1.0, 0.95].map((v) => v * lerp(1, 0.80, cover)), gray = (c, k) => c.map((v, i) => lerp(v, (c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2) * [0.94, 0.98, 1.05][i], k)), sg = 0.65 * cover + 0.25 * snow;
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(G.full); pass(G.scene.f, C, R); bind(G.A, G.B, G.ramp, G.cloud);
        G.P.scene({ uA: 0, uB: 1, uRamp: 2, uCloud: 3, uN: [C, R], uT: t % 3600, uU: U, uTop: S.top, uLine: line, uHor: cfg.horizon || line, uSeason: si, uTurn: turn, uSnow: snow, uNight: night, uDusk: dusk * (1 - night), uLamp: clamp(night * 1.1 + dusk * 0.7 + 0.25 * cover, 0, 1), uWind: wind, uMist: mist, uCover: cover, uRain: rain, uFlash: S.flash, uRays: cfg.rays || 0, uSun: sun, uSkyA: gray(sk[0], sg), uSkyB: gray(sk[1], sg), uSkyC: gray(sk[2], sg), uCloudA: gray(sk[3], sg * 0.6), uCloudB: gray(sk[4], sg), uHaze: gray(sk[5], sg * 0.8), uOrb: [...sunP, 7.5, (1 - night) * (1 - cover * 0.9)], uMoon: [...moonP, 7, sm(0.35, 0.9, night) * (1 - cover * 0.8)], uMouse: [mx, my, S.mz, 0], uGust: [S.gust, 0], uRing: new Float32Array(S.rings.flatMap((q) => [q[0], q[1], q[2] > t ? -1 : q[2] % 3600, q[3]])) }); tri();
        if (n) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.bindVertexArray(G.pv); gl.bindBuffer(gl.ARRAY_BUFFER, G.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F.subarray(0, n * 8)); G.P.point({ uV: [C, R, -W / 2, S.top], uU: U }); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND); gl.bindVertexArray(G.full); }
        const g = G.g1; pass(g.f, g.w, g.h); bind(G.scene.t); G.P.blur({ uS: 0, uP: [1.6 / g.w, 0], uCut: lerp(0.62, 0.30, night) }); tri(); pass(G.g2.f, g.w, g.h); bind(g.t); G.P.blur({ uS: 0, uP: [0, 1.6 / g.h], uCut: 0 }); tri(); pass(g.f, g.w, g.h); bind(G.g2.t); G.P.blur({ uS: 0, uP: [3.2 / g.w, 0], uCut: 0 }); tri(); pass(G.g2.f, g.w, g.h); bind(g.t); G.P.blur({ uS: 0, uP: [0, 3.2 / g.h], uCut: 0 }); tri();
        const fx = (k) => clamp(+p[k] || 0, 0, 1), th = AW.theme && (AW.themes[AW.theme] || AW.theme); pass(null, WW, HH); bind(G.scene.t, G.g2.t, G.atlas);
        G.P.fin({ uS: 0, uG: 1, uAtlas: 2, uN: [C, R], uCell: [WW / C, HH / R], uSize: [WW, HH], uGlow: clamp(+p.glow || 0, 0, 1) * lerp(0.42, 0.95, night), uTime: t % 1000, uText: clamp(+p.text, 0, 1), uLean: [AW.tilt.x * 0.018 * WW, AW.tilt.y * 0.018 * HH], uTheme: th ? [...hexTheme(th), 1] : [0, 0, 0, 0], uFxA: [fx("fxScan"), fx("fxCurve"), fx("fxChroma")], uFxB: [fx("fxVignette"), fx("fxGrain"), fx("fxGlitch")] }); tri(); gl.bindVertexArray(null);
        const pet = !!AW.pet; if (pet !== G.pet) { G.pet = pet; G.canvas.style.mixBlendMode = pet ? "screen" : ""; }
      },
    });
  };
})();
