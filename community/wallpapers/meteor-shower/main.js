/* A quiet night full of shooting stars above a dark ridge. */
(function () {
  "use strict";
  let stars, met, ridge, sky, hill, white, warm;
  AsciiLive.run({
    init(s) {
      const r = AsciiLive.rng(12), n = AsciiLive.noise(4); stars = Array.from({ length: Math.round(s.cols * s.rows / 38) }, () => [r() * s.cols | 0, r() * s.rows | 0, r() * 6, 0.4 + 0.6 * r() ** 2]); met = [];
      ridge = Array.from({ length: s.cols }, (_, x) => Math.round(s.rows * (0.90 - 0.22 * n.fbm(x * s.cw * 0.0032, 2, 4)))); sky = AsciiLive.gradient(["#0c1436", "#1a3070", "#4a58b0", "#c07a9a"], 24).map(s.color); hill = s.color("#0c1420"); white = s.color("#ffffff"); warm = s.color(s.props.color);
    },
    frame(s, t, dt) {
      s.clear(); const { cols, rows } = s; if (dt > 0.2) dt = 0.2;
      for (let y = 0; y < rows; y++) for (let x = y % 2; x < cols; x += 2) if (y < ridge[x]) s.put(x, y, y > rows * 0.55 ? "+" : ":", sky[Math.min(23, (y / rows * 26) | 0)], 0.9);
      for (const q of stars) if (q[1] < ridge[q[0]]) s.put(q[0], q[1], q[3] > 0.8 ? "*" : q[3] > 0.5 ? "+" : "·", white, q[3] * (0.65 + 0.35 * Math.sin(t * 1.4 + q[2])));
      if (Math.random() < dt * (+s.props.amount || 1.5)) { const a = 0.42 + Math.random() * 0.12, v = cols * (0.55 + Math.random() * 0.5); met.push({ x: cols * (Math.random() * 1.1 - 0.25), y: -2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * s.cw / s.ch, l: 0.8 + Math.random() * 0.9, n: 24 + Math.random() * 34 }); }
      for (let i = met.length - 1; i >= 0; i--) { const m = met[i]; m.l -= dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.l <= 0) { met.splice(i, 1); continue; } const h = Math.hypot(m.vx, m.vy), f = Math.min(1, m.l * 3); for (let k = 0; k < m.n; k++) { const x = m.x - m.vx / h * k, y = m.y - m.vy / h * k; if (x >= 0 && x < cols && y >= 0 && y < ridge[x | 0]) s.put(x, y, k < 2 ? "@" : k < 8 ? "=" : "-", k < 10 ? white : warm, f * (1 - (k / m.n) ** 1.6)); } }
      for (let x = 0; x < cols; x++) for (let y = ridge[x]; y < rows; y++) s.put(x, y, y === ridge[x] ? "^" : ":", y === ridge[x] ? sky[14] : hill, 0.9);
    },
  });
})();
