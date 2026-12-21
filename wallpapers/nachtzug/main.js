// Nachtzug – Blick aus dem Abteilfenster: Berge, Wälder, Masten und Dorflichter ziehen in Schichten vorbei.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.55, trainSpeed: 1, window: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(303);
      S = {
        rnd, off: [0, 0, 0, 0],
        n: AW.noise(13),
        sky: AS.pal(s, ["#03040c", "#0a1028", "#1a2244", "#2c3058"]),
        mount: AS.pal(s, ["#1a2248", "#34407a", "#5a6aa8"]),
        hills: AS.pal(s, ["#10202a", "#22403e", "#3a6050"]),
        tree: s.color("#0f2420"), pole: s.color("#3a3a46"), wire: s.color("#2a2a36"),
        villa: AS.pal(s, ["#3a2a10", "#ffb04a", "#fff0c0"], 8),
        moon: AS.pal(s, ["#6a6a80", "#e8e4d0", "#fffbea"]),
        stars: AS.makeStars(s, rnd, 0.012, R * 0.5), star: s.color("#e8ecff"),
        frame: AS.pal(s, ["#0c0c10", "#22222a", "#3a3a46"]),
        refl: s.color("#2a2a3a"),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      const v = 20 * (+p.trainSpeed || 1);
      // Parallaxe: weiter weg = langsamer
      P.off[0] += v * 0.03 * dt; P.off[1] += v * 0.15 * dt; P.off[2] += v * 0.5 * dt; P.off[3] += v * 2.5 * dt;
      AS.sky(s, { pal: P.sky, density: 0.1, y1: R });
      AS.drawStars(s, P.stars, t, P.star);
      AS.disc(s, C * s.cw * 0.8, R * s.ch * 0.18, R * s.ch * 0.07, P.moon, { craters: true, halo: 0.6 });
      // Ferne Berge
      for (let x = 0; x < C; x++) {
        const gx = x + P.off[0];
        const top = R * 0.5 - (n.fbm(gx * 0.015, 1, 4) - 0.3) * R * 0.45;
        for (let y = Math.max(0, Math.floor(top)); y < R; y++) s.put(x, y, y === Math.floor(top) ? "^" : ".:;"[(AS.hash(Math.floor(gx), y, 1) * 3) | 0], AS.pick(P.mount, 0.6 - (y - top) * 0.02), 0.8);
      }
      // Hügel mit Dorflichtern
      for (let x = 0; x < C; x++) {
        const gx = x + P.off[1];
        const top = R * 0.66 - n.fbm(gx * 0.03, 5, 3) * R * 0.18;
        for (let y = Math.max(0, Math.floor(top)); y < R; y++) {
          const h = AS.hash(Math.floor(gx), y, 2);
          if (h < 0.012 && y > top + 1) { s.put(x, y, "#", AS.pick(P.villa, 0.5 + 0.5 * Math.sin(t + h * 900)), 0.9); continue; }
          s.put(x, y, h < 0.5 ? ":" : ";", AS.pick(P.hills, 0.4 + h * 0.3), 0.8);
        }
      }
      // Waldsaum
      for (let x = 0; x < C; x++) {
        const gx = Math.floor(x + P.off[2]);
        const h = AS.hash(gx, 0, 3);
        const top = Math.round(R * 0.76 - h * R * 0.06);
        for (let y = top; y < R; y++) s.put(x, y, y === top ? "^" : "#", P.tree, 0.95);
      }
      // Oberleitungsmasten + Drähte (nah, schnell)
      const spacing = Math.round(C * 0.45);
      const poleX = ((-P.off[3]) % spacing + spacing) % spacing;
      for (let k = -1; k < 3; k++) {
        const x = Math.round(poleX + k * spacing);
        for (let y = Math.round(R * 0.08); y < R; y++) s.put(x, y, "|", P.pole, 1), s.put(x + 1, y, "|", P.pole, 0.8);
        s.text(x - 3, Math.round(R * 0.1), "=======", P.pole, 1);
      }
      for (let x = 0; x < C; x++) {
        const u = ((x - poleX) % spacing + spacing) % spacing / spacing;
        s.put(x, Math.round(R * 0.11 + Math.sin(u * Math.PI) * 2.5), "-", P.wire, 0.9);
      }
      // Abteilfenster mit abgerundeten Ecken und leiser Spiegelung
      if (p.window !== false) {
        const m = 3;
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          const inX = x >= m * 2 && x < C - m * 2, inY = y >= m && y < R - m;
          const cornerD = Math.min(Math.hypot((x - m * 2) / 2, y - m), Math.hypot((C - m * 2 - x) / 2, y - m), Math.hypot((x - m * 2) / 2, R - m - y), Math.hypot((C - m * 2 - x) / 2, R - m - y));
          const corner = (x < m * 2 + 6 || x > C - m * 2 - 7) && (y < m + 3 || y > R - m - 4) && cornerD > 3.5 && cornerD < 99;
          if (!inX || !inY || corner) s.put(x, y, "#", AS.pick(P.frame, 0.3 + AS.hash(x, y, 9) * 0.3), 1);
        }
        // Spiegelung des Abteils: zwei schwache Leuchten
        for (const fx of [0.25, 0.75]) s.put(C * fx, R * 0.15, "o", P.refl, 0.4 + 0.1 * Math.sin(t * 0.5));
      }
    },
  });
})();
