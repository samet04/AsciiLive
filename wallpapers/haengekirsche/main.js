// Hängekirsche – lange Zweige voller weißer Blüten auf einem Hügel, darunter eine Steinlaterne. Die Maus ist der Wind, ein Klick schüttelt die Blütenblätter los.
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, hypot, atan2, min, max, PI, abs, exp, sqrt, pow, floor } = Math, { lerp, mix, sm } = window.AsciiNeon;
  // Kennfarbe, Grund, Schatten der Blüten, Licht der Blüten, Laterne
  const TONES = {
    weiss: ["#aab4ff", "#040509", [0.42, 0.44, 0.78], [1.0, 0.99, 1.0], [1.0, 0.66, 0.26]],
    rosa: ["#ff7ab4", "#090409", [0.80, 0.10, 0.40], [1.0, 0.66, 0.82], [1.0, 0.72, 0.34]],
    flieder: ["#b27aff", "#06040d", [0.34, 0.12, 0.90], [0.80, 0.62, 1.0], [0.40, 0.92, 1.0]],
    gold: ["#ffb93c", "#080502", [0.86, 0.26, 0.02], [1.0, 0.80, 0.34], [1.0, 0.40, 0.24]],
  };
  const G = 9; let N, C, S; let LANT = [-2.55, 0, 1.55];
  const hill = (x, z) => 0.55 * exp(-(x * x + z * z) / 9) - 0.05 * hypot(x, z) + 0.05 * sin(x * 1.3 + z) * cos(z * 1.7);

  let BAR, DOT, DASH, BED;
  /** Licht und Farben hängen nur vom Ort ab: einmal rechnen statt in jedem Bild */
  function bake(T, ground, bed, lit) {
    const { R, dark, light, hot } = N, id = (c) => R.idx[c], ly = hill(LANT[0], LANT[2]), warm = (x, y, z) => (lit ? min(1, 1.25 / (1 + (hypot(x - LANT[0], y - ly - 0.95, z - LANT[2]) / 1.15) ** 2.6)) : 0), SET = [..."*%&oxe8*"].map(id); BAR = id("|"); DOT = id(";"); DASH = id("-"); BED = [..."*o%x~*"].map(id); T.warm = warm;
    T.fallen = (q) => { const w = warm(q[0], q[1], q[2]); q.push(...mix(mix(dark, light, 0.25 + 0.65 * q[3]), hot, w * 0.55), 0.16 + 0.26 * q[3] + w * 0.36); return q; }; bed.forEach(T.fallen);
    for (const q of ground) { const w = warm(q[0], q[1], q[2]), e = exp(-hypot(q[0], q[2]) / 5.5); q.push(...mix(mix(dark, light, 0.10 + q[3] * 0.12), hot, w * 0.9), (0.13 + 0.16 * q[3]) * (0.25 + e) + w * 0.40); }
    for (const q of T.strands) {
      const P = (u) => { const o = sm(u * 1.7); return [q.p[0] + q.ox * o * 1.6, q.p[1] + 0.035 * sin(min(1, u * 3) * PI) * q.L - q.L * u, q.p[2] + q.oz * o * 1.6]; }; q.B = new Float32Array(q.n * 3 + 3); q.M = new Float32Array(q.n * 3 + 3); for (let i = 0; i <= q.n; i++) q.B.set(P(i / q.n), i * 3);
      const m = P(0.5), wm = warm(...m); q.c = [...mix(mix(dark, [0.3, 0.6, 0.4], 0.4), hot, wm * 0.6), 0.34 + wm * 0.5]; q.F = new Float32Array(q.fl.length * 11); q.A = new Float32Array(q.fl.length);
      q.fl.forEach((f, i) => { const g = min(0.999, f[0]) * q.n, k = floor(g), p = P(min(1, f[0])), x = p[0] + f[1], y = p[1] + f[2], z = p[2] + f[3], w = warm(x, y, z), top = sm((y - 0.8) / 3.4), front = 0.5 + 0.5 * AW.clamp((x * 0.2 + z * 0.98) / 3.4, -1, 1), l = AW.clamp(0.10 + 0.40 * top + 0.36 * front + 0.16 * (1 - f[0]) + (f[4] - 0.5) * 0.35, 0, 1); q.F.set([k, g - k, f[1], f[2], f[3], 0.060 + 0.034 * f[4], f[5], SET[(f[4] * 7.99) | 0], ...mix(mix(dark, light, min(1, 0.10 + l * 0.95)), hot, w * 0.65)], i * 11); q.A[i] = 0.05 + 0.56 * l * l * q.b + w * 0.42 + (f[4] > 0.95 ? 0.35 : 0); }); q.fl = null;
    }
  }

  function grow() {
    const r = N.R.rnd, T = { wood: [], strands: [] }, seg = (pts, d) => T.wood.push({ pts, d });
    // Gerüst: kurzer, gedrehter Stamm, dann breit ausladende Äste, die sich nach außen neigen
    const limb = (p, a, len, w, d) => { const n = max(5, Math.round(len / 0.17)), pts = []; let [x, y, z] = p, [ax, ay, az] = a; const tw = r() * 7; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x, y, z, w * (1 - u * 0.52)]); const l = hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const q = len / n; x += ax * q; y += ay * q; z += az * q; ax += 0.10 * sin(tw + i * 0.9) + (r() - 0.5) * 0.10; az += 0.10 * cos(tw + i * 0.8) + (r() - 0.5) * 0.10; ay += d === 0 ? 0 : -0.055 * (0.4 + u) - (ay < -0.2 ? -0.06 : 0);
        if (d >= 1 && u > 0.06) for (let k = 0; k < 2; k++) { const e = 0.10 + 0.34 * u, X = x + (r() - 0.5) * e * 2, Z = z + (r() - 0.5) * e * 2; T.strands.push(strand([X, y + 0.04, Z], [X, Z], d)); } if (d === 1 && i > 3 && i % 5 === 2) { const s = r() < 0.5 ? 1 : -1; limb([x, y, z], [ax * 0.5 - az * s * 0.8, ay * 0.3 + 0.38, az * 0.5 + ax * s * 0.8], len * 0.48, w * (1 - u * 0.52) * 0.5, 2); } }
      seg(pts, d); if (d === 0) for (let i = 0; i < 9; i++) { const b = i * 2.4 + 0.35, up = i === 8 ? 5 : [1.05, 0.70, 0.90][i % 3]; limb([x, y, z], [cos(b), up, sin(b) * 0.9], (i === 8 ? 0.95 : 2.05 + r() * 0.55), w * 0.42, 1); } };
    const strand = (p, a, d) => { const rad = hypot(p[0], p[2]), L = max(0.35, min(p[1] - (rad < 1.3 ? 1.95 : 0.95) - r() * 0.5, (0.55 + r() * 1.0) * (0.45 + 0.62 * rad))), n = max(3, Math.round(L / 0.17)), l = hypot(a[0], a[1]) || 1, o = 0.16 + r() * 0.22; return { p, L, n, ox: a[0] / l * o + (r() - 0.5) * 0.16, oz: a[1] / l * o + (r() - 0.5) * 0.16, b: AW.clamp(0.72 + 0.42 * sin(p[0] * 2.3 + p[2] * 1.7 + p[1] * 3.1) + 0.30 * sin(p[2] * 3.7 - p[0] * 1.3), 0.30, 1.25), ph: r() * 7, f: 0.7 + r() * 0.5, ax: 0, az: 0, vx: 0, vz: 0, fl: Array.from({ length: Math.round(n * 4.4) }, () => { const k = (r() * n) | 0, w = 0.055 + 0.03 * (r() < 0.3); return [(k + 0.6 + r() * 0.35) / (n + 0.6), (r() - 0.5) * w * 2, (r() - 0.5) * w * 1.6, (r() - 0.5) * w * 2, r(), r() * 7]; }) }; };
    limb([0.15, 0.45, 0], [-0.30, 1, 0.10], 1.85, 0.42, 0);
    // Lücken zwischen den Ästen füllen: feine Zweige zwischen benachbarten Ansätzen
    const base = T.strands.slice(); for (let i = 0, k = 0; k < 330 && i < 9000; i++) { const a = base[(r() * base.length) | 0].p, b = base[(r() * base.length) | 0].p, d = hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d < 0.5 || d > 1.9) continue; const f = 0.3 + r() * 0.4, q = [0, 1, 2].map((j) => lerp(a[j], b[j], f)); q[1] += d * 0.16; T.strands.push(strand(q, [q[0], q[2]], 2)); k++; } return T;
  }

  AW.run({
    colorMode: "rgb", props: { fontSize: 16, glow: 0.6, speed: 1, color: "weiss", petals: 1, lantern: true, code: false },
    init(s) {
      N = AsciiNeon(s, TONES, { seed: 74, loose: true, bias: 0.006, body: 36000, freeMax: 3200, codeAlpha: 0.35 }); if (!N.ok) return; const { R, W } = N, r = R.rnd; C = AsciiCloud(R, 18); C.light = [-0.5, 0.75, 0.45]; LANT = N.tall ? [-1.15, 0, 2.6] : [-2.55, 0, 1.55];
      const T = grow(), want = 560; while (T.strands.length > want) T.strands.splice((r() * T.strands.length) | 0, 1);
      const ground = []; for (let i = 0; i < 2600; i++) { const a = r() * 6.283, d = pow(r(), 0.62) * 9, x = cos(a) * d, z = sin(a) * d; ground.push([x, hill(x, z), z, r(), r() * 7]); }
      const bed = []; for (let i = 0; i < 1700; i++) { const a = r() * 6.283, d = pow(r(), 0.72) * 4.2, x = cos(a) * d + 0.2, z = sin(a) * d; bed.push([x, hill(x, z) + 0.03, z, r(), r() * 7]); }
      bake(T, ground, bed, s.props.lantern !== false); const n = Math.round(150 * AW.clamp(s.props.petals == null ? 1 : +s.props.petals, 0, 2)); S = { T, ground, bed, at: 0, air: [], n, gust: 0, wx: 0, next: 3, lit: s.props.lantern !== false }; for (let i = 0; i < n; i++) loose(r, true); N.stars(120, 780);
    },
    frame(s, t, dt) {
      if (!N.ok || !N.begin(t, dt)) return; dt = N.dt; const { R, W, dark, light, hot } = N, r = R.rnd, g = N.goal, m = s.mouse, T = S.T;
      const a = 0.30 * sin(t * 0.07) + 0.2, D = N.tall ? 17 : 10.6; C.cam([sin(a) * D, 2.35 + 0.25 * sin(t * 0.09), cos(a) * D], [0, 2.25, 0], 0.62, N.tall ? 560 : 510); const X = C.X;
      // Wind: leise von selbst, kräftig von der Maus
      const push = N.user && m.active ? AW.clamp(m.vx / 900, -2.2, 2.2) : 0; S.wx += (push - S.wx) * min(1, dt * 5); for (const c of N.clicks) { S.gust = 1; S.cx = c[0]; S.cy = c[1]; N.ring(c[0], c[1], 170, light, 1.3, "."); for (let i = 0; i < 130; i++) loose(r, false, c); } S.gust *= exp(-dt * 0.9);
      const L = LANT, ly = hill(L[0], L[2]), flick = 1 + 0.06 * sin(t * 8.3) * sin(t * 3.1), warm = (x, y, z) => (S.lit ? min(1, 1.25 / (1 + (hypot(x - L[0], y - ly - 0.95, z - L[2]) / 1.15) ** 2.6)) * flick : 0);

      // Boden: Gras und gefallene Blüten
      const gx = 0.03 * sin(t * 0.8), gz = 0.03 * cos(t * 0.7); for (const q of S.ground) C.put(q[0] + (q[3] > 0.5 ? gx : gz), q[1] + 0.05, q[2], 0.13, (q[4] - 3.5) * 0.12, q[3] > 0.5 ? BAR : DOT, q[5], q[6], q[7], q[8]);
      for (const q of S.bed) C.put(q[0], q[1], q[2], 0.080 + 0.03 * q[3], q[4], BED[(q[3] * 5) | 0], q[5], q[6], q[7], q[8]);

      // Holz: Zeichen laufen in Wuchsrichtung um den Stamm
      for (const b of T.wood) { const p0 = b.pts, sw = b.d ? 0.02 * sin(t * 0.6 + p0[0][0] * 3) + S.wx * 0.012 : 0, p = p0.map((q, i) => { const e = b.d ? i / p0.length : 0; return [q[0] + X[0] * sw * e * 3, q[1], q[2] + X[2] * sw * e * 3, q[3]]; }), at = p[0]; C.tube(p, (u, v, O, i) => { const f = p[min(p.length - 1, floor(u * (p.length - 1)))], w = warm(f[0], f[1], f[2]) * 0.9, li = 0.22 + 1.1 * max(0, v * 0.75 + 0.30) ** 1.4, tw = sin(i * 0.55 + v * 5) * 0.5 + 0.5, c = mix(mix(dark, light, 0.12 + li * 0.5), hot, min(0.85, w)); O[0] = c[0]; O[1] = c[1]; O[2] = c[2]; O[3] = (li * (0.55 + 0.6 * tw) + w * 0.6) * (b.d > 1 ? 0.8 : 1.15); O[4] = b.d > 1 ? "=" : tw > 0.62 ? "#" : tw > 0.3 ? "=" : "-"; O[5] = b.d ? 0 : 0.22; }, b.d === 0 ? 8.6 : 7.6); void at; }
      // Wurzeln
      for (let k = 0; k < 7; k++) { const w = k * 0.9 + 0.3, pts = []; for (let i = 0; i <= 6; i++) { const u = i / 6, d = 0.22 + u * (0.62 + 0.2 * sin(k * 3)), x = 0.15 + cos(w + u * 0.5) * d, z = sin(w + u * 0.5) * d; pts.push([x, lerp(0.95, hill(x, z) + 0.03, sm(u * 1.15)), z, 0.13 * (1 - u * 0.75)]); } C.tube(pts, (u, v, O) => { const li = 0.12 + 0.6 * max(0, v * 0.7 + 0.3), w2 = warm(pts[3][0], pts[3][1], pts[3][2]) * 0.8, c = mix(mix(dark, light, 0.12 + li * 0.45), hot, w2); O[0] = c[0]; O[1] = c[1]; O[2] = c[2]; O[3] = li + w2 * 0.5; O[4] = "="; }, 8.2); }

      // Hängende Zweige: jeder ein kleines Pendel
      const mx = g[0], my = g[1]; for (const q of T.strands) {
        let hit = 0; if (C.at(q.p[0], q.p[1] - q.L * 0.55, q.p[2])) { const dx = C.q[0] - mx, dy = C.q[1] - my, k = exp(-(dx * dx + dy * dy) / (N.user ? 52000 : 24000)); hit = k * (S.wx * 5.5 + (N.user ? 0.5 * Math.sign(dx || 1) : 0)); if (S.gust > 0.02) { const ex = C.q[0] - S.cx, ey = C.q[1] - S.cy; hit += S.gust * 5.5 * exp(-(ex * ex + ey * ey) / 90000) * Math.sign(ex || 1) * (0.7 + 0.5 * sin(t * 11 + q.ph)); } }
        const br = 0.20 * sin(t * 0.55 + q.p[0] * 0.8) + 0.12 * sin(t * 1.25 * q.f + q.ph), fx = br + S.wx * 0.7 + hit, fz = 0.12 * sin(t * 0.8 * q.f + q.ph * 2); q.vx += (fx * 1.5 - q.ax * 5.2 / q.L - q.vx * 1.15) * dt; q.vz += (fz * 1.5 - q.az * 5.2 / q.L - q.vz * 1.15) * dt; q.ax = AW.clamp(q.ax + q.vx * dt, -0.95, 0.95); q.az = AW.clamp(q.az + q.vz * dt, -0.9, 0.9);
        // Mittellinie: erst nach außen, dann im Bogen herab
        const M = q.M, sx = (X[0] * q.ax * 0.62 - X[2] * q.az * 0.3) * q.L, sz = (X[2] * q.ax * 0.62 + X[0] * q.az * 0.3) * q.L, lift = q.L * 0.10 * abs(q.ax); for (let i = 0; i <= q.n; i++) { const u = i / q.n, w = u * u * 0.75 + u * 0.25, k = i * 3, b = q.B; M[k] = b[k] + sx * w; M[k + 1] = b[k + 1] + lift * u; M[k + 2] = b[k + 2] + sz * w; }
        let px = 0, py = 0; for (let i = 0; i <= q.n; i++) { const k = i * 3, ok = C.at(M[k], M[k + 1], M[k + 2]), x = C.q[0], y = C.q[1]; if (i && ok) C.put((M[k] + M[k - 3]) / 2, (M[k + 1] + M[k - 2]) / 2, (M[k + 2] + M[k - 1]) / 2, 0.095, atan2(y - py, x - px), DASH, q.c[0], q.c[1], q.c[2], q.c[3]); px = x; py = y; }
        const F = q.F, turn = q.ax * 0.8; for (let i = 0; i < F.length; i += 11) { const k = F[i] * 3, f = F[i + 1]; C.put(M[k] + (M[k + 3] - M[k]) * f + F[i + 2], M[k + 1] + (M[k + 4] - M[k + 1]) * f + F[i + 3], M[k + 2] + (M[k + 5] - M[k + 2]) * f + F[i + 4], F[i + 5], F[i + 6] + turn, F[i + 7] | 0, F[i + 8], F[i + 9], F[i + 10], q.A[i / 11]); }
      }

      // Steinlaterne
      if (S.lit) { const box = (y0, y1, w0, w1, ch, glow) => { const n = max(1, Math.round((y1 - y0) / 0.07)); for (let j = 0; j <= n; j++) { const u = j / n, w = lerp(w0, w1, u), k = max(3, Math.round(w * 2 / 0.075)); for (let i = 0; i <= k; i++) for (const sd of [0, 1, 2, 3]) { const v = i / k * 2 - 1, x = sd < 2 ? v * w : (sd - 2.5) * 2 * w, z = sd < 2 ? (sd - 0.5) * 2 * w : v * w, on = glow && abs(v) < 0.74 && u > 0.14 && u < 0.86; const c = on ? mix(hot, [1, 1, 0.9], 0.4) : mix(mix(dark, light, 0.35), hot, 0.25); C.put(L[0] + x, ly + lerp(y0, y1, u), L[2] + z, 0.092, 0, on ? "#" : ch, ...c, on ? 0.55 * flick : 0.44 + 0.25 * (x < 0 ? 1 : 0) + (glow ? 0.3 : 0)); } } }; box(0, 0.12, 0.27, 0.24, "="); box(0.12, 0.62, 0.10, 0.09, "|"); box(0.62, 0.72, 0.15, 0.23, "="); box(0.72, 1.02, 0.17, 0.17, "#", true); box(1.02, 1.24, 0.36, 0.09, "="); box(1.24, 1.38, 0.05, 0.02, "|");
        if (C.at(L[0], ly + 0.88, L[2])) { const q = C.q; R.free(q[0], q[1], 1.9 * q[2], 0, R.soft, ...hot, 0.42 * flick); R.free(q[0], q[1], 4.6 * q[2], 0, R.soft, ...hot, 0.22 * flick); S.lx = q[0]; S.ly = q[1]; } }

      // Blütenblätter in der Luft
      if (S.air.filter((q) => !q.x2).length < S.n && r() < dt * S.n / 7) loose(r, false); S.air = S.air.filter((q) => q.y > -1); for (const q of S.air) { const sp = 0.42 + q.s * 0.3; q.vy += (-sp - q.vy) * min(1, dt * 1.6); const w = 0.18 + 0.22 * sin(t * 0.7 + q.y) + S.wx * 1.3 + S.gust * 0.9; q.vx += (w - q.vx) * min(1, dt * 1.3); q.x += (X[0] * q.vx + 0.32 * sin(t * 1.6 + q.a)) * dt; q.z += (X[2] * q.vx + 0.32 * cos(t * 1.3 + q.a * 2)) * dt; q.y += (q.vy + 0.16 * sin(t * 2.6 + q.a)) * dt; q.a += q.w * dt; const h = hill(q.x, q.z) + 0.03; if (q.y < h) { if (hypot(q.x, q.z) < 6) { S.bed[S.at] = S.T.fallen([q.x, h, q.z, q.s, q.a]); S.at = (S.at + 1) % S.bed.length; } q.y = -9; continue; } const wa = warm(q.x, q.y, q.z); C.put(q.x, q.y, q.z, 0.12, q.a, "*o%x"[(q.s * 4) | 0], ...mix(light, hot, wa * 0.6), 0.62 + 0.3 * q.s + wa * 0.6); }
      N.end([[W * 0.5, 380, 420, 0.25], [S.lx || 0, S.ly || 0, 190, S.lit ? 0.4 : 0], [mx, my, 130, N.user ? 0.3 : 0]]);
    },
  });
  /** Ein Blatt löst sich von einem Zweig; mit click aus der Nähe dieser Stelle */
  function loose(r, any, click) {
    const T = S.T; let q = null; for (let i = 0; i < (click ? 14 : 1); i++) { q = T.strands[(r() * T.strands.length) | 0]; if (!click || (C.at(q.p[0], q.p[1] - q.L * 0.5, q.p[2]) && hypot(C.q[0] - click[0], C.q[1] - click[1]) < 230)) break; } const u = r(); if (S.air.length > 700) return;
    S.air.push({ x: q.p[0] + q.ox + (r() - 0.5) * 0.3, y: any ? 0.3 + r() * 4 : q.p[1] - q.L * u, z: q.p[2] + q.oz + (r() - 0.5) * 0.3, vx: click ? (r() - 0.5) * 3 : 0, vy: click ? r() * 1.4 : 0, s: r(), a: r() * 7, w: (r() - 0.5) * 5, x2: !!click });
  }
})();
