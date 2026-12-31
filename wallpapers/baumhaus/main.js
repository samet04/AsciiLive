// Baumhaus – ein gemalter alter Wald, durch dessen Laub Lichtstrahlen fallen. Oben im Baum liegt ein Baumhaus, eine Seilbrücke führt zum Ausguck, unten fließt ein Bach.
AsciiPaint({
  line: 124, horizon: 96, seed: 57, still: 9, stillHour: 10, stillSeason: 1, rays: 1, birds: 0, petals: 40, petal: [1, 0.92, 0.72],
  ramps: {
    WATER: { fr: "12404a,1e6068,388a84,66b6a2,a8dcc4,f0fff0", he: "1a3a4a,2c5a66,4a827e,82a896,bccab0,f6f2dc", wi: "20385e,30547e,5078a2,7ea2c2,b4d0e4,f4faff" },
    dunst: { fr: "5c9c78,78b48a,98c89c,b8dab0,d4e8c6,eef6e0", so: "4a8c6c,68a87e,8cc092,b0d4a6,cfe4bc,ecf4da", he: "a8784c,c0925a,d4ac70,e4c68c,f0dcac,faf0d2", wi: "7c92be,94aace,b0c2de,cad8ea,e0eaf4,f6fafe" },
    fern: { fr: "2e6a52,428462,5c9e70,7cb680,a0cc96,cae2b4", so: "20584a,327258,4a8c66,68a676,90c08a,bcd8a6", he: "6e4a34,8e6440,ac804a,c69e5a,dcbc78,f0dca4", wi: "4c6494,6680ac,849cc2,a6bad6,c8d6e8,ecf2fa" },
    laub: { fr: "164a2c,2a6c34,4a9440,7cbc4c,b6dc68,eaf4a4", so: "0c3622,185230,2c743a,509844,88be54,d0e27c", he: "5c1c18,8c3218,bc5420,e08428,f6b848,ffe894", wi: "6478ac,869ac6,a8bcde,c8d8ee,e4eef8,ffffff" },
    rinde: { fr: "1a1216,2e1f20,4a332c,6c4c3a,92704e,bc9a70", wi: "1a1624,2c2636,463c48,685a5e,8e7e7a,b8aaa0" },
    moos: { fr: "143e28,265c32,44843a,72ac48,aad062,e2ee94", so: "0e3222,1c4e2c,346e36,5a9444,92bc58,cedc7e", he: "3e2e1e,60482a,8a6c30,b29242,d6b85a,f2e092", wi: "6478ac,8698c4,a8bcdc,c8d8ee,e4eef8,ffffff" },
    holz: { fr: "28181a,46292a,6e4430,9a663e,c49458,ebc88a" },
    dach: { fr: "2a2028,44333a,644c46,886a52,b08e64,d8ba86" },
    glas: { fr: "40302c,785038,b88c50,f4d88e" },
    stein: { fr: "1e2c34,32444a,4e6262,70847a,9cac94,ced8b8" },
    seil: { fr: "4a3626,7a5c3c,a88a5c,d8be8c" },
    blume: { fr: "f8d46a,fff0a8,ffffff,ffc2d4", so: "7c8cf0,b8c0ff,ffffff,ffe47a", he: "c8452c,ec8440,ffc864,fff0c0", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
    pilz: { fr: "7a1a1c,b82e28,e65a40,ff9c78" },
  },
  paint(P, M) {
    const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, T = P.top, { abs, exp, max, min, sin, floor, PI, cos } = Math, wide = W > 200;
    // Hintergrund: heller Dunst, darin immer blassere Bäume
    P.ground(-w2, w2, (x) => 34 + 26 * fbm(x * 0.03 + 9, 2, 4, 3) - 24 * sm(30, 120, abs(x - 24)), 140, (x, y, i, d, c, q) => P.set(i, M.dunst, 0.42 + 0.5 * fbm(x * 0.06, y * 0.08, 5, 3) + (hash(c >> 1, q, 4) - 0.5) * 0.12, 0.2, 0, 0.62));
    const row = (n, m, dep, y1, w0, sd) => { for (let k = 0; k < n; k++) { const x = -w2 + (k + 0.2 + r() * 0.6) * W / n, w = w0 * (0.7 + r() * 0.6), top = 22 + r() * 20; P.line(x, y1, x + (r() - 0.5) * 6, top, w, w * 0.55, (X, Y, i, u, v) => P.set(i, m, 0.24 - v * 0.14 + (vn(X * 1.2, Y * 0.3, 3) - 0.5) * 0.2, v < -0.5 ? 0.5 : 0, 0, dep)); const b = []; for (let j = 0; j < 5; j++) b.push([x + (r() - 0.5) * 30, top + (r() - 0.6) * 24, 9 + r() * 8, 6 + r() * 4]); P.crown(m, b, { seed: sd + k * 7, sway: 0.2, depth: dep }); } };
    row(max(5, W / 24 | 0), M.fern, 0.50, 122, 3.4, 50); row(max(4, W / 34 | 0), M.fern, 0.32, 126, 5, 90);

    // Waldboden und Bach
    const floorY = (x) => 118 - 5 * sm(20, 150, abs(x)) + 3 * vn(x * 0.06, 1, 7), mid = (y) => lerp(34, -26, sm(118, 186, y)) + 9 * sin(y * 0.10 + 0.6), half = (y) => 3 + 30 * sm(116, 190, y) ** 1.3;
    P.meadow(M.moos, -w2, w2, floorY, B, { flowers: 0.014, bloom: M.blume, seed: 33, fade: 0.003 });
    P.each(-w2, 119, w2, B, (x, y, i) => { const d = abs(x - mid(y)) - half(y) - 1.6 * vn(y * 0.4, x > mid(y) ? 1 : 2, 5); if (d < 0) { P.set(i, M.WATER, 0.42 + 0.2 * vn(x * 0.1, y * 0.2, 4), 0, 0, 0); P.extra(i, 0.34); } else if (d < 1.8) P.set(i, M.stein, 0.25 + 0.45 * hash(x * 2 | 0, y * 2 | 0, 3), 0.6, 0, 0); });
    for (const [dx, y, q] of [[-0.6, 134, 4], [0.5, 141, 5], [-0.2, 150, 6], [0.8, 158, 7], [-0.9, 165, 9], [0.2, 170, 6]]) P.stone(M.stein, mid(y) + dx * half(y), y, q, q * 0.62);
    P.each(-w2, 116, w2, 134, (x, y, i) => { if (P.mat(i) === M.moos) P.extra(i, 0.42 * exp(-(((y - 119) / 6) ** 2))); }); // Bodennebel

    // zwei große Bäume: Stamm mit Wurzeln, Rinde mit Furchen, Moos an der Schattenseite
    const giant = (tx, y1, y0, w, sd) => { P.each(tx - w * 2.2, y0, tx + w * 2.2, y1 + 6, (x, y, i, c, q) => { const f = (y - y0) / (y1 - y0), flare = 0.92 * sm(0.72, 1.06, f) ** 2, root = flare * (0.55 + 0.9 * vn((x - tx) * 0.22, sd, 3)), h = w / 2 * (1 - 0.18 * f + 0.10 * sin(y * 0.07 + sd) + 0) * (1 + root * 1.5), u = (x - tx - 1.6 * sin(y * 0.045 + sd)) / h; if (abs(u) > 1 || y > y1 + 5 * vn(x * 0.4, sd, 2)) return; const g = vn(u * 6.5 + 0.5 * vn(y * 0.09, sd, 8), y * 0.05 + sd, 4), cr = abs(g - 0.5) < 0.07 ? 0.24 : 0; let s = 0.46 + 0.30 * u * 0.9 - 0.34 * max(0, -u) ** 2 + (vn(x * 0.9, y * 0.22, sd) - 0.5) * 0.36 - cr; if (u > 0.82) s += 0.12; if ((u < -0.35 && vn(x * 0.16, y * 0.09, sd + 4) > 0.52) || (f > 0.84 && vn(x * 0.2, y * 0.3, sd + 5) + min(0.3, (f - 0.86) * 2.4) > 0.72)) P.set(i, M.moos, s * 0.9 + 0.08, 0.7, 0, 0); else P.set(i, M.rinde, s, u < -0.6 || flare > 0.6 ? 0.55 : 0.12, 0, 0); }); };
    const ax = wide ? -62 : -26, bx = wide ? 96 : 58;
    giant(bx, 128, T, 15, 2); giant(ax, 136, T, 27, 5);
    const limb = (x0, y0, x1, y1, w0, w1) => { const n = 12; for (let k = 0; k < n; k++) { const f = (t) => [lerp(x0, x1, t), lerp(y0, y1, t) - 7 * sin(t * PI) + 1.4 * sin(t * 9)], a = f(k / n), b = f((k + 1) / n); P.line(a[0], a[1], b[0], b[1], lerp(w0, w1, k / n), lerp(w0, w1, (k + 1) / n), (x, y, i, u, v) => P.set(i, v < -0.35 ? M.moos : M.rinde, 0.42 - v * 0.30 + (vn(x * 0.4, y * 1.2, 6) - 0.5) * 0.3, v < -0.3 ? 0.9 : 0, 0, 0)); } };
    limb(ax + 8, 54, ax + 74, 28, 9, 3.5); limb(ax - 8, 46, ax - 58, 30, 8, 4); limb(bx - 4, 46, bx - 44, 26, 6, 2.6); limb(bx + 4, 52, bx + 50, 34, 6, 3);

    // Baumhaus
    const plank = (x0, y0, x1, y1, tone, vert) => P.each(x0, y0, x1, y1, (x, y, i, c, q) => { const k = vert ? floor(x / 1.9) : floor(y / 1.9), e = vert ? x / 1.9 - k : y / 1.9 - k; P.set(i, M.holz, tone + (hash(k, vert ? 1 : 2, 9) - 0.5) * 0.18 - (e < 0.22 ? 0.22 : 0) + (vn(x * (vert ? 1.4 : 0.3), y * (vert ? 0.3 : 1.4), 3) - 0.5) * 0.14, 0, 0, 0); });
    const hx = ax + 3, hy = 88; for (const [a, b] of [[-26, -9], [30, 9], [-14, -6], [18, 7]]) P.line(hx + a, hy + 1, ax + b, hy + 21, 2.2, 2.2, (x, y, i, u, v) => P.set(i, M.holz, 0.32 - v * 0.2, 0, 0, 0));
    plank(hx - 20, hy - 24, hx + 14, hy, 0.60, true); plank(hx + 14, hy - 20, hx + 27, hy, 0.42, true);
    P.poly([[hx - 27, hy - 22], [hx - 4, hy - 43], [hx + 20, hy - 22]], (x, y, i, u, v, c, q) => P.set(i, M.dach, 0.70 - v * 0.24 - 0.14 * (u - 0.5) - (floor(y / 2.1) % 2 ? 0.10 : 0) + (hash(c >> 1, floor(y / 2.1), 4) - 0.5) * 0.22, v < 0.52 + 0.2 * hash(c >> 2, 1, 4) ? 0.85 : 0.12, 0, 0)); P.line(hx - 28, hy - 21, hx + 21, hy - 21, 1.8, 1.8, (x, y, i) => P.set(i, M.dach, 0.26, 0, 0, 0));
    P.poly([[hx + 12, hy - 19], [hx + 18, hy - 27], [hx + 32, hy - 18]], (x, y, i, u, v, c) => P.set(i, M.dach, 0.56 - v * 0.2 + (hash(c >> 1, floor(y / 2), 5) - 0.5) * 0.2, v < 0.6 ? 0.85 : 0.12, 0, 0));
    P.window(hx - 16, hy - 17, hx - 8.5, hy - 9, M.glas); P.each(hx - 3, hy - 17, hx + 5, hy, (x, y, i) => P.set(i, M.holz, 0.24 + 0.08 * hash(floor(x), 1, 2), 0, 0, 0)); P.window(hx - 0.8, hy - 14.5, hx + 2.8, hy - 11, M.glas); P.window(hx + 8, hy - 17, hx + 12, hy - 10, M.glas); P.window(hx + 18, hy - 14, hx + 23.5, hy - 8, M.glas); P.window(hx - 6.2, hy - 34, hx - 1.8, hy - 29.5, M.glas);
    P.lamp(hx - 11, hy - 11, 24, 0.7); P.lamp(hx + 20, hy - 10, 22, 0.7); P.lamp(hx - 4, hy - 31, 14, 0.4);
    const deck = (x0, x1, y) => { P.each(x0, y, x1, y + 2.6, (x, y2, i, c) => P.set(i, M.holz, (y2 < y + 1.1 ? 0.78 : 0.34) - (c % 5 === 0 ? 0.16 : 0), y2 < y + 1.1 ? 0.9 : 0, 0, 0)); for (let x = x0 + 0.6; x <= x1; x += 5) P.line(x, y - 8, x, y, 1, 1, (X, Y, i, u, v) => P.set(i, M.holz, 0.58 - v * 0.2, u < 0.15 ? 0.9 : 0, 0, 0)); P.each(x0, y - 7.8, x1, y - 6.9, (x, y2, i) => P.set(i, M.holz, 0.74, 0.85, 0, 0)); P.each(x0, y - 4, x1, y - 3.6, (x, y2, i) => P.set(i, M.seil, 0.5, 0.2, 0, 0)); };
    deck(hx - 32, hx + 38, hy);
    // Leiter
    const lx = ax + 24; for (const q of [-2.4, 2.4]) P.line(lx + q, hy + 2, lx + q + 5, 133, 0.9, 0.9, (x, y, i) => P.set(i, M.seil, 0.5, 0, 0, 0)); for (let y = hy + 5; y < 132; y += 4.2) { const o = 5 * (y - hy) / 46; P.line(lx - 2.8 + o, y, lx + 2.8 + o, y, 1, 1, (X, Y, i) => P.set(i, M.holz, 0.66, 0.8, 0, 0)); }
    // Seilbrücke zum Ausguck
    const ox = bx - 2, oy = 82, x0 = hx + 38, x1 = ox - 16, sag = (x) => { const u = (x - x0) / (x1 - x0); return lerp(hy, oy, u) + 11 * 4 * u * (1 - u) * 0.62; }; for (let x = x0; x <= x1; x += 0.3) { const y = sag(x), k = floor((x - x0) / 1.7), e = (x - x0) / 1.7 - k; if (e < 0.72) P.each(x, y, x, y + 1.4, (X, Y, i) => P.set(i, M.holz, 0.60 + (hash(k, 1, 3) - 0.5) * 0.3, 0.8, 0, 0)); P.each(x, y + 1.2, x, y + 1.5, (X, Y, i) => P.set(i, M.seil, 0.25, 0, 0, 0)); const h = y - 7.4 + 1.4 * sin((x - x0) / (x1 - x0) * PI); P.each(x, h, x, h, (X, Y, i) => P.set(i, M.seil, 0.72, 0.5, 0, 0)); if (k % 4 === 0 && e < 0.25) P.each(x, h, x, y, (X, Y, i) => P.set(i, M.seil, 0.42, 0, 0, 0)); }
    for (const [a, b] of [[-14, -4], [13, 4]]) P.line(ox + a, oy + 1, bx + b, oy + 17, 1.8, 1.8, (x, y, i, u, v) => P.set(i, M.holz, 0.32 - v * 0.2, 0, 0, 0)); plank(ox - 10, oy - 17, ox + 10, oy, 0.54, true); P.poly([[ox - 15, oy - 15], [ox, oy - 31], [ox + 15, oy - 15]], (x, y, i, u, v, c) => P.set(i, M.dach, 0.72 - v * 0.24 - 0.2 * (u - 0.5) + (hash(c >> 1, floor(y / 2.1), 6) - 0.5) * 0.2 - (floor(y / 2.1) % 2 ? 0.10 : 0), v < 0.52 + 0.2 * hash(c >> 2, 2, 4) ? 0.85 : 0.12, 0, 0)); P.window(ox - 4, oy - 12.5, ox + 3, oy - 6, M.glas); P.lamp(ox, oy - 9, 24, 0.75); deck(ox - 16, ox + 15, oy);
    // Laternen an Ast und Brücke
    for (const u of [0.22, 0.5, 0.78]) { const x = lerp(x0, x1, u); P.lantern(M.holz, M.glas, x, sag(x) + 5.2, 1.25); } const la = ax + 52; P.line(la, 27, la, 49, 0.5, 0.5, (x, y, i) => P.set(i, M.seil, 0.5, 0, 0.3, 0)); P.lantern(M.holz, M.glas, la, 52, 1.8); if (wide) { P.line(ax - 42, 30, ax - 42, 56, 0.5, 0.5, (x, y, i) => P.set(i, M.seil, 0.5, 0, 0.3, 0)); P.lantern(M.holz, M.glas, ax - 42, 59, 1.6); }

    // Laubdach im Vordergrund, darunter hängende Zweige
    const b = [], cover = (x) => 22 + 9 * vn(x * 0.05, 3, 15) - 17 * exp(-(((x - (wide ? 24 : 18)) / 22) ** 2)) + 10 * sm(w2 * 0.55, w2, abs(x)); for (let y = T - 6; y < 36; y += 8) for (let x = -w2 - 6; x < w2 + 8; x += 13) { const X = x + (r() - 0.5) * 9, Y = y + (r() - 0.5) * 6; if (Y < cover(X) - 3) b.push([X, Y, 10 + r() * 6, 6.5 + r() * 3.5]); } b.sort((p, q) => p[1] - q[1]); P.crown(M.laub, b, { seed: 17, sway: 0.75, rag: 0.42 });
    for (let k = 0; k < W * 0.30; k++) { const x = -w2 + r() * W, y0 = cover(x) - 1, l = 4 + r() * 13; for (let q = 0; q < l; q += 0.5) P.each(x + sin(q * 0.35 + k) - 0.6, y0 + q, x + sin(q * 0.35 + k) + 0.6, y0 + q, (X, Y, i, c, z) => { if (hash(c, z, k) > 0.25) P.set(i, M.laub, 0.62 - q / l * 0.2 + (hash(c, z, 3) - 0.5) * 0.4, 0.6, 0.5 + 0.5 * q / l, 0); }); }

    // Vordergrund: Farne, Pilze, Steine
    const near = (x) => 174 - 30 * sm(w2 * 0.42, w2, x) - 26 * sm(w2 * 0.50, w2 * 1.02, -x) + 3 * vn(x * 0.1, 2, 21); P.meadow(M.moos, -w2, w2, near, B, { flowers: 0.02, bloom: M.blume, seed: 44, inside: (x, y) => abs(x - mid(y)) > half(y) + 2 });
    for (let k = 0; k < W * 0.26; k++) { const x = -w2 + r() * W, y = near(x) + 2 + r() * 8; if (abs(x - mid(y)) < half(y) + 5) continue; const n = 7 + (r() * 4 | 0), l = 7 + r() * 9; for (let q = 0; q < n; q++) { const a = -PI / 2 + (q / (n - 1) - 0.5) * 2.5; let X = x, Y = y; for (let z = 0; z < 4; z++) { const e = a + (a + PI / 2) * z * 0.16, nx = X + cos(e) * l / 4, ny = Y + sin(e) * l / 4 * 0.8 + z * 0.35; P.line(X, Y, nx, ny, 1.3 - z * 0.2, 1.1 - z * 0.2, (gx, gy, i) => P.set(i, M.moos, 0.34 + z * 0.15 + (hash(gx * 3 | 0, gy * 3 | 0, 2) - 0.5) * 0.2, 0.3 + z * 0.15, 0.10 * z, 0)); X = nx; Y = ny; } } }
    for (const [u, q] of [[-0.40, 1], [-0.37, 0.7], [0.46, 0.9]]) { const x = u * W * 0.9, y = near(x) + 3; P.line(x, y, x, y - 5 * q, 1.8 * q, 1.5 * q, (X, Y, i, k, v) => P.set(i, M.seil, 0.85 - v * 0.2, 0, 0, 0)); P.each(x - 4 * q, y - 8.4 * q, x + 4 * q, y - 4.6 * q, (X, Y, i, c, z) => { const a = (X - x) / (4 * q), v = (Y - (y - 4.6 * q)) / (3.8 * q); if (a * a + v * v < 1) P.set(i, M.pilz, hash(c >> 1, z >> 1, 7) > 0.82 ? 1 : 0.62 - a * 0.25 + v * -0.2, 0.9, 0, 0); }); }
    for (const [x, q] of [[-w2 * 0.86, 11], [w2 * 0.60, 9], [w2 * 0.72, 6]]) P.stone(M.stein, x, near(x) + 2, q, q * 0.62);
  },
});
