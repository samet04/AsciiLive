// Neon-Sanduhr – statt Sand rinnt eine Galaxie durch das Glas. Die Maus neigt sie und weckt die Sterne, ein Klick dreht sie um.
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, hypot, atan2, min, max, PI, abs, sqrt, exp, floor } = Math, { lerp, mix, sm } = window.AsciiNeon;
  const TONES = { ozean: ["#3c82ff", "#03060f", [0.08, 0.24, 1.0], [0.52, 0.94, 1.0], [1.0, 0.42, 0.80]], feuer: ["#ff8232", "#0c0603", [1.0, 0.22, 0.06], [1.0, 0.84, 0.40], [0.40, 0.66, 1.0]], violett: ["#a050ff", "#070312", [0.44, 0.12, 1.0], [0.96, 0.66, 1.0], [0.26, 0.96, 0.90]], smaragd: ["#28d28c", "#030a07", [0.0, 0.56, 0.34], [0.66, 1.0, 0.68], [1.0, 0.78, 0.26]] };
  const prof = (q) => { const a = abs(q); return 0.050 + 0.95 * max(0, sin(min(1, max(0, (a - 0.035) / 0.965)) ** 0.80 * PI * 0.66)) ** 0.72; }, RUN = 48;
  let N, S, TABLE = 925;
  AW.run({
    colorMode: "rgb", props: { fontSize: 16, glow: 0.6, speed: 1, color: "ozean", size: 1, code: true },
    init(s) {
      N = AsciiNeon(s, TONES, { seed: 27, step: 6.8, freeMax: 7000, codeAlpha: 0.6, backMax: 400 }); if (!N.ok) return; const { R, W, dark, light, hot } = N, r = R.rnd; R.mirror = TABLE = N.tall ? 815 : 925;
      // Sterne im Glas: Höhe q (0 Hals, 1 Boden), Abstand zur Achse, Winkel, Farbe nach Spiralarm
      const grains = Array.from({ length: 1900 }, () => { let q, d; do { q = 0.03 + r() * 0.95; } while (r() > prof(q) ** 2); d = sqrt(r()); const ph = r() * 2 * PI, arm = 0.5 + 0.5 * sin(ph * 2 + q * 11 + d * 3), b = r() ** 2.2; return { q, d, ph, b, c: mix(mix(dark, hot, arm * 0.95), b > 0.55 ? [1, 1, 1] : light, b * 0.9 + 0.15 * (1 - arm)), ch: b > 0.72 ? "*" : b > 0.45 ? "+" : ".:.·".replace("·", ":")[(r() * 4) | 0], s: 8 + b * 8 }; });
      S = { g: grains, a: 1, th: 0, goalTh: 0, lean: 0, flow: [], dust: Array.from({ length: 90 }, () => [r() * W, r() * 900, r(), r() * 7]), fl: 0 }; N.stars(110, 860, (x, y) => hypot(x - W / 2, y - 480) < 330);
      for (let x = 0; x < W; x += 11) R.still(x, TABLE, 12, 0, "-", ...mix(dark, light, 0.3), 0.34 * (1 - abs(x / W - 0.5) * 1.4), 0, 0);
    },
    frame(s, t, dt) {
      if (!N.ok || !N.begin(t, dt)) return; dt = N.dt; const { R, W, dark, light, hot, goal: g } = N, r = R.rnd, k = N.k * (N.tall ? 1.02 : 1.0), H = 352 * k, B = 212 * k, cx = W / 2, cy = TABLE - H - 46 * k, WHITE = [1, 1, 1];
      for (const c of N.clicks) { if (N.user && S.goalTh - S.th < 1.2) { S.goalTh += PI; S.fl = 1; N.ring(cx, cy, 430 * k, light, 1.5, "~"); } N.sparks(c[0], c[1], 18, 190, hot, 1.3, { ch: "*+." }); } S.fl = max(0, S.fl - dt * 0.9);
      const rest = S.goalTh - S.th; S.th += rest > 0.002 ? min(rest, dt * (0.35 + 3.4 * sin(min(1, max(0.03, rest / PI)) * PI) ** 0.8)) : rest; const turning = min(1, rest * 3); S.lean += ((N.user ? AW.clamp((g[0] - cx) / (W * 0.5), -1, 1) * 0.07 : 0.02 * sin(t * 0.5)) * (1 - turning) - S.lean) * min(1, dt * 2.4);
      const th = S.th + S.lean, ca = cos(th), sa = sin(th), lift = abs(sin(S.th)) * 26 * k, P = (x, y) => [cx + x * ca - y * sa, cy - lift + x * sa + y * ca], up = cos(S.th); // Kammer A liegt bei y < 0
      // Die obere Kammer leert sich, danach dreht sich die Uhr von selbst
      const top = up > 0 ? S.a : 1 - S.a, run = abs(up) > 0.8 && top > 0.002; if (run) S.a = AW.clamp(S.a - (up > 0 ? 1 : -1) * dt / RUN, 0, 1); else if (top <= 0.002 && rest < 0.01) { S.goalTh += PI; S.fl = 0.6; }
      // Rahmen: zwei Scheiben und drei Säulen
      const pl = mix(dark, light, 0.22), col = mix(dark, light, 0.34); for (const sd of [-1, 1]) { const y = sd * (H + 21 * k); R.cap(P(-B * 1.02, y), P(B * 1.02, y), 19 * k, 19 * k, pl, { k: 1, z: 0.38, len: B * 2.04 }); R.cap(P(-B * 1.12, y + sd * 22 * k), P(B * 1.12, y + sd * 22 * k), 11 * k, 11 * k, mix(pl, light, 0.3), { k: 1, z: 0.37, len: B * 2.24 }); } for (const [x, z] of [[-1.07, 0.40], [1.07, 0.40]]) { R.cap(P(x * B, -H), P(x * B, H), 9 * k, 9 * k, col, { k: 1, z, len: H * 2 }); for (const y of [-0.5, 0, 0.5]) { const p = P(x * B, y * H); R.cap([p[0] - 0.3, p[1]], [p[0] + 0.3, p[1]], 15 * k, 15 * k, mix(hot, dark, 0.2), { k: 1, z: z - 0.01, len: 1 }); } }
      // Glas
      const n = floor(H / 2.9); for (const sd of [-1, 1]) for (let i = 0; i <= n; i++) { const q = i / n * 2 - 1, x = sd * prof(q) * B, skip = i % 2 && abs(x) > B * 0.55 && abs(x) < B * 0.97, q2 = min(1, q + 0.01), p = P(x, q * H), p2 = P(sd * prof(q2) * B, q2 * H), side = sd < 0 ? 1 : 0.6, near = N.user ? exp(-((hypot(p[0] - g[0], p[1] - g[1]) / (120 * k)) ** 2)) : 0; R.free(p[0], p[1], 12, atan2(p2[1] - p[1], p2[0] - p[0]), "=", ...mix(light, WHITE, 0.15 + near * 0.6), (skip ? 0 : 0.72 + 0.5 * near + 0.5 * S.fl) * side); if (sd < 0 && abs(abs(q) - 0.62) < 0.20) { const h = P(x * 0.84, q * H); R.free(h[0], h[1], 14, atan2(p2[1] - p[1], p2[0] - p[0]), "=", 1, 1, 1, 0.42 * sin((abs(q) - 0.42) / 0.4 * PI)); } }
      // Sterne: oben am Hals gesammelt mit Trichter, unten als Haufen; beim Drehen gleitet das eine ins andere
      const gA = sm(0.5 + up * 0.75), vol = (f) => f ** 0.62 * 0.90; for (const ch of [-1, 1]) { const f = ch < 0 ? S.a : 1 - S.a, w = ch < 0 ? gA : 1 - gA, hi = vol(f), lo = 1 - f ** 0.72 * 0.80; for (let i = 0; i < S.g.length; i++) { const e = S.g[i], ang = e.ph + t * (0.16 + 0.12 * (1 - e.d)) * (ch < 0 ? 1 : -1), xn = cos(ang) * e.d, z = sin(ang), m1 = sm((hi - 0.11 * (1 - abs(xn)) * (f < 0.98 ? 1 : 0) - e.q) / 0.035 + 0.5), m2 = sm((e.q - lo - 0.17 * (abs(xn) - 0.35)) / 0.035 + 0.5), a = m1 * w + m2 * (1 - w); if (a < 0.03) continue; const p = P(xn * prof(e.q) * B * 0.95, ch * e.q * H), near = N.user ? exp(-((hypot(p[0] - g[0], p[1] - g[1]) / (90 * k)) ** 2)) : 0, tw = 0.72 + 0.28 * sin(t * 2.2 + e.ph * 9); R.free(p[0], p[1], e.s * (1 + near * 0.5), 0, e.ch, ...mix(e.c, WHITE, near * 0.6), a * tw * (0.34 + 0.30 * (z + 1) * 0.5 + e.b * 0.75 + near * 0.9 + S.fl * 0.3)); } const c = P(0, ch * H * (w > 0.5 ? hi * 0.55 : 0.5 + lo * 0.5)); R.back(c[0], c[1], B * 2.6 * sqrt(f + 0.02), 0, R.soft, ...mix(dark, hot, 0.35), 0.55 * sqrt(f)); }
      // Strahl durch den Hals, immer nach unten auf dem Bildschirm
      if (run) { const f = 1 - top, end = H * (1 - f ** 0.72 * 0.80 - 0.05), nS = 56; for (let i = 0; i < nS; i++) { const u = (i / nS + t * 1.15) % 1, y = u * u * 0.85 * end + u * 0.15 * end, x = sin(i * 12.9) * (1.6 + u * 4.5) * k, p = [cx + x, cy - lift + y]; R.free(p[0], p[1], 12 - u * 2, PI / 2, i % 3 ? ":" : "*", ...mix(i % 4 ? light : hot, WHITE, 0.35), 0.95); } const b = [cx, cy - lift + end]; R.free(b[0], b[1], 120 * k, 0, R.soft, ...light, 0.7); R.free(cx, cy - lift, 90 * k, 0, R.soft, ...light, 0.8); if (r() < dt * 26) N.sparks(b[0], b[1], 1, 95, r() < 0.5 ? hot : light, 0.7, { a: -PI / 2, spread: 2.2, g: 190, size: 9, ch: "*.:" }); }
      for (const p of S.dust) { p[0] += sin(t * 0.3 + p[3]) * 7 * dt; p[1] -= (3 + p[2] * 10) * dt; if (p[1] < -5) { p[1] = 905; p[0] = r() * W; } R.free(p[0], p[1], 7 + p[2] * 7, 0, p[2] > 0.72 ? "+" : ".", ...mix(light, hot, p[2]), (0.14 + 0.34 * p[2]) * (0.6 + 0.4 * sin(t * 1.3 + p[3]))); }
      N.end([[cx, cy - H * 0.45, 300 * k, 0.6], [cx, cy + H * 0.5, 300 * k, 0.6], [g[0], g[1], 120, N.user ? 0.5 : 0]]);
    },
  });
})();
