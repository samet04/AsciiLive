// Wüste bei Nacht – Dünen unter der Milchstraße, Sternschnuppen und wehender Sand.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.5, meteors: 1, wind: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(8);
      const dunes = [];
      for (let k = 0; k < 4; k++) {
        const top = new Float32Array(C), base = R * (0.6 + k * 0.1), amp = R * (0.1 - k * 0.015), ph = rnd() * 6, f = 0.012 + k * 0.006;
        for (let x = 0; x < C; x++) {
          const v = Math.sin(x * f + ph) * 0.6 + Math.sin(x * f * 2.3 + ph * 2) * 0.25;
          top[x] = base - Math.pow((v + 1) / 2, 1.6) * amp * 2;
        }
        dunes.push(top);
      }
      // Milchstraße: diagonales Band dichter, farbiger Sterne
      const mw = [];
      const n = AW.noise(5);
      for (let i = 0; i < C * R * 0.08; i++) {
        const x = rnd() * C, y = rnd() * R * 0.7;
        const d = Math.abs((y / R) - (0.05 + x / C * 0.55)) * 6;
        const dens = Math.exp(-d * d) * n.fbm(x * 0.05, y * 0.1, 4) * 1.6;
        if (rnd() < dens) mw.push({ x: x | 0, y: y | 0, b: dens, ph: rnd() * 6, c: rnd() });
      }
      S = {
        rnd, dunes, mw,
        stars: AS.makeStars(s, rnd, 0.01, R * 0.7),
        starC: s.color("#f1eeff"),
        mwPal: AS.pal(s, ["#2a2350", "#6a5aa8", "#d7c8ff", "#ffe9d0"]),
        sky: AS.pal(s, ["#030308", "#08081a", "#14112a", "#2b1e3a"]),
        dunePal: [0, 1, 2, 3].map((k) => AS.pal(s, [AW.shade("#2f2848", -0.2 + k * 0.05), AW.shade("#8f7fae", -0.1 + k * 0.05), AW.shade("#ead6bd", -0.1 + k * 0.04)])),
        moon: AS.pal(s, ["#6c6a80", "#d8d6e8", "#fffbe8"]),
        sand: s.color("#cdb79a"),
        meteor: AS.pal(s, ["#3a3a66", "#9fb2ff", "#ffffff"]),
        meteors: [], grains: [],
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows;
      s.clear();
      AS.sky(s, { pal: S.sky, density: 0.06, y1: R });
      for (const m of S.mw) s.put(m.x, m.y, m.b > 0.6 ? "*" : m.b > 0.3 ? ":" : ".", AS.pick(S.mwPal, m.c * 0.6 + m.b * 0.4), 0.2 + 0.6 * m.b * (0.7 + 0.3 * Math.sin(t + m.ph)));
      AS.drawStars(s, S.stars, t, S.starC);
      AS.disc(s, C * s.cw * 0.82, R * s.ch * 0.16, R * s.ch * 0.06, S.moon, { phase: 0.55, craters: true });

      // Sternschnuppen
      if (S.rnd() < dt * 0.15 * (+p.meteors || 0)) S.meteors.push({ x: S.rnd() * C, y: S.rnd() * R * 0.3, vx: 40 + S.rnd() * 30, vy: 12 + S.rnd() * 8, life: 0.8 });
      S.meteors = S.meteors.filter((m) => {
        m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt;
        for (let k = 0; k < 8; k++) s.put(m.x - k * m.vx / 40, m.y - k * m.vy / 40, k === 0 ? "*" : "-", AS.pick(S.meteor, 1 - k / 8), (1 - k / 8) * Math.min(1, m.life * 2));
        return m.life > 0;
      });

      // Dünen von hinten nach vorn, Licht vom Mond (rechts)
      S.dunes.forEach((top, k) => {
        AS.fillRidge(s, top, {
          pal: S.dunePal[k], chars: ".-~=+x", edge: true, edgeChar: "-", alpha: 1,
          light: (x, y, d) => 0.6 + ((top[x - 1] || top[x]) - (top[x + 1] || top[x])) * 1.5 - d * 0.01,
        });
      });

      // Sand weht über die Kämme
      const wind = +p.wind || 0;
      if (S.rnd() < dt * 30 * wind) {
        const k = (S.rnd() * 4) | 0, x = (S.rnd() * C) | 0;
        S.grains.push({ x, y: S.dunes[k][x] - 0.5, vx: 8 + S.rnd() * 10, life: 1 + S.rnd() });
      }
      S.grains = S.grains.filter((g) => {
        g.life -= dt; g.x += g.vx * dt * wind; g.y -= dt * 0.8;
        s.put(g.x, g.y, "~", S.sand, Math.min(0.6, g.life * 0.5));
        return g.life > 0 && g.x < C;
      });
    },
  });
})();
