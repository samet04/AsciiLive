// Lagerfeuer unter Sternen – Funken steigen auf, Zelt und Bäume flackern im Feuerschein.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const TENT = [
    "        /\\        ",
    "       /  \\       ",
    "      / /\\ \\      ",
    "     / /  \\ \\     ",
    "    / /    \\ \\    ",
    "   / /      \\ \\   ",
    "  /_/________\\_\\  ",
  ];

  AW.run({
    props: { fontSize: 13, glow: 0.65, fire: 1, sparks: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(19);
      const ground = Math.round(R * 0.8);
      const fx = Math.round(C * 0.55), fw = Math.max(8, Math.round(C * 0.05));
      const treeline = AS.ridge(s, 5, R * 0.62, R * 0.12, 0.05);
      const trees = [];
      for (let x = 0; x < C; x += 3 + ((rnd() * 4) | 0)) trees.push({ x, h: 6 + ((rnd() * R * 0.2) | 0) });
      S = {
        rnd, ground, fx, fw, treeline, trees,
        heat: new Float32Array((fw * 2 + 1) * 16), hw: fw * 2 + 1, hh: 16,
        sky: AS.pal(s, ["#02030a", "#060a1a", "#0d1428"]),
        stars: AS.makeStars(s, rnd, 0.015, R * 0.6), star: s.color("#e8ecff"),
        fire: AS.pal(s, ["#000000", "#5a0a00", "#c02a00", "#ff7a10", "#ffc840", "#fff6d0"], 32),
        tree: AS.pal(s, ["#03060a", "#0e1a18", "#2a2418", "#5a3a1a"]),
        tent: AS.pal(s, ["#1a1410", "#5a3a22", "#c87a3a"]),
        groundPal: AS.pal(s, ["#08080a", "#2a1c12", "#6a4020"]),
        log: s.color("#3a2416"),
        sparksL: [],
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      const flick = 0.8 + 0.2 * Math.sin(t * 9) * Math.sin(t * 3.7) + 0.05 * Math.sin(t * 23);
      AS.sky(s, { pal: P.sky, density: 0.08, y1: R });
      AS.drawStars(s, P.stars, t, P.star);
      // Baumlinie, zum Feuer hin angeleuchtet
      const lit = (x, y) => Math.max(0, 1 - Math.hypot((x - P.fx) * 0.35, (y - P.ground) * 0.9) / (C * 0.18)) * flick;
      for (const tr of P.trees) {
        const top = Math.floor(P.treeline[tr.x] - tr.h * 0.4);
        AS.pine(s, tr.x, top, tr.h, AS.pick(P.tree, Math.min(1, 0.3 + lit(tr.x, top + tr.h) * 0.9)), P.tree[2], 1);
      }
      // Boden
      for (let y = P.ground; y < R; y++) for (let x = 0; x < C; x++) {
        const l = lit(x, y), h = AS.hash(x, y, 4);
        if (h > 0.4 + l) continue;
        s.put(x, y, h < 0.2 ? "," : h < 0.4 ? "." : "_", AS.pick(P.groundPal, Math.min(1, 0.2 + l)), 0.4 + l * 0.6);
      }
      // Zelt links, Seite zum Feuer heller
      const tx = Math.round(C * 0.22), ty = P.ground - TENT.length;
      TENT.forEach((line, k) => {
        for (let i = 0; i < line.length; i++) {
          const c = line[i];
          if (c === " ") continue;
          const l = Math.min(1, 0.25 + lit(tx + i, ty + k) * 1.4 + (i > line.length / 2 ? 0.2 : 0));
          s.put(tx + i, ty + k, c, AS.pick(P.tent, l), 1);
        }
      });
      // Feuer (kleine Wärmesimulation)
      const W = P.hw, H = P.hh, heat = P.heat;
      for (let x = 0; x < W; x++) {
        const edge = 1 - Math.abs(x - W / 2) / (W / 2);
        heat[(H - 1) * W + x] = edge > 0.1 ? Math.min(1, edge * 1.3 * (+p.fire || 1) * (0.7 + P.rnd() * 0.5)) : 0;
      }
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) {
        const src = heat[(y + 1) * W + AW.clamp(x + ((P.rnd() * 3) | 0) - 1, 0, W - 1)];
        heat[y * W + x] = Math.max(0, src - P.rnd() * 0.16);
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = heat[y * W + x];
        if (v < 0.06) continue;
        s.put(P.fx - P.fw + x, P.ground - H + y, " .:-=+*#%@"[Math.min(9, (v * 10) | 0)], AS.pick(P.fire, v), Math.min(1, v * 1.6));
      }
      // Holzscheite
      s.text(P.fx - P.fw + 1, P.ground, "\\\\==//==\\\\==//", P.log, 1);
      // Funken
      if (P.rnd() < dt * 12 * (+p.sparks || 0)) P.sparksL.push({ x: P.fx + (P.rnd() - 0.5) * P.fw, y: P.ground - H * 0.6, vx: (P.rnd() - 0.5) * 3, vy: -(5 + P.rnd() * 8), life: 1.5 + P.rnd() * 2, ph: P.rnd() * 6 });
      P.sparksL = P.sparksL.filter((q) => {
        q.life -= dt; q.x += (q.vx + Math.sin(t * 3 + q.ph)) * dt; q.y += q.vy * dt; q.vy *= 0.995;
        s.put(q.x, q.y, q.life > 1 ? "*" : ".", AS.pick(P.fire, Math.min(1, 0.5 + q.life * 0.2)), Math.min(1, q.life));
        return q.life > 0 && q.y > 0;
      });
    },
  });
})();
