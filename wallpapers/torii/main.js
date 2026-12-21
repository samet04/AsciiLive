// Torii im Wasser – das rote Tor steht in der Flut, der Mond spiegelt sich in den Wellen.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.55, gateColor: "#e0402a", moon: true, waves: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(88), p = s.props;
      S = {
        rnd, water: Math.round(R * 0.64),
        sky: AS.pal(s, ["#060818", "#141a3a", "#2c2a58", "#5a3e6a"]),
        hills: AS.ridge(s, 61, R * 0.62, R * 0.08, 0.025),
        hillPal: AS.pal(s, ["#0c0e1e", "#1d2240", "#30365e"]),
        gate: AS.pal(s, [AW.shade(p.gateColor, -0.6), AW.shade(p.gateColor, -0.2), p.gateColor, AW.shade(p.gateColor, 0.3)]),
        black: s.color("#141010"),
        moonPal: AS.pal(s, ["#6a6a80", "#e6e2d0", "#fffbea"]),
        stars: AS.makeStars(s, rnd, 0.01, R * 0.55), star: s.color("#e8e8ff"),
        waveC: s.color("#7a86b8"), glint: s.color("#fff6d8"),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.12, y1: P.water, clouds: 0.25, cloudPal: AS.pal(s, ["#2a2850", "#6a5a8a"]), t, wind: 0.01 });
      AS.drawStars(s, P.stars, t, P.star);
      const mx = C * s.cw * 0.7, my = R * s.ch * 0.2, mr = R * s.ch * 0.09;
      if (p.moon !== false) AS.disc(s, mx, my, mr, P.moonPal, { craters: true, halo: 0.8 });
      AS.fillRidge(s, P.hills, { pal: P.hillPal, chars: ".:;=+", yEnd: P.water, light: (x, y, d) => 0.5 - d * 0.03 });

      // Torii: zwei Pfosten, zwei Querbalken, oberer geschwungen
      const gx = Math.round(C * 0.38), gw = Math.round(C * 0.18), gh = Math.round(R * 0.3);
      const base = P.water + 1, top = base - gh;
      const L = gx - gw / 2, Rr = gx + gw / 2;
      for (let y = top + 3; y <= base; y++) for (const px of [Math.round(L + gw * 0.12), Math.round(Rr - gw * 0.12)]) {
        s.put(px - 1, y, "|", P.gate[10], 1); s.put(px, y, "#", P.gate[16], 1); s.put(px + 1, y, "|", P.gate[8], 1);
      }
      for (let x = Math.round(L - 3); x <= Math.round(Rr + 3); x++) {
        const u = (x - gx) / (gw / 2 + 3);
        const lift = Math.round(u * u * 1.6);
        s.put(x, top - lift, "_", P.black, 1);
        s.put(x, top + 1 - lift, "=", P.gate[18], 1);
        s.put(x, top + 2 - lift, "=", P.gate[12], 1);
      }
      for (let x = Math.round(L); x <= Math.round(Rr); x++) s.put(x, top + 6, "=", P.gate[14], 1);
      s.put(gx, top + 4, "#", P.black, 1); s.put(gx, top + 5, "#", P.black, 1);

      // Spiegelung + Mondglitzern
      AS.reflect(s, { line: P.water, t, amp: 1.2 * (+p.waves || 1), dim: 0.55, waveCol: P.waveC });
      for (let y = P.water; y < R; y++) {
        const spread = 1 + (y - P.water) * 0.4;
        for (let k = 0; k < 3; k++) {
          const x = Math.round(mx / s.cw + (AS.hash(y, k, (t * 3) | 0) - 0.5) * spread * 2);
          if (AS.hash(x, y, (t * 5) | 0) < 0.5) s.put(x, y, "-", P.glint, 0.5 + 0.4 * Math.sin(t * 3 + y));
        }
      }
    },
  });
})();
