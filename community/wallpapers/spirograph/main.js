/* An endless spirograph: every curve is drawn with one line, then fades while the next one starts. */
(function () {
  "use strict";
  const CHARS = " .:-=+*#%@"; let v, pal, c, q, W;
  const next = () => { const teeth = [[96, 36], [105, 40], [96, 52], [120, 35], [105, 63], [96, 60], [144, 55], [120, 74]][(Math.random() * 8) | 0], g = (a, b) => (b ? g(b, a % b) : a); q = { R: teeth[0], r: teeth[1], d: teeth[1] * (0.45 + 0.75 * Math.random()), a: 0, end: 2 * Math.PI * teeth[1] / g(teeth[0], teeth[1]), hue: (Math.random() * 4) | 0 }; q.k = 1 / (q.R - q.r + q.d); };

  AsciiLive.run({
    stillAt: 30,
    init(s) { W = s.cols; v = new Float32Array(W * s.rows); c = new Uint8Array(W * s.rows); pal = [["#0a2a3a", "#2ad4ff", "#ffffff"], ["#3a0a2a", "#ff4fa0", "#ffffff"], ["#3a2a08", "#ffc23a", "#ffffff"], ["#0c3a20", "#4af08a", "#ffffff"]].map((g) => AsciiLive.gradient(g, 24).map(s.color)); next(); },
    frame(s, t, dt) {
      const size = Math.min(s.cols * s.cw, s.rows * s.ch) * 0.46, n = Math.min(4000, Math.ceil(dt * 900 * (+s.props.pace || 1))), step = 0.0075, fade = Math.exp(-Math.min(dt, 0.2) / (+s.props.trail || 14));
      if (dt < 1) for (let i = 0; i < v.length; i++) v[i] *= fade;
      for (let i = 0; i < n; i++) {
        q.a += step; const k = (q.R - q.r) / q.r * q.a, x = ((q.R - q.r) * Math.cos(q.a) + q.d * Math.cos(k)) * q.k * size, y = ((q.R - q.r) * Math.sin(q.a) - q.d * Math.sin(k)) * q.k * size;
        const X = (s.cols / 2 + x / s.cw) | 0, Y = (s.rows / 2 + y / s.ch) | 0; if (X >= 0 && Y >= 0 && X < W && Y < s.rows) { const j = Y * W + X; v[j] = Math.min(1, v[j] + 0.22); c[j] = q.hue; }
        if (q.a >= q.end) next();
      }
      s.clear(); for (let i = 0; i < v.length; i++) if (v[i] > 0.05) { s.chars[i] = CHARS.charCodeAt(Math.min(9, (v[i] * 9.99) | 0)); s.fg[i] = pal[c[i]][Math.min(23, (v[i] * 24) | 0)]; s.alpha[i] = 1; }
    },
  });
})();
