/* Dein Text als Hintergrund: Name, Gamertag oder Spruch aus Feuer, Regen, Sternen, Schnee oder Neon. | trennt Zeilen. */
(function () {
  "use strict";
  const { clamp, lerp } = AsciiLive, rgb = AsciiLive.hexToRgb, rnd = Math.random;
  let cells, W, H, mask, edge, box, st, style;
  const FONTS = { fett: '900 100px "Segoe UI Black", "Arial Black", Inter, "Segoe UI", sans-serif', schmal: '100px Impact, "Haettenschweiler", "Arial Narrow Bold", sans-serif', serife: 'bold 100px Georgia, "Times New Roman", serif', schreibmaschine: 'bold 100px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', handschrift: 'bold 100px "Segoe Script", "Brush Script MT", cursive' };
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  /** Text so groß wie möglich ins Raster zeichnen; mask = Deckung 0..1 */
  function makeMask(s) {
    const text = String(s.props.text || "ascii//live").split("|").map((x) => x.trim()).filter(Boolean).slice(0, 6), k = 2, c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), ax = s.cw / 2, ay = s.ch / 4;
    c.width = W * k; c.height = H * k; const font = FONTS[s.props.font] || FONTS.fett; g.font = font; let w = 1; for (const l of text) w = Math.max(w, g.measureText(l).width / 100);
    const size = Math.min(W * ax * 0.86 / w, H * ay * 0.74 / (text.length * 1.08), H * ay * 0.46) * clamp(+s.props.size || 1, 0.2, 1.3);
    g.setTransform(k / ax, 0, 0, k / ay, 0, 0); g.font = font.replace("100px", size + "px"); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff";
    const lh = size * 1.08, my = H * ay * (clamp(+s.props.y || 0.5, 0, 1)) - lh * text.length / 2; let y0 = 1e9, y1 = 0;
    text.forEach((l, i) => { const m = g.measureText(l), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent; g.fillText(l, W * ax / 2, my + lh * (i + 0.5) + (a - d) / 2); });
    const d = g.getImageData(0, 0, c.width, c.height).data; mask = new Float32Array(W * H); edge = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) a += d[((y * k + j) * c.width + x * k + i) * 4 + 3]; a /= 255 * k * k; mask[y * W + x] = a; if (a > 0.4) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    // Rand: Übergang innen/außen
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, v = mask[i]; const hi = Math.max(v, mask[i - 1], mask[i + 1], mask[i - W], mask[i + W]), lo = Math.min(v, mask[i - 1], mask[i + 1], mask[i - W], mask[i + W]); edge[i] = hi - lo; }
    box = { y0: y0 > H ? H / 2 | 0 : y0, y1 }; const tops = [], pts = []; for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) { const i = y * W + x; if (mask[i] > 0.45) { pts.push(i); if (mask[i - W] <= 0.45) tops.push(i); } }
    st = { tops, pts, t: 0 };
  }

  const setup = {
    feuer() { // Flammen rechnen in halber Auflösung, das reicht und kostet nur ein Viertel
      const w = (st.w = W >> 1), h = (st.h = (H >> 1) + 1); st.heat = new Float32Array(w * h); st.n = AsciiLive.noise(11); st.embers = []; st.src = []; const solid = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) m += mask[Math.min(H - 1, y * 2 + j) * W + x * 2 + k] / 4; solid[y * w + x] = m; }
      for (let y = 1; y < h - 1; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (solid[i] > 0.4) st.src.push([i, solid[i - w] <= 0.4 ? 1 : 0]); }
    },
    regen() { st.wet = new Float32Array(W * H); st.drops = Array.from({ length: Math.round(W * 0.8) }, () => ({ x: rnd() * W, y: rnd() * H, z: 0.4 + rnd() * 0.6 })); st.splash = []; st.run = []; },
    sterne() {
      const n = Math.min(12000, Math.max(1500, st.pts.length * 0.9 | 0)), a = 0.5 * W; st.p = Array.from({ length: n }, (_, i) => { const q = st.pts.length ? st.pts[(rnd() * st.pts.length) | 0] : 0, u = rnd() * 6.28, r = Math.pow(rnd(), 0.6); return { hx: q % W + rnd(), hy: (q / W | 0) + rnd(), gx: W / 2 + Math.cos(u) * r * a, gy: H / 2 + Math.sin(u) * r * H * 0.6, u, r, d: rnd(), b: 0.55 + 0.45 * rnd(), w: rnd() * 6, ox: 0, oy: 0, vx: 0, vy: 0 }; });
      st.sky = Array.from({ length: Math.round(W * H / 420) }, () => [rnd() * W | 0, rnd() * H | 0, rnd() * 6, 0.2 + 0.8 * rnd() ** 3]);
    },
    schnee() { st.pile = new Float32Array(st.tops.length); st.at = new Map(); st.tops.forEach((i, n) => { const x = i % W; (st.at.get(x) || st.at.set(x, []).get(x)).push([i / W | 0, n]); }); st.ground = new Float32Array(W); st.fl = Array.from({ length: Math.round(W * 1.3) }, () => ({ x: rnd() * W, y: rnd() * H, z: 0.35 + rnd() * 0.65, p: rnd() * 6 })); },
    neon() { // unscharfer Schein um die Röhre, einmal berechnet
      let a = Float32Array.from(edge); const tmp = new Float32Array(W * H); for (const r of [3, 6, 10]) { for (let y = 0; y < H; y++) { let sum = 0; for (let x = -r; x < W; x++) { if (x + r < W) sum += a[y * W + x + r]; if (x - r - 1 >= 0) sum -= a[y * W + x - r - 1]; if (x >= 0) tmp[y * W + x] = sum / (2 * r + 1); } } for (let x = 0; x < W; x++) { let sum = 0; for (let y = -r; y < H; y++) { if (y + r < H) sum += tmp[(y + r) * W + x]; if (y - r - 1 >= 0) sum -= tmp[(y - r - 1) * W + x]; if (y >= 0) a[y * W + x] = sum / (2 * r + 1); } } }
      const tube = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; tube[i] = Math.min(1, edge[i] * 0.8 + 0.30 * (edge[i - 1] + edge[i + 1] + edge[i - W] + edge[i + W])); }
      const c = st.c, c2 = st.c2, idx = []; let top = 0; for (const v of a) if (v > top) top = v; for (let i = 0; i < W * H; i++) if (a[i] > top * 0.02) idx.push(i);
      st.lit = idx.map((i) => { const x = i % W, y = (i / W) | 0, f = clamp(x / W * 1.15 - 0.07 + (y / H - 0.5) * 0.3, 0, 1), w = f * f * (3 - 2 * f), k = mix(c, c2, w), m = Math.max(...k, 1), brick = (y % 8 === 0 || (x + ((y >> 3) & 1) * 10) % 20 === 0) && tube[i] < 0.15 ? 0.5 : 1; return [i * 4, x - y * 0.6, k[0] * 255 / m, k[1] * 255 / m, k[2] * 255 / m, tube[i], Math.pow(a[i] / top, 1.25) * 0.62 * brick]; });
    },
  };

  const draw = {
    feuer(s, t, dt) {
      const { heat: h, w, h: hh, n } = st, px = cells.px, tall = clamp(+(s.preview ? 0.3 : 1) * s.props.power || 1, 0.2, 2.5), cool = 0.030 / tall; st.acc = (st.acc || 0) + dt * 30; let steps = Math.min(3, st.acc | 0); st.acc -= st.acc | 0;
      while (steps--) {
        const T = (st.t += 0.034), wind = Math.sin(T * 0.6) * 0.5 + 0.3 * Math.sin(T * 1.7);
        for (const [i, top] of st.src) { const x = i % w, y = (i / w) | 0; if (top) { const v = n(x * 0.11 + 7, T * 1.9 + y * 0.05) * 0.75 + n(x * 0.33, T * 4.1) * 0.45; h[i] = Math.max(h[i], v > 0.42 ? 0.6 + v * 0.8 : 0.3); } else if (rnd() < 0.03) h[i] = Math.max(h[i], 0.55 * rnd()); }
        for (let y = 0; y < hh - 1; y++) for (let x = 0, i = y * w; x < w; x++, i++) {
          const q = rnd(), s0 = q < 0.30 + wind * 0.22 ? 1 : q > 0.70 + wind * 0.22 ? -1 : 0, c = i + w + (x + s0 < 0 || x + s0 >= w ? 0 : s0), v = h[c] * 0.80 + h[i] * 0.12 + h[i + w] * 0.07 - cool * (0.25 + 1.5 * q * q); h[i] = v > 0 ? v : 0;
        }
        if (st.src.length && rnd() < 0.45 * tall) { const i = st.src[(rnd() * st.src.length) | 0][0]; st.embers.push({ x: (i % w) * 2, y: ((i / w) | 0) * 2, vx: (rnd() - 0.5) * 14, l: 1.2 + rnd() * 2 }); }
      }
      const P = st.pal; for (let y = 0, i = 0, o = 0; y < H; y++) { const row = (y >> 1) * w; for (let x = 0; x < W; x++, i++, o += 4) {
        const v = h[row + (x >> 1)], m = mask[i]; if (v < 0.03 && m < 0.05) { px[o] = px[o + 1] = px[o + 2] = 0; continue; }
        const c = P[Math.min(255, (v * 215) | 0)]; if (m < 0.05) { px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; continue; }
        const e = edge[i], low = (y - box.y0) / Math.max(1, box.y1 - box.y0), g = 0.22 + 0.14 * n(x * 0.09, y * 0.09 - t * 0.9) + 0.42 * e + 0.18 * (1 - low), k = P[Math.min(255, (g * 255) | 0)]; for (let j = 0; j < 3; j++) px[o + j] = Math.max(k[j], c[j] * 0.45) * m + c[j] * (1 - m);
      } }
      for (let q = st.embers.length - 1; q >= 0; q--) { const e = st.embers[q]; e.l -= dt; e.y -= dt * 34; e.x += (e.vx + Math.sin(t * 4 + q) * 9) * dt; if (e.l <= 0 || e.y < 0) { st.embers.splice(q, 1); continue; } dot(e.x, e.y, P[225], Math.min(1, e.l)); dot(e.x + 1, e.y, P[190], Math.min(1, e.l) * 0.7); dot(e.x, e.y + 1, P[150], Math.min(1, e.l) * 0.7); }
    },
    regen(s, t, dt) {
      const px = cells.px, wet = st.wet, n = W * H, c = st.c, dry = Math.exp(-dt * 0.30); for (let i = 0; i < n; i++) wet[i] *= dry;
      const power = clamp(+(s.preview ? 0.6 : 1) * s.props.power || 1, 0.3, 2.5), wind = 5 * Math.sin(t * 0.13), use = Math.min(st.drops.length, st.drops.length * power * 0.6 | 0);
      for (let i = 0, o = 0; i < n; i++, o += 4) { const m = mask[i]; if (m < 0.1) { px[o] = px[o + 1] = px[o + 2] = 0; continue; } const e = edge[i], l = m * (0.24 + 0.46 * e + 0.62 * Math.min(1, wet[i])); px[o] = c[0] * l + 60 * wet[i] * e; px[o + 1] = c[1] * l + 70 * wet[i] * e; px[o + 2] = c[2] * l + 80 * wet[i] * e; }
      for (let q = 0; q < use; q++) {
        const d = st.drops[q], y0 = d.y; d.y += dt * H * (0.95 + d.z * 0.9); d.x += wind * dt; const x = ((d.x % W) + W) % W | 0; let hit = false;
        if (d.z > 0.62) for (let y = Math.max(1, y0 | 0); y <= Math.min(H - 1, d.y | 0); y++) { const i = y * W + x; if (mask[i] > 0.45 && mask[i - W] <= 0.45) { hit = true; for (let j = -2; j <= 2; j++) for (let k = 0; k < 4; k++) if (i + j + k * W < n) wet[i + j + k * W] = Math.min(1.3, wet[i + j + k * W] + 0.55 / (1 + Math.abs(j) + k * 0.5)); if (rnd() < 0.5) st.run.push({ x, y, l: 1 }); for (let k = 0; k < 3; k++) if (st.splash.length < 260) st.splash.push({ x, y: y - 1, vx: (rnd() - 0.5) * 34, vy: -14 - rnd() * 22, l: 0.45 }); break; } }
        if (hit || d.y > H) { d.y = -rnd() * H * 0.3; d.x = rnd() * W; continue; }
        const len = 4 + d.z * 11; for (let k = 0; k < len; k++) dot(x - wind * 0.004 * k, d.y - k, [150, 190, 235], (0.22 + 0.62 * d.z * d.z) * (1 - k / len));
      }
      for (let q = st.run.length - 1; q >= 0; q--) { const r = st.run[q]; r.y += dt * 16; r.l -= dt * 0.35; const i = (r.y | 0) * W + r.x; if (r.l <= 0 || r.y >= H || mask[i] < 0.3) { st.run.splice(q, 1); continue; } wet[i] = 1.4; if (rnd() < 0.08) r.x = clamp(r.x + (rnd() < 0.5 ? 1 : -1), 0, W - 1); }
      for (let q = st.splash.length - 1; q >= 0; q--) { const e = st.splash[q]; e.l -= dt; e.vy += 110 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.l <= 0) { st.splash.splice(q, 1); continue; } dot(e.x, e.y, [200, 226, 255], e.l * 2); }
    },
    sterne(s, t, dt) {
      const px = cells.px, c = st.c; px.fill(0); const F0 = (t + 3) % 34, F1 = (F0 < 26 ? smooth(4, 8, F0) : 1 - smooth(25, 28, F0)) * 0.34; if (F1 > 0.01) for (const i of st.pts) { const o = i * 4, l = F1 * (0.7 + 0.3 * edge[i]); px[o] = c[0] * l; px[o + 1] = c[1] * l; px[o + 2] = c[2] * l; }
      for (const q of st.sky) { const l = q[3] * (0.65 + 0.35 * Math.sin(t * 1.3 + q[2])); dot(q[0], q[1], [190, 205, 255], l); if (q[3] > 0.55) { dot(q[0] + 1, q[1], [190, 205, 255], l); dot(q[0], q[1] + 1, [190, 205, 255], l * 0.7); } }
      const L = 34, u = (t + 3) % L, form = u < 26 ? smooth(0.5, 7, u) : 1 - smooth(26, 31, u), m = s.mouse, mx = m.px / s.cw * 2, my = m.py / s.ch * 4, spin = t * 0.05, flash = u > 6.5 && u < 9 ? 1 - Math.abs(u - 7.75) / 1.25 : 0;
      for (const p of st.p) {
        const f = clamp(form * 1.5 - p.d * 0.5, 0, 1), e = f * f * (3 - 2 * f), a = p.u + spin * (1.6 - p.r) + (1 - e) * 0.6, gx = W / 2 + Math.cos(a) * p.r * W * 0.5, gy = H / 2 + Math.sin(a) * p.r * H * 0.62; let x = lerp(gx, p.hx, e) + Math.sin(e * Math.PI) * Math.sin(p.w) * 30, y = lerp(gy, p.hy, e) + Math.sin(e * Math.PI) * Math.cos(p.w) * 24;
        if (m.active) { const dx = x + p.ox - mx, dy = y + p.oy - my, d = Math.hypot(dx, dy); if (d < 26) { p.vx += dx / (d + 1) * (26 - d) * 14 * dt; p.vy += dy / (d + 1) * (26 - d) * 14 * dt; } }
        p.vx += (-p.ox * 9 - p.vx * 3.2) * dt; p.vy += (-p.oy * 9 - p.vy * 3.2) * dt; p.ox += p.vx * dt * 6; p.oy += p.vy * dt * 6; x += p.ox; y += p.oy;
        const l = (0.45 + 0.75 * e) * p.b * (0.72 + 0.28 * Math.sin(t * 2.2 + p.w)) + flash * 0.4; dot(x, y, p.b > 0.93 ? [255, 255, 255] : mix([150, 165, 255], c, 0.35 + 0.65 * e), l);
      }
      if (!st.shoot && rnd() < dt * 0.10) st.shoot = { x: rnd() * W, y: rnd() * H * 0.3, v: rnd() < 0.5 ? -1 : 1, l: 1 }; if (st.shoot) { const h = st.shoot; h.l -= dt * 0.9; h.x += h.v * dt * 170; h.y += dt * 46; for (let i = 0; i < 26; i++) dot(h.x - h.v * i * 1.1, h.y - i * 0.3, [255, 255, 255], h.l * (1 - i / 26)); if (h.l <= 0) st.shoot = null; }
    },
    schnee(s, t, dt) {
      const px = cells.px, c = st.c, n = W * H, power = clamp(+(s.preview ? 0.6 : 1) * s.props.power || 1, 0.3, 2.5); for (let i = 0, o = 0; i < n; i++, o += 4) { const m = mask[i]; if (m < 0.1) { px[o] = px[o + 1] = px[o + 2] = 0; continue; } const l = m * (0.42 + 0.34 * edge[i] + 0.12 * (1 - (i / W - box.y0) / Math.max(1, box.y1 - box.y0))); px[o] = c[0] * l; px[o + 1] = c[1] * l; px[o + 2] = c[2] * l; }
      const wind = Math.sin(t * 0.21) * 7 + 3 * Math.sin(t * 0.57), use = Math.min(st.fl.length, st.fl.length * power * 0.7 | 0);
      for (let q = 0; q < use; q++) { const f = st.fl[q], y0 = f.y; f.y += dt * (9 + 21 * f.z); f.x += (wind * f.z + Math.sin(t * 1.3 + f.p) * 4) * dt; const x = ((f.x % W) + W) % W | 0; let land = false; if (f.z > 0.55) for (const [ty, i] of st.at.get(x) || []) { const top = ty - st.pile[i]; if (y0 <= top && f.y > top) { land = true; if (st.pile[i] < 7) st.pile[i] += 1.5; break; } } if (land || f.y > H - st.ground[x]) { if (!land && st.ground[x] < H * 0.07) for (let j = -2; j <= 2; j++) st.ground[(x + j + W) % W] += 0.10; f.y = -rnd() * 20; f.x = rnd() * W; continue; } const a = 0.4 + 0.6 * f.z * f.z; dot(x, f.y, [240, 246, 255], a); if (f.z > 0.7) { dot(x + 1, f.y, [240, 246, 255], a); dot(x, f.y + 1, [240, 246, 255], a); dot(x + 1, f.y + 1, [220, 230, 255], a * 0.7); } }
      for (let i = 0; i < st.tops.length; i++) { const a = st.tops[i], h = st.pile[i], x = a % W, y = a / W | 0; if (h > 5.5 && rnd() < dt * 0.06) st.pile[i] = 0.6; const nb = i + 1 < st.tops.length && Math.abs((st.tops[i + 1] / W | 0) - y) < 3 && st.tops[i + 1] % W === x + 1 ? i + 1 : -1; if (nb >= 0) { const d = (st.pile[nb] - h) * Math.min(1, dt * 3) * 0.5; st.pile[i] += d; st.pile[nb] -= d; } for (let k = 0; k < h; k++) dot(x, y - k, [246, 250, 255], Math.min(1, h - k) * (1 - 0.05 * k)); }
      for (let x = 0; x < W; x++) for (let k = 0; k < st.ground[x]; k++) dot(x, H - 1 - k, [214, 226, 246], 0.8 * Math.min(1, st.ground[x] - k));
    },
    neon(s, t, dt) {
      const px = cells.px; if (rnd() < dt * 0.16) st.bad = 0.5 + rnd() * 0.6; st.bad = Math.max(0, (st.bad || 0) - dt); const on = t < 1.6 ? (Math.sin(t * 40) + Math.sin(t * 23) > 0.4 - t ? 1 : 0.1) : st.bad > 0 ? (rnd() < 0.45 ? 0.25 : 0.9) : 0.96 + 0.04 * Math.sin(t * 50), sweep = ((t * 0.16) % 1.8 - 0.4) * W; px.fill(0);
      for (const [o, d, r, g, b, tube, halo] of st.lit) { const sh = Math.max(0, 1 - Math.abs(d - sweep) / 14) * tube, l = on * (tube + halo), hot = (Math.max(0, tube - 0.72) * 0.9 + sh * 0.7) * on * 255; px[o] = r * l + hot; px[o + 1] = g * l + hot; px[o + 2] = b * l + hot; }
    },
  };
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  function dot(x, y, c, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return; if (a > 1) a = 1; const o = (y * W + x) * 4, px = cells.px; px[o] += (c[0] - px[o]) * a; px[o + 1] += (c[1] - px[o + 1]) * a; px[o + 2] += (c[2] - px[o + 2]) * a; }

  AsciiLive.run({
    colorMode: "rgb", stillAt: 1e6, props: { fontSize: 9, fps: 30, glow: 0.45, text: "ascii//live", style: "feuer", font: "fett", size: 1, y: 0.5, power: 1, color: "#ff7a1c", color2: "#4ad8ff" },
    init(s) {
      cells = AsciiCells(s); W = cells.W; H = cells.H; style = draw[s.props.style] ? s.props.style : "feuer"; makeMask(s); st.c = rgb(s.props.color); st.c2 = rgb(s.props.color2 || s.props.color);
      if (style === "feuer") { const c = st.c, m = Math.max(...c, 1), v = c.map((q) => q * 255 / m), stops = [[0, 0, 0], v.map((q) => q * 0.22), v.map((q) => q * 0.72), v, mix(v, [255, 230, 150], 0.55), [255, 250, 226]]; st.pal = Array.from({ length: 256 }, (_, i) => { const x = i / 255 * 5, k = Math.min(4, x | 0); return mix(stops[k], stops[k + 1], x - k); }); }
      setup[style](); cells.clear(); s.alpha.fill(0);
    },
    frame(s, t, dt) {
      if (dt > 1e5) { t = 12; for (let i = 0; i < 90; i++) draw[style](s, 4 + i / 15, 1 / 15); } // Standbild der Galerie
      draw[style](s, t, dt); cells.draw();
    },
  });
})();
