/* Eine Rose entsteht: erst die Vorzeichnung, dann Blatt für Blatt die Farbe.
 * Die Blüte ist eine einzige aufgerollte Fläche (Formel für eine Rose nach Paul Nylander). */
(function () {
  "use strict";
  const PI = Math.PI, PALETTES = { rot: ["#3a0210", "#c4122e", "#ff7a7a"], rosa: ["#5a1030", "#f0709c", "#ffe0ea"], weiss: ["#6a5648", "#f2e6d8", "#ffffff"], gelb: ["#6a2c02", "#f6b21c", "#fff3a8"], lila: ["#1e0a44", "#8a4ee0", "#e6ccff"] };
  AsciiSketch({
    hold: 25, props: { color: "wechselnd" }, 
    *scene(k) {
      const names = Object.keys(PALETTES), pal = (PALETTES[k.props.color] || PALETTES[names[k.seed % names.length]]).map(k.rgb), { mix, smooth, clamp } = k;
      const cx = k.hw > 60 ? (k.rnd() - 0.5) * 14 : 0, cy = 37, R = 31, tilt = 0.92, spin = k.rnd() * 6.28, ct = Math.cos(tilt), st = Math.sin(tilt);
      // ---------------------------------------------------------------- Blüte
      const T0 = -2 * PI, T1 = 15 * PI, TURN = 2 * PI / 3.6;
      const point = (x, th) => {
        const p = PI / 2 * Math.exp(-th / (8 * PI)), m = ((3.6 * th) % (2 * PI) + 2 * PI) % (2 * PI), a = 1.25 * (1 - m / PI) * (1 - m / PI) - 0.25, X = 1 - 0.5 * a * a;
        const Y = 1.95653 * x * x * Math.pow(1.27689 * x - 1, 2) * Math.sin(p), r = X * (x * Math.sin(p) + Y * Math.cos(p)), h = X * (x * Math.cos(p) - Y * Math.sin(p));
        const X3 = r * Math.sin(th + spin), Y3 = r * Math.cos(th + spin);
        return [cx + X3 * R, cy + (Y3 * st - (h - 0.35) * ct) * R, (Y3 * ct + h * st) * R + 40, X, m];
      };
      const petals = Math.round((T1 - T0) / TURN), order = 26, sk = 9, lip = [];
      for (let q = 0; q < petals; q++) lip.push(q < petals * 0.25 ? 0.42 : q < petals * 0.8 ? 0.55 : 0.2); // ab hier ist ein Blatt meist zu sehen
      k.pre(sk); const base = k.at(order);
      for (let q = 0; q < petals; q++) {
        const a = T0 + q * TURN, f0 = 1 - (q + 1) / petals, t0 = base + order * Math.pow(f0, 1.15), dur = Math.max(1.2, order / petals * 2.6), tone = 0.86 + 0.28 * k.rnd();
        const nu = 24, nv = 16; // u: um die Blüte herum, v: von innen nach außen
        k.patch({ nu, nv,
          P: (u, v) => point(v, a + u * TURN),
          color(u, v, n) {
            const out = clamp((v - lip[q]) / (1 - lip[q]), 0, 1), fold = Math.sin(PI * u), l = clamp(0.5 + 0.62 * (n[0] * -0.55 + n[1] * -0.45 + (n[2] - 0.55) * 0.6), 0, 1.1);
            const vein = 1 + 0.10 * Math.sin(u * 70 + Math.sin(v * 9) * 2), s = clamp((0.10 + 0.90 * Math.pow(out, 1.25)) * (0.45 + 0.55 * fold) * (0.45 + 0.75 * l) * tone * vein, 0, 1), c = s < 0.5 ? mix(pal[0], pal[1], s * 2) : mix(pal[1], pal[2], (s - 0.5) * 0.9);
            return mix(c, pal[2], smooth(0.955, 0.985, v) * (0.35 + 0.5 * l));
          },
          time: (u, v) => t0 + dur * (v > 0.93 ? 0.35 * u : 0.3 + 0.62 * (0.7 * u + 0.3 * (1 - v)) + 0.05 * Math.sin(v * 40)),
          sketch: (u, v) => (v > 0.945 ? sk * (0.62 - 0.6 * (q + 1 - u) / petals) : AsciiSketch.NEVER) });
        if (q % 2) yield;
      }
      // ---------------------------------------------------------------- Stiel, Kelch, Blätter
      const bend = (k.rnd() - 0.5) * 16, stem = [[cx, cy + 16], [cx + bend * 0.2, 66], [cx + bend * 0.75, 84], [cx + bend, 104]], f = k.curve(stem);
      const green = [44, 116, 58], light = [168, 214, 112];
      const tS = k.at(4, 0.7), pS = sk * 0.72;
      k.ribbon(stem, 1.9, 2.5, (u, v) => mix([30, 84, 44], light, 0.45 * (1 - v)), tS, 4, { z: 5, round: true, sketch: (u, v) => (v < 0.18 || v > 0.82 ? pS + 1.4 * u : AsciiSketch.NEVER) });
      for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45 + (k.rnd() - 0.5) * 0.2, x = cx + Math.sin(a) * 9; k.leaf([cx + Math.sin(a) * 4, cy + 15.5], [x + Math.sin(a) * 9, cy + 20 + Math.cos(a) * 8], 1.9, { z: 8 + i * 0.1, t0: tS + 0.4 + i * 0.25, dur: 1.4, bend: Math.sin(a) * 0.12, color: green, light, veins: 0, s0: pS + i * 0.1 }); }
      for (let i = 0; i < 6; i++) { const u = 0.24 + i * 0.12, p = f(u), d = i % 2 ? 1 : -1; k.leaf([p[0] + d * 0.9, p[1]], [p[0] + d * 3.4, p[1] - 1.7], 0.8, { z: 6, t0: tS + 4 * u + 0.4, dur: 0.5, color: [120, 60, 44], light: [220, 150, 110], veins: 0, nu: 6 }); }
      yield;
      // gefiederte Blätter: Ranke mit drei bis fünf Fiedern
      const spray = (u0, dir, size, n) => {
        const p = f(u0), tip = [p[0] + dir * size, p[1] - size * 0.42 + (k.rnd() - 0.5) * 5], mid = [p[0] + dir * size * 0.5, p[1] - size * 0.40], r = [p, mid, tip], g = k.curve(r), t0 = k.at(2.2 + n * 1.0, 0.72), s0 = pS + 1 + k.rnd() * 0.6;
        k.ribbon(r, 1.0, 0.5, [70, 140, 70], t0, 1.4, { z: 6.5, sketch: (u) => s0 + 0.6 * u });
        const one = (u, a, l, i) => { const q = g(u); k.leaf(q, [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l], l * 0.30, { z: 7 + i * 0.3, t0: t0 + 0.9 + i * 0.75, dur: 2.3, teeth: 5, bend: (k.rnd() - 0.5) * 0.14, color: mix(green, [24, 78, 60], k.rnd() * 0.6), light, s0: s0 + 0.4 + i * 0.14 }); };
        const da = dir > 0 ? 0 : PI;
        one(1, da - dir * 0.18, size * 0.66, n);
        for (let i = 0; i < n; i++) { const u = 0.42 + 0.42 * Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2) - 1 || 1), up = i % 2 ? 1 : -1; one(u, da + dir * (up * 0.95 - 0.12), size * 0.52, i); }
      };
      spray(0.42, 1, 25, 4); yield; spray(0.55, -1, 27, 4); yield; spray(0.80, 1, 19, 2);
      // ---------------------------------------------------------------- Tautropfen
      const tD = k.at(1.6);
      k.drops = [];
      for (let i = 0; i < 16; i++) {
        const q = petals - 1 - ((k.rnd() * 9) | 0), p = point(0.7 + 0.25 * k.rnd(), T0 + (q + 0.2 + 0.6 * k.rnd()) * TURN), r = 0.45 + 0.75 * k.rnd(), o = Math.floor(p[1] * k.U) * k.W + Math.floor((p[0] + k.hw) * k.U);
        if (!(o >= 0) || Math.abs(k.z[o] - p[2]) > 2.5) continue; // verdeckt
        const t0 = tD + k.rnd() * 1.4; k.drops.push([p[0], p[1], k.rnd() * 6]);
        k.patch({ nu: 6, nv: 8, P: (u, v) => { const a = v * 2 * PI; return [p[0] + Math.cos(a) * r * u, p[1] + Math.sin(a) * r * u * 1.15, p[2] + 3 - u]; }, color: (u, v) => { const a = v * 2 * PI, h = Math.max(0, Math.cos(a + 2.2)) * u; return mix(mix(pal[1], [255, 255, 255], 0.35), [255, 255, 255], u < 0.45 && Math.cos(a - 3.9) > 0 ? 1 : h * 0.7); }, time: (u) => t0 + 0.2 * u });
      }
      yield;
      // zarter Lichtschein hinter der Blüte
      const back = mix(pal[1], [255, 200, 160], 0.35);
      k.wash((x, y) => { const d = Math.hypot(x - cx, (y - cy) * 1.1) / 62, g = 0.10 * Math.exp(-d * d * 2.2) * (0.6 + 0.8 * k.noise.fbm(x * 0.06 + 9, y * 0.06, 3)); return g < 0.012 ? null : [back[0] * g, back[1] * g, back[2] * g]; }, (x, y) => base + 6 + Math.hypot(x - cx, y - cy) * 0.3 + 9 * k.noise(x * 0.25 + 40, y * 0.25));
    },
    // danach: ein leichter Luftzug, glitzernder Tau
    warp(k, t, w, M) {
      const { W, H, U } = k;
      for (let y = 0, i = 0; y < H; y++) { const h = 1 - y / H, d = Math.round(w * h * h * 2.6 * U * 0.5 * (Math.sin(t * 0.7) * 0.7 + Math.sin(t * 1.13 + 1) * 0.4)); for (let x = 0; x < W; x++, i++) M[i] = d; }
      k.dx = -Math.sin(t * 0.7);
    },
    over(k, t, w, plot) {
      for (const d of k.drops) { const a = Math.pow(Math.max(0, Math.sin(t * 0.9 + d[2])), 12) * w, h = 1 - d[1] / 100, x = d[0] - h * h * 1.3 * w * (Math.sin(t * 0.7) * 0.7 + Math.sin(t * 1.13 + 1) * 0.4); if (a < 0.05) continue; for (let i = -3; i <= 3; i++) { const b = a * (1 - Math.abs(i) / 4); plot(x + i * 0.45, d[1], [255, 255, 255], b); plot(x, d[1] + i * 0.45, [255, 255, 255], b); } }
    },
  });
})();
