// Vulkan bei Nacht – Lava fließt die Hänge hinab, Funken fliegen, eine Aschewolke zieht davon.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.7, eruption: 1, ash: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(66);
      const cx = C / 2, top = Math.round(R * 0.38), base = Math.round(R * 0.86);
      const slope = (base - top) / (C * 0.32);
      const cone = new Float32Array(C);
      const n = AW.noise(3);
      for (let x = 0; x < C; x++) {
        const d = Math.abs(x - cx);
        cone[x] = d < 4 ? top + (d < 2 ? 1 : 0) : Math.min(base + 2, top + (d - 4) * slope * (0.9 + n(x * 0.1, 1) * 0.3));
      }
      // Lavaströme: Pfade vom Krater nach unten
      const flows = [];
      for (let k = 0; k < 5; k++) {
        let x = cx + (rnd() - 0.5) * 5, dir = rnd() < 0.5 ? -1 : 1;
        const path = [];
        for (let y = top + 1; y < base; y++) {
          x += dir * (slope > 0 ? 1 / slope : 1) * (0.6 + rnd() * 0.5) + (rnd() - 0.5) * 0.8;
          path.push([Math.round(x), y]);
        }
        flows.push({ path, ph: rnd() * 10 });
      }
      S = {
        rnd, n, cx, top, base, cone, flows,
        sky: AS.pal(s, ["#050207", "#140508", "#2e0a0a", "#4a120c"]),
        rock: AS.pal(s, ["#120a0a", "#2a1814", "#4a2a20"]),
        lava: AS.pal(s, ["#3a0500", "#a01800", "#ff5a00", "#ffb000", "#fff2a0"], 32),
        ash: AS.pal(s, ["#1a1414", "#3a2c2a", "#6a4a40", "#b0604a"]),
        stars: AS.makeStars(s, rnd, 0.006, R * 0.4), star: s.color("#e8d0c0"),
        sparks: [],
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.15, y1: R });
      AS.drawStars(s, P.stars, t, P.star, 0.6);

      // Aschewolke: steigt auf und treibt nach rechts, von unten rot angeleuchtet
      if ((+p.ash || 0) > 0) {
        for (let y = 0; y < P.top; y++) for (let x = 0; x < C; x++) {
          const h = (P.top - y) / P.top;                  // 0 am Krater, 1 oben
          const center = P.cx + h * h * C * 0.35;
          const width = 3 + h * C * 0.18;
          const d = Math.abs(x - center) / width;
          if (d > 1.3) continue;
          const v = n.fbm(x * 0.06 - t * 0.12, y * 0.12 + t * 0.25, 4) * (1.3 - d) * (+p.ash);
          if (v < 0.35) continue;
          const glow = Math.max(0, 1 - h * 2.5);
          s.put(x, y, v > 0.75 ? "@" : v > 0.6 ? "%" : v > 0.48 ? "o" : ".", AS.pick(P.ash, Math.min(1, 0.3 + glow * 0.7 + (v - 0.35))), Math.min(1, v));
        }
      }

      // Kegel
      AS.fillRidge(s, P.cone, { pal: P.rock, chars: ".:;=x%", light: (x, y, d) => 0.5 + (x < P.cx ? -0.15 : 0.1) + Math.max(0, 0.4 - Math.abs(x - P.cx) / C) });
      // Glut am Kraterrand
      for (let dx = -5; dx <= 5; dx++) s.put(P.cx + dx, P.top - 1 + (Math.abs(dx) > 3 ? 1 : 0), "^", AS.pick(P.lava, 0.6 + 0.3 * Math.sin(t * 4 + dx)), 0.9);

      // Lava fließt: Helligkeit wandert die Pfade hinab
      for (const f of P.flows) {
        f.path.forEach(([x, y], i) => {
          const v = 0.55 + 0.45 * Math.sin(i * 0.35 - t * 2.2 + f.ph) * (1 - i / f.path.length * 0.6);
          const fade = 1 - i / f.path.length * 0.7;
          s.put(x, y, v > 0.8 ? "#" : v > 0.5 ? "%" : "~", AS.pick(P.lava, v * fade), 0.6 + 0.4 * fade);
          if (v > 0.7) s.put(x + 1, y, "~", AS.pick(P.lava, 0.5 * fade), 0.5 * fade);
        });
      }
      // Lavasee am Fuß
      for (let y = P.base; y < R; y++) for (let x = 0; x < C; x++) {
        const v = n.fbm(x * 0.08 + t * 0.3, y * 0.4 - t * 0.2, 3);
        const near = 1 - Math.min(1, Math.abs(x - P.cx) / (C * 0.5));
        s.put(x, y, v > 0.6 ? "~" : v > 0.45 ? "-" : ".", AS.pick(P.lava, v * 0.6 + near * 0.35), 0.4 + v * 0.5);
      }

      // Funken / Lavabomben
      if (P.rnd() < dt * 25 * (+p.eruption || 0)) P.sparks.push({ x: P.cx + (P.rnd() - 0.5) * 4, y: P.top - 1, vx: (P.rnd() - 0.5) * 30, vy: -(12 + P.rnd() * 25), life: 2 + P.rnd() * 2 });
      P.sparks = P.sparks.filter((q) => {
        q.life -= dt; q.vy += 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        s.put(q.x, q.y, q.life > 1.5 ? "*" : q.life > 0.7 ? "+" : ".", AS.pick(P.lava, Math.min(1, 0.4 + q.life * 0.25)), Math.min(1, q.life));
        return q.life > 0 && q.y < R;
      });
    },
  });
})();
