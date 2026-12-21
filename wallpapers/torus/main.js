// Torus – ein rotierender 3D-Ring, schattiert nur mit Zeichen (Z-Buffer + Lambert-Licht).
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const RAMP = ".,-~:;=!*#$@";
  let S;

  AW.run({
    props: { fontSize: 12, color: "#ff8fd8", size: 0.8, spin: 1, backdrop: true, glow: 0.45 },
    init(s) {
      const p = s.props;
      const pal = AW.gradient([AW.shade(p.color, -0.85), AW.shade(p.color, -0.35), p.color, AW.shade(p.color, 0.8)], 32).map(s.color);
      const dim = s.color("#2a2f45");
      const rnd = AW.rng(5);
      const dots = [];
      for (let i = 0; i < s.cols * s.rows * 0.03; i++) dots.push([(rnd() * s.cols) | 0, (rnd() * s.rows) | 0, rnd() * 6.28]);
      S = { pal, dim, dots, z: new Float32Array(s.cols * s.rows) };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, W = C * s.cw, H = R * s.ch;
      s.clear();
      if (p.backdrop !== false)
        for (const d of S.dots) s.put(d[0], d[1], ".", S.dim, 0.25 + 0.2 * Math.sin(t * 0.8 + d[2]));
      const zb = S.z; zb.fill(0);
      const spin = +p.spin || 1;
      const A = t * 0.9 * spin, B = t * 0.45 * spin;
      const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
      const R1 = 1, R2 = 2, K2 = 6;
      const K1 = Math.min(W, H) * 0.5 * AW.clamp(+p.size || 0.8, 0.2, 1.4) * K2 / (R1 + R2) * 0.9;
      // Auflösung der Abtastung an die Rastergröße anpassen
      const ringPx = K1 * (R1 + R2) / K2;
      const dth = AW.clamp(s.ch / (K1 * R1 / K2) * 0.7, 0.01, 0.15);
      const dph = AW.clamp(Math.min(s.cw, s.ch) / ringPx * 0.7, 0.004, 0.08);
      for (let th = 0; th < 6.2832; th += dth) {
        const ct = Math.cos(th), stt = Math.sin(th);
        for (let ph = 0; ph < 6.2832; ph += dph) {
          const cp = Math.cos(ph), sp = Math.sin(ph);
          const cx = R2 + R1 * ct, cy = R1 * stt;
          const x = cx * (cB * cp + sA * sB * sp) - cy * cA * sB;
          const y = cx * (sB * cp - sA * cB * sp) + cy * cA * cB;
          const z = K2 + cA * cx * sp + cy * sA;
          const ooz = 1 / z;
          const col = ((W / 2 + K1 * ooz * x) / s.cw) | 0;
          const row = ((H / 2 - K1 * ooz * y) / s.ch) | 0;
          if (col < 0 || row < 0 || col >= C || row >= R) continue;
          const L = cp * ct * sB - cA * ct * sp - sA * stt + cB * (cA * stt - ct * sA * sp);
          const i = row * C + col;
          if (ooz > zb[i]) {
            zb[i] = ooz;
            const l = AW.clamp(L / 1.3, 0, 1);
            s.chars[i] = RAMP.codePointAt(Math.min(RAMP.length - 1, (l * RAMP.length) | 0));
            s.fg[i] = S.pal[Math.min(31, (l * 31.99) | 0)];
            s.alpha[i] = 0.25 + l * 0.75;
          }
        }
      }
    },
  });
})();
