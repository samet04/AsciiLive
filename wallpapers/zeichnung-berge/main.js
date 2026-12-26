/* Eine Berglandschaft wie mit Tusche und Aquarell: Sonne, Bergketten, Nebel, Kiefern und ein See. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  const MOOD = { morgen: [["#24407a", "#c0705a", "#ffd49a"], ["#8a9cc4", "#5a6ea0", "#34507c", "#1a3454"], "#fff0c0", "#ffb48a"], nacht: [["#04081c", "#10265a", "#38609a"], ["#4a6a9a", "#2c4a7a", "#183258", "#0a1c36"], "#f4f0dc", "#9ac4ff"], abend: [["#2a1450", "#c03a5a", "#ffb04a"], ["#a05a8a", "#6a3a78", "#3c2660", "#1c1640"], "#fff0b0", "#ff8a6a"], wald: [["#143c4a", "#4a9a8a", "#e0f0b8"], ["#7ab09a", "#4a8a74", "#2a6454", "#123c38"], "#fffbe0", "#c8f0a0"] };
  AsciiSketch({
    layers: true, hold: 30, props: { mood: "wechselnd" },
    *scene(k) {
      const { mix, smooth, clamp, rnd, hw } = k, names = Object.keys(MOOD), m = MOOD[k.props.mood] || MOOD[names[k.seed % 4]], sky = m[0].map(k.rgb), hills = m[1].map(k.rgb), sun = k.rgb(m[2]), rim = k.rgb(m[3]), WL = 73, fb = k.noise.fbm, sh = (c, l) => [c[0] * l, c[1] * l, c[2] * l];
      const sx = (rnd() - 0.5) * hw * 1.0, sy = 24, at = (y) => { const f = clamp(y / 62, 0, 0.999) * 2, i = f | 0; return mix(sky[i], sky[i + 1], f - i); };
      k.pre(6.5); const ts = k.at(6, 0.7);
      k.wash((x, y) => { if (y > WL) return null; const d = Math.hypot(x - sx, y - sy), cl = smooth(0.52, 0.76, fb(x * 0.018 + 6, y * 0.11, 4)); return mix(mix(sh(at(y), 0.72), rim, cl * 0.45), sun, 0.62 * Math.exp(-d * d / 190)); }, (x, y) => { const f = clamp((y + 7 * fb(x * 0.04, y * 0.05, 2)) / (WL + 5), 0, 0.999) * 8, i = f | 0, q = (x + hw) / (2 * hw); return ts + 6 * (i + (i % 2 ? 1 - q : q)) / 8; });
      const tm = k.at(1.4); k.patch({ nu: 10, nv: 44, P: (u, v) => [sx + Math.cos(v * 2 * PI) * 7 * u, sy + Math.sin(v * 2 * PI) * 7 * u, -800], color: (u) => mix([255, 255, 250], sun, u), time: (u, v) => tm + 1.4 * v, sketch: (u, v) => (u > 0.9 ? 0.8 * v : N) });
      yield;
      // ---------------------------------------------------------------- Bergketten mit Graten und Schnee
      const ridge = (i) => { const off = rnd() * 99, f = 0.016 + i * 0.005, amp = [40, 34, 25, 15][i], base = [58, 63, 69, 74][i]; return (x) => { const a = 1 - Math.abs(2 * fb(x * f + off, 0.5, 2) - 1), b = 1 - Math.abs(2 * fb(x * f * 3.1 + off, 4.5, 3) - 1); return base - amp * (Math.pow(a, 2.4) * 0.80 + 0.20 * b - 0.12) - 1.2 * fb(x * 0.9 + off, 2, 2); }; };
      for (let i = 0; i < 4; i++) {
        const r = ridge(i), t0 = k.at(5, 0.8), p0 = 0.8 + i * 1.3, c = hills[i], o = rnd() * 50, snow = i < 2;
        k.patch({ nu: 150, nv: 26, P: (u, v) => { const x = (u * 2 - 1) * hw * 1.01, y = r(x); return [x, y + (WL + 1 - y) * v, -700 + i * 50]; },
          color(u, v) {
            const x = (u * 2 - 1) * hw, y0 = r(x), y = y0 + (WL - y0) * v, slope = clamp((r(x + 0.9) - r(x - 0.9)) * 0.55, -1, 1), g = fb(x * 0.16 + y * 0.09 * (slope > 0 ? 1 : -1) + o, y * 0.07, 4), hatch = 0.90 + 0.10 * Math.sin((x * (slope > 0 ? 1.3 : -1.3) + y) * 2.6 + g * 9), lit = clamp(0.62 - slope * 0.42 * Math.sign(x - sx || 1) + (g - 0.5) * 2.1, 0.2, 1.2);
            let q = sh(c, lit * hatch); if (snow) { const s = smooth(0.10, -0.06, v - (0.20 + 0.22 * (g - 0.45) * 2) * smooth(54, 34, y0)); q = mix(q, mix(sh(c, 0.75), [244, 248, 255], smooth(0.35, 0.95, lit * hatch)), s * 0.94); }
            q = mix(q, rim, smooth(0.035, 0, v) * 0.5); return mix(q, mix(at(62), rim, 0.3), smooth(0.45, 1, v) * (0.60 - i * 0.13)); // Dunst am Fuß
          },
          time: (u, v) => t0 + 5 * (0.72 * (i % 2 ? 1 - u : u) + 0.28 * v), sketch: (u, v) => (v < 0.022 ? p0 + 1.6 * (i % 2 ? 1 - u : u) : N) });
        yield;
      }
      // ---------------------------------------------------------------- See mit Spiegelbild
      const tw = k.at(5, 0.85), U = k.U, W = k.W, H = k.H, wl = Math.round(WL * U), pts = k.points(0), top = new Int32Array(W * wl).fill(-1); for (let j = 0; j < pts.n; j++) { const i = pts.FI[j]; if (i < top.length && (top[i] < 0 || pts.FZ[j] >= pts.FZ[top[i]])) top[i] = j; }
      const deep = sh(hills[3], 0.7); k.wash((x, y) => { if (y < WL) return null; const X = clamp(Math.floor((x + hw) * U), 0, W - 1), d = Math.floor(y * U) - wl, Y = wl - 1 - Math.floor(d * 1.9), j = Y >= 0 ? top[Y * W + X] : -1, f = d / (H - wl); if (j < 0) return deep; const c = pts.FC[j]; return mix([c & 255, (c >> 8) & 255, (c >> 16) & 255], deep, 0.25 + 0.35 * f); }, (x, y) => tw + 5 * ((y - WL) / (100 - WL) * 0.8 + 0.2 * Math.abs(x) / hw), -300);
      k.wl = wl; yield;
      // ---------------------------------------------------------------- Kiefern am Ufer, vorn groß
      const pine = (x, y, h, z, t0, dur, c) => {
        k.ribbon([[x, y], [x + h * 0.01, y - h]], h * 0.045, 0.1, [70, 46, 40], t0, dur * 0.25, { z, nu: 8, nv: 2, sketch: null });
        const n = Math.max(5, Math.round(h * 0.55)); for (let i = 0; i < n; i++) { const f = i / (n - 1), yy = y - h * (0.13 + 0.85 * f), w = h * 0.27 * Math.pow(1 - f, 0.8) * (0.85 + 0.3 * rnd()) + 0.3, tt = t0 + dur * (0.2 + 0.78 * f); for (const s of [-1, 1]) { const g = mix(c, rim, (s * (sx - x) > 0 ? 0.24 : 0.04) + 0.1 * rnd()); k.patch({ nu: 6, nv: 3, P: (u, v) => [x + s * w * u, yy + w * 0.42 * u * u + (v - 0.45) * h / n * 2.1 * (1 - u * 0.75) + (v > 0.6 ? 0.25 * Math.sin(u * 14) : 0), z + 0.1 + i * 0.01], color: (u, v) => sh(g, 0.55 + 0.75 * (1 - v) * (0.6 + 0.4 * u)), time: (u) => tt + dur * 0.12 * u }); } }
      };
      const green = mix(hills[3], [18, 70, 44], 0.55), trees = [];
      for (let i = 0; i < 46 * clamp(hw / 88, 0.5, 2.5); i++) { const x = (rnd() * 2 - 1) * hw, e = Math.abs(x) / hw; if (rnd() > 0.35 + e) continue; trees.push([x, WL + 0.6 + rnd() * 1.4, 4 + rnd() * 5 + e * 5, -200]); }
      // Ufer vorn
      const bank = (x) => 101 - 17 * Math.pow(Math.abs(x - hw * 0.08) / hw, 1.5) - 3 * fb(x * 0.06, 3, 3), tb = k.at(3, 0.7), sand = mix(hills[3], [40, 60, 40], 0.4); k.patch({ nu: 90, nv: 12, P: (u, v) => { const x = (u * 2 - 1) * hw * 1.01, y = bank(x); return [x, y + (103 - y) * v, 0]; }, color: (u, v) => { const g = fb(u * 60, v * 8, 3); return mix(sh(sand, 0.55 + g * 0.8), rim, smooth(0.08, 0, v) * 0.45); }, time: (u, v) => tb + 3 * (0.8 * u + 0.2 * v) });
      const big = []; for (let i = 0; i < 13 * clamp(hw / 88, 0.6, 2.5); i++) { const s = i % 2 ? 1 : -1, x = s * hw * (0.42 + 0.60 * rnd()); big.push([x, bank(x) + 2 + rnd() * 4, 20 + rnd() * 26 * Math.abs(x) / hw + 8, 10 + i]); } big.sort((a, b) => a[1] - b[1]);
      let c = 0; for (const q of trees) { pine(q[0], q[1], q[2], q[3] + c * 0.1, k.at(0.18), 0.8, sh(green, 0.9)); if (++c % 5 === 0) yield; }
      for (const q of big) { pine(q[0], q[1], q[2], q[3], k.at(0.95), 2.4, green); yield; }
      // Gras und Schilf ganz vorn
      const tg = k.at(3); for (let i = 0; i < 150 * clamp(hw / 88, 0.5, 2.5); i++) { const x = (rnd() * 2 - 1) * hw, y = bank(x) + rnd() * 5, l = 2 + rnd() * 4.5, b = (rnd() - 0.5) * 2.6; k.ribbon([[x, y], [x + b * 0.3, y - l * 0.6], [x + b, y - l]], 0.35, 0.05, mix(green, rim, rnd() * 0.5), tg + 2.6 * (x + hw) / (2 * hw), 0.4, { z: 30, nu: 5, nv: 1, flat: true }); }
      k.birds = Array.from({ length: 7 }, (_, i) => [i * 3.4 + rnd() * 2, Math.abs(i - 3) * 1.8 + rnd(), rnd() * 6]); k.ink = sh(hills[3], 0.7); k.rimc = rim; k.sx = sx;
    },
    warp(k, t, w, M) { const { W, H, U, wl } = k; for (let y = wl, i = wl * W; y < H; y++) { const f = (y - wl) / (H - wl), d = Math.round(w * U * (0.25 + 1.1 * f) * (Math.sin(t * 1.2 + y / U * (2.4 - f)) + 0.4 * Math.sin(t * 2.1 - y / U * 4))); for (let x = 0; x < W; x++, i++) { const q = x + d; M[i] = q < 0 || q >= W || (k.map2 || (k.map2 = land(k)))[i] ? 0 : d; } } },
    over(k, t, w, plot) {
      const X = ((t * 4.5) % (2 * k.hw + 50)) - k.hw - 25; for (const b of k.birds) { const x = X - b[0], y = 20 + b[1] + Math.sin(t * 0.5 + b[2]), f = Math.sin(t * 6 + b[2]); for (let i = -4; i <= 4; i++) plot(x + i * 0.32, y - Math.abs(i) * 0.24 * f + (Math.abs(i) > 2 ? 0.2 * f : 0), k.ink, w); }
      for (let i = 0; i < 26; i++) { const q = i * 7.7, a = Math.pow(Math.max(0, Math.sin(t * 1.4 + q)), 6) * w, y = 74 + (i * 5.3) % 20; for (let j = -2; j <= 2; j++) plot(k.sx + Math.sin(q * 3 + t * 0.2) * (3 + (y - 73) * 0.45) + j * 0.3, y, [255, 250, 225], a * (1 - Math.abs(j) / 3)); } // Sonnenglitzern
    },
  });
  /** Ufer und Bäume im Vordergrund bleiben ruhig: überall dort, wo über dem Wasser noch etwas liegt */
  function land(k) { const m = new Uint8Array(k.W * k.H); for (let i = 0; i < m.length; i++) m[i] = k.z[i] > -250 ? 1 : 0; return m; }
})();
