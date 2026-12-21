// Gravitation – Sterne werden vom Mauszeiger angezogen und kreisen um ihn. Ein Klick lässt sie explodieren.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.6, count: 1400, strength: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(17);
      const W = C * s.cw, H = R * s.ch;
      const n = Math.round((+s.props.count || 1400) * (s.preview ? 0.35 : 1));
      const px = new Float32Array(n), py = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        // Start auf einer Scheibe um die Mitte, mit Bahngeschwindigkeit
        const a = rnd() * 6.283, r = Math.min(W, H) * (0.08 + 0.5 * Math.sqrt(rnd()));
        px[k] = W / 2 + Math.cos(a) * r; py[k] = H / 2 + Math.sin(a) * r;
        const v = Math.sqrt(4e7 * (+s.props.strength || 1) / r) * 0.9;
        vx[k] = -Math.sin(a) * v; vy[k] = Math.cos(a) * v;
      }
      S = {
        n, px, py, vx, vy, rnd, boom: 0,
        pal: AS.pal(s, ["#3a52b8", "#6a8cff", "#b4ccff", "#ffffff", "#ffe0a0", "#ff9a5a"], 32),
        core: AS.pal(s, ["#40200a", "#ff9a3a", "#fff0c8"]),
        bg: s.color("#2a3050"),
        stars: AS.makeStars(s, rnd, 0.004),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S;
      const W = C * s.cw, H = R * s.ch;
      const ptr = AS.pointer(s, t, dt, (t) => [0.5 + 0.22 * Math.cos(t * 0.15), 0.5 + 0.18 * Math.sin(t * 0.15)]);
      const G = 4e7 * (+s.props.strength || 1) * Math.min(W, H) / 1000;
      const soft = Math.pow(Math.min(W, H) * 0.03, 2);
      if (s.mouse.clicks.length) P.boom = 1;
      const boom = P.boom; P.boom = 0;
      s.clear();
      AS.drawStars(s, P.stars, t, P.bg, 0.6);
      const h = Math.min(dt, 0.05) / 2;
      for (let k = 0; k < P.n; k++) {
        let x = P.px[k], y = P.py[k], u = P.vx[k], v = P.vy[k];
        if (boom) {
          const dx = x - ptr.px, dy = y - ptr.py, d = Math.hypot(dx, dy) + 1;
          const kick = 2600 * (0.5 + P.rnd()) * Math.min(1, 300 / d);
          u += dx / d * kick; v += dy / d * kick;
        }
        for (let step = 0; step < 2; step++) {
          const dx = ptr.px - x, dy = ptr.py - y, d2 = dx * dx + dy * dy + soft, d = Math.sqrt(d2);
          const a = G / d2;
          u += dx / d * a * h; v += dy / d * a * h;
          u *= 1 - 0.04 * h; v *= 1 - 0.04 * h; // leichte Reibung hält die Scheibe zusammen
          x += u * h; y += v * h;
        }
        // Wer weit wegfliegt, kommt am Rand zurück
        if (x < -W * 0.5 || x > W * 1.5 || y < -H * 0.5 || y > H * 1.5) {
          const a = P.rnd() * 6.283, r = Math.min(W, H) * (0.3 + P.rnd() * 0.3);
          x = ptr.px + Math.cos(a) * r; y = ptr.py + Math.sin(a) * r;
          const vv = Math.sqrt(G / r); u = -Math.sin(a) * vv; v = Math.cos(a) * vv;
        }
        P.px[k] = x; P.py[k] = y; P.vx[k] = u; P.vy[k] = v;
        const sp = Math.hypot(u, v);
        const l = AW.clamp(sp / 800, 0, 1);
        const cx = x / s.cw, cy = y / s.ch;
        s.put(cx, cy, l > 0.75 ? "*" : l > 0.45 ? "+" : l > 0.2 ? "." : "'", AS.pick(P.pal, l), 0.65 + l * 0.35);
        // kurzer Schweif entgegen der Bewegung
        if (l > 0.35) s.put(cx - u / sp * 1.2, cy - v / sp * 0.6, ".", AS.pick(P.pal, l * 0.6), 0.35);
      }
      // Kern am Zeiger
      const cx = ptr.px / s.cw, cy = ptr.py / s.ch;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.hypot(dx / 2, dy) / 2.2;
        if (d < 1) s.put(cx + dx, cy + dy, d < 0.35 ? "@" : d < 0.7 ? "o" : ".", AS.pick(P.core, 1 - d), 1 - d * 0.6);
      }
    },
  });
})();
