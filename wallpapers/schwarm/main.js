// Glühwürmchen-Schwarm – folgt dem Mauszeiger, ein Klick lässt ihn auseinanderstieben.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.6, count: 260, color: "#ffe36a", trails: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(5);
      const W = C * s.cw, H = R * s.ch;
      const flies = [];
      const n = Math.round((+s.props.count || 260) * (s.preview ? 0.5 : 1));
      for (let k = 0; k < n; k++) flies.push({ x: rnd() * W, y: rnd() * H * 0.8, vx: 0, vy: 0, ph: rnd() * 6.28, sp: 0.6 + rnd() * 1.6, orb: 0.4 + rnd() * 0.9, dir: rnd() < 0.5 ? -1 : 1, hist: [] });
      const col = s.props.color || "#ffe36a";
      // Gräser und Baumsilhouetten am unteren Rand
      const grass = new Float32Array(C);
      const n1 = AW.noise(12);
      for (let x = 0; x < C; x++) grass[x] = R - 2 - n1.fbm(x * 0.05, 3, 3) * R * 0.12;
      S = {
        rnd, flies, grass, n: n1,
        light: AS.pal(s, [AW.shade(col, -0.75), AW.shade(col, -0.3), col, "#fffbe0"]),
        trail: AS.pal(s, [AW.shade(col, -0.85), AW.shade(col, -0.55)]),
        sky: AS.pal(s, ["#03040c", "#06101c", "#0a1a24"]),
        grassCol: AS.pal(s, ["#02070a", "#0a1e14", "#163a22"]),
        star: s.color("#7d8aa0"),
        stars: AS.makeStars(s, rnd, 0.006, R * 0.6),
        scatter: 0,
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd;
      const W = C * s.cw, H = R * s.ch;
      const ptr = AS.pointer(s, t, dt, (t) => [0.5 + 0.35 * Math.sin(t * 0.17) + 0.06 * Math.sin(t * 0.9), 0.42 + 0.2 * Math.sin(t * 0.23 + 1) + 0.05 * Math.cos(t * 1.1)]);
      if (s.mouse.clicks.length) P.scatter = 1;
      P.scatter = Math.max(0, P.scatter - dt * 0.7);

      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.12, t, alpha: 0.7 });
      AS.drawStars(s, P.stars, t, P.star, 0.8);

      // Schwarm: jedes Glühwürmchen umkreist den Zeiger auf seiner eigenen Bahn
      const unit = Math.min(W, H);
      for (const f of P.flies) {
        const ang = t * f.sp * 0.6 * f.dir + f.ph;
        const rad = unit * (0.05 + f.orb * 0.12) * (1 + 0.25 * Math.sin(t * 0.7 + f.ph * 3));
        const tx = ptr.px + Math.cos(ang) * rad, ty = ptr.py + Math.sin(ang) * rad * 0.7;
        let ax = (tx - f.x) * 1.6, ay = (ty - f.y) * 1.6;
        if (P.scatter > 0) {
          const dx = f.x - ptr.px, dy = f.y - ptr.py, d = Math.hypot(dx, dy) + 20;
          ax += dx / d * 2600 * P.scatter; ay += dy / d * 2600 * P.scatter;
        }
        ax += (rnd() - 0.5) * 900; ay += (rnd() - 0.5) * 900;
        f.vx = (f.vx + ax * dt) * Math.pow(0.12, dt);
        f.vy = (f.vy + ay * dt) * Math.pow(0.12, dt);
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (s.props.trails !== false) { f.hist.unshift(f.x, f.y); if (f.hist.length > 16) f.hist.length = 16; }
      }
      // Spuren zuerst, dann Lichter
      if (s.props.trails !== false) for (const f of P.flies) {
        for (let k = 2; k < f.hist.length; k += 2) s.put(f.hist[k] / s.cw, f.hist[k + 1] / s.ch, ".", AS.pick(P.trail, 1 - k / 16), 0.5 * (1 - k / 16));
      }
      for (const f of P.flies) {
        const g = 0.45 + 0.55 * Math.max(0, Math.sin(t * f.sp * 2.2 + f.ph * 5));
        const cx = f.x / s.cw, cy = f.y / s.ch;
        s.put(cx, cy, g > 0.85 ? "*" : g > 0.6 ? "+" : "o", AS.pick(P.light, g), 0.55 + 0.45 * g);
        if (g > 0.8) { if (s.get(cx - 1, cy) === 32) s.put(cx - 1, cy, "-", AS.pick(P.light, 0.3), 0.35); if (s.get(cx + 1, cy) === 32) s.put(cx + 1, cy, "-", AS.pick(P.light, 0.3), 0.35); }
      }

      // Gras im Vordergrund, wiegt sich leicht
      for (let x = 0; x < C; x++) {
        const top = P.grass[x] | 0;
        for (let y = Math.max(0, top); y < R; y++) {
          const sway = Math.sin(t * 1.3 + x * 0.25) * 0.6;
          const ch = y === top ? (sway > 0.2 ? "/" : sway < -0.2 ? "\\" : "|") : AS.hash(x, y, 1) < 0.5 ? "|" : "'";
          s.put(x, y, ch, AS.pick(P.grassCol, (y - top) / (R - top + 1) * 0.6 + 0.4), 0.9);
        }
      }
    },
  });
})();
