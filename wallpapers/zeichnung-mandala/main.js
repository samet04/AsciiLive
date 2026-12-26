/* Ein Mandala entsteht Ring für Ring, jedes Mal anders. Danach dreht es sich ganz langsam. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  const PAL = { gold: ["#ffd36a", "#c8782a", "#5a1e2a", "#fff2c8", "#e0503a"], ozean: ["#3ad6d0", "#1c62c8", "#142a6a", "#d8fff4", "#8a6af0"], lotus: ["#ff7ab0", "#a83ad0", "#3a1a6a", "#ffe0ee", "#ffb45a"], jade: ["#5ae0a0", "#1c8a6a", "#0c3a4a", "#eaffd8", "#ffd86a"], regenbogen: ["#ff5a6a", "#ffb03a", "#3ac88a", "#fff6e0", "#5a8aff"] };
  AsciiSketch({
    hold: 25, props: { color: "wechselnd", spin: true },
    *scene(k) {
      const { mix, smooth, clamp, rnd } = k, names = Object.keys(PAL), pal = (PAL[k.props.color] || PAL[names[k.seed % names.length]]).map(k.rgb), cy = 50, n0 = [8, 10, 12, 16][(rnd() * 4) | 0], F = Math.min(1, k.hw / 50);
      const RMAX = Math.min(Math.hypot(k.hw, 50), 100), sh = (c, l) => [c[0] * l, c[1] * l, c[2] * l];
      // ein Element um die Mitte herum n-mal malen: draw(Winkel, Startzeit, Nummer)
      const around = (n, dur, fn, off) => { const t0 = k.at(dur, 0.8), p0 = k.pre(dur * 0.22, 0.7); for (let i = 0; i < n; i++) fn((i + (off || 0)) / n * 2 * PI - PI / 2, t0 + dur * 0.8 * i / n, dur * 0.2 + 0.35, p0 + dur * 0.2 * i / n, i); };
      const P = (a, r, s) => [Math.cos(a) * r - Math.sin(a) * s, cy + Math.sin(a) * r + Math.cos(a) * s];
      /** Blatt von Radius r0 bis r1, halbe Breite w */
      const petal = (a, r0, r1, w, c0, c1, z, t0, d, p0, shape) => k.patch({ nu: 14, nv: 8,
        P(u, v) { const s = v * 2 - 1, q = P(a, r0 + (r1 - r0) * u, s * w * shape(u)); return [q[0], q[1], z]; },
        color(u, v) { const s = Math.abs(v * 2 - 1), rim = smooth(0.74, 0.92, s) + smooth(0.92, 0.99, u), mid = smooth(0.10, 0.03, s) * smooth(0.95, 0.5, u), h = 0.80 + 0.20 * Math.sin((u * 9 + s * 3) * PI); return mix(sh(mix(c0, c1, u), h * (0.6 + 0.4 * (1 - s))), pal[3], clamp(rim * 0.75 + mid * 0.7, 0, 0.9)); },
        time: (u, v) => { const s = Math.abs(v * 2 - 1); return t0 + d * (s > 0.8 ? 0.45 * (v < 0.5 ? u * 0.5 : 1 - u * 0.5) : 0.45 + 0.55 * u); }, sketch: (u, v) => (Math.abs(v * 2 - 1) > 0.84 ? p0 + 0.3 * u : N) });
      const SH = [(u) => Math.pow(Math.sin(PI * Math.pow(u, 0.8)), 0.8), (u) => Math.pow(Math.sin(PI * Math.min(0.99, Math.pow(u, 1.5))), 0.7), (u) => Math.sin(PI * u) * (1 + 0.35 * Math.sin(u * PI * 3)), (u) => (u < 0.7 ? Math.pow(u / 0.7, 0.6) : Math.sqrt(Math.max(0, 1 - ((u - 0.7) / 0.3) ** 2)))];
      const ring = (r, w, c, z, dur) => { const t0 = k.at(dur, 0.5), p0 = k.pre(0.4, 0.5); k.patch({ nu: 120, nv: 2, P: (u, v) => { const a = u * 2 * PI - PI / 2, q = r + (v - 0.5) * w; return [Math.cos(a) * q, cy + Math.sin(a) * q, z]; }, color: (u, v) => sh(c, 0.75 + 0.25 * Math.cos(u * 2 * PI * n0)), time: (u) => t0 + dur * u, sketch: (u) => p0 + 0.4 * u }); };
      const dot = (x, y, r, c, z, t) => k.patch({ nu: 3, nv: 12, P: (u, v) => [x + Math.cos(v * 2 * PI) * r * u, y + Math.sin(v * 2 * PI) * r * u, z], color: (u, v) => mix(mix(c, pal[3], 0.8 * (1 - u)), sh(c, 0.6), smooth(0.6, 1, u)), time: (u) => t + 0.2 * u });
      // Mitte
      const tm = k.at(1.2); dot(0, cy, 2.2 * F, pal[4], 50, tm); around(n0, 1.6, (a, t0, d, p0) => petal(a, 1.8 * F, 6.5 * F, 1.5 * F, pal[2], pal[0], 49, t0, d, p0, SH[0]));
      let r = 6.8 * F, z = 48, i = 0, last = -1;
      k.rIn = 0;
      while (r < RMAX) {
        if (r < 49.5) k.rIn = r;
        const grow = clamp(0.8 + r / 60, 0.8, 1.7) * F, kind = (() => { let q; do q = (rnd() * 6) | 0; while (q === last); return (last = q); })(), n = n0 * (r > 26 * F ? (r > 58 * F ? 4 : 2) : 1), arc = 2 * PI * r / n, c0 = pal[(i + 1) % 3], c1 = pal[[0, 4, 1][i % 3]], dur = 2.6 + n * 0.035; z -= 1;
        if (kind === 0) { const h = 9.5 * grow; around(n, dur, (a, t0, d, p0) => petal(a, r - 1, r + h, arc * 0.52, c0, c1, z, t0, d, p0, SH[1]), 0.5); around(n, dur * 0.7, (a, t0, d, p0) => petal(a, r - 1, r + h * 0.62, arc * 0.24, pal[2], pal[3], z + 0.5, t0, d, p0, SH[0]), 0.5); r += h * 0.82; }
        else if (kind === 1) { const h = 8 * grow; around(n * 2, dur, (a, t0, d, p0, j) => petal(a, r, r + h * (j % 2 ? 1 : 0.72), arc * 0.26, j % 2 ? c0 : pal[2], j % 2 ? c1 : pal[4], z + (j % 2) * 0.3, t0, d, p0, SH[0])); r += h * 0.92; }
        else if (kind === 2) { const q = 1.05 * grow; ring(r + 0.3, 0.5, pal[3], z, 1.1); around(n * 3, dur * 0.8, (a, t0, d, p0, j) => { const e = P(a, r + 1.9 * grow, 0); dot(e[0], e[1], Math.min(q, arc / 3 * 0.42), j % 3 ? c1 : pal[4], z, t0); }); ring(r + 3.6 * grow, 0.5, pal[3], z, 1.1); r += 4.1 * grow; }
        else if (kind === 3) { const h = 7 * grow; around(n, dur, (a, t0, d, p0) => { for (const s of [1, 0.66, 0.34]) k.patch({ nu: 26, nv: 3, P: (u, v) => { const q = (u * 2 - 1) * PI / 2, R = arc * 0.5 * s - (1 - v) * 0.7 * F, e = P(a, r + Math.cos(q) * R * h / (arc * 0.5), Math.sin(q) * R); return [e[0], e[1], z - s]; }, color: (u, v) => sh(s === 1 ? pal[3] : s > 0.5 ? c1 : pal[4], 0.65 + 0.35 * v), time: (u) => t0 + d * (1.1 - s) * 0.9 + d * 0.4 * u, sketch: (u) => (s === 1 ? p0 + 0.3 * u : N) }); }, 0.5); r += h * 0.98; }
        else if (kind === 4) { const h = 11 * grow; around(n, dur * 1.1, (a, t0, d, p0) => { petal(a, r - 0.6, r + h, arc * 0.40, c0, c1, z, t0, d, p0, SH[2]); const e = P(a, r + h * 0.52, 0); dot(e[0], e[1], arc * 0.13, pal[4], z + 1, t0 + d); }); around(n, dur * 0.6, (a, t0, d) => { const e = P(a, r + h * 0.72, 0); dot(e[0], e[1], arc * 0.11, pal[0], z, t0); }, 0.5); r += h * 0.95; }
        else { const h = 5.5 * grow, m = n * 4; around(m, dur * 0.9, (a, t0, d, p0, j) => { const e = P(a, r + 0.4, 0), g = P(a, r + h * (0.55 + 0.45 * Math.abs(Math.sin(j / 4 * PI))), 0); k.ribbon([e, g], 0.42 * F, 0.2 * F, j % 2 ? pal[3] : c1, t0, d, { z, nu: 5, nv: 1, flat: true }); dot(g[0], g[1], 0.5 * grow, pal[0], z + 0.5, t0 + d); }); r += h * 1.12; }
        if (i % 2) { ring(r, 0.45 * F, pal[0], z + 0.8, 1); r += 0.8 * F; }
        i++; yield;
      }
      // dunkler Grund zwischen den Formen
      const g = sh(pal[2], 0.42); k.wash((x, y) => sh(g, 0.6 + 0.8 * k.noise(x * 0.2, y * 0.2)), (x, y) => 2 + Math.hypot(x, y - cy) / RMAX * k.time * 0.92 + 1.5 * k.noise(x * 0.4 + 9, y * 0.4));
      k.time += 0.5;
    },
    warp(k, t, w, M) { // Drehung um die Mitte, der äußere Kranz bleibt stehen
      const { W, H } = k, R = k.rIn * k.U, cx = W / 2, cy = H / 2, a = k.props.spin === false ? 0 : -(t * t / (t + 4)) * 0.045, c = Math.cos(a), s = Math.sin(a);
      for (let y = 0, i = 0; y < H; y++) { const dy = y - cy; let sx = cx - cx * c - dy * s + 0.5, sy = cy - cx * s + dy * c + 0.5; const q = Math.sqrt(Math.max(0, R * R - dy * dy)), x0 = Math.ceil(cx - q), x1 = Math.floor(cx + q); for (let x = 0; x < W; x++, i++, sx += c, sy += s) M[i] = x < x0 || x > x1 || sx < 0 || sx >= W || sy < 0 || sy >= H ? 0 : (sy | 0) * W + (sx | 0) - i; } // außen bleibt der Kranz stehen
    },
  });
})();
