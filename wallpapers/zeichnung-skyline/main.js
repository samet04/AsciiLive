/* Eine Großstadt am Wasser: Haus für Haus gezeichnet, dann gehen die Lichter an und alles spiegelt sich im Fluss. */
(function () {
  "use strict";
  const PI = Math.PI, N = 1e9;
  const SKY = { nacht: ["#05071c", "#101a4a", "#3a2a6a", "#8a4a7a"], abend: ["#120a30", "#4a1e60", "#b8405a", "#ff9a4a"], eis: ["#04141c", "#0a3a50", "#1c7a8a", "#8ae0d0"] };
  AsciiSketch({
    layers: true, hold: 30, props: { sky: "wechselnd" },
    *scene(k) {
      const { mix, smooth, clamp, rnd, hw } = k, names = Object.keys(SKY), sky = (SKY[k.props.sky] || SKY[names[k.seed % 3]]).map(k.rgb), WL = 76, fb = k.noise.fbm, sh = (c, l) => [c[0] * l, c[1] * l, c[2] * l];
      const at = (y) => { const f = clamp(y / WL, 0, 0.999) * 3, i = f | 0; return mix(sky[i], sky[i + 1], f - i); };
      k.pre(6); const ts = k.at(6, 0.6), st = Array.from({ length: 130 }, () => [(rnd() * 2 - 1) * hw, rnd() * 46, rnd()]);
      k.wash((x, y) => { if (y > WL) return null; const cl = smooth(0.48, 0.75, fb(x * 0.022 + 8, y * 0.09, 4)); return mix(sh(at(y), 0.62), sky[3], cl * 0.30); }, (x, y) => { const f = clamp((y + 5 * fb(x * 0.05, y * 0.05, 2)) / (WL + 4), 0, 0.999) * 9, i = f | 0, q = (x + hw) / (2 * hw); return ts + 6 * (i + (i % 2 ? 1 - q : q)) / 9; });
      const mx = (rnd() - 0.5) * hw * 1.2, my = 18, tm = k.at(1);
      k.patch({ nu: 10, nv: 40, P: (u, v) => [mx + Math.cos(v * 2 * PI) * 6.5 * u, my + Math.sin(v * 2 * PI) * 6.5 * u, -800], color: (u, v) => { const c = fb(Math.cos(v * 2 * PI) * u * 3 + 4, Math.sin(v * 2 * PI) * u * 3 + 4, 3); return sh([255, 244, 222], 0.72 + 0.5 * (c - 0.4)); }, time: (u, v) => tm + v, sketch: (u, v) => (u > 0.9 ? 0.6 * v : N) });
      for (const s of st) k.patch({ nu: 1, nv: 5, P: (u, v) => [s[0] + Math.cos(v * 6.3) * 0.18 * u, s[1] + Math.sin(v * 6.3) * 0.18 * u, -850], color: () => sh([255, 255, 255], 0.5 + 0.5 * s[2]), time: () => tm + 1 + s[2] * 3 });
      yield;
      // ---------------------------------------------------------------- Häuser: drei Reihen, hinten zuerst
      k.lights = []; const LIT = [[255, 214, 120], [255, 236, 180], [160, 214, 255], [255, 170, 90]];
      const house = (x, w, h, z, d, t0, dur, p0, kind) => {
        const top = WL - h, base = mix(sh(at(top + 4), 0.55), [26, 32, 62], 0.35 + d * 0.5), nx = Math.max(2, Math.round(w / (1.15 + 0.3 * d))), ny = Math.max(3, Math.round(h / 1.9)), id = (rnd() * 1e5) | 0, dens = 0.30 + rnd() * 0.35, hue = LIT[(rnd() * 4) | 0], R = AsciiLive.rng(id), lit = Array.from({ length: nx * ny }, () => (R() < dens ? 0.45 + 0.55 * R() : 0)), roof = kind;
        const shape = (u) => (roof === 1 ? (u < 0.10 ? 0.42 : u < 0.20 ? 0.70 : 1) : roof === 2 ? Math.min(1, 0.12 + u * 6) : roof === 3 ? 0.80 + 0.20 * Math.min(1, u * 2) : 1);
        k.patch({ nu: 24, nv: 6, P: (u, v) => [x + (v - 0.5) * w * shape(u), top + h * u, z],
          color(u, v) {
            const cx = v * nx, cy = u * ny, i = Math.min(ny - 1, cy | 0) * nx + Math.min(nx - 1, cx | 0), fx = cx % 1, fy = cy % 1, side = v < 0.72 ? 1 : 0.62, c = sh(base, side * (0.75 + 0.45 * u)); if (v < 0.05 || u < 0.02) return mix(c, sky[3], 0.55);
            return lit[i] && fx > 0.22 && fx < 0.80 && fy > 0.25 && fy < 0.78 ? sh(hue, lit[i] * (0.8 + 0.35 * d)) : c;
          },
          time(u, v) { const cx = v * nx, cy = u * ny, i = Math.min(ny - 1, cy | 0) * nx + Math.min(nx - 1, cx | 0), win = lit[i] && cx % 1 > 0.22 && cx % 1 < 0.8 && cy % 1 > 0.25 && cy % 1 < 0.78; return win ? tLight + 9 * ((i * 7919 + id) % 1000) / 1000 : t0 + dur * (1 - u) + 0.1 * v; },
          sketch: (u, v) => (v < 0.06 || v > 0.94 ? p0 + 0.8 * (1 - u) : u < 0.02 ? p0 + 0.8 + 0.3 * v : N) });
        // unbeleuchtete Fläche zuerst: sie liegt knapp hinter den Fenstern
        k.patch({ nu: 24, nv: 6, P: (u, v) => [x + (v - 0.5) * w * shape(u), top + h * u, z - 0.01], color: (u, v) => (v < 0.05 || u < 0.02 ? mix(sh(base, 0.8), sky[3], 0.55) : sh(base, (v < 0.72 ? 1 : 0.62) * (0.75 + 0.45 * u))), time: (u, v) => t0 + dur * (1 - u) + 0.1 * v });
        if (rnd() < 0.45 && h > 22) { const a = 4 + rnd() * 6; k.ribbon([[x, top + 0.3], [x, top - a]], 0.45, 0.2, mix(base, sky[3], 0.6), t0 + dur, 0.5, { z, nv: 1, nu: 4, flat: true, sketch: (u) => p0 + 1.1 + 0.2 * u }); k.lights.push([x, top - a, rnd() * 6]); }
      };
      const plan = []; for (let row = 0; row < 3; row++) { let x = -hw - 4; const d = row / 2; while (x < hw + 4) { const w = 5 + rnd() * 6 + row * 1.6, c = Math.exp(-((x + (row - 1) * 14) ** 2) / (hw * hw * 0.32)), h = (13 + rnd() * 13 + c * (30 - row * 8)) * (1 - 0.12 * row); plan.push([x + w / 2, w * 0.94, h, row * 10, d, row, (rnd() * 4) | 0]); x += w * (row === 0 ? 0.86 : 1 + rnd() * 0.25); } }
      const tH = k.time, each = 24 / plan.length, tLight = tH + 17; let i = 0;
      for (const p of plan) { house(p[0], p[1], p[2], p[3], p[4], tH + i * each, 1.4, (i / plan.length) * 5, p[6]); if (++i % 4 === 0) yield; }
      k.time = tLight + 9;
      // Wahrzeichen: Turm mit Lichtern
      const tx = (rnd() - 0.5) * hw * 0.6, tt = k.at(3, 0.5), T = 60; k.patch({ nu: 40, nv: 6, P: (u, v) => [tx + (v - 0.5) * (0.5 + 6.5 * Math.pow(u, 2.4)), WL - T + T * u, 24], alpha: (u, v) => (Math.abs(v - 0.5) > 0.34 || Math.abs(Math.sin(u * 26 + v * PI)) > 0.75 || Math.abs(Math.sin(u * 26 - v * PI)) > 0.75 || u < 0.3 || Math.abs(u - 0.55) < 0.02 || Math.abs(u - 0.78) < 0.02 ? 1 : 0), color: (u, v) => mix([255, 190, 90], [255, 240, 190], 0.5 + 0.5 * Math.sin(u * 50 + v * 5)), time: (u) => tt + 3 * (1 - u) }); k.lights.push([tx, WL - T, 0]);
      // Hängebrücke im Vordergrund
      const tb = k.at(4), by = WL - 5, steel = mix(sky[3], [255, 120, 90], 0.5), x0 = -hw * 1.02, x1 = hw * 1.02, p = [-hw * 0.42, hw * 0.42], H = 21;
      k.ribbon([[x0, by], [x1, by]], 1.3, 1.3, steel, tb, 2, { z: 40, nu: 40, nv: 2, sketch: (u) => 5 + u }); for (const q of p) for (const s of [-0.9, 0.9]) k.ribbon([[q + s, WL], [q + s * 0.7, by - H]], 0.9, 0.7, steel, tb + 1, 1.2, { z: 41, nu: 14, nv: 2, sketch: (u) => 5.2 + 0.6 * u });
      const cable = (a, b, ya, yb, sag, t0) => { const f = (u) => [a + (b - a) * u, ya + (yb - ya) * u + sag * 4 * u * (1 - u)], pts = Array.from({ length: 9 }, (_, i) => f(i / 8)); k.ribbon(pts, 0.35, 0.35, mix(steel, [255, 255, 255], 0.35), t0, 1.3, { z: 42, nv: 1, nu: 40, flat: true, sketch: (u) => 5.5 + 0.5 * u }); const n = Math.round(Math.abs(b - a) / 3); for (let i = 1; i < n; i++) { const q = f(i / n); if (q[1] < by - 0.5) k.ribbon([q, [q[0], by]], 0.12, 0.12, sh(steel, 0.8), t0 + 1 + i / n, 0.3, { z: 40.5, nu: 3, nv: 1, flat: true }); k.patch({ nu: 1, nv: 6, P: (u, v) => [q[0] + Math.cos(v * 6.3) * 0.3 * u, q[1] + Math.sin(v * 6.3) * 0.3 * u, 43], color: () => [255, 236, 180], time: () => t0 + 2.2 + i / n * 0.8 }); } };
      cable(p[0], p[1], by - H, by - H, H - 2, tb + 1.8); cable(x0, p[0], by - 4, by - H, 4, tb + 1.6); cable(p[1], x1, by - H, by - 4, 4, tb + 2);
      yield;
      // ---------------------------------------------------------------- Wasser: Spiegelbild, sobald oben alles steht
      const tw = k.at(5), U = k.U, W = k.W, H2 = k.H, wl = Math.round(WL * U), pts = k.points(0), dark = sh(sky[1], 0.5);
      const top = new Int32Array(W * wl).fill(-1); for (let j = 0; j < pts.n; j++) { const i = pts.FI[j]; if (i < top.length && (top[i] < 0 || pts.FZ[j] >= pts.FZ[top[i]])) top[i] = j; }
      k.wash((x, y) => { if (y < WL) return null; const X = clamp(Math.floor((x + hw) * U), 0, W - 1), d = Math.floor(y * U) - wl, Y = wl - 1 - Math.floor(d * 1.7), j = Y >= 0 ? top[Y * W + X] : -1, f = d / (H2 - wl); if (j < 0) return dark; const c = pts.FC[j]; return mix([c & 255, (c >> 8) & 255, (c >> 16) & 255], dark, 0.30 + 0.45 * f); }, (x, y) => tw + 5 * (0.75 * (y - WL) / (100 - WL) + 0.2 * k.noise(x * 0.15, y)), 60);
      k.wl = wl;
    },
    warp(k, t, w, M) { // nur das Wasser bewegt sich
      const { W, H, U, wl } = k;
      for (let y = wl, i = wl * W; y < H; y++) { const f = (y - wl) / (H - wl), a = w * U * (0.35 + 1.5 * f) * (Math.sin(t * 1.7 + y / U * (3.2 - 1.6 * f)) + 0.5 * Math.sin(t * 2.6 - y / U * 5)), d = Math.round(a); for (let x = 0; x < W; x++, i++) { const q = x + d; M[i] = q < 0 || q >= W ? 0 : d; } }
    },
    over(k, t, w, plot) {
      for (const l of k.lights) { const a = w * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + l[2]), 4); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) plot(l[0] + i * 0.28, l[1] + j * 0.28, [255, 50, 40], a * (i || j ? 0.45 : 1)); }
      const T = (t * 3.2) % (k.hw * 2 + 30) - k.hw - 15; plot(T, 9 + T * 0.02, [255, 255, 255], w); plot(T - 0.7, 9 + T * 0.02, [255, 80, 80], w * (Math.sin(t * 6) > 0 ? 1 : 0.2)); // Flugzeug
      for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = ((i * 37.7 + t * 7 * (0.8 + i * 0.05)) % (2 * k.hw)) - k.hw; plot(s * x, 70.4 - (i % 2) * 0.3, s > 0 ? [255, 244, 200] : [255, 70, 50], w); } // Autos auf der Brücke
    },
  });
})();
