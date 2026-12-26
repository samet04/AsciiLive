/* Pong that plays itself. The score is the time: left hours, right minutes. */
(function () {
  "use strict";
  const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
  let ball, pad, ink, dim, trail, H = -1, M = -1;
  const serve = (s, dir) => { ball = { x: s.cols / 2, y: s.rows * (0.3 + 0.4 * Math.random()), vx: dir * s.cols * 0.30, vy: (Math.random() - 0.5) * s.rows * 0.7 }; };

  AsciiLive.run({
    stillAt: 0.1,
    init(s) {
      ink = s.color(s.props.color); dim = s.color(AsciiLive.shade(s.props.color, -0.62)); trail = [];
      pad = { l: s.rows / 2, r: s.rows / 2, h: Math.max(4, Math.round(s.rows * 0.16)) }; serve(s, 1);
    },
    frame(s, t, dt) {
      if (dt > 1) dt = 0.03;
      s.clear(); const { cols, rows } = s, now = new Date(), h = now.getHours(), m = now.getMinutes();
      if (H < 0) { H = h; M = m; }
      const missL = m !== M && h === H, missR = h !== H; // whoever has to give a point lets the ball through
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.y < 1) { ball.y = 1; ball.vy = Math.abs(ball.vy); } if (ball.y > rows - 2) { ball.y = rows - 2; ball.vy = -Math.abs(ball.vy); }
      const go = (k, want, on) => { const v = rows * 0.62 * dt, d = Math.max(-v, Math.min(v, want - pad[k])); if (on) pad[k] = Math.max(pad.h / 2, Math.min(rows - pad.h / 2, pad[k] + d)); };
      const drift = Math.sin(t * 1.7) * pad.h * 0.32;
      go("l", missL && ball.vx < 0 && ball.x < cols * 0.4 ? rows - ball.y : ball.y + drift, ball.vx < 0); go("r", missR && ball.vx > 0 && ball.x > cols * 0.6 ? rows - ball.y : ball.y - drift, ball.vx > 0);
      const hit = (k) => Math.abs(ball.y - pad[k]) <= pad.h / 2 + 0.6;
      if (ball.vx < 0 && ball.x < 5 && hit("l")) { ball.x = 5; ball.vx = -ball.vx; ball.vy += (ball.y - pad.l) * 2.2; } if (ball.vx > 0 && ball.x > cols - 6 && hit("r")) { ball.x = cols - 6; ball.vx = -ball.vx; ball.vy += (ball.y - pad.r) * 2.2; }
      ball.vy = Math.max(-rows * 0.8, Math.min(rows * 0.8, ball.vy));
      if (ball.x < -2 || ball.x > cols + 2) { H = h; M = m; serve(s, ball.x < 0 ? 1 : -1); trail.length = 0; }

      for (let y = 0; y < rows; y += 2) s.put(cols / 2, y, "|", dim, 0.9);
      const k = Math.max(1, Math.round(rows / 34)), number = (n, x) => [n / 10 | 0, n % 10].forEach((d, i) => { for (let y = 0; y < 5; y++) for (let c = 0; c < 3; c++) if (DIGITS[d][y * 3 + c] === "1") for (let a = 0; a < k; a++) for (let b = 0; b < k * 2; b++) s.put(x + (i * 4 + c) * k * 2 + b, 3 + y * k + a, "#", dim, 1); });
      number(H, Math.round(cols / 2 - 19 * k)); number(M, Math.round(cols / 2 + 5 * k));
      for (let y = -pad.h / 2; y < pad.h / 2; y++) for (let x = 0; x < 2; x++) { s.put(2 + x, pad.l + y, "█", ink, 1); s.put(cols - 4 + x, pad.r + y, "█", ink, 1); }
      trail.unshift([ball.x, ball.y]); trail.length = Math.min(trail.length, 14); trail.forEach((p, i) => s.put(p[0], p[1], i ? "·" : "●", ink, 1 - i / 15)); s.put(ball.x, ball.y, "█", ink, 1); s.put(ball.x + 1, ball.y, "█", ink, 1);
    },
  });
})();
