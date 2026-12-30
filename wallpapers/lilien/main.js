// Nachtlilien – drei Lilien an einem geschwungenen Stängel. Sie wenden sich der Maus zu und öffnen sich in ihrer Nähe. Klick: Blütenstaub fliegt auf.
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, hypot, atan2, min, max, PI, abs, exp, sqrt, pow, floor } = Math, { lerp, mix, sm } = window.AsciiNeon;
  // Kennfarbe, Grund, Blatt außen, Rand und Licht, Kehle; danach Staubbeutel und Stängel
  const TONES = {
    mond: ["#7d8cff", "#03040d", [0.30, 0.34, 1.0], [0.86, 0.93, 1.0], [0.78, 1.0, 0.62], [1.0, 0.62, 0.18], [0.10, 0.62, 0.46]],
    feuer: ["#ff6a1e", "#0a0403", [1.0, 0.22, 0.02], [1.0, 0.80, 0.42], [1.0, 0.92, 0.36], [0.62, 0.12, 0.10], [0.24, 0.60, 0.16]],
    rosa: ["#ff4f9a", "#0a0308", [1.0, 0.12, 0.46], [1.0, 0.80, 0.90], [0.86, 1.0, 0.60], [1.0, 0.52, 0.14], [0.16, 0.62, 0.34]],
    gold: ["#ffc13c", "#080602", [1.0, 0.56, 0.04], [1.0, 0.94, 0.66], [0.80, 1.0, 0.40], [0.80, 0.26, 0.08], [0.20, 0.58, 0.26]],
  };
  let N, C, S;
  const bez = (P, u) => { const v = 1 - u; return [0, 1, 2].map((i) => v * v * v * P[0][i] + 3 * v * v * u * P[1][i] + 3 * v * u * u * P[2][i] + u * u * u * P[3][i]); };
  const norm = (a) => { const l = hypot(...a) || 1; return a.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  /** Eine Lilie: sechs Blätter, deren Mittellinie sich beim Öffnen nach hinten rollt */
  function lily(f, t) {
    const { light, dark, hot } = N, T = N.T, A = f.A, B = norm(cross(A, [0.13, 1, 0.21])), D = cross(A, B), o = f.o, L = f.L, n = 26, H = f.H, Q = f.Q, TH = f.TH;
    for (let e = 0; e < 2; e++) { let h = 0, q = 0.035; for (let i = 0; i <= n; i++) { const u = i / n, bud = 0.52 - 1.12 * u, open = 0.24 + 0.62 * u + (1.05 + e * 0.35) * pow(u, 2.6), a = lerp(bud, open, o) + 0.05 * sin(t * 0.9 + f.ph + e * 2) * u; H[e][i] = h; Q[e][i] = q; TH[e][i] = a; h += cos(a) / n; q += sin(a) / n; }
      const U = f.U[e]; for (let m = 0; m < f.nu; m++) { const u = m / (f.nu - 1), g = u * n, i = min(n - 1, floor(g)), k = g - i, a = lerp(TH[e][i], TH[e][i + 1], k); U[m * 5] = lerp(H[e][i], H[e][i + 1], k); U[m * 5 + 1] = lerp(Q[e][i], Q[e][i + 1], k); U[m * 5 + 2] = sin(a); U[m * 5 + 3] = -cos(a); U[m * 5 + 4] = pow(max(0, sin(PI * min(1, 0.10 + 0.90 * pow(u, 0.86)))), 0.72) * (1 - 0.15 * u); } }
    for (let j = 0; j < 6; j++) {
      const e = j & 1, fi = j * PI / 3 + f.tw, cf = cos(fi), sf = sin(fi), wd = (e ? 0.235 : 0.325) * lerp(0.50, 1, o), U = f.U[e], px = B[0] * cf + D[0] * sf, py = B[1] * cf + D[1] * sf, pz = B[2] * cf + D[2] * sf, tx = -B[0] * sf + D[0] * cf, ty = -B[1] * sf + D[1] * cf, tz = -B[2] * sf + D[2] * cf, ph = j * 1.7 + f.ph;
      C.sheet(f.nu, f.nv, (u, v, P) => {
        const i = Math.round(u * (f.nu - 1)) * 5, h = U[i], q = U[i + 1], m = U[i + 2], l = U[i + 3], w = U[i + 4] * wd, av = abs(v);
        const cup = v * v * w * (0.75 - 0.55 * u) * (1.15 - o * 0.55) + (av > 0.4 ? (av - 0.4) * 0.055 * sin(u * 17 + ph + v * 2) * u * o : 0) - (av < 0.18 ? 0.012 : 0), x = v * w;
        const ha = (h + cup * m) * L, qa = (q + cup * l) * L; P[0] = f.p[0] + A[0] * ha + px * qa + tx * x * L; P[1] = f.p[1] + A[1] * ha + py * qa + ty * x * L; P[2] = f.p[2] + A[2] * ha + pz * qa + tz * x * L;
      }, (u, v, lit, side, O) => {
        const av = abs(v), edge = av > 0.86 || u > 0.965, rib = av < 0.10, th = exp(-u * 5.2), vein = 0.5 + 0.5 * cos(v * 13 + u * 1.5), sp = !edge && !rib && u > 0.16 && u < 0.62 && sin(u * 47 + j) * sin(v * 9 + j * 2 + floor(u * 15) * 2.1) > 0.62, wave = 0.5 + 0.5 * sin(u * 7 - t * 1.5 + f.ph);
        let b = edge ? 0.62 + 0.38 * lit : (0.21 + 0.62 * lit * lit + 0.14 * vein) * (side > 0 ? 1 : 0.7) + 0.10 * wave * wave; b += f.hot * 0.35 * wave; const k = edge ? 0.62 + 0.38 * lit : rib ? 0.60 : min(0.75, lit * lit * 0.60 + 0.16 * vein * (1 - u * 0.5)), k2 = th > 0.12 ? min(1, th * 1.4) : 0; for (let i = 0; i < 3; i++) { const c = dark[i] + (light[i] - dark[i]) * k; O[i] = sp ? T[5][i] : c + (hot[i] - c) * k2; } O[3] = sp ? 0.8 : b + th * 0.42 + (rib ? 0.18 * (1 - u) : 0); O[4] = sp ? "o" : edge ? (u > 0.9 ? "+" : "=") : rib ? "=" : lit > 0.70 ? "#" : lit > 0.4 ? (vein > 0.6 ? "=" : "%") : vein > 0.55 ? "=" : "+";
      }, 0.050 * L);
    }
    // Staubfäden und Stempel, erst sichtbar, wenn sie offen ist
    const vis = sm((o - 0.25) / 0.4); if (vis > 0.02) for (let j = 0; j < 7; j++) { const mid = j === 6, a = j * PI / 3 + f.tw + 0.5, sp = mid ? 0.05 : 0.24 + 0.05 * sin(j * 5), len = (mid ? 0.92 : 0.74) * L, wob = 0.03 * sin(t * 1.3 + j + f.ph); let P; for (let i = 0; i <= 15; i++) { const u = i / 15, q = (0.02 + (sp + wob) * pow(u, 1.8)) * L, h = len * u, g = [0, 1, 2].map((m) => f.p[m] + A[m] * h + (B[m] * cos(a) + D[m] * sin(a)) * q); P = g; if (i > 2) C.put(g[0], g[1], g[2], 0.046 * L, 0, mid ? "o" : ":", ...mix(hot, light, 0.4), vis * (0.55 + 0.35 * u)); }
      if (mid) for (let i = 0; i < 3; i++) C.put(P[0] + 0.02 * cos(i * 2.1) * L, P[1] + 0.02 * sin(i * 2.1) * L, P[2] + 0.01, 0.062 * L, 0, "@", ...light, vis); else for (let i = -3; i <= 3; i++) C.put(P[0] + B[0] * i * 0.020 * L * cos(a) + D[0] * i * 0.020 * L * sin(a), P[1] + B[1] * i * 0.020 * L * cos(a) + D[1] * i * 0.020 * L * sin(a) + 0.01 * abs(i), P[2] + 0.02, 0.052 * L, j, "%", ...T[5], vis * 1.1); }
  }

  AW.run({
    colorMode: "rgb", props: { fontSize: 16, glow: 0.6, speed: 1, color: "mond", size: 1, code: true },
    init(s) {
      N = AsciiNeon(s, TONES, { seed: 131, loose: true, bias: 0.012, codeAlpha: 0.45, still: 26000 }); if (!N.ok) return; const { R, W, dark, light } = N, r = R.rnd, tall = N.tall, z = (tall ? 0.76 * AW.clamp(W / 500, 0.85, 1.25) : 1.12) * AW.clamp(+s.props.size || 1, 0.6, 1.4); C = AsciiCloud(R, 16);
      const stem = tall ? [[0.35, -3.4, 0], [1.2, -1.2, 0.2], [-0.9, 0.2, -0.3], [-0.35, 2.05, 0]] : [[0.9, -3.0, 0], [2.3, -0.8, 0.3], [-1.4, 0.3, -0.5], [-1.25, 1.45, 0]], F = tall ? [[0.98, [-0.55, 1.25, 0.6], [-0.35, 0.30, 0.9], 1.12, 0.8], [0.62, [0.75, 0.05, 0.5], [0.75, 0.25, 0.62], 1.05, 0.5], [0.38, [-0.55, -1.15, 0.6], [-0.72, 0.02, 0.7], 0.92, 0.6]] : [[0.97, [-2.35, 0.72, 0.5], [-0.42, 0.10, 0.9], 1.36, 0.8], [0.60, [0.55, 0.78, 0.5], [0.50, 0.52, 0.70], 1.28, 0.55], [0.34, [2.35, -0.42, 0.4], [0.86, -0.04, 0.50], 1.12, 0.7]];
      const buds = tall ? [[1, [0.05, 2.35, 0.1], [0.35, 1, 0.2], 0.85], [0.48, [-1.05, 0.15, 0.1], [-0.8, 0.8, 0.2], 0.62]] : [[1, [-0.72, 1.62, 0.1], [0.55, 1, 0.15], 0.84], [0.44, [2.45, 1.05, -0.1], [0.55, 1, 0.1], 0.80], [0.2, [0.2, -1.05, 0.2], [-0.75, 0.7, 0.2], 0.62]];
      const mk = (q, bud) => { const L = q[3] * z; return { at: q[0], p0: q[1].map((v) => v * z), p: q[1].map((v) => v * z), A0: norm(q[2]), A: norm(q[2]), L, o: 0, want: bud ? 0.03 : 1, bud, ph: r() * 7, tw: r() * 2, hot: 0, shut: -99, nu: Math.round(29 * L ** 0.75), nv: Math.round(13 * L ** 0.75) | 1, H: [[], []], Q: [[], []], TH: [[], []], U: [[], []] }; };
      S = { stem: stem.map((p) => p.map((v) => v * z)), z, f: F.map((q) => mk(q)), dust: Array.from({ length: 60 }, () => [r() * W, r() * 1000, r(), r() * 7]), leaves: (tall ? [[0.10, -1, 1.3], [0.16, 1, 1.5], [0.28, 1, 1.1], [0.55, -1, 0.9], [0.74, 1, 0.8]] : [[0.05, -1, 1.7], [0.10, 1, 1.9], [0.17, -1, 1.5], [0.27, 1, 1.25], [0.46, -1, 1.2], [0.70, 1, 0.95], [0.84, -1, 0.8]]).map((q) => ({ at: q[0], sd: q[1], L: q[2] * z, ph: r() * 7, z: (r() - 0.5) * 0.9 })) }; for (const b of buds) S.f.push(mk(b, true));
      // Hintergrund: Sterne, ferne Halme und Lichtpunkte
      N.stars(90, 760); for (let i = 0; i < W / 9; i++) { const x = r() * W, h = 60 + r() * r() * 330, le = (r() - 0.5) * 0.9, g = 0.10 + r() * 0.22, m = Math.round(h / 8); let X = x, Y = 1006, a = -PI / 2 + le * 0.3; for (let j = 0; j < m; j++) { const u = j / m; a += le * 0.045 * (0.4 + u); X += cos(a) * 8; Y += sin(a) * 8; R.still(X, Y, 11 - u * 3, a, u > 0.75 ? "-" : "=", ...mix(N.T[6], dark, 0.35 + 0.3 * u), g * (1 - u * 0.5), 1 + u * 7); } if (r() < 0.10) R.still(X, Y, 15, 0, "*", ...light, 0.5, 8); }
    },
    frame(s, t, dt) {
      if (!N.ok || !N.begin(t, dt)) return; dt = N.dt; const { R, W, dark, light, hot, T } = N, r = R.rnd, g = N.goal, f0 = 0.62; const sway = 0.05 * sin(t * 0.5);
      C.cam([sin(t * 0.13) * 0.55, 0.1 + 0.12 * sin(t * 0.17), 8.2], [0, 0.02, 0], f0, 520);
      const wind = 0.030 * sin(t * 0.8) + 0.018 * sin(t * 1.9 + 1), stemAt = (u) => { const p = bez(S.stem, u); p[0] += (wind + sway) * u * u * 1.6; return p; };
      // Klick: Blütenstaub, und die Blüte darunter schließt sich kurz
      for (const f of S.f) { const p = stemAt(f.at), q = stemAt(1), sw = (wind + sway) * 1.4; f.p[0] = f.p0[0] + sw + 0.02 * sin(t * 1.1 + f.ph); f.p[1] = f.p0[1] + 0.03 * sin(t * 0.7 + f.ph); f.p[2] = f.p0[2]; if (C.at(...f.p)) { f.s = [C.q[0], C.q[1], C.q[2]]; } const d = hypot(g[0] - f.s[0], g[1] - f.s[1]) / (f.L * f.s[2]); f.near = exp(-d * d * 0.35);
        for (const c of N.clicks) if (hypot(c[0] - f.s[0], c[1] - f.s[1]) < f.L * f.s[2] * 1.05) { if (f.bud) f.want = f.want > 0.5 ? 0.03 : 0.95; else f.shut = t; f.hot = 1; N.sparks(f.s[0], f.s[1], 46, 260, T[5], 2.6, { ch: "*.o+", size: 11, g: 26, drag: 1.5 }); N.sparks(f.s[0], f.s[1], 26, 170, light, 2.0, { ch: ".*", size: 10, g: 10 }); }
        const want = f.bud ? f.want : f.want * (1 - 0.92 * sm((t - f.shut) / 0.5) * (1 - sm((t - f.shut - 1.2) / 2.2))) * (0.80 + 0.14 * f.near + 0.05 * sin(t * 0.33 + f.ph)); f.o += (want - f.o) * min(1, dt * (want < f.o ? 3.2 : 1.1)); f.hot = max(0, f.hot - dt * 0.6);
        // zur Maus wenden
        const tx = (g[0] - f.s[0]) / 520, ty = -(g[1] - f.s[1]) / 520, k = f.bud ? 0.22 : N.user ? 0.62 : 0.35, to = norm([f.A0[0] + tx * k, f.A0[1] + ty * k, f.A0[2]]); for (let i = 0; i < 3; i++) f.A[i] += (to[i] - f.A[i]) * min(1, dt * 1.6); const n = norm(f.A); f.A[0] = n[0]; f.A[1] = n[1]; f.A[2] = n[2]; }
      for (const c of N.clicks) { N.ring(c[0], c[1], 120, light, 1.2, "."); }

      // Stängel, Stiele, Blätter
      const green = T[6], pulse = (u) => exp(-(((u - (t * 0.22 % 1.6)) / 0.10) ** 2)), bark = (a, w) => (u, v, O, i) => { const l = 0.24 + 0.58 * max(0, v * 0.8 + 0.25), c = mix(green, light, abs(v) > 0.8 ? 0.30 : max(0, v) * 0.35 + w * pulse(a(u))); O[0] = c[0]; O[1] = c[1]; O[2] = c[2]; O[3] = l + w * 0.9 * pulse(a(u)); O[4] = abs(v) > 0.7 ? "=" : i % 3 ? "|" : "/"; O[5] = abs(v) > 0.7 ? 0 : PI / 2; };
      const st = []; for (let i = 0; i <= 26; i++) { const u = i / 26, p = stemAt(u); p.push(lerp(0.085, 0.035, u) * S.z); st.push(p); } C.tube(st, bark((u) => u, 1), 7.6);
      for (const f of S.f) { const a = stemAt(f.at), b = [0, 1, 2].map((i) => f.p[i] - f.A[i] * 0.5 * f.L), P = [a, [a[0] + (b[0] - a[0]) * 0.2, a[1] + (b[1] - a[1]) * 0.75 + 0.12, a[2]], b, f.p], q = []; for (let i = 0; i <= 10; i++) { const u = i / 10, p = bez(P, u); p.push((0.036 + 0.028 * sm((u - 0.8) / 0.2)) * S.z); q.push(p); } C.tube(q, bark((u) => f.at + u * 0.35, 1), 7.2); }
      for (const l of S.leaves) { const p = stemAt(l.at), q = stemAt(l.at + 0.02), a0 = atan2(q[1] - p[1], q[0] - p[0]) - l.sd * 0.42, L = l.L; C.sheet(Math.round(26 * L ** 0.7), 9, (u, v, P) => { const a = a0 - l.sd * (0.25 * u + 1.25 * u * u) + 0.05 * sin(t * 0.9 + l.ph) * u, m = u * L, w = 0.115 * L * pow(sin(PI * min(1, 0.06 + 0.94 * u)), 0.8), ca = cos(a0 - l.sd * (0.10 * u + 0.52 * u * u)), sa = sin(a0 - l.sd * (0.10 * u + 0.52 * u * u)); P[0] = p[0] + ca * m - sin(a) * v * w * 0.72; P[1] = p[1] + sa * m + cos(a) * v * w * 0.72 - 0.10 * u * u * L; P[2] = p[2] + l.z * u + abs(v) * w * 0.55; }, (u, v, lit, side, O) => { const av = abs(v), e = av > 0.85, m = av < 0.1, c = mix(green, light, e ? 0.42 : m ? 0.30 : lit * 0.22); O[0] = c[0]; O[1] = c[1]; O[2] = c[2]; O[3] = (e ? 0.58 : m ? 0.5 : 0.12 + 0.38 * lit) + 0.5 * pulse(l.at + u * 0.5); O[4] = e || m ? "=" : lit > 0.5 ? "/" : ":"; O[5] = e || m ? 0 : (v > 0 ? 0.5 : -0.5); }, 0.062); }
      for (const f of S.f) lily(f, t);
      for (const f of S.f) if (f.o > 0.3) { R.free(f.s[0], f.s[1], 230 * f.L * f.o, 0, R.soft, ...mix(dark, light, 0.35), 0.30 + 0.35 * f.hot); if (r() < dt * 0.9 * f.near) N.sparks(f.s[0], f.s[1], 1, 50, T[5], 2.4, { ch: ".*", size: 9, g: -8 }); }

      // schwebende Lichter, weichen der Maus aus
      for (const p of S.dust) { p[0] += (sin(t * 0.4 + p[3]) * 14 + 5) * dt; p[1] += (cos(t * 0.33 + p[3] * 2) * 11 - 7) * dt; const x = p[0] - g[0], y = p[1] - g[1], d = hypot(x, y) || 1; if (N.user && d < 150) { p[0] += x / d * 120 * dt; p[1] += y / d * 120 * dt; } if (p[0] > W + 10) p[0] = -10; if (p[0] < -10) p[0] = W + 10; if (p[1] < -10) p[1] = 1000; if (p[1] > 1010) p[1] = 0; const a = (0.5 + 0.5 * sin(t * (0.7 + p[2]) + p[3])) ** 3; R.free(p[0], p[1], 9 + p[2] * 9, 0, p[2] > 0.7 ? "+" : ".", ...mix(hot, light, p[2]), 0.12 + 0.85 * a); }
      const F = S.f; N.end([[F[0].s[0], F[0].s[1], 300, 0.35], [F[1].s[0], F[1].s[1], 280, 0.3], [g[0], g[1], 150, N.user ? 0.4 : 0]]);
    },
  });
})();
