/* Ein großer Schmetterling: Umriss, Adern und Schuppenfelder entstehen nacheinander, danach schlägt er langsam mit den Flügeln. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  const PAL = { monarch: ["#8a2a04", "#f07a18", "#ffc860", "#140a08", "#fff4e0"], morpho: ["#06206a", "#1c7af0", "#8af0ff", "#05060f", "#e8f8ff"], smaragd: ["#04402a", "#1cb46a", "#d0ff8a", "#050e0a", "#fff6c0"], abendrot: ["#5a0a50", "#e0408a", "#ffc27a", "#12040f", "#ffe8f4"] };
  AsciiSketch({
    hold: 26, props: { color: "wechselnd" },
    *scene(k) {
      const { mix, smooth, clamp, rnd } = k, names = Object.keys(PAL), pal = (PAL[k.props.color] || PAL[names[k.seed % 4]]).map(k.rgb), S = Math.min(0.80, k.hw / 78), cy = 50, sh = (c, l) => [c[0] * l, c[1] * l, c[2] * l], fb = k.noise.fbm;
      // Umrisse in Polarkoordinaten ab der Flügelwurzel: [Winkel, Radius]
      const upper = [[-1.34, 30], [-1.10, 52], [-0.86, 64], [-0.70, 65], [-0.50, 57], [-0.30, 48], [-0.12, 43], [0.06, 38], [0.18, 27]], lower = [[0.02, 28], [0.18, 38], [0.40, 45], [0.62, 47], [0.84, 45], [1.02, 48], [1.14, 43], [1.28, 33], [1.44, 20]];
      const at = (tab, v) => { const n = tab.length - 1, x = clamp(v, 0, 1) * n, i = Math.min(n - 1, x | 0), t = x - i, g = (j) => { const a = tab[Math.max(0, i - 1)][j], b = tab[i][j], c = tab[i + 1][j], d = tab[Math.min(n, i + 2)][j]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }; return [g(0), g(1)]; };
      const wing = (tab, by, z, veins, t0, dur, p0, hind) => { for (const s of [1, -1]) k.patch({ nu: 40, nv: 64,
        P(u, v) { const q = at(tab, v), r = q[1] * u * S * (1 + 0.018 * Math.sin(v * veins * 2 * PI) * u), b = q[0] + 0.10 * Math.sin(u * PI) * (hind ? -0.5 : 1); return [s * (2.2 + Math.cos(b) * r), by + Math.sin(b) * r, z + (s > 0 ? 0 : 0)]; },
        color(u, v) {
          const f = v * veins, e = Math.abs(f - Math.round(f)), wv = 0.045 + 0.09 * u * u, cell = Math.floor(f) + (u > 0.46 ? 50 : 0), vein = smooth(wv + 0.05, wv, e) * smooth(0.40, 0.48, u) + smooth(0.035, 0.012, Math.abs(u - 0.47 - 0.04 * Math.sin(v * 9))) * (v > 0.12 && v < 0.88 ? 1 : 0), edge = Math.max(smooth(0.78 - 0.10 * (hind ? 0 : smooth(0.6, 0.1, v)), 0.86, u), smooth(0.05, 0.015, v), hind ? 0 : 0);
          const c = u < 0.5 ? mix(pal[0], pal[1], u * 2.1) : mix(pal[1], pal[2], (u - 0.5) * 1.5 * (0.6 + 0.4 * Math.sin(cell * 2.4))), scale = 0.80 + 0.20 * Math.sin(u * 95 + Math.sin(f * 6.28) * 1.4) , l = scale * (0.72 + 0.4 * fb(u * 7 + cell, v * 9, 2));
          let o = mix(sh(c, l), pal[3], clamp(Math.max(edge, vein), 0, 1) * 0.94);
          // helle Punkte im dunklen Saum
          const m = Math.abs(f - Math.floor(f) - 0.5); for (const [ru, rs] of [[0.875, 0.032], [0.945, 0.022]]) if (Math.hypot((u - ru) * 1.0, m * 0.16 * (ru > 0.9 ? 1.2 : 1)) < rs) o = pal[4];
          if (hind) { const d = Math.hypot((u - 0.63) * 1.0, (v - 0.56) * 0.75); if (d < 0.085) o = d < 0.03 ? pal[4] : d < 0.055 ? pal[2] : pal[3]; }
          return o;
        },
        time(u, v) { const f = v * veins, e = Math.abs(f - Math.round(f)), c = Math.floor(f), lineU = u > 0.9 ? 0.25 * v : e < 0.09 ? 0.18 + 0.22 * u : null; return t0 + dur * (lineU != null ? lineU : 0.36 + 0.60 * (c + (c % 2 ? 1 - u : u)) / veins); },
        sketch(u, v) { const f = v * veins, e = Math.abs(f - Math.round(f)); return u > 0.965 ? p0 + 1.4 * v : e < 0.05 && u > 0.1 ? p0 + 1.2 + 0.7 * u : Math.abs(u - 0.47) < 0.012 ? p0 + 1.9 : N; } }); };
      const p1 = k.pre(2.4, 0.6), p2 = k.pre(2.4), t1 = k.at(15, 0.72), t2 = k.at(13);
      wing(lower, cy + 5, 1, 7, t2, 13, p2, true); yield; wing(upper, cy, 3, 8, t1, 15, p1, false); yield;
      // Körper
      const t3 = k.at(3), fur = mix(pal[3], pal[1], 0.35);
      k.patch({ nu: 40, nv: 12, P(u, v) { const s = v * 2 - 1, w = (u < 0.13 ? 2.0 * Math.sqrt(Math.max(0.01, 1 - ((u - 0.075) / 0.075) ** 2) + 0.05) : u < 0.45 ? 2.7 * Math.pow(Math.sin(PI * (0.12 + (u - 0.13) / 0.32 * 0.8)), 0.5) : 1.95 * Math.pow(Math.sin(PI * (0.25 + (u - 0.45) / 0.55 * 0.72)), 0.7)) * S; return [s * w, cy - 9 * S + 36 * S * u, 10 + 2 * (1 - s * s)]; },
        color(u, v) { const s = v * 2 - 1, l = 0.35 + 0.85 * Math.max(0, 1 - Math.abs(s + 0.25) * 1.2), b = u > 0.45 ? 0.6 + 0.4 * Math.sin(u * 95) : 0.75 + 0.25 * Math.sin(u * 160 + v * 40); return mix(sh(fur, l * b * 1.3), pal[2], u > 0.45 && Math.sin(u * 95) > 0.8 ? 0.45 * l : 0); }, time: (u, v) => t3 + 2.2 * u + 0.2 * v, sketch: (u, v) => (v < 0.07 || v > 0.93 ? 3.2 + 0.8 * u : N) });
      for (const s of [1, -1]) { const a = [[s * 0.8 * S, cy - 8.5 * S], [s * 4 * S, cy - 18 * S], [s * 11 * S, cy - 25 * S]]; k.ribbon(a, 0.35, 0.28, mix(pal[2], [255, 255, 255], 0.2), t3 + 2.2, 0.8, { z: 11, nv: 1, flat: true, sketch: (u) => 3.6 + 0.6 * u }); k.patch({ nu: 2, nv: 10, P: (u, v) => [a[2][0] + Math.cos(v * 6.3) * 0.9 * u, a[2][1] + Math.sin(v * 6.3) * 0.7 * u, 12], color: () => pal[2], time: () => t3 + 3 }); k.patch({ nu: 2, nv: 10, P: (u, v) => [s * 1.15 * S + Math.cos(v * 6.3) * 0.75 * u, cy - 7.2 * S + Math.sin(v * 6.3) * 0.8 * u, 13], color: (u) => mix([255, 255, 255], pal[3], smooth(0.2, 0.5, u)), time: () => t3 + 0.8 }); }
      const g0 = pal[0]; k.wash((x, y) => { const d = Math.hypot(x, y - cy) / 80, g = 0.55 * Math.exp(-d * d * 2.2) * (0.4 + fb(x * 0.05, y * 0.05, 3)); return g < 0.03 ? null : sh(g0, g); }, (x, y) => 5 + Math.hypot(x, y - cy) * 0.22 + 5 * k.noise(x * 0.25, y * 0.25));
      k.dust = Array.from({ length: 70 }, () => [rnd() * 2 - 1, rnd(), rnd() * 6, 0.4 + rnd()]); k.pal = pal; k.size = S;
    },
    warp(k, t, w, M) { // Flügelschlag: zur Mitte hin stauchen, mit leichter Perspektive
      const { W, H, U } = k, cx = W / 2, ph = t * 1.15, beat = Math.pow(0.5 - 0.5 * Math.cos(ph), 1.6), c = 1 - w * 0.62 * beat, cy = 50 * U, bob = Math.round(w * U * 1.6 * Math.sin(t * 1.15 - 0.9));
      if (!k.xs) k.xs = new Int32Array(W);
      const lift = w * 0.16 * beat, body = 2.6 * U * k.size; for (let x = 0; x < W; x++) { const d = Math.abs(x + 0.5 - cx), s = d < body ? d : body + (d - body) / c; k.xs[x] = s > W / 2 ? 1 << 28 : (cx + Math.sign(x + 0.5 - cx) * s) | 0; }
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const q = k.xs[x]; if (q >= W || q < 0) { M[i] = 1 << 30; continue; } const g = 1 - lift * Math.min(1, Math.abs(q - cx) / (60 * U)), sy = (cy + (y - cy - bob) / g) | 0; M[i] = sy < 0 || sy >= H ? 1 << 30 : sy * W + q - i; }
    },
    over(k, t, w, plot) { for (const d of k.dust) { const y = 100 - ((d[1] * 100 + t * 3.5 * d[3]) % 100), a = w * 0.7 * Math.sin(t * 1.6 + d[2]) ** 2 * smooth(0, 14, y); plot(d[0] * k.hw + Math.sin(t * 0.4 + d[2]) * 4, y, k.pal[2], a); } },
  });
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
})();
