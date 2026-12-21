// Kaminfeuer – Feuersimulation (Wärme steigt auf und kühlt ab) mit Funkenflug.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const RAMP = " .:-=+*x#%@";
  const SCHEMES = {
    klassisch: ["#000000", "#3a0502", "#8f1a05", "#d8420c", "#f58a1f", "#ffc94a", "#fff4d6"],
    blau:      ["#000000", "#020a3a", "#0a2a8f", "#1466d8", "#2fb4f5", "#9ae6ff", "#f2fdff"],
    gruen:     ["#000000", "#02260a", "#0b6b1a", "#2bb02c", "#8ee63a", "#dbff8a", "#fbfff0"],
    violett:   ["#000000", "#1d0233", "#560a8f", "#a01fd8", "#e05cf5", "#ffb0f2", "#fff2fd"],
  };
  let S;

  AW.run({
    props: { fontSize: 13, height: 0.45, wind: 0, embers: true, scheme: "klassisch", glow: 0.55 },
    init(s) {
      const p = s.props;
      const pal = AW.gradient(SCHEMES[p.scheme] || SCHEMES.klassisch, 40).map(s.color);
      S = { rnd: AW.rng(3), noise: AW.noise(11), heat: new Float32Array(s.cols * (s.rows + 1)), pal, sparks: [], acc: 0 };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, rnd = S.rnd, heat = S.heat;
      const flameRows = Math.max(4, R * AW.clamp(+p.height || 0.45, 0.1, 0.95));
      const decayMax = 1.35 / flameRows;
      const wind = +p.wind || 0;
      // feste Simulationsschritte (30 Hz) für gleichmäßiges Verhalten
      S.acc += dt;
      while (S.acc > 1 / 30) {
        S.acc -= 1 / 30;
        // Glut am Boden (Zeile R) mit langsamer Helligkeitsschwankung
        for (let x = 0; x < C; x++) {
          const n = S.noise(x * 0.08, t * 0.6);
          heat[R * C + x] = AW.clamp(0.55 + n * 0.6 + (rnd() - 0.5) * 0.25, 0, 1);
        }
        for (let y = 0; y < R; y++) {
          for (let x = 0; x < C; x++) {
            const sx = AW.clamp(x + ((rnd() * 3) | 0) - 1, 0, C - 1);
            const src = heat[(y + 1) * C + sx];
            let dx = x + Math.round((rnd() - 0.5) * 1.2 + wind * rnd());
            dx = AW.clamp(dx, 0, C - 1);
            heat[y * C + dx] = Math.max(0, src - rnd() * decayMax);
          }
        }
      }
      s.clear();
      for (let y = 0; y < R; y++) {
        for (let x = 0; x < C; x++) {
          const h = heat[y * C + x];
          if (h < 0.04) continue;
          const i = y * C + x;
          s.chars[i] = RAMP.codePointAt(Math.min(RAMP.length - 1, 1 + ((h * (RAMP.length - 1)) | 0)));
          s.fg[i] = S.pal[Math.min(39, (h * 39.99) | 0)];
          s.alpha[i] = AW.clamp(h * 1.6, 0, 1);
        }
      }
      // Funken
      if (p.embers !== false) {
        if (rnd() < dt * C * 0.12) S.sparks.push({ x: rnd() * C, y: R - flameRows * (0.5 + rnd() * 0.6), vy: -(4 + rnd() * 8), ph: rnd() * 6, life: 1 + rnd() * 2.5 });
        const keep = [];
        for (const k of S.sparks) {
          k.life -= dt; k.y += k.vy * dt; k.x += (Math.sin(t * 3 + k.ph) * 1.5 + wind * 3) * dt;
          if (k.life <= 0 || k.y < 0) continue;
          const a = AW.clamp(k.life, 0, 1);
          s.put(k.x, k.y, a > 0.6 ? "*" : ".", S.pal[25 + ((a * 14) | 0)], a);
          keep.push(k);
        }
        S.sparks = keep;
      }
    },
  });
})();
