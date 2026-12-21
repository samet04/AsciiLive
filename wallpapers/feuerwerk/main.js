// Feuerwerk – Klick schießt eine Rakete zur Mausposition. Ohne Maus gibt es Feuerwerk von allein.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const COLORS = [["#ff4a5a", "#ffd0d4"], ["#4ac8ff", "#e0f6ff"], ["#ffd24a", "#fff6d0"], ["#7aff6a", "#e6ffe0"], ["#c86aff", "#f2e0ff"], ["#ff9a3a", "#ffe6c8"], ["#ffffff", "#ffffff"]];

  AW.run({
    props: { fontSize: 11, glow: 0.7, auto: 1, skyline: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(1);
      // Skyline
      const roof = new Int16Array(C).fill(R);
      const win = [];
      if (s.props.skyline !== false) {
        let x = 0;
        while (x < C) {
          const w = 4 + (rnd() * 10) | 0, h = R * (0.06 + rnd() * rnd() * 0.22);
          for (let k = 0; k < w && x + k < C; k++) roof[x + k] = Math.min(roof[x + k], (R - h) | 0);
          for (let yy = (R - h + 1) | 0; yy < R; yy += 2) for (let k = 1; k < w - 1; k += 2) if (rnd() < 0.35) win.push([x + k, yy, rnd()]);
          x += w + ((rnd() * 2) | 0);
        }
      }
      S = {
        rnd, roof, win, rockets: [], parts: [], auto: 0.5, flash: 0,
        pals: COLORS.map((c) => AS.pal(s, ["#200808", AW.shade(c[0], -0.4), c[0], c[1]], 16)),
        sky: AS.pal(s, ["#020308", "#060a18", "#0c1226"]),
        bld: s.color("#0a0c12"), bldLit: s.color("#1c2236"),
        winCol: AS.pal(s, ["#3a2a10", "#ffcf6a"]),
        trail: s.color("#ffcf8a"), smoke: s.color("#3a3a48"),
        stars: AS.makeStars(s, rnd, 0.004, R * 0.6), star: s.color("#8090b0"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd, ar = s.ch / s.cw;
      const launch = (tx, ty) => {
        const x0 = AW.clamp(tx + (rnd() - 0.5) * C * 0.15, 2, C - 3);
        P.rockets.push({ x: x0, y: R - 1, tx, ty: Math.max(2, ty), v: 0, pal: (rnd() * P.pals.length) | 0, type: (rnd() * 4) | 0 });
      };
      for (const c of s.mouse.clicks) launch(c.x, c.y);
      P.auto -= dt * (+s.props.auto || 0) * (s.mouse.active ? 0.35 : 1);
      if (P.auto <= 0 && (+s.props.auto || 0) > 0) { launch(C * (0.1 + rnd() * 0.8), R * (0.12 + rnd() * 0.35)); P.auto = 0.6 + rnd() * 1.6; }

      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.08, t, alpha: 0.6 });
      AS.drawStars(s, P.stars, t, P.star, 0.7);

      // Raketen steigen, explodieren am Ziel
      P.rockets = P.rockets.filter((r) => {
        const dx = (r.tx - r.x) * s.cw, dy = (r.ty - r.y) * s.ch, d = Math.hypot(dx, dy);
        const sp = (R * s.ch) * 1.1 * dt;
        if (d < sp + s.ch) { explode(r); return false; }
        r.x += dx / d * sp / s.cw; r.y += dy / d * sp / s.ch;
        P.parts.push({ x: r.x + (rnd() - 0.5) * 0.4, y: r.y + 1, vx: 0, vy: 2, life: 0.5, max: 0.5, pal: -1 });
        s.put(r.x, r.y, "|", P.trail, 1);
        return true;
      });
      function explode(r) {
        P.flash = Math.min(1, P.flash + 0.6);
        const n = r.type === 1 ? 80 : 140, sp = (42 + rnd() * 26) * Math.max(0.6, C / 180);
        for (let k = 0; k < n; k++) {
          const a = rnd() * 6.283;
          const v = r.type === 1 ? sp : sp * Math.sqrt(rnd());
          const life = r.type === 2 ? 2.6 + rnd() : 1.4 + rnd() * 0.8;
          P.parts.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v / ar, life, max: life, pal: r.type === 2 ? 2 : r.pal, crackle: r.type === 3, willow: r.type === 2 });
        }
      }
      // Funken
      P.parts = P.parts.filter((q) => {
        q.life -= dt;
        if (q.life <= 0) return false;
        const drag = q.willow ? 1.6 : 2.2;
        q.vx *= Math.exp(-drag * dt); q.vy *= Math.exp(-drag * dt);
        q.vy += (q.willow ? 3.2 : 4.5) * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        const f = q.life / q.max;
        if (q.pal < 0) { s.put(q.x, q.y, ".", P.smoke, f * 0.8); return true; }
        if (q.crackle && f < 0.45 && rnd() < 0.5) return true; // knistern
        const ch = f > 0.75 ? "*" : f > 0.45 ? "+" : q.willow ? "'" : ".";
        s.put(q.x, q.y, ch, AS.pick(P.pals[q.pal], f), Math.min(1, f * 1.4));
        if (q.willow && f < 0.6) s.put(q.x, q.y - 1, ".", AS.pick(P.pals[q.pal], f * 0.6), f * 0.5);
        return true;
      });
      P.flash = Math.max(0, P.flash - dt * 2.5);
      // Stadt, vom Feuerwerk angeleuchtet
      for (let x = 0; x < C; x++) for (let y = P.roof[x]; y < R; y++) s.put(x, y, y === P.roof[x] ? "_" : "#", P.flash > 0.2 ? P.bldLit : P.bld, 1);
      for (const w of P.win) if (Math.sin(t * 0.05 + w[2] * 40) > -0.3) s.put(w[0], w[1], "o", AS.pick(P.winCol, 0.4 + w[2] * 0.6), 0.85);
    },
  });
})();
