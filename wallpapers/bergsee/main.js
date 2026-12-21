// Bergsee bei Sonnenaufgang – die Sonne steigt langsam, der Nebel über dem Wasser löst sich auf.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Himmelsfarben für Nacht → Morgen → Tag
  const SKIES = [
    ["#060a1c", "#16204a", "#3a3466", "#7a4a6e"],
    ["#1c2a5c", "#5a4a82", "#e0787a", "#ffc27a"],
    ["#3c6fb3", "#77a6d6", "#bcd8ee", "#ffe2b0"],
  ];

  function mix(a, b, f) {
    return a.map((c, i) => { const A = AW.hexToRgb(c), B = AW.hexToRgb(b[i]); return AW.rgbToHex(AW.lerp(A[0], B[0], f), AW.lerp(A[1], B[1], f), AW.lerp(A[2], B[2], f)); });
  }

  AW.run({
    props: { fontSize: 12, glow: 0.5, cycle: 240, mist: 1 },
    init(s) {
      const R = s.rows, rnd = AW.rng(12);
      S = {
        rnd, water: Math.round(R * 0.66),
        far: AS.peaks(s, 21, R * 0.62, R * 0.12, R * 0.36, 5),
        mid: AS.ridge(s, 33, R * 0.66, R * 0.1, 0.03),
        stars: AS.makeStars(s, rnd, 0.01, R * 0.5),
        star: s.color("#e6ecff"),
        trees: [],
        cache: new Map(),
      };
      for (let x = 0; x < s.cols; x++) {
        const edge = Math.min(x, s.cols - 1 - x) / s.cols;
        if (edge < 0.22 && rnd() < 0.5) S.trees.push({ x, h: Math.round(3 + rnd() * R * 0.12 * (1 - edge * 3)) });
      }
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows;
      s.clear();
      const ph = 0.5 - 0.5 * Math.cos(t * 2 * Math.PI / (+p.cycle || 240) + 1.6); // Start in der Dämmerung // 0 Nacht … 1 Tag … 0
      const key = Math.round(ph * 40);
      let pals = S.cache.get(key);
      if (!pals) {
        const sky = ph < 0.5 ? mix(SKIES[0], SKIES[1], ph * 2) : mix(SKIES[1], SKIES[2], (ph - 0.5) * 2);
        const l = ph;
        pals = {
          sky: AS.pal(s, sky),
          far: AS.pal(s, [AW.shade(sky[1], -0.6), AW.shade(sky[1], -0.2), AW.shade(sky[2], 0.1)]),
          mid: AS.pal(s, [AW.shade("#0e1f22", l * 0.2), AW.shade("#25443a", l * 0.3), AW.shade("#4c7a54", l * 0.3)]),
          sun: AS.pal(s, ["#ff6a3d", "#ffb067", "#fff1c9"]),
          mist: s.color(AW.shade(sky[2], 0.4)),
          tree: s.color(AW.shade("#06110c", l * 0.25)),
        };
        S.cache.set(key, pals);
      }
      AS.sky(s, { pal: pals.sky, density: 0.3, y1: S.water, clouds: 0.15, t, cloudPal: pals.sun });
      AS.drawStars(s, S.stars, t, S.star, 1 - ph * 2.5);

      // Sonne steigt hinter den Bergen auf
      const W = C * s.cw, sunY = (S.water * 0.95 - ph * S.water * 0.75) * s.ch;
      AS.disc(s, W * 0.5, sunY, Math.min(W, R * s.ch) * 0.07, pals.sun, { flat: true, halo: 1.2, chars: " .oO@@" });

      AS.fillRidge(s, S.far, { pal: pals.far, chars: ".:;=+", yEnd: S.water, light: (x, y, d) => 0.6 - d / (R * 0.6) + ((S.far[x - 1] || 0) - (S.far[x + 1] || 0)) * 0.22 });
      AS.fillRidge(s, S.mid, { pal: pals.mid, chars: ".:;+x%", yEnd: S.water, light: (x, y, d) => 0.7 - d / (R * 0.15) });
      for (const tr of S.trees) AS.pine(s, tr.x, S.water - tr.h - 1, tr.h, pals.tree, pals.tree, 1);

      AS.reflect(s, { line: S.water, t, amp: 1, dim: 0.4, waveCol: pals.mist });
      const m = (+p.mist || 0) * AW.clamp(1.2 - ph * 1.3, 0, 1);
      if (m > 0.02) AS.mist(s, S.water - 3, S.water + 4, t, pals.mist, m, 0.08);
    },
  });
})();
