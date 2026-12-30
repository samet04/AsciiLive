// Hütte am See – ein gemalter Bergsee, in dem sich Gipfel, Wald und eine kleine Hütte spiegeln. Tag und Nacht wechseln, dann kommt die nächste Jahreszeit.
AsciiPaint({
  line: 118, horizon: 88, seed: 12, still: 8, stillHour: 9.4, stillSeason: 2,
  ramps: {
    WATER: { fr: "0c3450,14506e,24788e,4aa6ae,96d6cf,eafcf4", he: "10304a,1c4a66,346c84,6496a0,a8c8c4,f4f6e6", wi: "14284c,24406c,3e6490,6c92b6,a8c4dc,eef6ff" },
    fern: { fr: "5a6ea6,6f86ba,8aa2ce,a8bfe0,c6d8ee,e8f1fa", he: "66699c,7c7fae,9a99c0,bab4cf,d8cbd8,f2e6e6" },
    berg: { fr: "2b3560,3c4a78,54668f,7486a6,9fb0c0,d8e0de", he: "33335c,494872,656086,877f98,b3a3aa,e2d0c4", wi: "28305c,3a4676,54648f,7a8cae,a6b8d2,dfe9f5" },
    wald: { fr: "0c2a2c,143c38,1f5444,327050,56925c,92bc72", so: "0a2628,113833,1a503e,2a6a48,468852,7cae62", he: "142a2e,1f3f3c,365a40,5c7a44,96964a,ccb45a", wi: "122a40,1f3f58,345a72,557e92,86a8b6,c4d8de" },
    tanne: { fr: "081f22,0f302e,184638,286044,4a8250,84ac62", he: "0a1e24,122f32,1f473c,35603f,5f7f48,9aa058", wi: "0c2034,16344c,264e66,42708a,74a0b4,b4d0da" },
    laub: { fr: "2a5a34,3f7c3c,62a044,92c456,c4e07a,eef8b0", so: "184828,28682f,42883a,68a848,9cc85c,d2e688", he: "6e1f1c,a03620,cc5a22,ea8a2a,f8bc48,ffe88c", wi: "7488b4,94a8cc,b4c8e2,d2e0f0,eaf2fa,ffffff" },
    gras: { fr: "1c4a2c,2f6c34,4c8e3c,78b04a,aed060,e2ee94", so: "1a4428,2c622e,468238,70a244,a4c25a,dce28a", he: "4a3a24,6e5228,96722e,be963c,dcba58,f4e08c", wi: "6478ac,8698c4,a8badc,c8d8ee,e4eef8,fdfeff" },
    blume: { fr: "f4a8c8,ffd0e0,fff0a0,ffffff", so: "e86a5a,ffb84a,ffe46a,fff6d0", he: "b0502a,d8842e,e8b048,f4d47a", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
    holz: { fr: "2a1a1c,46292a,6a3f32,92603f,bb8a56,e0ba80" },
    dach: { fr: "1e2034,2f344e,464e68,626c84,8a94a4,b8c0c4" },
    stein: { fr: "26304a,3a4660,56637a,7a8794,a4aeb2,d2d8d2" },
    glas: { fr: "1c2a44,34507a,6c94b4,b4d8e4" },
    boot: { fr: "4a1c1c,7a2c24,b04630,d8704a,f0a878,ffe0c0" },
  },
  paint(P, M) {
    const { W, vn, fbm, sm, r, hash } = P, L = 118, w2 = W / 2, B = P.bottom;
    // Berge: eine blasse Kette, davor der große Gipfel rechts der Mitte
    P.peaks(M.fern, (x) => 74 - 24 * fbm(x * 0.016 + 4, 1, 3, 4) - 12 * Math.exp(-(((x + 96) / 50) ** 2)), L, { scale: 0.045, seed: 3, depth: 0.62, snow: 0.95 });
    const top = (x) => { const a = Math.abs(x - 34), b = Math.abs(x + 58); return Math.min(26 + a * 0.70 + 7 * vn(x * 0.12, 2, 8) + 3 * vn(x * 0.4, 1, 9), 52 + b * 0.52 + 6 * vn(x * 0.11, 5, 8), 82 + 7 * vn(x * 0.05, 3, 4)); };
    P.peaks(M.berg, top, L, { scale: 0.036, seed: 9, depth: 0.30, k: 1.25, snow: 1.25 });
    // Waldhänge
    const hill = (x) => 101 - 13 * sm(20, 150, Math.abs(x + 12)) - 5 * vn(x * 0.04, 9, 2); P.ground(-w2, w2, hill, L, (x, y, i, d, c, q) => P.set(i, M.wald, 0.34 + (hash(c >> 1, q, 4) - 0.5) * 0.25, 0.45, 0, 0.20));
    for (let k = 0; k < W * 0.62; k++) { const x = -w2 + r() * W, h = 7 + r() * 6; P.fir(M.wald, x, hill(x) + 4 + r() * 5, h, h * 0.55, { depth: 0.22 - r() * 0.08, sway: 0.1, tone: (r() - 0.5) * 0.16 }); }
    for (let k = 0; k < W * 0.34; k++) { const x = -w2 + r() * W, h = 10 + r() * 9; P.fir(M.tanne, x, L - 3 + r() * 3, h, h * 0.52, { depth: 0.10, sway: 0.2, tone: (r() - 0.5) * 0.14 }); }
    // Laubbäume am Ufer gegenüber
    for (const [x, s] of [[-24, 1], [-8, 0.72], [66, 0.9], [84, 1.15], [104, 0.8], [-118, 1.1], [-136, 0.8], [132, 1]]) if (Math.abs(x) < w2) P.crown(M.laub, [[x - 5 * s, L - 9 * s, 6 * s, 6 * s], [x + 5 * s, L - 8 * s, 6 * s, 6 * s], [x, L - 13 * s, 7 * s, 6.5 * s]], { seed: x + 300, sway: 0.3, depth: 0.08 });
    // Wasser
    P.each(-w2, L, w2, B, (x, y, i) => { P.set(i, M.WATER, 0.5, 0, 0, 0); P.extra(i, 1); });
    // Uferlinie gegenüber
    P.each(-w2, L - 2, w2, L + 0.6, (x, y, i, c) => { if (y > L - 1.5 * vn(x * 0.2, 3, 5)) P.set(i, M.stein, 0.25 + 0.5 * hash(c, 3, 3), 0.7, 0, 0.05); });

    // Landzunge links mit der Hütte
    const shore = (x) => 112 + 0.0 * x + 30 * sm(-58, -14, x) + 2.4 * vn(x * 0.12, 1, 12) - 10 * sm(-90, -150, x), land = (x, y) => y < 141 + 5 * vn(x * 0.04, 4, 6) - 24 * sm(-62, -16, x) + 30 * sm(-84, -150, x);
    P.meadow(M.gras, -w2, -10, shore, B, { inside: land, flowers: 0.05, bloom: M.blume, seed: 31, fade: 0.010 });
    P.each(-w2, 104, 0, B, (x, y, i, c, q) => { if (P.mat(i) === M.gras && !(land(x, y + 2.4) && shore(x) < y + 2)) P.set(i, M.stein, 0.28 + 0.4 * hash(c, q, 8), 0.55, 0, 0); });
    for (const [x, h] of [[-150, 58], [-134, 66], [-118, 52], [-104, 60]]) P.fir(M.tanne, x, 113, h, h * 0.42, { wood: M.holz, depth: 0.04 });
    // Hütte: Giebel zum See
    const hx = -72, hy = 119; P.poly([[hx - 21, hy - 15], [hx + 5, hy - 15], [hx + 5, hy + 1], [hx - 21, hy + 1]], (x, y, i, u, v, c, q) => P.set(i, M.holz, 0.52 - (Math.floor(v * 6 * 1.0) !== Math.floor((v - 0.5 / 16 / P.U * 1.0) * 6) ? 0.26 : 0) + 0.12 * vn(x * 0.5, y * 3, 3) - v * 0.10, 0, 0, 0));
    P.poly([[hx + 5, hy - 15], [hx + 14, hy - 27], [hx + 23, hy - 15], [hx + 23, hy + 1], [hx + 5, hy + 1]], (x, y, i, u, v, c, q) => P.set(i, M.holz, 0.36 - (c % 3 === 0 ? 0.14 : 0) + 0.10 * vn(x * 2, y * 0.3, 4) - v * 0.08, 0, 0, 0));
    P.poly([[hx - 25, hy - 13], [hx - 15, hy - 28], [hx + 14, hy - 28], [hx + 4, hy - 13]], (x, y, i, u, v, c, q) => P.set(i, M.dach, 0.74 - v * 0.30 - (q % 3 === 0 ? 0.16 : 0) - (hash((c + (q / 3 | 0) * 2) >> 2, q / 3 | 0, 3) > 0.6 ? 0.08 : 0), 1, 0, 0));
    for (const [a, b] of [[[hx + 14, hy - 28.5], [hx + 25.5, hy - 13]], [[hx + 14, hy - 28.5], [hx + 3, hy - 13]]]) P.line(a[0], a[1], b[0], b[1], 2.2, 2.2, (x, y, i) => P.set(i, M.dach, 0.62, 1, 0, 0));
    P.poly([[hx - 12, hy - 36], [hx - 7, hy - 36], [hx - 7, hy - 24], [hx - 12, hy - 24]], (x, y, i, u, v, c, q) => P.set(i, M.stein, 0.55 - u * 0.25 + (hash(c >> 1, q >> 1, 2) - 0.5) * 0.3, v < 0.15 ? 1 : 0, 0, 0));
    P.window(hx - 17, hy - 11, hx - 11, hy - 5, M.glas); P.window(hx - 6, hy - 11, hx, hy - 5, M.glas); P.window(hx + 10.5, hy - 12, hx + 17.5, hy - 6, M.glas); P.window(hx + 12.5, hy - 21, hx + 15.5, hy - 17.5, M.glas);
    P.lamp(hx - 9, hy - 6, 22, 0.55); P.lamp(hx + 14, hy - 5, 26, 0.7);
    // Steg mit Laterne
    const py = 128; for (let k = 0; k < 6; k++) { const x = -52 + k * 9.4; P.line(x, py, x, py + 7.5 - k * 0.2, 1.5, 1.5, (X, Y, i, u, v) => P.set(i, M.holz, 0.24 - v * 0.14, 0, 0, 0)); }
    P.poly([[-58, py - 3.2], [-2, py - 2.4], [2, py + 1.6], [-58, py + 1.4]], (x, y, i, u, v, c) => P.set(i, M.holz, (v < 0.62 ? 0.66 : 0.30) - (c % 4 === 0 ? 0.22 : 0) + 0.12 * hash(c >> 2, 1, 5), v < 0.6 ? 0.85 : 0.1, 0, 0));
    P.line(-6, py - 2, -6, py - 17, 1.2, 1.0, (x, y, i, u, v) => P.set(i, M.holz, 0.3 - v * 0.15, 0, 0, 0)); P.window(-7.8, py - 21, -4.2, py - 16.5, M.glas); P.line(-8.6, py - 21.4, -3.4, py - 21.4, 1.1, 1.1, (x, y, i) => P.set(i, M.dach, 0.4, 0.9, 0, 0)); P.lamp(-6, py - 18, 30, 0.8); P.lamp(-6, py + 6, 20, 0.35);
    // Boot
    P.poly([[10, 135], [36, 134], [32, 141], [15, 141.5]], (x, y, i, u, v) => P.set(i, M.boot, (v < 0.28 ? 0.85 : 0.52) - v * 0.28 - (u > 0.8 ? 0.1 : 0), v < 0.25 ? 0.8 : 0, 0, 0)); P.line(14, 136.4, 32, 135.8, 1.1, 1.1, (x, y, i) => P.set(i, M.holz, 0.12, 0, 0, 0)); P.line(20, 139, 41, 131, 0.8, 0.8, (x, y, i) => P.set(i, M.holz, 0.72, 0.4, 0, 0));
    // Vordergrund: rechts ein großer Laubbaum, unten Schilf und Steine
    const near = (x) => 172 - 34 * sm(w2 * 0.30, w2 * 1.02, x) - 8 * sm(-w2 * 0.5, -w2, x) + 3 * vn(x * 0.08, 2, 40); P.meadow(M.gras, -w2, w2, near, B, { flowers: 0.07, bloom: M.blume, seed: 47, fade: 0.006 });
    const tx = Math.min(w2 - 34, 118), ty = near(tx) + 5; if (W > 170) {
      P.stone(M.stein, tx - 30, near(tx - 30) + 4, 9, 6); const tips = P.trunk(tx, ty, 34, 8.5, { mat: M.holz, levels: 3, spread: 0.66 });
      const b = tips.map((q) => [q[0], q[1], 6.5, 4.6]); for (const [x, y, q] of [[-30, -66, 13], [26, -72, 14], [-10, -88, 16], [12, -92, 14], [-38, -50, 12], [36, -52, 13], [-20, -56, 14], [18, -60, 15], [0, -72, 17], [-32, -40, 9], [34, -38, 9], [-8, -50, 12]]) b.push([tx + x, ty + y + 8, q * 1.12, q * 0.74]); P.crown(M.laub, b, { seed: 5, sway: 0.9 });
    }
    for (let k = 0; k < W * 0.5; k++) { const x = -w2 + r() * W, y0 = near(x) + 2 + r() * 4, h = 5 + r() * 11, a = (r() - 0.5) * 3; P.line(x, y0, x + a, y0 - h, 0.7, 0.5, (X, Y, i, u) => P.set(i, M.gras, 0.35 + u * 0.5, 0.35, 0.5 * u, 0)); if (r() < 0.25) P.line(x + a, y0 - h, x + a * 1.1, y0 - h - 2.6, 1.3, 1.1, (X, Y, i) => P.set(i, M.holz, 0.5, 0.5, 0.5, 0)); }
    for (const [x, w] of [[-w2 * 0.62, 12], [-w2 * 0.50, 7], [w2 * 0.18, 9], [w2 * 0.27, 6]]) P.stone(M.stein, x, near(x) + 1, w, w * 0.6);
  },
});
