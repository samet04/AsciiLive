// Musik-Visualisierer – Berge (oder Balken) bewegen sich zur Musik, die gerade auf dem PC läuft.
// Ohne Ton (z. B. im Browser oder in der Vorschau) läuft eine Demo-Animation.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;
  const NB = 48;

  AW.run({
    props: { fontSize: 11, glow: 0.75, style: "berge", color1: "#ff3ac8", color2: "#3af0ff", sensitivity: 1, demo: "auto" },
    init(s) {
      const C = s.cols, R = s.rows, p = s.props, rnd = AW.rng(3);
      S = {
        n: AW.noise(9), rnd,
        bands: new Float32Array(NB), peaks: new Float32Array(NB), bass: 0,
        stars: AS.makeStars(s, rnd, 0.015, R * 0.55), star: s.color("#e8e0ff"),
        neon: AS.pal(s, [AW.shade(p.color1, -0.75), p.color1, AW.shade(p.color1, 0.3), p.color2, AW.shade(p.color2, 0.5)], 32),
        sky: AS.pal(s, ["#05020e", "#14062a", "#300a44", AW.shade(p.color1, -0.55)]),
        sun: AS.pal(s, [AW.shade(p.color1, -0.3), "#ff8a5a", "#ffd86a"]),
        grid: AS.pal(s, [AW.shade(p.color2, -0.8), AW.shade(p.color2, -0.3), p.color2]),
        mount: AS.pal(s, ["#0a0418", "#1e0a3a", AW.shade(p.color1, -0.4), p.color1]),
        gridOff: 0,
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      const sens = +p.sensitivity || 1;
      // Eingangsdaten: echte Audiobänder oder Demo
      const live = AW.hasAudio() && p.demo !== "immer";
      for (let i = 0; i < NB; i++) {
        let v;
        if (live) v = (AW.audio[Math.floor(i * AW.audio.length / NB)] || 0) * sens;
        else if (p.demo === "nie") v = 0;
        else {
          const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.05)), 6);
          v = (0.15 + 0.55 * n(i * 0.18, t * 1.3)) * (1 - i / NB * 0.5) + (i < 8 ? beat * 0.6 * (1 - i / 8) : 0) + (i > 20 ? Math.pow(n(i, t * 4), 3) * 0.4 : 0);
        }
        v = AW.clamp(v, 0, 1);
        P.bands[i] = v > P.bands[i] ? AW.lerp(P.bands[i], v, 0.6) : AW.lerp(P.bands[i], v, 0.15);
        P.peaks[i] = Math.max(P.peaks[i] - dt * 0.35, P.bands[i]);
      }
      let bass = 0;
      for (let i = 0; i < 6; i++) bass += P.bands[i] / 6;
      P.bass = AW.lerp(P.bass, bass, 0.4);
      const band = (u) => { // u 0..1 → interpolierter Bandwert
        const f = AW.clamp(u, 0, 1) * (NB - 1), i = Math.floor(f), r = f - i;
        return AW.lerp(P.bands[i], P.bands[Math.min(NB - 1, i + 1)], r);
      };
      s.clear();

      if (p.style === "balken") {
        const mid = Math.round(R * 0.62);
        AS.sky(s, { pal: P.sky, density: 0.12, y1: R });
        AS.drawStars(s, P.stars, t, P.star, 0.4 + P.bass);
        const bw = Math.max(1, Math.floor(C / NB) - 1);
        for (let i = 0; i < NB; i++) {
          const x0 = Math.round(i * C / NB) + 1;
          const h = Math.round(P.bands[i] * mid * 0.9), pk = Math.round(P.peaks[i] * mid * 0.9);
          for (let k = 0; k < h; k++) for (let w = 0; w < bw; w++) s.put(x0 + w, mid - 1 - k, k % 2 ? "=" : "#", AS.pick(P.neon, k / (mid * 0.9)), 1);
          for (let w = 0; w < bw; w++) s.put(x0 + w, mid - 1 - pk, "-", P.neon[31], 1);
          // Spiegelung
          for (let k = 0; k < h * 0.5; k++) for (let w = 0; w < bw; w++) if ((k & 1) === 0) s.put(x0 + w, mid + 1 + k, "=", AS.pick(P.neon, k / (mid * 0.9)), 0.35 * (1 - k / (h * 0.5)));
        }
        for (let x = 0; x < C; x++) s.put(x, mid, "_", P.grid[20], 0.8);
        return;
      }

      // ---- Stil "Berge": Synthwave-Landschaft
      const horizon = Math.round(R * 0.58);
      AS.sky(s, { pal: P.sky, density: 0.15, y1: horizon });
      AS.drawStars(s, P.stars, t, P.star, 0.5 + P.bass * 0.8);
      // Sonne mit Streifen, pulsiert zum Bass
      const W = C * s.cw, sr = R * s.ch * (0.17 + P.bass * 0.05), scy = horizon * s.ch - sr * 0.35;
      for (let y = Math.floor((scy - sr) / s.ch); y <= horizon; y++) for (let x = Math.floor((W / 2 - sr) / s.cw); x <= Math.ceil((W / 2 + sr) / s.cw); x++) {
        const dx = (x + 0.5) * s.cw - W / 2, dy = (y + 0.5) * s.ch - scy;
        if (dx * dx + dy * dy > sr * sr) continue;
        const v = (dy + sr) / (2 * sr);
        if (v > 0.45 && Math.sin(v * 40 - t * 2) > 0.3) continue;
        s.put(x, y, "@", AS.pick(P.sun, 1 - v), 0.9);
      }
      // drei Bergketten aus den Frequenzbändern, gespiegelt (Bass in der Mitte)
      for (let L = 0; L < 3; L++) {
        const amp = R * (0.2 + L * 0.08), base = horizon + L * 0.5;
        for (let x = 0; x < C; x++) {
          const u = Math.abs(x / C - 0.5) * 2;                           // 0 Mitte … 1 Rand
          const bu = AW.clamp(u * 0.85 + L * 0.05, 0, 1);
          const v = band(bu) * (0.6 + 0.4 * n(x * 0.08 + L * 10, L)) + n(x * 0.05, L + 5) * 0.12;
          const top = Math.round(base - v * amp * (L === 2 ? 0.5 : 1) * (0.3 + u * 0.9));
          for (let y = Math.max(0, top); y < horizon; y++) {
            const d = (y - top) / Math.max(1, horizon - top);
            const edge = y === top;
            s.put(x, y, edge ? "^" : d < 0.3 ? "/" : ".", edge ? AS.pick(P.neon, 0.4 + v * 0.6) : AS.pick(P.mount, 0.4 + (1 - d) * 0.4 - L * 0.1), edge ? 1 : 0.6);
          }
        }
      }
      // Perspektivisches Gitter, das zum Takt heranrollt
      P.gridOff = (P.gridOff + dt * (1 + P.bass * 3)) % 1;
      for (let y = horizon; y < R; y++) {
        const z = (y - horizon + 1) / (R - horizon);
        const rowLine = ((1 / z) * 2 + P.gridOff * 2) % 1 < 0.12 * (1 + z);
        for (let x = 0; x < C; x++) {
          const px = (x - C / 2) / (z * C * 0.5 + 1);
          const colLine = Math.abs(((px * 6) % 1 + 1) % 1 - 0.5) > 0.47 - z * 0.05;
          if (!rowLine && !colLine) continue;
          s.put(x, y, rowLine && colLine ? "+" : rowLine ? "-" : (x < C / 2 ? "/" : "\\"), AS.pick(P.grid, 0.4 + z * 0.6 + P.bass * 0.3), 0.5 + z * 0.5);
        }
      }
    },
  });
})();
