// Sternbilder – der Himmel dreht sich langsam um den Polarstern, Sternbilder sind verbunden und beschriftet.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Vereinfachte Sternbilder: Punkte in einem lokalen Raster (x nach rechts, y nach unten), Verbindungen als Indexpaare.
  // Position am Himmel: Winkel um den Pol (Grad) und Abstand vom Pol (0..1 der Bildhöhe).
  const CONST = [
    { name: "Ursa Major", ang: 200, dist: 0.32, s: 1, pts: [[0, 0], [3, 0.4], [5.5, 1.2], [7.5, 1.8], [8.2, 4], [11, 4.6], [11.5, 1.9]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
    { name: "Cassiopeia", ang: 20, dist: 0.3, s: 1, pts: [[0, 0], [2.5, 2], [4.5, 0.6], [6.5, 2.4], [9, 1]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
    { name: "Ursa Minor", ang: 110, dist: 0.12, s: 0.8, pts: [[0, 0], [2, 1.5], [3.5, 3], [5, 4.5], [7.5, 4.2], [8, 6.2], [5.5, 6.6]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
    { name: "Cygnus", ang: 300, dist: 0.55, s: 1.1, pts: [[4, 0], [4, 3], [4, 6], [4, 9], [0, 2.5], [8, 3.5]], lines: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]] },
    { name: "Orion", ang: 140, dist: 0.68, s: 1.1, pts: [[0, 0], [7, 0.6], [3, 4.6], [3.9, 4.9], [4.8, 5.2], [0.6, 10], [7.4, 9.6], [3.6, -1.6]], lines: [[0, 3], [1, 3], [2, 5], [4, 6], [2, 3], [3, 4], [0, 7], [7, 1]] },
    { name: "Leo", ang: 240, dist: 0.66, s: 1, pts: [[0, 2], [1.5, 0], [3.5, 0.4], [4, 2.4], [3, 4.2], [9, 4], [11, 6], [6.5, 5.8]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 7], [7, 6], [6, 5], [5, 4]] },
    { name: "Lyra", ang: 330, dist: 0.38, s: 0.8, pts: [[0, 0], [1.5, 2], [3, 1.6], [3.6, 4.6], [2, 5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]] },
    { name: "Draco", ang: 60, dist: 0.2, s: 0.9, pts: [[0, 0], [2, 1], [1.5, 3], [4, 4.5], [7, 4], [9, 6], [8, 9], [11, 10]], lines: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]] },
    { name: "Perseus", ang: 80, dist: 0.5, s: 1, pts: [[0, 0], [2, 2], [4, 3], [6, 2.5], [5, 6], [7, 7.5], [2, 5.5]], lines: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [2, 6]] },
  ];

  AW.run({
    props: { fontSize: 11, glow: 0.5, lines: true, names: true, milky: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(1987);
      const W = C * s.cw, H = R * s.ch;
      const pole = { x: W * 0.5, y: H * 0.18 };
      const reach = Math.hypot(W, H);
      // Hintergrundsterne in Polarkoordinaten
      const stars = [];
      for (let k = 0; k < (W * H) / 2600; k++) stars.push({ a: rnd() * 6.283, r: Math.sqrt(rnd()) * reach, b: rnd() * rnd(), ph: rnd() * 6, sp: 0.5 + rnd() * 2, c: rnd() < 0.3 ? "+" : "." , tint: (rnd() * 3) | 0 });
      // Sternbilder in Polarkoordinaten umrechnen
      const unit = H * 0.022;
      const cons = CONST.map((c) => {
        const a0 = c.ang * Math.PI / 180, r0 = c.dist * H * 1.15;
        const cx = Math.cos(a0) * r0, cy = Math.sin(a0) * r0;
        const pts = c.pts.map(([x, y]) => { const px = cx + (x - 4) * unit * c.s, py = cy + (y - 3) * unit * c.s; return { a: Math.atan2(py, px), r: Math.hypot(px, py) }; });
        return { name: c.name, pts, lines: c.lines };
      });
      // Horizont mit Hügeln und Bäumen
      const n = AW.noise(3);
      const hor = new Float32Array(C);
      for (let x = 0; x < C; x++) hor[x] = R * (0.84 - 0.05 * n.fbm(x * 0.02, 1, 3)) - (AS.hash(x, 0, 9) < 0.12 ? (2 + AS.hash(x, 1, 9) * 5) : 0);
      S = {
        rnd, pole, stars, cons, hor, n2: AW.noise(77),
        tints: [AS.pal(s, ["#3a4060", "#c8d4ff", "#ffffff"]), AS.pal(s, ["#4a3a30", "#ffe0b8", "#fff8e8"]), AS.pal(s, ["#30405a", "#a8c8ff", "#e8f2ff"])],
        bright: AS.pal(s, ["#6a7aa0", "#e8eeff", "#ffffff"]),
        line: s.color("#4a6a9a"), label: s.color("#7a8cb0"), polaris: s.color("#fff6d8"),
        milky: AS.pal(s, ["#0a0e1c", "#1a2238", "#3a4466", "#6a7498"]),
        sky: AS.pal(s, ["#01020a", "#040818", "#0a1428", "#14203a"]),
        ground: AS.pal(s, ["#020306", "#05070c"]),
        meteor: null,
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, p = s.props;
      const W = C * s.cw, H = R * s.ch;
      const rot = t * 0.012; // eine Umdrehung in ca. 9 Minuten
      const proj = (a, r) => [P.pole.x + Math.cos(a + rot) * r, P.pole.y + Math.sin(a + rot) * r];
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.1, t, alpha: 0.5 });
      // Milchstraße: breites Band aus Dunst, dreht sich mit
      if (p.milky !== false) {
        const ca = Math.cos(rot + 0.7), sa = Math.sin(rot + 0.7);
        const mw = AS.slowField(s, "milch", t, 0.5, (f) => {
          for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
            const px = (x + 0.5) * s.cw - P.pole.x, py = (y + 0.5) * s.ch - P.pole.y;
            const u = px * ca + py * sa, v = -px * sa + py * ca;
            const band = Math.exp(-Math.pow((v - H * 0.45) / (H * 0.13), 2));
            f[y * C + x] = band * (0.4 + 0.8 * P.n2.fbm(u * 0.006, v * 0.012, 4));
          }
        });
        for (let i = 0, N = C * R; i < N; i++) {
          const m = mw[i];
          if (m < 0.22 || AS.hash(i, 0, 5) > m) continue;
          s.chars[i] = m > 0.6 ? 58 : 46; s.fg[i] = AS.pick(P.milky, m); s.alpha[i] = Math.min(0.8, m * 0.8);
        }
      }
      for (const st of P.stars) {
        const [x, y] = proj(st.a, st.r);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const tw = 0.6 + 0.4 * Math.sin(t * st.sp + st.ph);
        s.put(x / s.cw, y / s.ch, st.b > 0.5 ? "+" : st.c, AS.pick(P.tints[st.tint], st.b), (0.25 + st.b * 0.75) * tw);
      }
      // Sternbilder
      for (const c of P.cons) {
        const xy = c.pts.map((q) => proj(q.a, q.r));
        if (p.lines !== false) for (const [a, b] of c.lines) {
          const [x0, y0] = xy[a], [x1, y1] = xy[b];
          const len = Math.hypot((x1 - x0) / s.cw, (y1 - y0) / s.ch);
          for (let k = 1; k < len; k++) {
            const q = k / len;
            if (k % 2) continue;
            s.put((x0 + (x1 - x0) * q) / s.cw, (y0 + (y1 - y0) * q) / s.ch, ".", P.line, 0.55);
          }
        }
        for (const [x, y] of xy) {
          s.put(x / s.cw, y / s.ch, "*", AS.pick(P.bright, 0.7 + 0.3 * Math.sin(t * 2 + x)), 1);
        }
        if (p.names !== false) {
          let mx = 0, my = -1e9;
          for (const [x, y] of xy) { mx += x; my = Math.max(my, y); }
          mx /= xy.length;
          s.text(mx / s.cw - c.name.length / 2, my / s.ch + 2, c.name, P.label, 0.7);
        }
      }
      s.put(P.pole.x / s.cw, P.pole.y / s.ch, "*", P.polaris, 1);
      // Sternschnuppe
      if (!P.meteor && P.rnd() < dt * 0.06) P.meteor = { x: P.rnd() * C, y: P.rnd() * R * 0.4, vx: 30 + P.rnd() * 30, vy: 12 + P.rnd() * 8, life: 1 };
      if (P.meteor) {
        const m = P.meteor; m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt * 1.2;
        for (let k = 0; k < 10; k++) s.put(m.x - m.vx * k * 0.012, m.y - m.vy * k * 0.012, k ? "-" : "*", P.polaris, m.life * (1 - k / 10));
        if (m.life <= 0) P.meteor = null;
      }
      // Horizont
      for (let x = 0; x < C; x++) for (let y = Math.max(0, P.hor[x] | 0); y < R; y++) s.put(x, y, "#", AS.pick(P.ground, (y - P.hor[x]) / R), 1);
    },
  });
})();
