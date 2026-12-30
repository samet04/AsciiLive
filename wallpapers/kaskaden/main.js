// Kaskaden – ein gemalter Wasserfall stürzt über drei Stufen ins Tal. Eine Hängebrücke quert die Schlucht, auf der Terrasse steht ein Pavillon mit Laternen.
AsciiPaint({
  line: 74, horizon: 66, seed: 23, still: 9, stillHour: 10.5, stillSeason: 0, petal: [1, 0.80, 0.90],
  ramps: {
    WATER: { fr: "0f4a5a,1c6a78,328e96,5cb4b0,a2dcd0,f0fff8", he: "143e54,215a70,3a7a8a,649ea2,a8ccc4,f4fae8", wi: "1c3a62,2c5482,4a78a6,78a2c6,b2d0e6,f4faff" },
    fern: { fr: "5c7aa0,6e90b2,88a8c4,a4c0d4,c2d6e2,e0ecee", he: "6c6a98,8280aa,9e9abc,bcb2ca,d8c8d4,f0e2de" },
    fels: { fr: "16222e,26363e,3c4e50,5a6a62,84907c,b8bc9c", so: "14202a,24343a,3a4c4a,586858,828e70,b8ba90", he: "201e2e,342e3e,50444c,74605a,a0866e,d2b890", wi: "18203a,28334f,414f6c,61708c,8c9ab2,c0ccdc" },
    moos: { fr: "123a2c,1f5636,357a40,5c9e48,90c25a,cce27c", so: "0f3428,1c4e32,30703a,549242,86b652,c2da74", he: "3a3a22,585428,7c7230,a4923a,cab44e,ecda80", wi: "6a80b2,889ec8,a8bede,c8d8ee,e4eef8,ffffff" },
    tanne: { fr: "0a2526,123834,1e5040,346c48,5c9054,9aba6a", he: "0c2226,16342f,26493a,42633e,6c8046,aaa45c", wi: "0e2238,1a3650,2c506c,4a748e,7ca4b8,bad4de" },
    laub: { fr: "8a3a66,b4588a,d680ac,efa8c8,fccbe0,fff0f6", so: "1a4c2c,2c6a34,48903e,72b24c,a8d060,dcec92", he: "701a20,a42e22,d05024,ec822c,fab44a,ffe48c", wi: "6c80b0,8ea2ca,b0c4e2,cfdef0,e8f1fa,ffffff" },
    holz: { fr: "24181c,3e2828,603c30,885a3c,b48450,dcb67a" },
    dach: { fr: "14283a,20404e,335e66,528280,82a89c,bccfb8" },
    rot: { fr: "3e1420,6c1e26,a0302c,cc4e38,ea7c50,ffbc88" },
    glas: { fr: "3a2a2c,6a4a3a,a88454,e8d090" },
    stein: { fr: "24303a,384850,54666a,768684,a2ae9e,d2d8c0" },
    blume: { fr: "f090b8,ffc2d8,fff2a0,ffffff", so: "7a6ae0,b49cf4,ffe070,ffffff", he: "b84e2c,e08a34,f0bc50,fbe28a", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
  },
  paint(P, M) {
    const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, { abs, exp, max, min, sin, floor, PI, cos } = Math;
    P.peaks(M.fern, (x) => 40 + 0.10 * abs(x + 30) - 16 * exp(-(((x - 58) / 26) ** 2)) - 12 * exp(-(((x + 62) / 30) ** 2)) + 7 * vn(x * 0.08, 3, 2), 90, { scale: 0.045, seed: 14, depth: 0.55 });
    const far = (x) => 58 - 7 * vn(x * 0.05, 1, 6) - 9 * sm(20, 90, abs(x - 16)); P.ground(-w2, w2, far, 96, (x, y, i, d, c, q) => P.set(i, M.tanne, 0.38 + (hash(c >> 1, q, 4) - 0.5) * 0.3, 0.5, 0, 0.36)); for (let k = 0; k < W * 0.5; k++) { const x = -w2 + r() * W, h = 8 + r() * 8; P.fir(M.tanne, x, far(x) + 4 + r() * 4, h, h * 0.55, { depth: 0.38, sway: 0.1, tone: 0.04 }); }

    // Felswand mit Kerbe, durch die der Fluss kommt
    const FX = 14, lip = 52, wall = (x) => { const a = abs(x - FX), side = x < FX ? 1 : 0; return a < 21 ? lip : lip - 3 - 13 * sm(21, 64, a) - (side ? 3 : 9) * sm(46, 130, a) - 7 * vn(x * 0.07, 4, 3) - 2.4 * vn(x * 0.4, 1, 3); };
    const moss = (x, y, i, u, v, t, e) => { if ((v < 0.26 && t > 0.42) || e < 2.6 + 2 * vn(x * 0.5, 1, 3) || fbm(x * 0.06, y * 0.09, 61, 3) > 0.66) P.set(i, M.moos, 0.42 + (0.26 - v) * 0.9 + (vn(x * 0.7, y * 0.8, 9) - 0.5) * 0.55 + (e < 2.6 ? 0.18 : 0), 0.95 - v * 0.6, 0, 0.05); };
    P.rock(M.fels, -w2, P.top, w2, 124, (x, y) => y - wall(x), { seed: 8, bw: 9, bh: 16, tilt: 0.10, depth: 0.06, lit: 0.20, after: moss });
    P.each(-w2, 56, w2, 124, (x, y, i) => { if (y <= wall(x)) return; const a = abs(x - FX), c = exp(-(((a - 27) / 8) ** 2)), but = vn(x * 0.052 + 0.02 * y, 1.5, 33), deep = sm(0.42, 0.20, but), bright = sm(0.55, 0.80, but); P.dim(i, (1 - 0.46 * c) * (1 - 0.50 * deep) * (1 + 0.28 * bright) * (1.12 - 0.34 * sm(wall(x), 118, y))); });
    // Bäume oben auf der Kante
    for (let k = 0; k < W * 0.30; k++) { const x = -w2 + r() * W; if (abs(x - FX) < 26) continue; const h = 15 + r() * 17; P.fir(M.tanne, x, wall(x) + 2, h, h * 0.44, { wood: M.holz, depth: 0.08, tone: (r() - 0.5) * 0.14 }); }
    for (const [x, q] of [[-30, 0.8], [52, 0.95], [-104, 1.1], [104, 1.05]]) if (abs(x) < w2) P.crown(M.laub, [[x - 6 * q, wall(x) - 5 * q, 7 * q, 5.4 * q], [x + 6 * q, wall(x) - 5 * q, 7 * q, 5.4 * q], [x, wall(x) - 9 * q, 8 * q, 6 * q]], { seed: x + 400, sway: 0.4, depth: 0.05 });
    // Ranken
    for (let k = 0; k < W * 0.20; k++) { const x = -w2 + r() * W, y = wall(x) + 1, l = 6 + r() * 24; if (abs(x - FX) < 25) continue; for (let q = 0; q < l; q += 0.4) P.each(x + sin(q * 0.4 + k) * 0.8 - 0.5 - 0.7 * vn(q, k, 3), y + q, x + sin(q * 0.4 + k) * 0.8 + 0.5, y + q, (X, Y, i, c, z) => P.set(i, M.moos, 0.62 - q / l * 0.3 + (hash(c, z, 3) - 0.5) * 0.4, 0.8, 0.4 * q / l, 0.03)); }

    // Hauptfall
    const fall = (cx, w0, w1, y0, y1, sd, tone) => P.each(cx - w1, y0 - 2, cx + w1, y1, (x, y, i) => { const f = (y - y0) / (y1 - y0), h = lerp(w0, w1, Math.pow(max(0, f), 0.8)) + (vn(y * 0.22, sd, 2) - 0.5) * 1.6; if (abs(x - cx) > h) return; const e = abs(x - cx) / h; P.set(i, M.FALL, (tone || 0.55) - 0.30 * e * e + (y < y0 + 1 ? 0.2 : 0), e > 0.72 ? 0.95 : 0.4 * e, 0, 0.03); P.extra(i, P.clamp(f, 0, 1)); });
    fall(FX, 19, 25, lip - 1, 110, 1, 0.56);
    // mittleres Becken und Stufe
    const pool = (x) => 109 + 1.5 * vn(x * 0.15, 3, 3), step = (x) => 121 + 2.5 * vn(x * 0.11, 7, 3); P.each(-34, 108, 74, 125, (x, y, i) => { const a = (x - 20) / 54; if (y > pool(x) + 5 * a * a * a * a && abs(a) < 1) { P.set(i, M.WATER, 0.62, 0.3, 0, 0.02); P.extra(i, 0.30); } });
    P.rock(M.fels, -w2, 104, w2, 148, (x, y) => (abs(x - 20) < 50 ? y - step(x) : y - (118 - 11 * sm(50, 74, abs(x - 20)) + 2 * vn(x * 0.2, 1, 3))), { seed: 18, bw: 10, bh: 8, lit: 0.12, after: moss });
    for (const [x, a, b, q] of [[-14, 7, 9, 4], [14, 12, 15, 5], [45, 8, 10, 6]]) fall(x, a, b, step(x) - 0.5, 143, q, 0.60);
    // unterer Fluss
    const left = (y) => lerp(-30, -min(w2 * 0.72, 96), sm(140, 196, y)) + 5 * sin(y * 0.16), right = (y) => lerp(66, 34, sm(138, 176, y)) + 5 * sin(y * 0.13 + 1); P.each(-w2, 139, w2, B, (x, y, i) => { if (x > left(y) && x < right(y)) { P.set(i, M.WATER, 0.45, 0, 0, 0); P.extra(i, 0.42); } });
    // Ufer
    const bankL = (x) => 137 + 1.5 * vn(x * 0.2, 1, 6) - 6 * sm(-70, -130, x), bankR = (x) => 139 - 10 * sm(70, 130, x) + 1.5 * vn(x * 0.2, 5, 6);
    P.meadow(M.moos, -w2, 0, bankL, B, { inside: (x, y) => x < left(y) - 1.4, flowers: 0.055, bloom: M.blume, seed: 71 }); P.meadow(M.moos, 20, w2, bankR, B, { inside: (x, y) => x > right(y) + 1.4, flowers: 0.055, bloom: M.blume, seed: 72 });
    P.each(-w2, 137, w2, B, (x, y, i, c, q) => { if (P.mat(i) !== M.WATER && (abs(x - left(y)) < 2.6 || abs(x - right(y)) < 2.6)) P.set(i, M.stein, 0.24 + 0.5 * hash(c >> 1, q >> 1, 5), 0.6, 0, 0); });
    for (const [x, y, q] of [[-4, 150, 7], [22, 147, 5], [30, 158, 8], [-26, 163, 6], [6, 168, 5], [48, 146, 6]]) P.stone(M.stein, x, y, q, q * 0.62);

    // Pavillon links auf der Terrasse
    const px = -76, py = 119, ledge = (x) => py + 2 + 5 * (abs(x - px) / 42) ** 4 + 1.2 * vn(x * 0.3, 2, 6); P.meadow(M.moos, px - 44, px + 44, ledge, py + 13, { inside: (x, y) => y < ledge(x) + 9 - 6 * (abs(x - px) / 44) ** 2 + 2 * vn(x * 0.5, 1, 3), flowers: 0.05, bloom: M.blume, seed: 74, fade: 0.03 }); P.bush(M.moos, px - 31, py + 5, 17, 10); P.bush(M.moos, px + 30, py + 5, 14, 8);
    P.poly([[px - 19, py - 1], [px + 19, py - 1], [px + 21, py + 4], [px - 21, py + 4]], (x, y, i, u, v, c, q) => P.set(i, M.stein, 0.72 - v * 0.45 - (c % 6 === 0 ? 0.12 : 0), v < 0.3 ? 0.9 : 0.2, 0, 0)); P.each(px - 14, py - 14, px + 14, py - 1, (x, y, i) => P.set(i, M.holz, 0.10 + 0.05 * vn(x, y, 3), 0, 0, 0)); P.window(px - 9.5, py - 12, px - 3, py - 3, M.glas); P.window(px + 3, py - 12, px + 9.5, py - 3, M.glas);
    for (const x of [-14.5, -1, 1, 14.5]) P.line(px + x, py - 15, px + x, py - 1, 1.8, 1.8, (X, Y, i, u, v) => P.set(i, M.rot, 0.62 - v * 0.24, 0, 0, 0));
    P.roof(M.dach, px, py - 27, 8, 23, 12, M.rot); P.roof(M.dach, px, py - 35, 2, 12, 9, M.rot); P.line(px, py - 40, px, py - 34, 1.2, 1.6, (x, y, i) => P.set(i, M.rot, 0.8, 0.3, 0, 0));
    for (const x of [-19, 19]) { P.lantern(M.rot, M.glas, px + x, py - 13.5, 1.7); } P.lamp(px, py - 7, 30, 0.75);
    // Hängebrücke
    const x0 = -28, x1 = 60, sag = (x) => { const u = (x - x0) / (x1 - x0); return wall(x0) + 5 + (wall(x1) - wall(x0)) * u + 20 * u * (1 - u) * 1.05; }; for (let x = x0; x < x1; x += 0.35) { const y = sag(x), k = floor((x - x0) / 1.1); P.each(x, y, x, y + 1.3, (X, Y, i) => P.set(i, M.holz, (k % 2 ? 0.75 : 0.55) - (Y - y) * 0.25, 0.75, 0, 0)); P.each(x, y - 6.4 + 1.2 * sin((x - x0) / (x1 - x0) * PI), x, y - 6.4 + 1.2 * sin((x - x0) / (x1 - x0) * PI), (X, Y, i) => P.set(i, M.holz, 0.72, 0.4, 0, 0)); if (k % 5 === 0) P.each(x, y - 6, x, y, (X, Y, i) => P.set(i, M.holz, 0.5, 0.2, 0, 0)); }
    for (const x of [x0, x1]) P.line(x, sag(x) - 10, x, sag(x) + 4, 2, 2.2, (X, Y, i, u, v) => P.set(i, M.holz, 0.5 - v * 0.3, u < 0.1 ? 1 : 0, 0, 0)); for (const u of [0.02, 0.33, 0.66, 0.98]) { const x = lerp(x0, x1, u); P.lantern(M.rot, M.glas, x, sag(x) - 4.5, 1.3); }

    // Gischt an den Füßen der Fälle
    P.each(-60, 88, 92, 156, (x, y, i) => { if (P.mat(i) === M.WATER || P.mat(i) === M.FALL) return; const a = 1.0 * 1.05 * exp(-(((x - FX) / 40) ** 2) - (((y - 106) / 11) ** 2)), b = 0.8 * exp(-(((x - 14) / 50) ** 2) - (((y - 142) / 6.5) ** 2)); if (max(a, b) > 0.08) P.extra(i, max(a, b)); });

    // rechts ein großer Kirschbaum auf dem Felsen, vorn Farn und Steine
    const tx = min(w2 - 40, 104), ty = 142; if (W > 175) { P.stone(M.stein, tx - 14, ty + 6, 13, 8); const tips = P.trunk(tx, ty + 6, 36, 9, { mat: M.holz, levels: 3, spread: 0.7, lean: -0.05 }); const b = tips.map((q) => [q[0], q[1], 7, 4.8]); for (const [x, y, q] of [[-36, -44, 12], [30, -52, 14], [-18, -66, 15], [8, -76, 16], [30, -70, 13], [-44, -30, 9], [42, -34, 10], [-26, -34, 12], [20, -40, 14], [-4, -54, 17], [4, -34, 10]]) b.push([tx + x, ty + y + 4, q * 1.16, q * 0.70]); P.crown(M.laub, b, { seed: 6, sway: 0.9 }); }
    for (const [x, h] of [[-w2 + 8, 74], [-w2 + 25, 58], [-w2 + 40, 44]]) if (W > 175) P.fir(M.tanne, x, 158 + (x + w2) * 0.12, h, h * 0.44, { wood: M.holz, tone: -0.06 });
    for (let k = 0; k < W * 0.34; k++) { const x = -w2 + r() * W, y = B - 1 - r() * 14 * abs(x) / w2; if (x > left(y) - 2 && x < right(y) + 2) continue; const n = 5 + (r() * 4 | 0), l = 5 + r() * 7; for (let q = 0; q < n; q++) { const a = -PI / 2 + (q / (n - 1) - 0.5) * 2.1; P.line(x, y, x + cos(a) * l, y + sin(a) * l * 0.8, 1.0, 0.5, (X, Y, i, u) => P.set(i, M.moos, 0.30 + u * 0.55, 0.3 + u * 0.5, 0.35 * u, 0)); } }
  },
});
