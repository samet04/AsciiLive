// Bergtempel – eine gemalte Pagode auf einem Felsen über dem Nebelmeer. Eine rote Bogenbrücke führt hinüber, nachts leuchten die Laternen.
AsciiPaint({
  line: 108, horizon: 84, seed: 41, still: 9, stillHour: 18.6, stillSeason: 2, leaf: [1, 0.36, 0.20], petals: 90,
  ramps: {
    fern: { fr: "6a7cae,7e92bd,98accd,b6c6dc,d2deea,eef4f4", he: "70699c,8a7fae,a89abf,c6b4cc,e2cdd6,f8e8e0" },
    mitte: { fr: "2c4468,3c5a7c,547692,7698aa,a0bac2,cddcda", he: "3c3a68,54507e,746c94,9a8ca8,c0adb8,e4d2ca", wi: "33456f,475f8a,6580a6,8ca6c4,b8cce0,e6f0f8" },
    fels: { fr: "1c2236,2e364c,484f62,6a6e78,96968e,ccc8b0", he: "241e34,3a3048,564860,7c6874,aa9088,dcc2a4", wi: "1c2442,2e3858,485476,6a7898,96a4be,c8d4e4" },
    moos: { fr: "16402e,24603a,3e8444,68a84e,9ecc62,d6ea88", so: "123a2a,205634,36783c,5c9a46,90bc56,cadc78", he: "42341e,664e26,8e6e2e,b69440,d8b858,f4e08e", wi: "6a80b2,889ec8,a8bede,c8d8ee,e4eef8,ffffff" },
    tanne: { fr: "0c2430,143640,205048,386c50,608f5c,9cb870", he: "101f2e,1c3138,2e4a42,4a6448,74824e,b0a866", wi: "10223c,1c3654,2e5070,4c7492,7ea4ba,bcd4e0" },
    laub: { fr: "9a3e74,c05e98,de88b6,f4b0d0,fed2e6,fff4fa", so: "1c5030,2e6e38,4a9442,76b650,acd466,e0ee98", he: "5c1020,921c22,c43224,e65a2a,f8904a,ffd090", wi: "6c80b0,8ea2ca,b0c4e2,cfdef0,e8f1fa,ffffff" },
    holz: { fr: "20161e,38242a,583832,80543e,aa7c52,d6ae7c" },
    rot: { fr: "3c1020,6e1a26,a62c2a,d44a34,f07a4c,ffba84" },
    dach: { fr: "101e38,1a3050,2a486c,44688a,7092aa,aac4cc" },
    gold: { fr: "6a4420,a87430,dcaa48,f8dc84,fff6cc" },
    putz: { fr: "7c7088,a89cac,d0c6c8,ece6da,fffaea" },
    glas: { fr: "3c2828,704a38,b08850,f0d48c" },
    stein: { fr: "2a2e44,40465c,5e6476,848892,b0b0aa,dcd8c6" },
    blume: { fr: "f49ac4,ffc8de,fff0a8,ffffff", so: "e8604c,ffae48,ffe068,fff4cc", he: "a83c2c,d86c34,f0a850,fbdc8a", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
  },
  paint(P, M) {
    const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, { abs, exp, max, min, sin, floor, PI, cos, sqrt } = Math;
    // drei Bergketten im Dunst
    P.peaks(M.fern, (x) => 62 - 28 * exp(-(((x + 34) / 30) ** 2)) - 14 * exp(-(((x - 24) / 24) ** 2)) - 12 * exp(-(((x + 120) / 30) ** 2)) + 8 * vn(x * 0.07, 3, 5), 150, { scale: 0.04, seed: 31, depth: 0.60 });
    P.peaks(M.mitte, (x) => 88 - 20 * exp(-(((x + 98) / 34) ** 2)) - 13 * exp(-(((x - 4) / 20) ** 2)) - 24 * exp(-(((x - 128) / 36) ** 2)) + 7 * vn(x * 0.09, 6, 5), 170, { scale: 0.045, seed: 37, depth: 0.42, k: 1.1 });
    const wood = (x) => 112 - 9 * vn(x * 0.05, 2, 9) - 10 * sm(30, 120, abs(x + 6)); P.ground(-w2, w2, wood, B, (x, y, i, d, c, q) => P.set(i, M.tanne, 0.34 + (hash(c >> 1, q, 4) - 0.5) * 0.3, 0.45, 0, 0.36)); for (let k = 0; k < W * 0.6; k++) { const x = -w2 + r() * W, h = 9 + r() * 10; P.fir(M.tanne, x, wood(x) + 5 + r() * 14, h, h * 0.5, { depth: 0.36 - r() * 0.08, sway: 0.12, tone: 0.02 }); }

    // Felsen: links die niedrige Kanzel, rechts der Tempelberg
    const wide = W > 200, rx = wide ? 70 : 34, top = (x) => { const a = abs(x - rx), l = x + (wide ? 74 : 62); return min(a < 40 ? 92 + 1.2 * vn(x * 0.3, 1, 4) : 92 + (a - 40) * 1.15 + 7 * vn(x * 0.12, 1, 4), l < 0 ? 104 - 5 * sm(0, -40, l) + 2 * vn(x * 0.2, 5, 4) : 104 + l * l * 0.055 + 2 * vn(x * 0.3, 5, 4)); };
    const moss = (x, y, i, u, v, t, e) => { if ((v < 0.24 && t > 0.5) || e < 2.2 + 2 * vn(x * 0.5, 1, 3) || fbm(x * 0.07, y * 0.08, 66, 3) > 0.68) P.set(i, M.moos, 0.45 + (0.24 - v) * 0.8 + (vn(x * 0.7, y * 0.8, 9) - 0.5) * 0.5 + (e < 2.2 ? 0.2 : 0), 0.95 - v * 0.6, 0, 0.04); };
    P.rock(M.fels, -w2, 70, w2, B, (x, y) => y - top(x), { seed: 28, bw: 9, bh: 13, tilt: 0.12, lit: 0.16, after: moss });

    // Wolkenmeer in der Schlucht: weiche Dichte auf allem, was tief liegt
    const veil = () => P.each(-w2, 96, w2, B, (x, y, i) => { const m = P.mat(i), rock = y > top(x); const d = rock ? sm(120, 168, y) * 0.95 : 0.20 + 0.75 * sm(100, 132, y); if (m) P.extra(i, d * (0.85 + 0.3 * vn(x * 0.05, y * 0.08, 12))); }); veil();

    // Pagode
    const by = 93, tier = (n) => by - n * 13.2; P.each(rx - 25, by - 2.4, rx + 25, by + 2.4, (x, y, i, c, q) => P.set(i, M.stein, (y < by - 1.2 ? 0.85 : 0.48) - (c % 7 === 0 ? 0.16 : 0), y < by - 1.2 ? 1 : 0.2, 0, 0));
    for (let n = 0; n < 5; n++) { const y1 = tier(n) - 2, hw = 16 - n * 2.4, y0 = y1 - 7.4; P.each(rx - hw, y0, rx + hw, y1, (x, y, i, c, q) => { const u = (x - rx) / hw; P.set(i, M.putz, 0.66 - 0.28 * u - (y < y0 + 1.6 ? 0.34 : 0), 0, 0, 0); }); const k = n < 2 ? 5 : n < 4 ? 4 : 3; for (let j = 0; j <= k; j++) { const x = rx - hw + (2 * hw) * j / k; P.line(x, y0, x, y1, 1.3, 1.3, (X, Y, i, u, v) => P.set(i, M.rot, 0.60 - 0.16 * (x - rx) / hw - v * 0.15 - (Y < y0 + 1.6 ? 0.25 : 0), 0, 0, 0)); if (j < k) { const g = 2 * hw / k; if (j !== floor(k / 2) || n || k % 2 === 0) P.window(x + g * 0.27, y0 + 2.4, x + g * 0.76, y1 - 1.6, M.glas); else P.each(x + g * 0.2, y0 + 1.8, x + g * 0.8, y1, (X, Y, i) => { P.set(i, M.holz, 0.2, 0, 0, 0); P.glow(i, 0.45); }); } }
      P.each(rx - hw - 1.4, y1 - 1.1, rx + hw + 1.4, y1, (x, y, i) => P.set(i, M.rot, 0.72, 0.3, 0, 0)); }
    for (let n = 0; n < 5; n++) { const hw = 16 - n * 2.4, y = tier(n) - 9; P.roof(M.dach, rx, y - 5.8, hw - 3.2, hw + 9.5 - n * 0.5, n === 4 ? 9 : 7.4, M.gold); }
    P.line(rx, tier(5) - 9, rx, tier(5) + 4, 1.0, 2.0, (x, y, i, u, v) => P.set(i, M.gold, 0.7 - v * 0.2, 0.2, 0, 0)); for (let j = 0; j < 4; j++) P.line(rx - 1.8 + j * 0.25, tier(5) - 5 + j * 1.9, rx + 1.8 - j * 0.25, tier(5) - 5 + j * 1.9, 0.6, 0.6, (x, y, i) => P.set(i, M.gold, 0.85, 0.2, 0, 0));
    P.lamp(rx, by - 6, 34, 0.7); P.lamp(rx, by - 30, 26, 0.45); P.lamp(rx, by - 52, 20, 0.35); for (const q of [-1, 1]) { P.lantern(M.rot, M.glas, rx + q * 24.5, by - 14.5, 1.6); P.stoneLamp(M.stein, M.glas, rx + q * 33, by, 1); }

    // rote Bogenbrücke
    const x0 = wide ? -70 : -58, x1 = rx - 34, yb = (x) => { const u = (x - x0) / (x1 - x0); return lerp(104, 95, u) - 15 * sin(u * PI); }, end = x1 - x0; for (let x = x0; x <= x1; x += 0.35) { const y = yb(x), u = (x - x0) / end, k = floor((x - x0) / 7.4), near = (x - x0) / 7.4 - k; P.each(x, y, x, y + 1.3, (X, Y, i) => P.set(i, M.rot, 0.74, Y < y + 0.6 ? 0.9 : 0, 0, 0)); P.each(x, y + 1.3, x, y + 2.8 + 2.2 * abs(u - 0.5), (X, Y, i) => P.set(i, M.rot, 0.24, 0, 0, 0)); P.each(x, y - 6.0, x, y - 5.4, (X, Y, i) => P.set(i, M.rot, 0.82, 0.8, 0, 0)); P.each(x, y - 3.2, x, y - 2.9, (X, Y, i) => P.set(i, M.rot, 0.55, 0.2, 0, 0)); if (near < 0.17) { P.each(x, y - 6.8, x, y, (X, Y, i) => P.set(i, M.rot, 0.62, 0, 0, 0)); P.each(x, y - 8.0, x, y - 6.8, (X, Y, i) => P.set(i, M.gold, 0.7, 0.6, 0, 0)); } }
    for (const u of [0.24, 0.76]) for (let q = 0; q < 1; q++) { const x = lerp(x0, x1, u), y = yb(x) + 3; P.line(x, y, x + (u < 0.5 ? -5 : 5), y + 26, 1.8, 1.8, (X, Y, i, k, v) => { P.set(i, M.rot, 0.42 - v * 0.2 - k * 0.1, 0, 0, 0); P.extra(i, sm(108, 128, Y) * 0.9); }); }

    // Tor und Laternen auf der Kanzel links, ein Baum hängt über den Rand
    const gx = wide ? -96 : -66, gy = 102; for (const q of [-9, 9]) P.line(gx + q * 0.92, gy - 23, gx + q, gy + 1, 2.2, 2.8, (x, y, i, u, v) => P.set(i, M.rot, 0.60 - v * 0.26 - (u > 0.9 ? 0.4 : 0), 0, 0, 0)); P.line(gx - 12, gy - 17, gx + 12, gy - 17, 1.8, 1.8, (x, y, i) => P.set(i, M.rot, 0.62, 0.7, 0, 0)); P.each(gx - 16, gy - 28, gx + 16, gy - 20, (x, y, i) => { const u = (x - gx) / 15.5, e = -2.4 * u * u; if (abs(u) > 1) return; const v = y - (gy - 24.5 + e); if (v > -1.6 && v < 0.4) P.set(i, M.dach, 0.6, 1, 0, 0); else if (v >= 0.4 && v < 2.6) P.set(i, M.rot, 0.70 - (v - 0.4) * 0.14, 0, 0, 0); }); P.each(gx - 1.6, gy - 22, gx + 1.6, gy - 17, (x, y, i) => P.set(i, M.gold, 0.7, 0, 0, 0));
    P.stoneLamp(M.stein, M.glas, gx + 17, gy + 1, 1);

    // Treppe vom rechten Vordergrund
    if (wide) for (let k = 0; k < 17; k++) { const u = k / 16, x = lerp(rx + 3, rx - 16, sm(0, 1, u)) + 4 * sin(u * 5), y = 95 + k * 4.4 + u * u * 6, hw = 5 + u * 8; P.each(x - hw, y, x + hw, y + 5.6 + u * 1.5, (X, Y, i, c) => P.set(i, M.stein, (Y < y + 1.8 ? 0.80 : 0.34) - 0.10 * abs(X - x) / hw + 0.10 * hash(c >> 1, k, 3), Y < y + 1.8 ? 0.95 : 0, 0, 0)); if (k % 5 === 3) for (const q of [-1, 1]) P.stoneLamp(M.stein, M.glas, x + q * (hw + 4), y + 5, 0.75 + u * 0.4); }

    // Vordergrund
    const near = (x) => 176 - 40 * sm(-w2 * 0.16, -w2 * 0.98, x) - 26 * sm(w2 * 0.55, w2, x) + 3 * vn(x * 0.09, 2, 8); P.meadow(M.moos, -w2, w2, near, B, { flowers: 0.06, bloom: M.blume, seed: 81 });
    for (const [x, h] of [[w2 - 8, 70], [w2 - 26, 52]]) P.fir(M.tanne, x, near(x) + 6, h, h * 0.44, { wood: M.holz, tone: -0.05 });
    const tx = -w2 + (wide ? 40 : 18), ty = near(tx) + 5; const tips = P.trunk(tx, ty, wide ? 50 : 40, 10, { mat: M.holz, levels: 3, spread: 0.72, lean: 0.03 }); const b = tips.map((q) => [q[0], q[1], 7, 4.8]); for (const [x, y, q] of [[-34, -92, 16], [2, -106, 17], [32, -98, 14], [54, -82, 12], [-40, -66, 14], [66, -66, 9], [-16, -84, 18], [22, -80, 15], [44, -62, 11], [-28, -50, 12], [4, -64, 13]]) b.push([tx + x * (wide ? 1 : 0.8), ty + y, q * 1.2, q * 0.68]); P.crown(M.laub, b, { seed: 9, sway: 0.9 });
    for (const [x, q] of [[-w2 * 0.30, 10], [-w2 * 0.20, 6], [w2 * 0.66, 9]]) P.stone(M.stein, x, near(x) + 2, q, q * 0.62); for (const [x, q] of [[-w2 * 0.86, 20]]) P.bush(M.moos, x, near(x) + 6, q, q * 0.6);
  },
});
