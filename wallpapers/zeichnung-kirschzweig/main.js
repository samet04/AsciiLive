/* Ein Kirschzweig vor dem Mond: Rinde, Knospen und Blüten entstehen nacheinander, danach fallen einzelne Blütenblätter. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  AsciiSketch({
    layers: true, hold: 30, props: { color: "#ff9fc4", moon: true },
    *scene(k) {
      const { mix, smooth, clamp, rnd, hw } = k, pink = k.rgb(k.props.color || "#ff9fc4"), pale = mix(pink, [255, 255, 255], 0.78), deep = mix(pink, [150, 14, 74], 0.62), fb = k.noise.fbm, side = k.seed % 2 ? 1 : -1;
      const mx = side * hw * 0.34, my = 36;
      if (k.props.moon !== false) {
        const t0 = k.at(4), p0 = k.pre(1.4, 0.6);
        k.patch({ nu: 24, nv: 70, P: (u, v) => [mx + Math.cos(v * 2 * PI) * 25 * u, my + Math.sin(v * 2 * PI) * 25 * u, -500], color(u, v) { const x = Math.cos(v * 2 * PI) * u, y = Math.sin(v * 2 * PI) * u, c = fb(x * 2.6 + 4, y * 2.6 + 9, 4), l = 0.52 + 0.30 * smooth(0.62, 0.40, c) - 0.14 * u * u; return [250 * l, 232 * l, 206 * l]; }, time: (u, v) => { const y = Math.sin(v * 2 * PI) * u, x = Math.cos(v * 2 * PI) * u, q = (y + 1) * 5, i = q | 0; return t0 + 4 * (i + (i % 2 ? 0.5 - x * 0.45 : 0.5 + x * 0.45)) / 10.5; }, sketch: (u, v) => (u > 0.965 ? p0 + 1.4 * v : N) });
      }
      k.wash((x, y) => { const d = Math.hypot(x - mx, y - my) / 105, g = 0.24 * Math.exp(-d * d * 2) * (0.6 + 0.8 * fb(x * 0.04, y * 0.09, 3)); return g < 0.015 ? null : [120 * g + 60 * g, 110 * g, 190 * g]; }, (x, y) => 2 + Math.hypot(x - mx, y - my) * 0.07 + 2 * fb(x * 0.2, y * 0.2, 2));
      yield;
      // ---------------------------------------------------------------- Äste
      const twigs = [], bark = [74, 48, 44], barkL = [170, 126, 104];
      const branch = (x, y, a, len, w, lvl, t0, z) => {
        const pts = [[x, y]], n = 5; let A = a; const kink = 0.30 + lvl * 0.06;
        for (let i = 1; i <= n; i++) { A += (rnd() - 0.5) * kink * 2 - Math.sin(A) * 0.05; const q = pts[i - 1]; pts.push([q[0] + Math.cos(A) * len / n, q[1] + Math.sin(A) * len / n]); }
        const f = k.curve(pts), dur = 0.6 + len * 0.055, w1 = w * 0.16;
        k.ribbon(pts, w, w1, (u, v) => { const r = fb(u * len * 0.9, v * 5 + lvl * 9, 3); return mix(bark, barkL, clamp((r - 0.38) * 1.7 + 0.35 * (0.6 - v), 0, 1)); }, t0, dur, { z, nv: 6, round: true, sketch: (u, v) => (v < 0.16 || v > 0.84 ? t0 * 0.35 + 0.35 * dur * u : N) });
        if (lvl < 3) { const m = lvl === 0 ? 9 : lvl === 1 ? 4 : 2; for (let i = 0; i < m; i++) { const u = lvl === 0 ? 0.16 + 0.78 * (i + rnd() * 0.6) / m : 0.25 + 0.7 * (i + rnd() * 0.5) / m, p = f(u), q = f(Math.min(1, u + 0.03)), ba = Math.atan2(q[1] - p[1], q[0] - p[0]), s = i % 2 ? 1 : -1; branch(p[0], p[1], ba + s * (0.45 + rnd() * 0.5), len * (lvl === 0 ? 0.36 : 0.52) * (0.75 + rnd() * 0.5), w * (1 - u * 0.55) * 0.45, lvl + 1, t0 + dur * u, z + (rnd() - 0.5) * 3); } }
        if (lvl > 0) for (let i = 0; i < (lvl === 1 ? 4 : 3); i++) { const u = lvl === 3 ? 0.35 + 0.65 * (i + rnd()) / 3 : 0.3 + 0.7 * rnd(), p = f(Math.min(1, u)); twigs.push({ x: p[0], y: p[1], t: t0 + dur * u, lvl }); }
      };
      branch(-side * hw * 1.06, 82, side > 0 ? -0.36 : PI + 0.36, hw * 1.75, 5.2, 0, 1.6, 0);
      if (hw > 60) branch(-side * hw * 1.05, 16, side > 0 ? 0.20 : PI - 0.20, hw * 0.62, 2.6, 1, 5, -6);
      yield;
      k.time = Math.max(k.time, 6); k.sketched = 3;
      // ---------------------------------------------------------------- Blüten
      const blossom = (x, y, r, t0, dur, z, full) => {
        const a0 = rnd() * 6, sq = 0.72 + rnd() * 0.28, rot = rnd() * PI, cr = Math.cos(rot), sr = Math.sin(rot), tone = rnd() * 0.35, map = (px, py) => { const X = px * cr + py * sr, Y = (-px * sr + py * cr) * sq; return [x + X * cr - Y * sr, y + X * sr + Y * cr]; };
        for (let i = 0; i < 5; i++) {
          const a = a0 + i * 2 * PI / 5, ca = Math.cos(a), sa = Math.sin(a), tp = t0 + dur * i * 0.15;
          k.patch({ nu: r > 2.4 ? 10 : 5, nv: r > 2.4 ? 8 : 4,
            P(u, v) { const s = v * 2 - 1, notch = 1 - 0.17 * Math.exp(-s * s * 26), wd = 0.70 * Math.pow(Math.sin(PI * Math.min(0.97, 0.05 + 0.80 * u)), 0.75), l = r * u * (1 - 0.13 * s * s) * (u > 0.8 ? notch + (1 - notch) * (1 - (u - 0.8) * 5) : 1), q = map(ca * l - sa * s * wd * r, sa * l + ca * s * wd * r); return [q[0], q[1], z + 0.5 * u + (i % 2) * 0.12 + 0.25 * s * s]; },
            color(u, v) { const s = Math.abs(v * 2 - 1), vein = 0.94 + 0.06 * Math.cos(s * 22), c = mix(deep, mix(pale, pink, 0.25 + tone), smooth(0.02, 0.42, u)), l = (0.72 + 0.28 * u) * vein * (1 - 0.24 * smooth(0.55, 1, s)) * (u > 0.93 ? 1.05 : 1); return [c[0] * l, c[1] * l, c[2] * l]; },
            time: (u, v) => tp + dur * 0.3 * (Math.abs(v * 2 - 1) > 0.85 || u > 0.93 ? 0.4 * (v * 0.5 + u * 0.5) : 0.35 + 0.65 * u) });
        }
        // Staubgefäße
        for (let i = 0; i < (r > 2.4 ? 11 : 5); i++) { const a = rnd() * 6.28, l = r * (0.28 + rnd() * 0.22), q = map(Math.cos(a) * l, Math.sin(a) * l), tf = t0 + dur * (0.8 + 0.15 * rnd()); if (r > 2.4) k.ribbon([[x, y], q], 0.10, 0.10, [255, 190, 205], tf, 0.15, { z: z + 1.2, nu: 3, nv: 1, flat: true }); k.patch({ nu: 1, nv: 5, P: (u, v) => [q[0] + Math.cos(v * 6.3) * r * 0.065 * u, q[1] + Math.sin(v * 6.3) * r * 0.065 * u, z + 1.4], color: () => [255, 214, 90], time: () => tf + 0.15 }); }
      };
      twigs.sort((a, b) => a.t - b.t + (rnd() - 0.5) * 3);
      let c = 0; const want = Math.round(190 * clamp(hw / 88, 0.45, 2)), step = Math.max(1, twigs.length / want);
      for (let j = 0; j < twigs.length; j += step) {
        const q = twigs[j | 0], t0 = k.at(0.24), kind = rnd(), r = 2.8 + rnd() * 3.2, z = 10 + j * 0.02;
        if (kind < 0.22) { // Knospe
          const a = PI / 2 + (rnd() - 0.5) * 1.6, l = 3 + rnd() * 2, e = [q.x + Math.cos(a) * l, q.y + Math.sin(a) * l];
          k.ribbon([[q.x, q.y], e], 0.35, 0.3, [130, 96, 60], t0, 0.3, { z, nu: 4 });
          k.leaf([e[0] - Math.cos(a) * 0.4, e[1] - Math.sin(a) * 0.4], [e[0] + Math.cos(a) * 2.6, e[1] + Math.sin(a) * 2.6], 0.95, { z: z + 1, t0: t0 + 0.25, dur: 0.5, color: deep, light: pink, veins: 0, nu: 8 });
          k.leaf(e, [e[0] + Math.cos(a) * 1.1, e[1] + Math.sin(a) * 1.1], 0.7, { z: z + 2, t0: t0 + 0.5, dur: 0.2, color: [120, 40, 50], light: [190, 90, 80], veins: 0, nu: 5 });
        } else if (kind < 0.30) { const a = rnd() * 6; k.leaf([q.x, q.y], [q.x + Math.cos(a) * 6, q.y + Math.sin(a) * 6], 1.5, { z: z - 2, t0, dur: 0.8, teeth: 4, color: [120, 70, 50], light: [220, 150, 90], bend: 0.15 }); }
        else blossom(q.x + (rnd() - 0.5) * 3, q.y + (rnd() - 0.5) * 3, r, t0, 0.9 + r * 0.12, z);
        if (++c % 6 === 0) yield;
      }
      k.fall = Array.from({ length: 34 }, () => ({ x: rnd() * 2 * hw, y: rnd() * 120, s: 0.6 + rnd() * 0.8, p: rnd() * 6, r: 0.7 + rnd() * 0.7 })); k.pink = [pink, pale];
    },
    warp(k, t, w, M) {
      const { W, H, U } = k, a = w * U * 0.42;
      for (let y = 0, i = 0; y < H; y++) { const b = Math.sin(t * 0.8 + y / U * 0.03); if (!k.col1) k.col1 = new Float32Array(W); if (!y) for (let x = 0; x < W; x++) k.col1[x] = Math.sin(t * 1.4 + x / U * 0.05) * 0.5; if (!k.arm) k.arm = Float32Array.from({ length: W }, (_, x) => Math.abs(x / W - (k.seed % 2 ? 0 : 1))); for (let x = 0; x < W; x++, i++) M[i] = W * Math.round(a * (b + k.col1[x]) * k.arm[x]); }
    },
    over(k, t, w, plot) {
      for (const f of k.fall) {
        const y = ((f.y + t * 5 * f.s) % 120) - 10, x = ((f.x + t * 3.4 * f.s + Math.sin(t * 0.9 * f.s + f.p) * 7 + 5 * k.hw) % (2 * k.hw)) - k.hw, sp = t * 2.2 * f.s + f.p, ca = Math.cos(sp), sa = Math.sin(sp), sq = 0.35 + 0.65 * Math.abs(Math.cos(sp * 0.7)), a = w * Math.min(1, t * 0.4);
        for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const u = i / 3, v = j / 2; if (u * u + v * v > 1) continue; const X = u * f.r, Y = v * f.r * 0.6 * sq; plot(x + X * ca - Y * sa, y + X * sa + Y * ca, u < -0.3 ? k.pink[0] : k.pink[1], a); }
      }
    },
  });
})();
