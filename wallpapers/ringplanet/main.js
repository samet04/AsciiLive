// Ringplanet – ein Gasriese dreht sich langsam, Ringe werfen Schatten, Monde ziehen vorbei.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.5, planetColor: "#e0a060", ringColor: "#d8c8a0", tilt: 0.3, moons: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(7), p = s.props;
      S = {
        rnd, n: AW.noise(8),
        stars: AS.makeStars(s, rnd, 0.02, R), star: s.color("#e0e6ff"),
        planet: AS.pal(s, [AW.shade(p.planetColor, -0.85), AW.shade(p.planetColor, -0.4), p.planetColor, AW.shade(p.planetColor, 0.5)], 32),
        band: AS.pal(s, [AW.shade(p.planetColor, -0.7), AW.shade("#a05a30", -0.2), "#f0d0a0"], 16),
        ring: AS.pal(s, [AW.shade(p.ringColor, -0.8), AW.shade(p.ringColor, -0.3), p.ringColor, "#ffffff"]),
        moonPal: AS.pal(s, ["#3a3a46", "#9a9aa8", "#e8e8f0"]),
        neb: AS.pal(s, ["#0a0820", "#2a1a50", "#5a3a80"]),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      const W = C * s.cw, H = R * s.ch;
      s.clear();
      // Nebel und Sterne
      const neb = AS.slowField(s, "nebel", 0, 1e9, (f) => { for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) f[y * C + x] = n.fbm(x * 0.02 + 40, y * 0.04, 4) - 0.55; });
      const hf = AS.hashField(s, 1);
      for (let i = 0; i < C * R; i++) { const v = neb[i]; if (v > 0 && hf[i] < v * 2.5) { s.chars[i] = 46; s.fg[i] = AS.pick(P.neb, v * 4); s.alpha[i] = v * 2; } }
      AS.drawStars(s, P.stars, t, P.star);
      const cx = W * 0.5, cy = H * 0.5, r = Math.min(W, H) * 0.26;
      const tilt = +p.tilt || 0.3;
      const ringIn = r * 1.35, ringOut = r * 2.3;
      // Ringe: Ellipse, hinterer Teil zuerst
      const drawRing = (front) => {
        for (let y = Math.floor((cy - ringOut * tilt) / s.ch) - 1; y <= Math.ceil((cy + ringOut * tilt) / s.ch) + 1; y++)
          for (let x = Math.floor((cx - ringOut) / s.cw); x <= Math.ceil((cx + ringOut) / s.cw); x++) {
            const px = (x + 0.5) * s.cw - cx, py = ((y + 0.5) * s.ch - cy) / tilt;
            const d = Math.hypot(px, py);
            if (d < ringIn || d > ringOut) continue;
            const isFront = py > 0;
            if (isFront !== front) continue;
            const band = (d - ringIn) / (ringOut - ringIn);
            const dens = 0.5 + 0.5 * Math.sin(band * 40) * Math.sin(band * 7 + 1);
            if (dens < 0.25 || (band > 0.55 && band < 0.6)) continue; // Teilung
            // Schatten des Planeten auf dem Ring (hinten rechts)
            const shadow = !front && px > 0 && Math.abs(py * tilt) < r * 0.9;
            const l = dens * (shadow ? 0.25 : 1) * (front ? 1 : 0.8);
            s.put(x, y, l > 0.7 ? "=" : l > 0.45 ? "-" : ".", AS.pick(P.ring, l), 0.6 + l * 0.4);
          }
      };
      drawRing(false);
      // Planet mit Wolkenbändern, die sich drehen
      for (let y = Math.floor((cy - r) / s.ch); y <= Math.ceil((cy + r) / s.ch); y++) for (let x = Math.floor((cx - r) / s.cw); x <= Math.ceil((cx + r) / s.cw); x++) {
        const dx = ((x + 0.5) * s.cw - cx) / r, dy = ((y + 0.5) * s.ch - cy) / r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        const nz = Math.sqrt(1 - d2);
        const lon = Math.atan2(dx, nz) + t * 0.05, lat = Math.asin(AW.clamp(dy, -1, 1));
        const bands = 0.5 + 0.5 * Math.sin(lat * 9 + n(lon * 2, lat * 6) * 2.5);
        const light = AW.clamp(0.15 + nz * 0.6 - dx * 0.4 - dy * 0.15, 0, 1);
        const l = AW.clamp(light * (0.6 + bands * 0.55), 0, 1);
        // Schatten der Ringe auf dem Planeten
        const ringShadow = Math.abs(dy + 0.12 - dx * 0.05) < 0.05 ? 0.4 : 1;
        if (l < 0.04) continue;
        s.put(x, y, " .:-=+*#%@"[Math.min(9, 1 + (l * 9) | 0)], bands > 0.6 ? AS.pick(P.band, l) : AS.pick(P.planet, l), (0.55 + 0.45 * l) * ringShadow);
      }
      drawRing(true);
      // Monde auf Umlaufbahnen
      if (p.moons !== false) for (const [k, rr, sp, size] of [[0, 2.8, 0.12, 0.09], [1, 3.6, 0.07, 0.06], [2, 2.0, 0.2, 0.04]]) {
        const a = t * sp + k * 2.2;
        const mx = cx + Math.cos(a) * r * rr, my = cy + Math.sin(a) * r * rr * tilt * 0.9;
        const behind = Math.sin(a) < 0 && Math.abs(mx - cx) < r;
        if (behind) continue;
        AS.disc(s, mx, my, r * size, P.moonPal, { craters: true });
      }
    },
  });
})();
