/* Ein Pfau schlägt sein Rad: Feder für Feder, jede mit Schaft, Fahne und Auge. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  const PAL = {
    natur: { vane: ["#0c5a3c", "#6cc04a", "#d8c84a"], eye: ["#b8862e", "#27c4b0", "#1840c8", "#0a0a3a"], body: ["#06206a", "#1470e0", "#64e0f0"] },
    weiss: { vane: ["#5c6474", "#c4ccd8", "#ffffff"], eye: ["#aab4c4", "#e8eef6", "#b4c4e0", "#7488a8"], body: ["#7c8698", "#dfe6f0", "#ffffff"] },
    feuer: { vane: ["#5a0e14", "#e0502a", "#ffc04a"], eye: ["#ffd060", "#ff7a2a", "#c01848", "#3a0428"], body: ["#4a0620", "#d02048", "#ff9a5a"] },
    violett: { vane: ["#28125c", "#8a4ae0", "#f09ae0"], eye: ["#f0b0f0", "#60d0ff", "#5030d0", "#14063c"], body: ["#180a50", "#5a34e0", "#80c8ff"] },
  };
  AsciiSketch({
    hold: 26, props: { color: "natur" },
    *scene(k) {
      const { mix, smooth, clamp, rnd } = k, names = Object.keys(PAL), p = PAL[k.props.color] || PAL[names[k.seed % 4]], vane = p.vane.map(k.rgb), eye = p.eye.map(k.rgb), body = p.body.map(k.rgb), cx = 0, cy = 73, S = Math.min(1, k.hw / 66);
      k.pre(5);
      // ---------------------------------------------------------------- Rad: vier Reihen, von außen (hinten) nach innen (vorn)
      const rows = [[66, 25, 1], [56, 24, 0.95], [44, 21, 0.86], [32, 17, 0.74], [21, 13, 0.6]], SP = 1.62;
      const feather = (a, len, sz, z, t0, dur, pre) => {
        const ca = Math.sin(a), sa = -Math.cos(a), L = len * S, x1 = cx + ca * L, y1 = cy + sa * L, nx = -sa, ny = ca, W = 6.6 * sz * S, tone = 0.8 + rnd() * 0.3, droop = Math.abs(a) * 2.2 * S;
        const at = (u) => [cx + (x1 - cx) * u, cy + (y1 - cy) * u + droop * u * u];
        // Fahne: feine Äste, die schräg vom Schaft abstehen
        k.patch({ nu: 26, nv: 12,
          P(u, v) { const s = v * 2 - 1, q = at(0.22 + 0.80 * u - 0.05 * Math.abs(s)), w = W * (0.28 + 0.72 * smooth(0.1, 0.75, u)) * Math.pow(Math.max(0, 1 - Math.pow(u, 9)), 0.42) * (0.9 + 0.1 * Math.sin(u * 60 + s * 6)); return [q[0] + nx * s * w, q[1] + ny * s * w, z + u]; },
          alpha(u, v) { const s = Math.abs(v * 2 - 1); return Math.sin((u * 1.1 - s * 0.16) * 190 * sz) + 1.35 - s * 1.5 - (1 - u) * 0.6; },
          color(u, v) { const s = Math.abs(v * 2 - 1), c = u < 0.5 ? mix(vane[0], vane[1], u * 2) : mix(vane[1], vane[2], (u - 0.5) * 1.5 * (0.3 + s)); const l = tone * (0.55 + 0.45 * (1 - s)) * (0.45 + 0.6 * u); return [c[0] * l, c[1] * l, c[2] * l]; },
          time: (u, v) => t0 + dur * (0.18 + 0.5 * u + 0.12 * Math.abs(v * 2 - 1)) });
        k.ribbon([at(0.1), at(0.55), at(0.93)], 0.5 * sz, 0.22, mix(vane[2], [255, 255, 255], 0.35), t0, dur * 0.35, { z: z + 1.2, nu: 14, nv: 1, flat: true, sketch: (u) => pre + 0.5 * u });
        // Auge
        const e = at(0.865), r = 3.6 * sz * S, rot = Math.atan2(sa, ca);
        k.patch({ nu: 9, nv: 26, P: (u, v) => { const q = v * 2 * PI, X = Math.cos(q) * 1.22 * r * u, Y = Math.sin(q) * r * u; return [e[0] + X * Math.cos(rot) - Y * Math.sin(rot), e[1] + X * Math.sin(rot) + Y * Math.cos(rot), z + 2]; },
          color(u, v) { const q = v * 2 * PI, h = Math.hypot(u * Math.cos(q) * 1.1 + 0.12, u * Math.sin(q)), heart = h < 0.30 - 0.12 * Math.max(0, Math.cos(q)) * u, l = 0.82 + 0.3 * Math.max(0, Math.cos(q + 2)); const c = heart ? eye[3] : u < 0.52 ? eye[2] : u < 0.74 ? eye[1] : u < 0.90 ? eye[0] : mix(vane[2], vane[1], 0.4); return [c[0] * l, c[1] * l, c[2] * l]; },
          time: (u, v) => t0 + dur * (0.66 + 0.22 * (1 - u) + 0.12 * v), sketch: (u, v) => (u > 0.88 ? pre + 0.45 + 0.3 * v : N) });
      };
      let c = 0;
      for (let r = 0; r < rows.length; r++) {
        const [len, n, sz] = rows[r];
        for (let i = 0; i < n; i++) { // von der Mitte abwechselnd nach außen
          const j = (i % 2 ? 1 : -1) * Math.ceil(i / 2), a = (j + (r % 2) * 0.5) / (n / 2) * SP; if (Math.abs(a) > SP * 1.04) continue;
          feather(a, len, sz, r * 12 - Math.abs(j) * 0.1, k.at(0.44), 1.9, (r / rows.length + i / n / rows.length) * 4); if (++c % 5 === 0) yield;
        }
      }
      // ---------------------------------------------------------------- Körper
      const Z = 90, t1 = k.at(3, 0.55), sc = (u, v, f) => 0.72 + 0.28 * Math.abs(Math.sin(u * f) * Math.cos(v * f * 0.45 + (Math.floor(u * f / PI) % 2) * 1.57));
      for (const s of [-1, 1]) { const q = (pts, w, t) => k.ribbon(pts, w, w * 0.8, [190, 170, 140], t, 0.5, { z: Z - 3 }); q([[s * 2.6, 88], [s * 3.2, 96]], 0.7, t1 + 2); for (const d of [-1.9, 0, 1.9]) q([[s * 3.2, 96], [s * 3.2 + d, 98]], 0.5, t1 + 2.4); }
      k.patch({ nu: 26, nv: 18, P(u, v) { const s = v * 2 - 1, w = 8.4 * Math.pow(Math.sin(PI * (0.10 + 0.86 * u)), 0.8); return [cx + s * w, 66 + 24 * u, Z + Math.sqrt(Math.max(0, 1 - s * s)) * 6]; },
        color(u, v, n) { const l = clamp(0.28 + 0.9 * (n[0] * -0.4 + n[1] * -0.35 + n[2] * 0.55), 0.1, 1.2) * sc(u, v, 34), c = l < 0.6 ? mix(body[0], body[1], l / 0.6) : mix(body[1], body[2], (l - 0.6) * 1.5); return c; }, time: (u, v) => t1 + 3 * (0.85 * u + 0.15 * Math.abs(v * 2 - 1)), sketch: (u, v) => (v < 0.06 || v > 0.94 ? 4 + 0.8 * u : N) });
      yield;
      const neck = [[0, 72], [-1.6, 62], [1.8, 52], [0.4, 43]], f = k.curve(neck), t2 = k.at(2, 0.8);
      k.ribbon(neck, (u) => 8.6 - 4.6 * Math.pow(u, 0.7), 0, (u, v) => { const l = (0.45 + 0.75 * Math.max(0, 1 - Math.abs(v - 0.36) * 2.1)) * sc(u, v, 46); return l < 0.6 ? mix(body[0], body[1], l / 0.6) : mix(body[1], body[2], (l - 0.6) * 1.4); }, t2, 2, { z: Z + 6, nu: 30, nv: 12, flat: true, sketch: (u, v) => (v < 0.09 || v > 0.91 ? 4.2 + 0.6 * u : N) });
      const h = f(1), t3 = k.at(1.6);
      k.patch({ nu: 10, nv: 30, P: (u, v) => { const q = v * 2 * PI; return [h[0] + Math.cos(q) * 3.1 * u, h[1] - 0.6 + Math.sin(q) * 3.4 * u, Z + 12]; }, color(u, v) { const q = v * 2 * PI, x = Math.cos(q) * u, y = Math.sin(q) * u, l = 0.65 + 0.4 * (-x * 0.4 - y * 0.5), w = Math.abs(Math.abs(x) - 0.52) < 0.24 && Math.abs(y - 0.02) > 0.13 && Math.abs(y) < 0.42; return w ? [246, 246, 246] : [body[1][0] * l, body[1][1] * l, body[1][2] * l]; }, time: (u, v) => t3 + 0.7 * v, sketch: (u, v) => (u > 0.88 ? 4.9 + 0.4 * v : N) });
      for (const s of [-1, 1]) k.patch({ nu: 3, nv: 12, P: (u, v) => [h[0] + s * 1.6 + Math.cos(v * 6.3) * 0.62 * u, h[1] - 0.55 + Math.sin(v * 6.3) * 0.62 * u, Z + 13], color: (u, v) => (u < 0.4 && v > 0.5 && v < 0.9 ? [255, 255, 255] : [16, 10, 14]), time: () => t3 + 0.8 });
      k.leaf([h[0], h[1] - 0.3], [h[0] + 0.1, h[1] + 3.4], 1.0, { z: Z + 14, t0: t3 + 0.9, dur: 0.4, color: [180, 160, 130], light: [240, 226, 196], veins: 0, nu: 8 });
      for (let i = -3; i <= 3; i++) { const e = [h[0] + i * 1.5, h[1] - 9.5 + Math.abs(i) * 0.7]; k.ribbon([[h[0] + i * 0.25, h[1] - 3.4], [h[0] + i * 0.7, h[1] - 6.5], e], 0.16, 0.16, body[2], t3 + 1 + Math.abs(i) * 0.08, 0.3, { z: Z + 11, nu: 6, nv: 1, flat: true }); k.patch({ nu: 2, nv: 9, P: (u, v) => [e[0] + Math.cos(v * 6.3) * 0.75 * u, e[1] + Math.sin(v * 6.3) * 0.95 * u, Z + 12], color: (u) => mix(body[2], body[1], u), time: (u, v) => t3 + 1.3 + Math.abs(i) * 0.08 + 0.15 * v }); }
      yield;
      const glow = vane[0]; k.wash((x, y) => { const d = Math.hypot(x, (y - 60)) / 74, g = 0.34 * Math.exp(-d * d * 2.4) * (0.5 + k.noise.fbm(x * 0.07, y * 0.07, 3)); return g < 0.03 ? null : [glow[0] * g, glow[1] * g, glow[2] * g]; }, (x, y) => 6 + Math.hypot(x, y - cy) * 0.35 + 5 * k.noise(x * 0.3, y * 0.3));
      k.eyes = 1;
    },
    // Das Rad zittert, ein Lichtschimmer wandert darüber
    warp(k, t, w, M) {
      const { W, H, U } = k, cx = W / 2, cy = 73 * U, sh = Math.pow(Math.max(0, Math.sin(t * 0.45)), 3);
      if (!k.R) { k.R = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) k.R[i] = Math.hypot(x - cx, y - cy) / U; }
      const A = w * (0.006 + 0.010 * sh); for (let q = 0; q < 512; q++) (k.lut || (k.lut = new Float32Array(512)))[q] = A * Math.sin(t * (2 + 5 * sh) + q * 0.22) * smooth(9, 26, q * 0.25) + w * 0.012 * Math.sin(t * 0.7) * smooth(9, 40, q * 0.25);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = k.lut[Math.min(511, (k.R[i] * 4) | 0)]; M[i] = Math.round(-(y - cy) * a) + W * Math.round((x - cx) * a); }
    },
    over(k, t, w) { // Schimmer: Helligkeit entlang eines Rings anheben
      const r0 = ((t * 9) % 260) - 8, px = k.out; if (!px || r0 > 90) return;
      for (let i = 0, o = 0; i < k.R.length; i++, o += 4) { const d = Math.abs(k.R[i] - r0); if (d > 6) continue; const f = 1 + w * 0.55 * (1 - d / 6); px[o] *= f; px[o + 1] *= f; px[o + 2] *= f; }
    },
  });
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
})();
