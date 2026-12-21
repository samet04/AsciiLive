// Herbstwald mit Nebel – bunte Bäume, Laub fällt, Sonnenstrahlen fallen schräg durch den Dunst.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const LEAF = ["#e85a1a", "#f0a020", "#c8301a", "#f0c040", "#a04010"];

  AW.run({
    props: { fontSize: 12, glow: 0.5, leaves: 1, rays: 1, mist: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(9);
      const trees = [];
      for (let k = 0; k < Math.round(C / 6); k++) {
        const depth = rnd();
        const c = LEAF[(rnd() * LEAF.length) | 0];
        trees.push({ x: (rnd() * C) | 0, h: Math.round(R * (0.3 + depth * 0.45)), depth, pal: AS.pal(s, [AW.shade(c, -0.75 + depth * 0.3), AW.shade(c, -0.3 + depth * 0.2), AW.shade(c, 0.25)]), seed: k });
      }
      trees.sort((a, b) => a.depth - b.depth);
      S = {
        rnd, trees, falling: [], n: AW.noise(14),
        sky: AS.pal(s, ["#2a2018", "#5a4030", "#a07a50", "#e8c890"]),
        trunk: s.color("#4a2e1a"),
        ground: AS.pal(s, ["#1a0e06", "#5a2a10", "#a0501a", "#e0902a"]),
        ray: AS.pal(s, ["#5a4020", "#f0c060", "#fff0c0"]),
        mistC: s.color("#e8d8b8"),
        leafPal: LEAF.map((c) => s.color(c)),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      const gy = Math.round(R * 0.84);
      AS.sky(s, { pal: P.sky, density: 0.4, y1: gy });
      for (const tr of P.trees) AS.roundTree(s, tr.x, gy + Math.round((1 - tr.depth) * -R * 0.06), tr.h, tr.pal, P.trunk, t, tr.seed);
      // Sonnenstrahlen von oben links
      const rays = +p.rays || 0;
      for (let k = 0; k < 6 && rays > 0; k++) {
        const x0 = C * (0.1 + k * 0.13);
        const w = 2 + (k % 2) * 2;
        const pulse = (0.5 + 0.5 * Math.sin(t * 0.3 + k)) * rays;
        for (let y = 0; y < gy; y++) for (let dx = 0; dx < w; dx++) {
          const x = Math.round(x0 + y * 0.8 + dx);
          if (AS.hash(x, y, k) > 0.45 * pulse) continue;
          s.put(x, y, "/", AS.pick(P.ray, 0.4 + pulse * 0.5), 0.35 * pulse);
        }
      }
      // Laubboden
      for (let y = gy; y < R; y++) for (let x = 0; x < C; x++) {
        const h = AS.hash(x, y, 5);
        s.put(x, y, "*%~&,"[(h * 5) | 0], AS.pick(P.ground, 0.3 + h * 0.6), 0.7);
      }
      // Nebel in Bodennähe
      if ((+p.mist || 0) > 0) AS.mist(s, gy - Math.round(R * 0.2), gy + 2, t, P.mistC, +p.mist * 0.8, 0.06);
      // Fallende Blätter
      if (P.rnd() < dt * 8 * (+p.leaves || 0)) P.falling.push({ x: P.rnd() * C, y: -1, vy: 2 + P.rnd() * 3, ph: P.rnd() * 6, c: (P.rnd() * P.leafPal.length) | 0 });
      P.falling = P.falling.filter((f) => {
        f.y += f.vy * dt; f.x += (Math.sin(t * 1.4 + f.ph) * 2.5 + 1) * dt;
        s.put(f.x, f.y, Math.sin(t * 5 + f.ph) > 0 ? "*" : "~", P.leafPal[f.c], 0.95);
        return f.y < gy + 2;
      });
    },
  });
})();
