// Wassermühle – eine gemalte alte Mühle am Teich. Über eine Holzrinne läuft Wasser auf das Mühlrad, das sich dreht; Lichtstrahlen fallen durch die Eiche, nachts leuchten Fenster und Laternen.
AsciiPaint({
  line: 128, horizon: 84, seed: 63, still: 9, stillHour: 9.6, stillSeason: 2, rays: 0.7, petals: 46, petal: [1, 0.90, 0.94],
  ramps: {
    WATER: { fr: "0e3a48,175662,2c7e80,56a89c,a0d6c0,effff0", he: "14303e,224c58,40706e,74988a,b0c0a2,f6f0d8", wi: "18305a,28507c,4a789e,7aa2c2,b2d0e6,f4faff" },
    fern: { fr: "6488a4,7ca0b4,98b8c2,b6d0cc,d2e4d6,eef4e4", he: "80709a,9c86a4,baa0aa,d4bcb0,e8d6c0,f8eedc", wi: "7084b4,8a9ec8,a8bada,c6d4ea,dee8f4,f6fafe" },
    huegel: { fr: "2e6656,417e60,5c9c6a,80ba78,a8d28c,d2e8ac", so: "22584a,347054,4e8e5e,70ae6c,9ac880,c6e09e", he: "6a4a3c,8a6240,ae8046,ceA254,e4c472,f4e2a4", wi: "5c76a8,7a92be,9cb2d4,bccce4,dae4f2,f6fafe" },
    wald: { fr: "0f3a30,1c5238,307044,509252,80b264,b8d48a", so: "0b3028,164630,285f3a,427e46,6a9e56,a4c678", he: "4c241e,743a20,9e5a26,c68434,e2ae4e,f4d884", wi: "1c3654,30506e,506f8c,7894ac,a8bed0,dce8f0" },
    laub: { fr: "1a4c2a,2f6e34,539640,86be50,bedc72,eef6ae", so: "0e3a24,1a5430,2e7638,549a44,8cc058,d4e482", he: "641e18,96381a,c45c22,e68a2c,f8bc4e,ffe898", wi: "6c80b0,8ea2ca,b0c4e2,cfdef0,e8f1fa,ffffff" },
    gras: { fr: "17462c,286432,46883c,74ae4c,aad062,e2ee94", so: "123c28,20582e,3a7836,629c44,98c05c,d4e082", he: "46341e,68502a,907030,ba963e,dabc5c,f4e294", wi: "6478ac,8698c4,a8bcdc,c8d8ee,e4eef8,ffffff" },
    blume: { fr: "f4a0c4,ffd0e2,fff0a0,ffffff", so: "e4584e,ffb04a,ffe46a,fff8d8", he: "b0482a,dc7e32,f0b44e,f8dc84", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
    holz: { fr: "22161a,3e2628,623c30,8c5c3e,b88856,e0b880" },
    putz: { fr: "6e6470,968a8c,bfb2a4,dfd3b8,f4ead0,fffbea" },
    ziegel: { fr: "3a1a20,64282a,923e30,bc5c3c,dc8854,f6bc84" },
    stein: { fr: "222a38,384450,566470,7c8a8c,a8b2a6,d8dcc8" },
    glas: { fr: "2c3448,4c5a68,86949a,c8d4cc" },
  },
  paint(P, M) {
    const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, L = 128, { abs, exp, max, min, sin, cos, floor, PI } = Math, wide = W > 200;
    // Ferne Berge, Felder und Waldränder
    P.peaks(M.fern, (x) => 62 - 16 * exp(-(((x + 40) / 50) ** 2)) - 10 * exp(-(((x - 70) / 40) ** 2)) + 7 * vn(x * 0.06, 3, 5), 110, { scale: 0.04, seed: 51, depth: 0.60, snow: 0.8 });
    const h1 = (x) => 82 - 9 * vn(x * 0.022, 1, 7) - 5 * sin(x * 0.03 + 1), h2 = (x) => 96 - 8 * vn(x * 0.03, 5, 7) - 7 * sm(10, 130, -x);
    P.ground(-w2, w2, h1, L, (x, y, i, d, c, q) => { const f = floor((x + d * 1.6 + 400) / 34), k = hash(f, floor(d / 11), 3); P.set(i, M.huegel, 0.40 + (k - 0.5) * 0.46 + ((d * 1.1 + x * 0.3) % 3 < 1 && k > 0.5 ? -0.10 : 0) + (d < 1.4 ? 0.16 : 0), 0.7, 0, 0.42); });
    for (let k = 0; k < W * 0.20; k++) { const x = -w2 + r() * W, y = h1(x) + 2 + r() * 12, q = 2 + r() * 2.4; P.crown(M.wald, [[x - q, y, q * 1.3, q], [x + q, y, q * 1.3, q], [x, y - q * 0.8, q * 1.3, q]], { seed: k + 30, sway: 0.05, depth: 0.36 }); }
    P.ground(-w2, w2, h2, L, (x, y, i, d, c, q) => P.set(i, M.huegel, 0.34 + (fbm(x * 0.05, y * 0.12, 3, 3) - 0.5) * 0.5 + (d < 1.4 ? 0.12 : 0), 0.7, 0, 0.26)); for (let k = 0; k < W * 0.32; k++) { const x = -w2 + r() * W, y = h2(x) + 5 + r() * 14, q = 3.4 + r() * 3.6; P.crown(M.wald, [[x - q * 0.8, y, q, q], [x + q * 0.8, y, q, q], [x, y - q, q * 1.1, q * 1.1]], { seed: k + 130, sway: 0.1, depth: 0.22 }); }
    // Dorfkirche am Hang
    if (wide) { P.house(141, 101, 9, 9, { wall: M.putz, roof: M.ziegel, beam: M.holz, glass: M.glas, rh: 6, depth: 0.24, tone: -0.02, win: [[0.3, 0.5, 1.6, 3], [0.7, 0.5, 1.6, 3]], light: 0.25 }); P.each(131.5, 85, 137, 101, (x, y, i) => P.set(i, M.putz, 0.68 - (x - 134) * 0.05, 0, 0, 0.24)); P.poly([[130.5, 85], [134.2, 69], [138, 85]], (x, y, i, u) => P.set(i, M.ziegel, 0.66 - u * 0.35, 0.8, 0, 0.24)); P.window(133.3, 88, 135.2, 91, M.glas); }

    // Teich mit Spiegelbild
    P.each(-w2, L, w2, B, (x, y, i) => { P.set(i, M.WATER, 0.5, 0, 0, 0); P.extra(i, 1); });
    // Ufer hinten
    const mx = wide ? 74 : 40, back = (x) => 119 - 4 * sm(-10, -80, x) + 2 * vn(x * 0.10, 4, 8); P.meadow(M.gras, -w2, w2, back, L, { flowers: 0.05, bloom: M.blume, seed: 14, fade: 0.01 }); P.each(-w2, L - 2.4, w2, L + 0.8, (x, y, i, c) => { if (y > L - 1.8 * vn(x * 0.25, 3, 5) - 0.4) P.set(i, M.stein, 0.22 + 0.5 * hash(c >> 1, 3, 3), 0.7, 0, 0.02); });

    // linker Hang, von dem die Wasserrinne kommt
    const gx = mx - 30, bankX = gx - (wide ? 66 : 36), bank = (x) => 84 + 36 * sm(bankX - 6, bankX + 26, x) - 12 * sm(bankX - 20, bankX - 90, x) + 2 * vn(x * 0.16, 2, 4);
    P.meadow(M.gras, -w2, bankX + 30, bank, L, { flowers: 0.02, bloom: M.blume, seed: 17, fade: 0.007 }); P.rock(M.stein, bankX - 14, 84, bankX + 26, L, (x, y) => min(y - bank(x) - 2.5, 13 - abs(x - bankX - 6 - (y - 90) * 0.35) + 3 * vn(y * 0.3, 1, 2)), { seed: 6, bw: 7, bh: 6 });

    // Weg mit Zaun und Büschen am Hang
    const way = (y) => bankX - 26 - 34 * sm(86, 126, y) + 9 * sin(y * 0.13); P.each(-w2, 78, bankX, L - 3, (x, y, i, c, q) => { if (P.mat(i) !== M.gras) return; const d = abs(x - way(y)) - 1.4 - 4.4 * sm(80, 126, y); if (d < 0) P.set(i, M.putz, 0.34 + 0.24 * vn(x * 0.4, y * 0.9, 5) + (hash(c, q, 4) - 0.5) * 0.12, 0.6, 0, 0); else if (d < 1.3) P.dim(i, 0.72); });
    for (let k = 0; k < 9; k++) { const y = 88 + k * 4.4, x = way(y) + 4 + 5 * sm(80, 126, y), h = 4 + k * 0.5; P.line(x, y, x, y - h, 1.1, 1.1, (X, Y, i, u, v) => P.set(i, M.holz, 0.62 - v * 0.2, u > 0.8 ? 0.9 : 0, 0, 0)); if (k) { const y1 = y - 4.4, x1 = way(y1) + 4 + 5 * sm(80, 126, y1); for (const q of [0.35, 0.8]) P.line(x, y - h * q, x1, y1 - (h - 0.5) * q, 0.8, 0.7, (X, Y, i) => P.set(i, M.holz, 0.56, 0.5, 0, 0)); } }
    for (const [x, y, q] of [[bankX - 3, 97, 13], [bankX - 14, 121, 15], [bankX - 78, 100, 20], [bankX - 92, 118, 24]]) P.bush(M.laub, x, y, q, q * 0.6, { depth: 0.02 });

    // Mühle: Steinsockel, darüber Fachwerk, ein Anbau und das Rad an der linken Wand
    const by = L - 1; P.house(mx + 43, by - 2, 28, 17, { wall: M.stein, roof: M.ziegel, beam: M.holz, glass: M.glas, stone: M.stein, style: "stein", rh: 13, chimney: 0.18, win: [[0.28, 0.48, 5, 5.4]], door: 0.72, dh: 9, dw: 2.6, tone: 0.04, light: 0.5 });
    P.each(mx - 26, by - 20, mx + 29, by + 0.6, (x, y, i) => { const z = floor(y / 2.8), k = floor(x / 4.4 + (z % 2) * 0.5); P.set(i, M.stein, 0.54 - (x - mx) * 0.005 + (hash(k, z, 9) - 0.5) * 0.36 - (y / 2.8 - z < 0.2 ? 0.2 : 0) - (x / 4.4 + (z % 2) * 0.5 - k < 0.13 ? 0.14 : 0), 0, 0, 0); });
    P.house(mx + 1.5, by - 20, 58, 19, { wall: M.putz, roof: M.ziegel, beam: M.holz, glass: M.glas, stone: M.stein, style: "fach", rh: 23, chimney: -0.26, hip: 0.20, over: 3.4, win: [[0.12, 0.29, 5.4, 6], [0.38, 0.29, 5.4, 6], [0.63, 0.29, 5.4, 6], [0.88, 0.29, 5.4, 6]], light: 0.42 });
    P.house(mx + 5, by - 38, 14, 5, { gable: 1, rh: 8, wall: M.holz, roof: M.ziegel, beam: M.holz, glass: M.glas, win: [[0.5, 0.05, 4.6, 5]], light: 0.35, tone: 0.06 });
    P.each(mx + 5, by - 14, mx + 12, by, (x, y, i, c) => { const v = (y - by + 14) / 14, u = (x - mx - 8.5) / 3.5; if (v < 0.25 && u * u + ((0.25 - v) * 4) ** 2 > 1) return; P.set(i, M.holz, 0.34 + (c % 3 ? 0.10 : -0.04), 0, 0, 0); }); P.window(mx + 17, by - 13, mx + 23, by - 7.5, M.glas); P.window(mx - 7, by - 13, mx - 1.5, by - 7.5, M.glas); P.lantern(M.holz, M.glas, mx + 2.2, by - 11, 1.2); P.lantern(M.holz, M.glas, mx + 14.6, by - 11, 1.2);

    // Rinne auf Holzböcken, das Wasser fällt auf das Rad
    const ry = 82, x0 = bankX + 2, x1 = gx + 5, WR = 23; for (let k = 0; k < 3; k++) { const x = lerp(x0 + 12, gx - WR - 5, k / 2); P.line(x, ry + 4, x - 3, L + 1, 1.6, 1.8, (X, Y, i, u, v) => P.set(i, M.holz, 0.38 - v * 0.2, 0, 0, 0)); P.line(x, ry + 4, x + 3, L + 1, 1.6, 1.8, (X, Y, i, u, v) => P.set(i, M.holz, 0.32 - v * 0.2, 0, 0, 0)); P.line(x - 3, ry + 24, x + 3, ry + 24, 1.2, 1.2, (X, Y, i) => P.set(i, M.holz, 0.5, 0.6, 0, 0)); }
    P.wheel(M.holz, gx, 108, WR, L + 1.5); P.each(x0, ry - 1.6, x1, ry + 4, (x, y, i, c) => { if (y < ry - 0.4) { P.set(i, M.WATER, 0.75, 0.3, 0, 0); P.extra(i, 0.55); } else P.set(i, M.holz, 0.66 - (y - ry) * 0.09 - (floor(x / 7) !== floor((x - 0.8) / 7) ? 0.24 : 0), y < ry + 0.8 ? 0.8 : 0, 0, 0); });
    P.each(x1, ry - 1.6, x1 + 4.6, ry + 9, (x, y, i) => { const f = (y - ry + 1.6) / 10.6, e = x1 + 4.4 * Math.sqrt(f); if (x < e + 0.4 && x > e - 3.6 * (0.4 + f)) { P.set(i, M.FALL, 0.7, 0.2, 0, 0); P.extra(i, 0.2 + f * 0.6); } });
    P.each(gx - 26, L - 7, gx + 26, L + 9, (x, y, i) => { if (P.mat(i) > 2) P.extra(i, 0.55 * exp(-(((x - gx) / 15) ** 2) - (((y - L) / 4) ** 2))); });
    P.line(gx + 1, 108, mx - 25, 108, 3, 3, (x, y, i, u, v) => P.set(i, M.holz, 0.5 - v * 0.2, 0, 0, 0));

    // Steg rechts, Enten-Boot und Laternenpfähle
    const post = (x, y, h) => { P.line(x, y, x, y - h, 1.3, 1.1, (X, Y, i, u, v) => P.set(i, M.holz, 0.40 - v * 0.2, 0, 0, 0)); P.line(x, y - h, x + 4.4, y - h, 0.9, 0.9, (X, Y, i) => P.set(i, M.holz, 0.55, 0.8, 0, 0)); P.lantern(M.holz, M.glas, x + 4, y - h + 3.6, 1.25); };
    post(mx - 34 - WR * 0 + 6 + 78, L - 1, 19); if (wide) post(bankX - 18, bank(bankX - 18) + 2, 17);
    const sx = mx + 14, sy = 137; for (let k = 0; k < 5; k++) P.line(sx + k * 7, sy, sx + k * 7, sy + 7, 1.5, 1.5, (X, Y, i, u, v) => P.set(i, M.holz, 0.26 - v * 0.14, 0, 0, 0)); P.poly([[sx - 2, sy - 3], [sx + 4, sy - 9], [sx + 9, sy - 9], [sx + 30, sy - 3], [sx + 30, sy + 1.4], [sx - 2, sy + 1.4]], (x, y, i, u, v, c) => P.set(i, M.holz, (y < sy - 0.4 ? 0.66 : 0.30) - (c % 4 === 0 ? 0.2 : 0) + 0.12 * hash(c >> 2, 1, 5), y < sy - 0.4 ? 0.85 : 0.1, 0, 0));

    // Vordergrund: Wiese, Schilf, Steine, links die alte Eiche
    const near = (x) => (wide ? 173 : 200) - 30 * sm(-w2 * 0.30, -w2, x) - 20 * sm(w2 * 0.55, w2 * 1.02, x) + 3 * vn(x * 0.09, 2, 40); P.meadow(M.gras, -w2, w2, near, B, { flowers: 0.03, bloom: M.blume, seed: 47, fade: 0.004 });
    P.each(-w2, 130, w2, B, (x, y, i, c, q) => { if (P.mat(i) === M.gras && y < near(x) + 1.6) P.set(i, M.gras, 0.2 + 0.2 * hash(c, q, 8), 0.5, 0, 0); });
    const tx = -w2 + (wide ? 34 : 10), ty = near(tx) + 5, tips = P.trunk(tx, ty, wide ? 62 : 58, 15, { mat: M.holz, levels: 3, spread: wide ? 0.78 : 0.5, lean: wide ? 0.02 : -0.01 }), b = tips.map((q) => [q[0], q[1], 8, 5.4]); for (const [x, y, q] of [[-24, -92, 16], [6, -112, 19], [34, -112, 18], [60, -104, 15], [-30, -122, 18], [84, -112, 13], [18, -96, 16], [48, -92, 13], [-10, -138, 20], [30, -134, 20], [62, -126, 17], [98, -124, 12], [76, -92, 9], [-26, -74, 12]]) b.push([tx + x * (wide ? 1 : 0.62), ty + y, q * (wide ? 1.25 : 1), q * 0.72]); b.sort((p, q) => p[1] - q[1]); P.crown(M.laub, b, { seed: 9, sway: 0.85, rag: 0.4 });
    for (let k = 0; k < (wide ? 26 : 12); k++) { const x = tx - 20 + r() * (wide ? 110 : 60), l = 5 + r() * 12; let y0 = P.top; P.each(x, P.top, x, ty - 30, (X, Y, i) => { if (P.mat(i) === M.laub) y0 = Y; }); if (y0 > P.top + 5) for (let q = 0; q < l; q += 0.5) P.each(x + sin(q * 0.35 + k) - 0.5, y0 + q, x + sin(q * 0.35 + k) + 0.6, y0 + q, (X, Y, i, c, z) => { if (hash(c, z, k) > 0.25) P.set(i, M.laub, 0.58 - q / l * 0.2 + (hash(c, z, 3) - 0.5) * 0.4, 0.6, 0.5 + 0.4 * q / l, 0); }); }
    P.lantern(M.holz, M.glas, tx + 36, ty - 58, 1.7); P.line(tx + 36, ty - 82, tx + 36, ty - 61, 0.5, 0.5, (x, y, i) => { if (P.mat(i) !== M.laub) P.set(i, M.holz, 0.5, 0, 0.2, 0); });
    for (let k = 0; k < W * 0.42; k++) { const x = -w2 + r() * W, y0 = near(x) + 2 + r() * 3, h = 5 + r() * 10, a = (r() - 0.5) * 3; P.line(x, y0, x + a, y0 - h, 0.7, 0.5, (X, Y, i, u) => P.set(i, M.gras, 0.32 + u * 0.5, 0.35, 0.5 * u, 0)); if (r() < 0.3) P.line(x + a, y0 - h, x + a * 1.1, y0 - h - 2.6, 1.3, 1.1, (X, Y, i) => P.set(i, M.holz, 0.5, 0.5, 0.5, 0)); }
    for (const [x, q] of [[-w2 * 0.30, 9], [-w2 * 0.22, 6], [w2 * 0.42, 8], [w2 * 0.86, 11]]) P.stone(M.stein, x, near(x) + 1, q, q * 0.62);
  },
});
