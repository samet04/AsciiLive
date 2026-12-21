// Polarlichter über einem verschneiten Nadelwald.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.6, color1: "#3dff9a", color2: "#b25cff", intensity: 1, snow: true },
    init(s) {
      const p = s.props, R = s.rows, rnd = AW.rng(5);
      S = {
        rnd, noise: AW.noise(77),
        sky: AS.pal(s, ["#02040c", "#050b1d", "#0a1630", "#10203d"]),
        aur: AS.pal(s, [AW.shade(p.color1, -0.6), p.color1, AW.shade(p.color1, 0.4), p.color2, AW.shade(p.color2, -0.3)], 32),
        star: s.color("#dfe6ff"),
        mount: AS.pal(s, ["#1a2238", "#5d6d93", "#c9d6f2", "#f4f8ff"]),
        forest: AS.pal(s, ["#0e2222", "#1f4240", "#356a5e"]),
        snowPal: AS.pal(s, ["#1c2433", "#56658a", "#b9c8e6", "#eef4ff"]),
        flake: s.color("#e8efff"),
        stars: AS.makeStars(s, rnd, 0.012, R * 0.6),
        far: AS.peaks(s, 3, R * 0.78, R * 0.12, R * 0.3, 6),
        near: AS.ridge(s, 8, R * 0.8, R * 0.06, 0.05),
        snowfall: new AS.Snow(s, rnd, 0.5),
        trees: [],
      };
      for (let x = 0; x < s.cols; x += 2 + ((rnd() * 4) | 0)) S.trees.push({ x, h: 4 + ((rnd() * R * 0.1) | 0), ph: rnd() * 6 });
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, n = S.noise;
      s.clear();
      AS.sky(s, { pal: S.sky, density: 0.08, y1: R });
      AS.drawStars(s, S.stars, t, S.star);

      // Polarlicht: Vorhänge aus senkrechten Strahlen
      const inten = +p.intensity || 1;
      for (let x = 0; x < C; x++) {
        const base = R * (0.42 + 0.08 * Math.sin(x * 0.02 + t * 0.15) + 0.06 * Math.sin(x * 0.007 - t * 0.08));
        const band = AW.clamp(n.fbm(x * 0.012 + t * 0.04, t * 0.05, 3) * 2.4 - 0.7, 0, 1) * inten * 1.5;
        if (band <= 0.02) continue;
        const rays = 0.4 + 0.6 * n(x * 0.35 + t * 0.6, t * 0.3);
        const height = R * (0.18 + 0.2 * n(x * 0.03, 5 + t * 0.05));
        for (let y = Math.floor(base - height); y <= base + 2; y++) {
          if (y < 0 || y >= R) continue;
          const v = (base - y) / height;           // 0 unten, 1 oben
          let a = band * rays * (v < 0 ? 1 + v * 2.5 : Math.pow(1 - v, 1.3));
          if (a <= 0.05) continue;
          const ch = a > 0.7 ? "|" : a > 0.45 ? "!" : a > 0.25 ? ":" : "'";
          s.put(x, y, ch, AS.pick(S.aur, AW.clamp(0.25 + v * 0.75, 0, 1)), Math.min(1, a * 1.3));
        }
      }

      // ferne Schneeberge
      AS.fillRidge(s, S.far, { pal: S.mount, chars: ".:;=+%#", alpha: 0.85, light: (x, y, d) => 0.62 - d / (R * 0.6) + ((S.far[x - 1] || 0) - (S.far[x + 1] || 0)) * 0.22, yEnd: Math.ceil(R * 0.82) });
      // Nadelwald
      for (const tr of S.trees) {
        const top = Math.floor(S.near[tr.x] - tr.h);
        AS.pine(s, tr.x, top, tr.h, AS.pick(S.forest, 0.6 + 0.4 * Math.sin(tr.ph)), S.forest[2], 1);
      }
      // Schneeboden mit Lichtschimmer der Aurora
      for (let y = Math.floor(R * 0.84); y < R; y++) for (let x = 0; x < C; x++) {
        const h = AS.hash(x, y, 2);
        const glow = AW.clamp(n.fbm(x * 0.012 + t * 0.04, t * 0.05, 3) * 1.8 - 0.55, 0, 1) * 0.4;
        s.put(x, y, h < 0.5 ? "_" : h < 0.8 ? "." : "-", glow > 0.15 && h < 0.3 ? AS.pick(S.aur, 0.2) : AS.pick(S.snowPal, 0.5 + h * 0.4), 0.35 + h * 0.3 + glow);
      }
      if (p.snow !== false) S.snowfall.draw(s, t, dt, { col: S.flake, wind: 0.2, speed: 0.6 });
    },
  });
})();
