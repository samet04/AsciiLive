// Glühwürmchen-Wiese – Gras wiegt sich im Wind, darüber pulsieren Lichtpunkte unter dem Mond.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.7, count: 1, wind: 1, flyColor: "#d8ff6a" },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(11), p = s.props;
      const blades = [];
      for (let x = 0; x < C; x++) for (let k = 0; k < 2; k++) blades.push({ x: x + rnd(), h: 2 + ((rnd() * R * 0.18) | 0), ph: rnd() * 6, shade: rnd() });
      S = {
        rnd, blades, n: AW.noise(21),
        sky: AS.pal(s, ["#02040a", "#071022", "#10203a", "#1c2e48"]),
        stars: AS.makeStars(s, rnd, 0.012, R * 0.55), star: s.color("#e6ecff"),
        moon: AS.pal(s, ["#5a6070", "#d8dccc", "#fffdea"]),
        trees: AS.ridge(s, 31, R * 0.66, R * 0.14, 0.04),
        treePal: AS.pal(s, ["#03080a", "#081816", "#10261e"]),
        grass: AS.pal(s, ["#06140c", "#163a20", "#2e6a32", "#5aa04a"]),
        fly: AS.pal(s, ["#2a3a10", p.flyColor, "#ffffe0"]),
        flies: new AS.Fireflies(s, rnd, Math.round(C * R * 0.004 * (p.count || 1)), [0, R * 0.45, C, R * 0.97]),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.08, y1: R });
      AS.drawStars(s, P.stars, t, P.star);
      AS.disc(s, C * s.cw * 0.22, R * s.ch * 0.2, R * s.ch * 0.08, P.moon, { craters: true, halo: 1 });
      AS.fillRidge(s, P.trees, { pal: P.treePal, chars: "%#&@", edgeChar: "^", light: (x, y, d) => 0.5 - d * 0.02 });
      // Wiese: Halme biegen sich mit Windböen
      const gy = R * 0.74;
      for (let y = Math.floor(gy); y < R; y++) for (let x = 0; x < C; x++) if (AS.hash(x, y, 4) < 0.5) s.put(x, y, ".", P.grass[3], 0.5);
      const wind = +p.wind || 1;
      for (const b of P.blades) {
        const gust = (n(b.x * 0.03 - t * 0.4 * wind, 1) - 0.4) * 2 * wind;
        const base = R - 1 - ((b.ph * 10) | 0) % Math.max(1, Math.floor(R - gy));
        for (let k = 0; k < b.h; k++) {
          const bend = gust * (k / b.h) * (k / b.h) * 2.2;
          const ch = Math.abs(gust) < 0.2 ? "|" : gust > 0 ? "/" : "\\";
          s.put(b.x + bend, base - k, k === b.h - 1 ? "'" : ch, AS.pick(P.grass, 0.25 + b.shade * 0.5 + (k / b.h) * 0.2), 0.8);
        }
      }
      P.flies.draw(s, t, dt, P.fly);
    },
  });
})();
