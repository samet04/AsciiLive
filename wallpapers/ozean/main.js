// Ozean bei Nacht – Mond über dem Meer, glitzernde Reflexion auf den Wellen.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const MOON = " .:-=+*%#@";
  const WAVE = ["-", "~", "~", "=", "^"];
  let S;

  AW.run({
    props: { fontSize: 13, moonColor: "#fff3c4", waterColor: "#3b7bd1", waves: 1, stars: true, glow: 0.5 },
    init(s) {
      const p = s.props, rnd = AW.rng(21), C = s.cols, R = s.rows;
      const horizon = Math.round(R * 0.56);
      const water = AW.gradient([AW.shade(p.waterColor, -0.9), AW.shade(p.waterColor, -0.5), p.waterColor, AW.shade(p.waterColor, 0.5)], 24).map(s.color);
      const moonPal = AW.gradient([AW.shade(p.moonColor, -0.75), AW.shade(p.moonColor, -0.3), p.moonColor, "#ffffff"], 24).map(s.color);
      const starCol = s.color("#cfd8ff");
      const stars = [];
      for (let i = 0; i < C * horizon * 0.015; i++) stars.push({ x: (rnd() * C) | 0, y: (rnd() * (horizon - 1)) | 0, ph: rnd() * 6.28, sp: 0.5 + rnd() * 2, c: rnd() < 0.2 ? "+" : "." });
      const mx = C * 0.7, my = R * 0.2, mr = Math.min(R * 0.13 * s.ch, C * s.cw * 0.07);
      S = { rnd, noise: AW.noise(77), horizon, water, moonPal, starCol, stars, mx, my, mr };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows;
      const n = S.noise;
      s.clear();
      // Sterne
      if (p.stars !== false)
        for (const st of S.stars) s.put(st.x, st.y, st.c, S.starCol, 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph)));
      // Mond (Kugel mit Kratern), in Pixelraum berechnet, damit er rund ist
      const mxp = S.mx * s.cw, myp = S.my * s.ch, mr = S.mr;
      const y0 = Math.floor((myp - mr * 1.6) / s.ch), y1 = Math.ceil((myp + mr * 1.6) / s.ch);
      const x0 = Math.floor((mxp - mr * 1.6) / s.cw), x1 = Math.ceil((mxp + mr * 1.6) / s.cw);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = ((x + 0.5) * s.cw - mxp) / mr, dy = ((y + 0.5) * s.ch - myp) / mr;
        const d = Math.hypot(dx, dy);
        if (d <= 1) {
          const nz = Math.sqrt(1 - d * d);
          let l = AW.clamp(0.25 + 0.75 * (nz * 0.8 - dx * 0.25 - dy * 0.2), 0, 1);
          const crater = n.fbm(dx * 2.2 + 5, dy * 2.2 + 9, 3);
          l *= 0.75 + 0.45 * crater;
          l = AW.clamp(l, 0.05, 1);
          s.put(x, y, MOON[Math.min(MOON.length - 1, 1 + ((l * (MOON.length - 1)) | 0))], S.moonPal[Math.min(23, (l * 23.99) | 0)], 0.5 + 0.5 * l);
        } else if (d < 1.6) {
          const a = (1.6 - d) / 0.6;
          if (((x * 7 + y * 13) % 3) === 0) s.put(x, y, ".", S.moonPal[8], a * 0.35);
        }
      }
      // Wasser
      const wv = +p.waves || 1;
      const H = S.horizon;
      for (let y = H; y < R; y++) {
        const depth = (y - H + 1) / (R - H);        // 0 am Horizont, 1 vorne
        const persp = 0.15 + depth * 0.85;
        const refW = (2 + depth * C * 0.09) ;        // Breite der Mondreflexion in Spalten
        for (let x = 0; x < C; x++) {
          const u = (x - C / 2) / persp;
          const h = Math.sin(u * 0.09 + t * 1.1 * wv + y * 0.9) * 0.5
                  + Math.sin(u * 0.033 - t * 0.7 * wv + y * 0.37) * 0.35
                  + (n(u * 0.05 + t * 0.3, y * 0.5 - t * 0.4) - 0.5) * 0.9;
          const hn = AW.clamp(h * 0.5 + 0.5, 0, 1);
          // Reflexion
          const rd = Math.abs(x - S.mx + Math.sin(t * 0.8 + y * 0.6) * depth * 2) / refW;
          const ref = rd < 1 ? (1 - rd) * (1 - rd) : 0;
          const sparkle = ref > 0 && hn > 0.55 - ref * 0.3;
          if (sparkle) {
            const l = AW.clamp(ref * (0.5 + hn), 0, 1);
            s.put(x, y, l > 0.6 ? "=" : hn > 0.75 ? "~" : "-", S.moonPal[Math.min(23, (8 + l * 15.99) | 0)], 0.35 + 0.65 * l);
            continue;
          }
          if (hn < 0.3) continue;
          const lvl = AW.clamp(hn * (0.55 + depth * 0.55), 0, 1);
          s.put(x, y, WAVE[Math.min(WAVE.length - 1, (hn * WAVE.length) | 0)], S.water[Math.min(23, (5 + lvl * 18.99) | 0)], 0.3 + lvl * 0.7);
        }
      }
      // Horizontlinie
      for (let x = 0; x < C; x++) if (((x + (t * 3 | 0)) % 4) !== 0) s.put(x, H - 1, "_", S.water[6], 0.35);
    },
  });
})();
