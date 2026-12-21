// Synthwave – Retro-Gitter, gestreifte Sonne, violette Berge.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 10, glow: 0.7, color1: "#ff3cc7", color2: "#ffd23c", mountains: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(84);
      const g = s.props.color1 || "#ff3cc7", sun = s.props.color2 || "#ffd23c";
      const n = AW.noise(80);
      // zwei Bergketten am Horizont, als Drahtgitter-Silhouette
      const hz = (R * 0.58) | 0;
      const m1 = new Float32Array(C), m2 = new Float32Array(C);
      for (let x = 0; x < C; x++) {
        const d = Math.abs(x - C / 2) / (C / 2); // in der Mitte niedriger: Blick auf die Sonne
        m1[x] = hz - R * (0.05 + 0.22 * Math.pow(n.fbm(x * 0.03, 1, 4), 1.6)) * (0.35 + d * 0.9);
        m2[x] = hz - R * (0.03 + 0.12 * Math.pow(n.fbm(x * 0.05, 7, 4), 1.4)) * (0.3 + d);
      }
      S = {
        rnd, hz, m1, m2,
        sky: AS.pal(s, ["#08001a", "#1a0640", "#3a0a5a", "#7a1a6a"], 24),
        grid: AS.pal(s, [AW.shade(g, -0.75), AW.shade(g, -0.35), g, AW.shade(g, 0.6)], 24),
        sun: AS.pal(s, ["#ff2a7a", "#ff5a5a", AW.shade(sun, -0.1), sun, AW.shade(sun, 0.6)], 24),
        mtn: AS.pal(s, ["#12002a", "#2a0a4a", "#4a1a7a"]), mtnEdge: s.color("#c86aff"),
        stars: AS.makeStars(s, rnd, 0.008, hz - 4), star: s.color("#e0c8ff"),
        floor: s.color("#0c0018"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, hz = P.hz;
      const W = C * s.cw, H = R * s.ch;
      s.clear();
      AS.sky(s, { y1: hz, pal: P.sky, density: 0.14, t, alpha: 0.7 });
      AS.drawStars(s, P.stars, t, P.star, 0.9);
      // Sonne mit Streifen, die nach unten breiter werden und nach unten wandern
      const sx = W / 2, sy = hz * s.ch - H * 0.17, sr = Math.min(W, H) * 0.26;
      for (let y = Math.floor((sy - sr) / s.ch); y < hz; y++) {
        const py = (y + 0.5) * s.ch - sy;
        const q = (py / sr + 1) / 2; // 0 oben, 1 unten
        if (q > 0.4) {
          const band = ((py / sr) * 3.5 - t * 0.35) % 1;
          if (((band + 1) % 1) < (q - 0.4) * 1.4) continue;
        }
        for (let x = Math.floor((sx - sr) / s.cw); x <= Math.ceil((sx + sr) / s.cw); x++) {
          const px = (x + 0.5) * s.cw - sx;
          if (px * px + py * py > sr * sr) continue;
          s.put(x, y, q < 0.3 ? "@" : q < 0.6 ? "#" : "=", AS.pick(P.sun, 1 - q * 0.9), 1);
        }
      }
      // Berge (hinten/vorne) mit leuchtender Kante
      if (s.props.mountains !== false) for (const [m, shade] of [[P.m1, 0.45], [P.m2, 0.85]]) {
        for (let x = 0; x < C; x++) {
          const top = m[x] | 0;
          for (let y = Math.max(0, top); y < hz; y++) {
            const edge = y === top;
            const wire = (x + y) % 6 === 0 || (x - y) % 6 === 0;
            s.put(x, y, edge ? (m[x - 1] > m[x] ? "/" : m[x + 1] > m[x] ? "\\" : "_") : wire ? "." : " ", edge ? P.mtnEdge : AS.pick(P.mtn, shade), edge ? 1 : 0.6);
            if (!edge && !wire) { s.chars[y * C + x] = 35; s.fg[y * C + x] = AS.pick(P.mtn, shade * 0.4); s.alpha[y * C + x] = 0.35; }
          }
        }
      }
      // Perspektivisches Gitter, das auf den Betrachter zufährt
      const scroll = t * 1.2;
      for (let y = hz; y < R; y++) {
        const dy = (y - hz + 0.5) / (R - hz);
        const z = 1 / dy;                    // Tiefe
        const fz = (z + scroll) % 1;
        const hline = fz < 0.08 * Math.min(4, z) || y === hz;
        const fade = Math.min(1, dy * 2.2);
        for (let x = 0; x < C; x++) {
          const wx = ((x + 0.5) - C / 2) * s.cw / W * 16 * z; // Weltkoordinate quer
          const fx = ((wx % 1) + 1) % 1;
          const vline = fx < 0.05 * z || fx > 1 - 0.05 * z;
          if (hline) { s.put(x, y, y === hz ? "=" : "-", AS.pick(P.grid, 0.5 + fade * 0.5), 0.5 + fade * 0.5); continue; }
          if (vline) {
            const slope = ((x + 0.5) - C / 2);
            s.put(x, y, Math.abs(slope) < 2 ? "|" : slope < 0 ? "/" : "\\", AS.pick(P.grid, 0.4 + fade * 0.5), 0.45 + fade * 0.5);
            continue;
          }
          if (AS.hash(x, y, 2) < 0.03) s.put(x, y, ".", P.floor, 0.6);
        }
      }
    },
  });
})();
