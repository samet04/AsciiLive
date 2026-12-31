// Viadukt – ein gemaltes Flusstal. Über die hohe Steinbrücke fährt ein kleiner Dampfzug mit leuchtenden Fenstern, unten liegt ein Dorf am Wasser.
(() => {
  const V = { deck: 76, len: 128, speed: 17 }, run = (t, S) => { const way = S.W + V.len + 60, x0 = -S.W / 2 - V.len / 2 - 20; return x0 + (((t - 12) * V.speed - x0 + way * 4) % way); };
  AsciiPaint({
    line: 138, horizon: 92, seed: 77, still: 13, stillHour: 18.4, stillSeason: 2, petals: 40, petal: [1, 0.86, 0.92],
    move: (t, S) => [[run(t, S), V.deck + 0.6]],
    smokeAt: (t, S) => { const x = run(t, S) + V.len / 2 - 11; return abs(x) < S.W / 2 + 20 ? [x, V.deck - 17] : null; },
    ramps: {
      WATER: { fr: "0e3a4e,16586c,2c7e8c,5aa8a8,a4d6cc,effff6", he: "16304a,244c62,426e78,788c92,b4c0aa,f8f0d8", wi: "18305a,28507c,4a789e,7aa2c2,b2d0e6,f4faff" },
      fern: { fr: "5a74a8,7290bc,90accc,b0c6da,cedce6,ecf2f0", he: "6e6498,8878aa,a690b8,c6aec4,e2c8cc,f8e6dc" },
      berg: { fr: "2e4068,425a80,5e7a98,8298aa,a8b8ba,dae2d8", he: "3a3660,544c78,74668c,9684a0,bea6b0,e6d2c8", wi: "2c3c68,3e5480,5a7298,8096b4,acbed4,e2ecf6" },
      wald: { fr: "0e3434,184c3e,2a6a4a,468c56,74b066,b0d48c", so: "0a2c2a,143f34,235840,3c764a,639856,9cc074", he: "4a221e,702e20,985026,c07c32,e0aa4c,f4d686", wi: "1a3454,2e4e70,4e6e8e,7894ae,a8bed2,dce8f0" },
      tanne: { fr: "0a2428,12363a,1f4e46,35684e,5a8c5a,98b870", he: "0e2028,16342f,284a3e,456444,70804a,aea860", wi: "0e2240,1a3858,2e5272,4e7694,80a6bc,bcd4e0" },
      laub: { fr: "1c4e30,327038,5a9a42,8cc254,c2de78,f0f6b2", so: "10402a,1e5a32,368040,5e9e48,96c45e,d8e486", he: "661c1c,98361c,c65c22,e88c2c,f8be50,ffe89a", wi: "6c80b0,8ea2ca,b0c4e2,cfdef0,e8f1fa,ffffff" },
      gras: { fr: "18482e,2a6634,488c3e,78b04e,aed264,e4ee98", so: "143e2a,225a30,3c7a38,669e46,9cc05e,d6e084", he: "48361e,6a522a,927232,bc983e,dcbe5e,f4e296", wi: "6478ac,8698c4,a8bcdc,c8d8ee,e4eef8,ffffff" },
      blume: { fr: "f4a0c4,ffd0e2,fff0a0,ffffff", so: "8c78e8,c8b4ff,ffe46a,ffffff", he: "b0482a,dc7e32,f0b44e,f8dc84", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
      stein: { fr: "2a3046,46506a,6a7488,929ca4,bcc2ba,e6e6d2", he: "33304a,524c68,786e84,a2949c,ccbab0,eee0c8" },
      ziegel: { fr: "34181e,5e2828,8a3c30,b4583c,d88452,f4b884" }, putz: { fr: "706670,988c90,c2b4a8,e0d4bc,f4ead2,fffbec" }, holz: { fr: "20161c,3a2628,5e3a30,885a3e,b48656,dcb47e" },
      glas: { fr: "2c3448,4c5a68,86949a,c8d4cc" }, lok: { fr: "0c1420,18283c,284460,446888,7098b0,b8d4dc" }, rot: { fr: "3a0e18,68161e,9c2828,cc4634,ee7a50,ffbc8c" }, gold: { fr: "6a4420,a87430,dcaa48,f8dc84,fff6cc" }, boot: { fr: "3a2020,6c3228,a04c34,cc7844,eeae6c,ffe0a8" },
    },
    paint(P, M) {
      const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, L = 138, D = V.deck, { abs, exp, max, min, sin, cos, floor, sqrt, PI } = Math, wide = W > 200;
      P.peaks(M.fern, (x) => 58 - 24 * exp(-(((x + 78) / 40) ** 2)) - 16 * exp(-(((x - 96) / 44) ** 2)) + 8 * vn(x * 0.06, 3, 5), 130, { scale: 0.04, seed: 53, depth: 0.62 });
      P.peaks(M.berg, (x) => 74 - 38 * exp(-(((x - 26) / 40) ** 2)) - 14 * exp(-(((x + 120) / 40) ** 2)) + 8 * vn(x * 0.08, 6, 5), 140, { scale: 0.04, seed: 19, depth: 0.44, k: 1.15, snow: 1.2 });
      const hill = (x) => 112 - 26 * sm(18, w2 * 0.95, abs(x - 6)) - 6 * vn(x * 0.04, 9, 2); P.ground(-w2, w2, hill, L, (x, y, i, d, c, q) => P.set(i, M.wald, 0.32 + (hash(c >> 1, q, 4) - 0.5) * 0.25, 0.45, 0, 0.32));
      for (let k = 0; k < W * 0.8; k++) { const x = -w2 + r() * W, y = hill(x) + 3 + r() * 26; if (y > L - 1) continue; if (r() < 0.5) P.fir(M.tanne, x, y + 3, 9 + r() * 8, 6 + r() * 3, { depth: 0.30, sway: 0.1 }); else { const q = 3 + r() * 3; P.crown(M.wald, [[x - q * 0.8, y, q, q], [x + q * 0.8, y, q, q], [x, y - q, q * 1.1, q * 1.1]], { seed: k + 40, sway: 0.1, depth: 0.29 }); } }
      // Fluss
      P.each(-w2, L, w2, B, (x, y, i) => { P.set(i, M.WATER, 0.5, 0, 0, 0); P.extra(i, 1); });

      // Viadukt: Pfeiler, Bögen, Gesims
      const step = 30, off = wide ? 5 : 0, sp = 11.4, spring = D + 20; P.each(-w2, D, w2, L + 2, (x, y, i, c, q) => {
        const k = floor((x - off) / step), u = (x - off) - k * step - step / 2, a = abs(u), pier = step / 2 - sp, th = 0; if (y > spring ? a < sp - (y - spring) * 0.028 : a * a + (spring - y) ** 2 * 1.15 < sp * sp) return;
        const z = floor(y / 2.7), kk = floor(x / 4.6 + (z % 2) * 0.5), e = y > spring ? a - (sp - (y - spring) * 0.028) : sqrt(a * a + (spring - y) ** 2 * 1.15) - sp; let s = 0.52 + (hash(kk, z, 9) - 0.5) * 0.30 - (y / 2.7 - z < 0.2 ? 0.14 : 0) - (x / 4.6 + (z % 2) * 0.5 - kk < 0.12 ? 0.12 : 0) - (y - D) * 0.0022; if (e < 2.4) s = 0.70 + (hash(floor(Math.atan2(spring - y, u) * 7), z * (y > spring ? 1 : 0), 4) - 0.5) * 0.24 - (e < 0.6 ? 0.2 : 0); if (y > spring && u > 0 && a - sp < pier * 0.9) s += 0.10; if (y > spring && u < 0) s -= 0.14; void th;
        P.set(i, vn(x * 0.13, y * 0.09, 6) > 0.74 && e > 2 ? M.gras : M.stein, s, 0.15, 0, 0.14); });
      P.each(-w2, D - 0.2, w2, D + 3.2, (x, y, i, c) => P.set(i, M.stein, y < D + 1.2 ? 0.86 : 0.40 - (floor(x / 3) % 2 ? 0.16 : 0), y < D + 1 ? 0.9 : 0, 0, 0.14));
      P.each(-w2, D - 2.6, w2, D, (x, y, i, c) => { if (y < D - 1.8 || floor(x / 2.4) !== floor((x - 1.0) / 2.4)) P.set(i, M.stein, y < D - 1.8 ? 0.92 : 0.60, y < D - 1.6 ? 0.95 : 0, 0, 0.08); });
      for (let x = off - step * 8 + 0; x < w2; x += step * 2) if (x > -w2 && x < w2 - (wide ? 62 : 30)) { P.line(x, D - 2, x, D - 13, 0.9, 0.9, (X, Y, i) => P.set(i, M.lok, 0.3, 0, 0, 0.09)); P.window(x - 1.4, D - 16, x + 1.6, D - 12.6, M.glas); P.lamp(x, D - 14, 15, 0.6); }
      P.each(-w2, L - 2, w2, L + 0.6, (x, y, i, c) => { if (y > L - 1.6 * vn(x * 0.25, 3, 5)) P.set(i, M.stein, 0.22 + 0.5 * hash(c >> 1, 3, 3), 0.7, 0, 0.1); });

      // Dorf am linken Ufer
      const shoreL = (x) => 128 - 12 * sm(-30, -w2, x) + 1.5 * vn(x * 0.15, 1, 3), kai = wide ? -18 : 0, inL = (x, y) => y < 146 + 3 * vn(x * 0.09, 2, 5) - 14 * sm(kai - 30, kai, x) + 12 * sm(-90, -w2, x); P.meadow(M.gras, -w2, kai, shoreL, B, { inside: inL, flowers: 0.03, bloom: M.blume, seed: 23, fade: 0.01 });
      P.each(-w2, 118, kai + 4, B, (x, y, i, c, q) => { if (P.mat(i) === M.gras && P.b[i * 4] < 20 && !inL(x, y + 2.6)) { const z = floor(y / 2); P.set(i, M.stein, 0.40 + (hash(floor(x / 3.4 + (z % 2) * 0.5), z, 8) - 0.5) * 0.4, 0.3, 0, 0); } });
      const m = { wall: M.putz, roof: M.ziegel, beam: M.holz, glass: M.glas, stone: M.stein }, house = (x, y, w, h, o) => P.house(x, y, w, h, Object.assign({ light: 0.4 }, m, o));
      const vx = wide ? -96 : -44; house(vx - 34, 124, 20, 13, { style: "fach", rh: 14, chimney: 0.2, win: [[0.27, 0.34, 4, 4.4], [0.72, 0.34, 4, 4.4], [0.25, 0.78, 4, 3.6]], door: 0.7, depth: 0.03 });
      P.each(vx - 8.5, 98, vx + 1.5, 126, (x, y, i, c, q) => { const z = floor(y / 2.4); P.set(i, M.stein, 0.66 - (x - vx + 3) * 0.03 + (hash(floor(x / 3 + (z % 2) * 0.5), z, 3) - 0.5) * 0.2, 0, 0, 0.02); }); P.poly([[vx - 10, 98.5], [vx - 3.5, 78], [vx + 3, 98.5]], (x, y, i, u, v, c) => P.set(i, M.lok, 0.72 - u * 0.4 + (hash(c, floor(y / 2), 3) - 0.5) * 0.14, u < 0.6 ? 0.9 : 0.4, 0, 0.02)); P.each(vx - 5.6, 101, vx - 1.2, 105.4, (x, y, i) => { const d = (x - vx + 3.4) ** 2 + (y - 103.2) ** 2; if (d < 4.8) { P.set(i, M.putz, d < 3 ? 0.9 : 0.4, 0, 0, 0.02); if (d < 3) P.glow(i, 0.8); } }); P.window(vx - 4.8, 109, vx - 2, 114, M.glas); house(vx + 10, 126, 18, 11, { rh: 10, win: [[0.25, 0.5, 2.6, 5], [0.5, 0.5, 2.6, 5], [0.75, 0.5, 2.6, 5]], depth: 0.02 }); P.lamp(vx - 3.4, 103, 16, 0.5);
      house(vx + 33, 131, 19, 13, { style: "fach", rh: 13, chimney: -0.22, win: [[0.27, 0.34, 4, 4.4], [0.72, 0.34, 4, 4.4], [0.72, 0.78, 4, 3.4]], door: 0.3 }); if (wide) { house(vx + 56, 133, 16, 10, { gable: 1, style: "brett", wall: M.holz, rh: 11, win: [[0.5, -0.32, 3.2, 3.4], [0.26, 0.45, 3.4, 4]], door: 0.68, tone: 0.06 }); house(vx - 56, 122, 17, 12, { gable: 1, style: "fach", rh: 12, win: [[0.5, -0.3, 3.4, 3.6], [0.27, 0.5, 3.6, 4], [0.73, 0.5, 3.6, 4]] }); }
      for (const [x, y, q] of [[vx - 20, 127, 11], [vx + 21, 131, 10], [vx + 46, 135, 9], [vx - 46, 125, 12]]) P.bush(M.laub, x, y, q, q * 0.7);
      for (const x of [vx + 2, vx + 44, vx - 30]) { const y = 138 - 8 * sm(vx + 10, vx - 50, x); P.line(x, y, x, y - 11, 1, 1, (X, Y, i) => P.set(i, M.holz, 0.3, 0, 0, 0)); P.window(x - 1.4, y - 14, x + 1.6, y - 10.6, M.glas); P.lamp(x, y - 12, 18, 0.6); }

      // Boot auf dem Fluss
      const bx = wide ? 26 : 26; P.poly([[bx - 15, 148], [bx + 15, 147], [bx + 11, 153.6], [bx - 10, 154]], (x, y, i, u, v) => P.set(i, M.boot, (v < 0.28 ? 0.86 : 0.55) - v * 0.3, v < 0.25 ? 0.8 : 0, 0, 0)); P.line(bx - 2, 148, bx - 2, 124, 1.1, 0.9, (x, y, i) => P.set(i, M.holz, 0.5, 0, 0, 0)); P.poly([[bx - 0.8, 126], [bx + 13, 144], [bx - 0.8, 145]], (x, y, i, u, v) => P.set(i, M.putz, 0.82 - u * 0.25 - (floor(y / 4) % 2 ? 0.08 : 0), 0, 0, 0)); P.poly([[bx - 3, 128], [bx - 11, 144.5], [bx - 3, 145]], (x, y, i, u) => P.set(i, M.boot, 0.72 + u * 0.2, 0, 0, 0)); P.lantern(M.holz, M.glas, bx - 12, 145, 1);

      // rechts vorn: Hang mit herbstlichen Bäumen, unten Wiese und Schilf
      const near = (x) => (wide ? 174 : 205) - 42 * sm(w2 * 0.34, w2 * 0.98, x) - 16 * sm(-w2 * 0.55, -w2, x) + 3 * vn(x * 0.09, 2, 40); P.meadow(M.gras, -w2, w2, near, B, { flowers: 0.035, bloom: M.blume, seed: 47, fade: 0.004 });
      const tree = (x, y, h, k, sd) => { const t = P.trunk(x, y, h, 7 * k, { mat: M.holz, levels: 3, spread: 0.66 }), b = t.map((q) => [q[0], q[1], 6 * k, 4.4 * k]); for (const [a, c, q] of [[-24, -52, 11], [20, -56, 12], [-8, -70, 14], [10, -74, 12], [-28, -40, 9], [28, -42, 10], [-14, -46, 12], [12, -48, 13], [0, -58, 15]]) b.push([x + a * k, y + c * k, q * 1.15 * k, q * 0.76 * k]); P.crown(M.laub, b, { seed: sd, sway: 0.85 }); };
      if (wide) { tree(w2 - 50, near(w2 - 50) + 4, 26, 0.86, 7); tree(w2 - 14, near(w2 - 14) + 6, 32, 1.12, 8); P.fir(M.tanne, w2 - 78, near(w2 - 78) + 4, 34, 16, { wood: M.holz }); P.fir(M.tanne, -w2 + 8, near(-w2 + 8) + 6, 58, 25, { wood: M.holz, tone: -0.05 }); P.fir(M.tanne, -w2 + 27, near(-w2 + 27) + 6, 40, 18, { wood: M.holz, tone: -0.05 }); } else tree(w2 - 12, near(w2 - 12) + 6, 26, 0.9, 8);
      for (let k = 0; k < W * 0.42; k++) { const x = -w2 + r() * W, y0 = near(x) + 2 + r() * 3, h = 4 + r() * 9, a = (r() - 0.5) * 3; P.line(x, y0, x + a, y0 - h, 0.7, 0.5, (X, Y, i, u) => P.set(i, M.gras, 0.32 + u * 0.5, 0.35, 0.5 * u, 0)); } for (const [x, q] of [[-w2 * 0.40, 9], [-w2 * 0.32, 6], [w2 * 0.30, 9], [w2 * 0.22, 5]]) P.stone(M.stein, x, near(x) + 1, q, q * 0.62);

      // Zug: Lok rechts, Tender, vier Wagen
      P.sprite(V.len + 4, 20, 0.12, (Q) => { const b = 19.4, x1 = V.len / 2, box = (a, t, c, d, mt, f) => Q.each(a, b - t, c, b - d, (x, y, i, k, z) => Q.set(i, mt, f(x, y, k, z), 0, 0, 0)), rad = (x, q) => Q.each(x - q, b - 2 * q, x + q, b, (X, Y, i) => { const d = Math.hypot(X - x, Y - b + q); if (d < q) Q.set(i, M.lok, d > q - 0.9 ? 0.55 : d < 0.8 ? 0.7 : 0.12, 0, 0, 0); });
        for (let k = 0; k < 4; k++) { const a = -x1 + 1 + k * 23.4, c = a + 21.6; box(a, 14, c, 3, k === 1 ? M.gold : M.rot, (x, y) => (y < b - 12.6 ? 0.86 : 0.62) - (y > b - 5.4 ? 0.22 : 0) - (abs(y - b + 6) < 0.6 ? -0.25 : 0)); box(a - 0.6, 15.4, c + 0.6, 13.6, M.lok, () => 0.55); Q.each(a, b - 15.6, c, b - 14.4, (x, y, i) => Q.snowAt(i, 0.95)); for (let j = 0; j < 4; j++) Q.window(a + 1.9 + j * 5, b - 12, a + 4.6 + j * 5, b - 7.4, M.gold); box(c, 5, c + 1.8, 3.6, M.lok, () => 0.2); for (const q of [3.4, 7.4, 14.2, 18.2]) rad(a + q, 1.7); }
        const t = x1 - 34; box(t, 9.6, t + 10, 3, M.lok, (x, y) => 0.5 - (y > b - 5 ? 0.2 : 0)); box(t + 0.8, 11, t + 9.2, 9.4, M.lok, (x, y, k, z) => 0.1 + 0.2 * hash(k, z, 3)); rad(t + 2.6, 1.7); rad(t + 7.2, 1.7); box(t + 10, 5, t + 11.4, 3.6, M.lok, () => 0.2);
        const l = t + 11.4; box(l, 16, l + 7.4, 3.4, M.lok, (x, y) => 0.56 - (y > b - 6 ? 0.18 : 0)); box(l - 0.9, 17.2, l + 8.4, 15.6, M.rot, () => 0.66); Q.window(l + 1.6, b - 14.2, l + 5.6, b - 9.6, M.gold); box(l + 7, 12.4, l + 20, 5, M.lok, (x, y) => 0.78 - (y - b + 12.4) * 0.085); for (const q of [9.6, 13.4, 17.4]) box(l + q, 12.4, l + q + 0.9, 5, M.gold, () => 0.62); box(l + 6, 5, l + 21.4, 3.4, M.rot, () => 0.6); box(l + 16.4, 17, l + 18.6, 12.2, M.lok, () => 0.42); box(l + 15.8, 18, l + 19.2, 16.6, M.lok, () => 0.66); box(l + 11.4, 14.2, l + 13.4, 12.2, M.gold, () => 0.72); Q.each(l + 19.8, b - 11.4, l + 21.6, b - 9, (x, y, i) => { Q.set(i, M.gold, 0.95, 0, 0, 0); Q.glow(i, 1); }); Q.poly([[l + 20.6, b - 4], [l + 23, b - 0.2], [l + 20.2, b - 0.2]], (x, y, i) => Q.set(i, M.rot, 0.5, 0, 0, 0)); for (const q of [3, 8.4, 13]) rad(l + q, 2.7); rad(l + 18, 1.6); box(l + 3, 3.2, l + 13, 2.4, M.gold, () => 0.8); });
    },
  });
  function abs(v) { return v < 0 ? -v : v; }
})();
