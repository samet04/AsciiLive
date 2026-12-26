/* Eine Wiese entsteht: Himmel, Hügel, Gras und dann Blume für Blume, von hinten nach vorn. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  const SKY = {
    morgen: [["#1d3a78", "#5b7fc0", "#f2b59a", "#ffe3a6"], "#ffe9a8", ["#6f86a8", "#54719a", "#3c6a72"]],
    abend: [["#150f3c", "#5a2a78", "#e0607a", "#ffb45e"], "#ffd27a", ["#7a4a86", "#543a78", "#2f4a62"]],
    tag: [["#1c5fb0", "#4a96dc", "#a4d2f0", "#e6f4f2"], "#fff6c8", ["#7aa6bc", "#5a9484", "#418056"]],
  };
  AsciiSketch({
    layers: true, hold: 30, props: { sky: "wechselnd" },
    *scene(k) {
      const { mix, smooth, clamp, rnd, hw } = k, names = Object.keys(SKY), mood = SKY[k.props.sky] || SKY[names[k.seed % 3]], sky = mood[0].map(k.rgb), sun = k.rgb(mood[1]), hills = mood[2].map(k.rgb), HZ = 41;
      const sx = (rnd() - 0.5) * hw * 1.1, sy = 25 + rnd() * 7, fb = k.noise.fbm;
      // Pinselbahnen: breite Striche hin und her
      const strokes = (t0, dur, y0, y1, n, wob) => (x, y) => { const f = clamp((y + (fb(x * 0.05 + 5, y * 0.05, 2) - 0.5) * wob - y0) / (y1 - y0), 0, 0.999) * n, i = f | 0, q = (x + hw) / (2 * hw); return t0 + dur * (i + (i % 2 ? 1 - q : q) * 0.9 + 0.1 * (f - i)) / n; };
      const lay = (y) => { const f = clamp(y / HZ, 0, 0.999) * 3, i = f | 0; return mix(sky[i], sky[i + 1], f - i); };
      const tS = k.at(7), st = strokes(tS, 7, 0, HZ, 8, 6);
      k.wash((x, y) => { if (y > HZ + 1) return null; const d = Math.hypot(x - sx, y - sy), c = lay(Math.min(y, HZ)), cl = smooth(0.50, 0.72, fb(x * 0.028 + 3, y * 0.10, 4)) * smooth(2, 14, y), g = 0.75 * Math.exp(-d * d / 160); return mix(mix(mix([0, 0, 0], c, 0.62), mix(c, [255, 240, 230], 0.6), cl * 0.55), sun, g); }, st);
      yield;
      const tSun = k.at(1.2);
      k.patch({ nu: 10, nv: 40, P: (u, v) => [sx + Math.cos(v * 2 * PI) * 5 * u, sy + Math.sin(v * 2 * PI) * 5 * u, -800], color: (u) => mix([255, 255, 240], sun, u * 0.7), time: (u, v) => tSun + 1.2 * v, sketch: (u, v) => (u > 0.86 ? k.sketched + 0.6 * v : N) }); k.pre(0.7);
      hills.forEach((c, i) => {
        const base = HZ - 5 + i * 3.4, off = rnd() * 99, r = (x) => base - 9 * (fb(x * (0.018 + i * 0.012) + off, 1.5, 3) - 0.4) * (1.2 - i * 0.2), t0 = k.at(2, 0.7), p0 = k.pre(1, 0.6);
        k.patch({ nu: 90, nv: 14, P: (u, v) => { const x = (u * 2 - 1) * hw; return [x, r(x) + v * v * 11, -700 + i]; }, color: (u, v) => { const s = 0.75 + 0.35 * fb(u * 40, v * 9 + i * 7, 3), l = smooth(0.14, 0, v); return mix(mix([0, 0, 0], c, s * 0.85), sun, l * 0.35); }, time: (u, v) => t0 + 2 * (0.75 * u + 0.25 * v), sketch: (u, v) => (v < 0.09 ? p0 + u : N) });
      });
      yield;
      // Wiese als Untergrund, darauf Grasbüschel
      const g0 = [24, 62, 34], g1 = [92, 150, 62], tG = k.at(6), sg = strokes(tG, 6, HZ, 100, 9, 4);
      k.wash((x, y) => { if (y < HZ + 1.4 * (fb(x * 0.05, 7, 2) - 0.5)) return null; const d = (y - HZ) / (100 - HZ), n = fb(x * (0.5 - 0.35 * d), y * 0.18, 3); return mix(mix(g1, sun, 0.25 * (1 - d) * (1 - d)), g0, clamp(0.25 + d * 0.8 + (n - 0.5) * 0.9, 0, 1)); }, sg, -600);
      yield;
      // ---------------------------------------------------------------- Blumen
      const TYPES = ["mohn", "margerite", "kornblume", "tulpe", "lavendel", "sonnenblume", "cosmea"];
      const TUL = [["#ff5a4a", "#ffc36a"], ["#ff7ab8", "#ffe0f0"], ["#ffd23a", "#fff6a8"], ["#a45af0", "#e8ccff"]].map((q) => q.map(k.rgb));
      const petal = (x, y, a, l, w, sq, c0, c1, t0, dur, z, tip) => { const ca = Math.cos(a), sa = Math.sin(a); k.patch({ nu: l > 2 ? 7 : 3, nv: l > 2 ? 4 : 2, P(u, v) { const s = (v * 2 - 1) * w * Math.pow(Math.sin(PI * Math.min(0.985, Math.pow(u, tip || 0.7) * 0.92 + 0.06)), 0.7), r = l * u; return [x + ca * r - sa * s, y + (sa * r + ca * s) * sq, z + 0.2 * u]; }, color: (u, v) => { const s = 1 - 0.35 * Math.abs(v * 2 - 1) * (v > 0.5 ? 1 : 0.4); const c = mix(c0, c1, u); return [c[0] * s, c[1] * s, c[2] * s]; }, time: (u) => t0 + dur * u }); };
      const disc = (x, y, r, sq, c0, c1, t0, dur, z) => k.patch({ nu: 3, nv: 10, P: (u, v) => [x + Math.cos(v * 2 * PI) * r * u, y + Math.sin(v * 2 * PI) * r * u * sq, z], color: (u, v) => mix(c0, c1, clamp(u * 0.8 + 0.3 * Math.cos(v * 2 * PI + 2.2), 0, 1)), time: (u, v) => t0 + dur * (0.5 * u + 0.5 * v) });
      function head(type, x, y, r, t0, dur, z) {
        const sq = 0.62 + rnd() * 0.3, a0 = rnd() * 6;
        if (type === "mohn") { const c = mix([210, 24, 22], [255, 90, 40], rnd()), n = 5; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * PI / n; petal(x, y, a, r, r * 0.72, sq, mix(c, [60, 0, 10], 0.55), mix(c, [255, 190, 160], 0.35), t0 + dur * i * 0.14, dur * 0.3, z + (i % 2) * 0.1, 1.4); } disc(x, y, r * 0.24, sq, [30, 40, 26], [14, 10, 20], t0 + dur * 0.8, dur * 0.2, z + 1); }
        else if (type === "margerite" || type === "sonnenblume" || type === "cosmea") {
          const so = type === "sonnenblume", co = type === "cosmea", n = r < 1.6 ? 7 : so ? 18 : co ? 8 : 14, c = co ? mix([240, 90, 170], [255, 190, 225], rnd()) : null;
          for (let q = 0; q < (so && r > 2 ? 2 : 1); q++) for (let i = 0; i < n; i++) { const a = a0 + (i + q * 0.5) * 2 * PI / n; petal(x, y, a, r * (1 - q * 0.12), r * (co ? 0.36 : so ? 0.17 : 0.15), sq, so ? [206, 110, 10] : co ? mix(c, [150, 20, 100], 0.4) : [196, 200, 214], so ? [255, 214, 52] : co ? c : [255, 255, 255], t0 + dur * (i + q * n * 0.5) / n * 0.6, dur * 0.25, z + q * 0.2 + (i % 2) * 0.05, co ? 1.5 : 0.8); }
          disc(x, y, r * (so ? 0.42 : 0.26), sq, so ? [120, 66, 24] : [255, 214, 60], so ? [58, 28, 12] : [214, 130, 20], t0 + dur * 0.78, dur * 0.22, z + 1);
        } else if (type === "kornblume") { const n = r < 1.6 ? 7 : 11; for (let i = 0; i < n; i++) petal(x, y, a0 + i * 2 * PI / n, r * (0.85 + 0.2 * rnd()), r * 0.2, sq, [40, 40, 150], [96, 140, 255], t0 + dur * i / n * 0.7, dur * 0.25, z, 2.2); disc(x, y, r * 0.28, sq, [150, 60, 190], [60, 30, 130], t0 + dur * 0.8, dur * 0.2, z + 1); }
        else if (type === "tulpe") { const c = TUL[(rnd() * 4) | 0]; for (const [a, w, zz, d] of [[-PI / 2 - 0.42, 0.4, 0, 0.8], [-PI / 2 + 0.42, 0.4, 0.1, 0.8], [-PI / 2, 0.5, 0.3, 1]]) petal(x + Math.cos(a) * r * 0.25, y + r * 0.5, a, r * 1.7 * d, r * w * 1.25, 1, mix(c[0], [40, 10, 20], 0.35), mix(c[0], c[1], 0.75), t0 + dur * zz * 2.2, dur * 0.35, z + zz, 0.85); }
        else { const n = Math.max(4, Math.min(16, (r * 5) | 0)); for (let i = 0; i < n; i++) { const f = i / n; disc(x + (rnd() - 0.5) * r * 0.6 * (1 - f * 0.6), y - f * r * 2.6 + r, r * (0.26 - 0.12 * f), 1, [206, 170, 255], [110, 70, 200], t0 + dur * f * 0.85, dur * 0.15, z + f); } }
      }
      const total = 46, list = [], big = k.preview ? 0.8 : 1, aspect = clamp(hw / 88, 0.35, 3);
      for (let row = 0; row < 15; row++) {
        const d = Math.pow((row + 0.6) / 15, 1.5), y = HZ + 2.5 + d * 62, r = 0.45 + d * 5.4, n = Math.round((58 - 46 * Math.pow(d, 0.55)) * aspect * big);
        for (let i = 0; i < n; i++) { const x = ((i + rnd() * 0.9 + (row % 2) * 0.5) / n * 2 - 1) * hw * 1.03, m = fb(x * 0.035 + 20, y * 0.05 + 4, 2), type = TYPES[clamp(((m - 0.22) / 0.56 * 7 + (rnd() - 0.5) * 2.2) | 0, 0, 6)]; list.push({ x, y: y + (rnd() - 0.5) * 3 * (0.3 + d), r: r * (type === "sonnenblume" ? 1.45 : type === "lavendel" ? 0.95 : 1) * (0.75 + rnd() * 0.45), type, d, row }); }
      }
      let sum = 0; for (const f of list) sum += (f.w = 0.25 + f.r * 0.35);
      const pace = total / sum; let c = 0;
      for (const f of list) {
        const t0 = k.at(f.w * pace), dur = 0.5 + f.r * 0.42, z = f.row * 10, st = f.r * (f.type === "lavendel" ? 3 : 2.6 + rnd() * 1.6), hy = f.y - st, lean = (rnd() - 0.5) * f.r * 1.1, gr = mix(g1, g0, clamp(0.1 + f.d * 0.6 + rnd() * 0.3, 0, 1)), ink = f.r > 1.5;
        // Gras um die Blume, Stiel, Blätter, Blüte
        if (f.r > 0.9) for (let i = 0; i < 2 + (ink ? 3 : 0); i++) { const gx = f.x + (rnd() - 0.5) * f.r * 5, l = f.r * (1.6 + rnd() * 2.2), b = (rnd() - 0.5) * f.r * 1.8; k.ribbon([[gx, f.y + f.r * 0.8], [gx + b * 0.3, f.y - l * 0.5], [gx + b, f.y - l]], f.r * 0.16, 0.05, mix(gr, [170, 210, 90], rnd() * 0.45), t0 + rnd() * 0.3, 0.45, { z: z - 1 + rnd(), nu: 6, nv: 1, flat: true }); }
        k.ribbon([[f.x, f.y + f.r], [f.x + lean * 0.3, f.y - st * 0.5], [f.x + lean, hy]], Math.max(0.12, f.r * 0.15), Math.max(0.1, f.r * 0.11), gr, t0, dur * 0.3, { z: z + 1, nu: 6, nv: 1, flat: !ink });
        if (ink && f.type !== "lavendel") for (const s of [-1, 1]) k.leaf([f.x + lean * 0.25, f.y - st * 0.15], [f.x + lean * 0.3 + s * f.r * 1.3, f.y - st * (0.42 + rnd() * 0.2)], f.r * 0.24, { z: z + 2, t0: t0 + dur * 0.2, dur: dur * 0.3, bend: -s * 0.18, color: gr, veins: f.r > 3 ? 5 : 0, nu: 8 });
        head(f.type, f.x + lean, hy, f.r, t0 + dur * 0.3, dur * 0.9, z + 4);
        if (++c % 12 === 0) yield;
      }
      k.butterflies = Array.from({ length: 4 }, (_, i) => ({ p: rnd() * 60, s: 0.5 + rnd() * 0.5, c: [[255, 214, 80], [255, 255, 255], [150, 190, 255], [255, 150, 90]][i] }));
      k.seeds = Array.from({ length: 26 }, () => [rnd() * 2 * hw, rnd() * 100, 0.4 + rnd(), rnd() * 6]);
    },
    warp(k, t, w, M) {
      const { W, H, U, hw } = k, y0 = (43 * U) | 0;
      if (!k.wave) { k.wave = new Float32Array(W); }
      for (let x = 0; x < W; x++) k.wave[x] = Math.sin(t * 1.25 - x / U * 0.075) + 0.5 * Math.sin(t * 2.1 - x / U * 0.16 + 1.3);
      for (let y = y0, i = y0 * W; y < H; y++) { const a = w * U * 0.62 * Math.pow((y - y0) / (H - y0), 1.1), sh = (y / U * 2.2) | 0; for (let x = 0; x < W; x++, i++) M[i] = Math.round(a * k.wave[(x + sh * 3) % W]); }
    },
    over(k, t, w, plot) {
      for (const b of k.butterflies) {
        const T = t * b.s * 0.5 + b.p, x = Math.sin(T * 0.7) * k.hw * 0.8 + Math.sin(T * 2.3) * 9, y = 52 + Math.sin(T * 1.1) * 16 + Math.sin(T * 3.7) * 3, f = Math.abs(Math.sin(t * 9 * b.s + b.p)), s = 1.7;
        for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) { const u = i / 5, v = j / 3, r = Math.hypot(Math.abs(u) - 0.55, v * 0.9 + (v > 0 ? 0.1 : -0.05)); if (r < 0.48) plot(x + u * s * (0.25 + 0.75 * f), y + v * s * 0.9 - Math.abs(u) * f * 0.6, r > 0.36 ? [40, 30, 40] : b.c, w); }
        plot(x, y, [30, 24, 30], w); plot(x, y - 0.5, [30, 24, 30], w);
      }
      for (const q of k.seeds) { const x = ((q[0] + t * (2.4 + q[2] * 2)) % (2 * k.hw)) - k.hw, y = ((q[1] - t * 1.1 * q[2] + 1000) % 78) + 14 + Math.sin(t * 0.8 + q[3]) * 2; plot(x, y, [255, 250, 220], w * (0.35 + 0.4 * Math.sin(t * 1.5 + q[3]) ** 2)); }
    },
  });
})();
