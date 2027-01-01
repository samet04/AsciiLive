// Himmelsinseln – gemalte Inseln schweben über einem Wolkenmeer. Von der größten stürzt ein Wasserfall in die Tiefe, Hängebrücken verbinden sie, und ein Luftschiff zieht vorbei.
(() => {
  const fly = (t, S) => { const way = S.W + 150; return [S.W / 2 + 60 - ((t * 5.2 + way * 0.28) % way), 46 + Math.round(Math.sin(t * 0.5) * 3) * 0.8]; };
  AsciiPaint({
    line: 176, horizon: 128, seed: 64, still: 8, stillHour: 9, stillSeason: 0, petals: 46, petal: [1, 0.84, 0.92],
    move: (t, S) => [fly(t, S), [-S.W / 2 - 30 + ((t * 3.1 + S.W * 0.2) % (S.W + 90)), 118 + Math.round(Math.sin(t * 0.4 + 2) * 2) * 0.8]],
    ramps: {
      wolke: { fr: "6386c0,86a6d6,a8c3e6,c6daf0,e2edf8,fcfeff", he: "8a86bc,b0a2cc,d4beda,eed8dc,fbece0,fffaf0", wi: "6480b4,849ccc,a6bade,c4d4ec,e0eaf6,fafdff" },
      fels: { fr: "262b40,3f4660,636a80,8c8f98,b6b3ac,dedaca", he: "2e2840,4c4058,74626e,9c867e,c6ac94,ecd6b4", wi: "242c48,3a4666,5a6a8c,8492b0,aebcd2,e2eaf4" },
      fern: { fr: "7c9cce,94b2dc,aec8e8,c8dcf0,e0ecf6,f6fafc", he: "8c84ba,a69ac8,c2b2d4,dccce0,f0e0e6,fcf4ee" },
      gras: { fr: "1c5234,2e7038,4e9642,80ba52,b4d86a,e8f29c", so: "164630,24663a,40883e,70ac4a,a4ca5e,dae688", he: "4c3a20,70562c,987634,c09c42,e0c062,f6e69a", wi: "6478ac,8698c4,a8bcdc,c8d8ee,e4eef8,ffffff" },
      laub: { fr: "8c3a66,b85a86,dc86aa,f2b0c8,fcd6e2,fff4f6", so: "10432c,1e5e36,368442,60a24c,98c662,dae88a", he: "661c1c,98361c,c65c22,e88c2c,f8be50,ffe89a", wi: "6c80b0,8ea2ca,b0c4e2,cfdef0,e8f1fa,ffffff" },
      wald: { fr: "103a36,1c523e,30704a,529256,80b268,b8d48e", he: "4c241e,743a20,9e5a26,c68434,e2ae4e,f4d884", wi: "1c3654,30506e,506f8c,7894ac,a8bed0,dce8f0" },
      blume: { fr: "f6d060,fff0a8,ffffff,ffb8d0", so: "e8584e,ffb04a,ffe46a,fff8d8", he: "b0482a,dc7e32,f0b44e,f8dc84", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
      holz: { fr: "24181c,42292a,684034,92603e,bc8c58,e4bc84" }, putz: { fr: "707088,989aa8,c4c0bc,e4dccc,f6f0e0,fffdf4" }, dach: { fr: "1c2c4c,2c4876,426ea4,6496c4,98c4de,d6eef4" }, ziegel: { fr: "3a1a20,64282a,923e30,bc5c3c,dc8854,f6bc84" },
      glas: { fr: "2c3850,4c6078,8ca4ac,d0dcd2" }, seil: { fr: "4a3626,7a5c3c,a88a5c,d8be8c" }, rot: { fr: "4a1420,80222a,b83a32,dc6240,f49a66,ffd0a0" }, creme: { fr: "8c8074,b8a890,dccdaa,f4e8c8,fff8e4" }, kristall: { fr: "2c5a8c,4c9cc0,86dce4,d8ffff" },
    },
    paint(P, M) {
      const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, { abs, exp, max, min, sin, cos, floor, PI, sqrt, hypot } = Math, wide = W > 200;
      // ferne Inseln und Wolkenmeer in drei Lagen
      const islet = (cx, top, w, h, m1, m2, dep, sd) => P.each(cx - w, top - 4, cx + w, top + h * 1.2, (x, y, i) => { const u = (x - cx) / (w / 2); if (abs(u) > 1) return; const t0 = top - 1.6 * vn(x * 0.2, sd, 3) + 2 * u * u, b0 = top + h * (1 - abs(u) ** 1.7) * (0.55 + 0.6 * vn(x * 0.22, sd, 5)); if (y < t0 || y > b0) return; P.set(i, y < t0 + 2.4 ? m2 : m1, y < t0 + 2.4 ? 0.62 : 0.56 - u * 0.24 - (y - top) / h * 0.24 + (vn(x * 0.5, y * 0.4, sd) - 0.5) * 0.3, y < t0 + 2 ? 0.9 : 0.1, 0, dep); });
      for (const [u, y, w, h, d] of wide ? [[-0.40, 62, 26, 16, 0.6], [-0.06, 40, 15, 10, 0.68], [0.14, 84, 20, 14, 0.62], [0.44, 44, 20, 12, 0.66], [-0.24, 98, 14, 10, 0.55]] : [[-0.36, 30, 20, 13, 0.62], [0.34, 8, 16, 10, 0.66], [0.02, -18, 12, 8, 0.7]]) { islet(u * W, y, w, h, M.fern, M.wald, d, w); P.crown(M.wald, [[u * W - w * 0.18, y - 2, w * 0.2, w * 0.14], [u * W + w * 0.1, y - 3, w * 0.22, w * 0.18]], { seed: w, sway: 0.05, depth: d }); }
      const sea = (y0, amp, n, s, dep, sd) => { // Wolkenbäusche: viele Kugeln, oben hell, unten im Schatten
        P.ground(-w2, w2, () => y0 + 5, B, (x, y, i, d) => P.set(i, M.wolke, s - 0.10 - min(0.25, d * 0.012), 0, 0, dep));
        const b = []; for (let k = 0; k < W / 320 * n; k++) { const x = -w2 - 8 + (k + r()) / (W / 320 * n) * (W + 16), q = amp * (0.7 + r() * 0.9); b.push([x, y0 + 4 - amp * 0.9 * vn(x * 0.03, sd, 4) + r() * 7, q * 1.25, q]); } b.sort((p, q) => p[1] - q[1]);
        for (const [X, Y, a, c] of b) P.each(X - a, Y - c, X + a, Y + c * 0.9, (x, y, i) => { const u = (x - X) / a, v = (y - Y) / c, e = u * u + v * v; if (e > 1 || (e > 0.8 && vn(x * 0.5, y * 0.5, sd) > 0.62)) return; const z = sqrt(1 - e); P.set(i, M.wolke, s + 0.06 + 0.34 * (-v * 0.8 - u * 0.4) + 0.16 * (z - 0.6) + (vn(x * 0.22, y * 0.3, sd) - 0.5) * 0.14, 0, 0, dep); });
      };
      sea(138, 9, 46, 0.56, 0.42, 3); sea(154, 13, 38, 0.54, 0.24, 8);

      /** schwebende Insel: oben Wiese, darunter Fels, der spitz zuläuft, mit hängenden Wurzeln */
      const island = (cx, top, w, h, sd, o) => {
        o = o || {}; const d = o.depth || 0, T0 = (x) => top + 2.6 * ((x - cx) / (w / 2)) ** 2 - 2 * vn(x * 0.10, sd, 7), low = (x) => { const u = (x - cx) / (w / 2); return abs(u) >= 1 ? top : top + h * (1 - abs(u) ** 1.9) * (0.42 + 0.42 * vn(x * 0.13, sd, 5) + 0.34 * vn(x * 0.42, sd, 6)) + 3; };
        P.rock(M.fels, cx - w / 2, top - 2, cx + w / 2, top + h * 1.25, (x, y) => min(y - T0(x) - 2, (low(x) - y) * 0.7, (w / 2 - abs(x - cx)) * 1.2), { seed: sd, bw: 8, bh: 11, lit: 0.26, depth: d, after: (x, y, i, u, v, t) => { const f = (y - top) / h; P.set(i, vn(x * 0.20, y * 0.16, sd + 3) > 0.80 - 0.22 * (1 - f) && f < 0.5 ? M.gras : M.fels, 0.64 - (x - cx) / w * 0.34 - f * 0.26 + (t - 0.5) * 0.24 - (v > 0.86 ? 0.16 : 0) + (v < 0.14 ? 0.14 : 0), v < 0.14 ? 0.5 : 0, 0, d); } });
        P.meadow(M.gras, cx - w / 2, cx + w / 2, T0, top + 12, { inside: (x, y) => y < T0(x) + 3 + 5 * vn(x * 0.3, sd, 9) && y < low(x) + 1, flowers: 0.06, bloom: M.blume, seed: sd, depth: d });
        for (let k = 0; k < w * 0.22; k++) { const x = cx + (r() - 0.5) * w * 0.94, y0 = low(x) - 2, l = 4 + r() * 13; P.line(x, y0, x + (r() - 0.5) * 3, y0 + l, 0.8, 0.5, (X, Y, i, u) => P.set(i, k % 2 ? M.gras : M.holz, 0.5 - u * 0.25, 0.2, 0.4 * u, d)); }
        for (let k = 0; k < 3; k++) { const x = cx + (r() - 0.5) * w * 0.5, y = low(x) - 1; P.poly([[x - 1.6, y - 1], [x + 1.6, y - 1], [x, y + 5 + r() * 3]], (X, Y, i, u) => { P.set(i, M.kristall, 0.9 - u * 0.5, 0, 0, d); P.shine(i); }); }
        return T0;
      };
      const tree = (x, y, h, k, sd, m) => { const t = P.trunk(x, y, h, 5.5 * k, { mat: M.holz, levels: 3, spread: 0.7 }), b = t.map((q) => [q[0], q[1], 5 * k, 3.8 * k]); for (const [a, c, q] of [[-16, -34, 9], [14, -36, 10], [-6, -46, 11], [8, -48, 10], [-20, -26, 7], [20, -26, 8], [0, -36, 12]]) b.push([x + a * k, y + c * k, q * 1.15 * k, q * 0.76 * k]); P.crown(m || M.laub, b, { seed: sd, sway: 0.85 }); };
      const cx = wide ? 6 : 0, ct = wide ? 92 : 104, cw = wide ? 142 : 118, lx = wide ? -112 : -50, lt = wide ? 74 : 22, rx = wide ? 118 : 50, rt = wide ? 66 : 38;
      // Seitliche Inseln
      const TL = island(lx, lt, wide ? 62 : 44, 40, 21, { depth: 0.03 }), TR = island(rx, rt, wide ? 58 : 42, 42, 33, { depth: 0.03 }); tree(lx - 9, TL(lx - 9) + 1, 17, 0.95, 5);
      // Sternwarte rechts
      const ox = rx + 3, oy = TR(ox) + 1; P.each(ox - 9, oy - 19, ox + 9, oy, (x, y, i, c, q) => { const u = (x - ox) / 9, z = floor(y / 2.6); P.set(i, M.putz, 0.74 - u * 0.26 - max(0, u) ** 2 * 0.16 + (hash(floor(x / 3.4 + (z % 2) * 0.5), z, 3) - 0.5) * 0.12, 0, 0, 0.02); }); P.each(ox - 10.5, oy - 20.6, ox + 10.5, oy - 18.6, (x, y, i) => P.set(i, M.putz, 0.9 - (y - oy + 20.6) * 0.2, 0.9, 0, 0.02)); P.each(ox - 10, oy - 32, ox + 10, oy - 20, (x, y, i) => { const u = (x - ox) / 9.6, v = (oy - 20 - y) / 11; if (u * u + v * v > 1) return; const slit = abs(x - ox - 2.6) < 1.5; P.set(i, slit ? M.holz : M.dach, slit ? 0.1 : 0.72 - u * 0.34 + (floor((u + 1) * 5) % 2 ? 0.05 : 0), 0.8 * max(0, v), 0, 0.02); }); P.line(ox + 2, oy - 26, ox + 11, oy - 36, 2.8, 2.2, (x, y, i, u, v) => P.set(i, M.seil, 0.75 - v * 0.24, 0.6, 0, 0.01)); P.window(ox - 5.5, oy - 13, ox - 2, oy - 8, M.glas); P.window(ox + 3, oy - 13, ox + 6.5, oy - 8, M.glas); P.each(ox - 1.6, oy - 7, ox + 1.8, oy, (x, y, i) => P.set(i, M.holz, 0.34, 0, 0, 0.02)); P.lamp(ox, oy - 10, 24, 0.5); P.bush(M.laub, rx - 17, TR(rx - 17) + 2, 10, 7); P.bush(M.laub, rx + 20, TR(rx + 20) + 2, 9, 6);

      // Hauptinsel mit Haus, Windmühle, Teich und Wasserfall
      const TC = island(cx, ct, cw, 66, 9), px = cx - cw * 0.14, fx = px - (wide ? 14 : 12), py = TC(px);
      P.each(px - 15, py - 1, px + 14, py + 5, (x, y, i) => { const u = (x - px) / 14, v = (y - py - 1) / 3.4; if (v < 0 || u * u + v * v > 1) return; P.set(i, M.FALL, 0.42 + 0.2 * vn(x * 0.3, y, 3), 0, 0, 0); P.extra(i, 0.1); });
      P.each(fx - 7, py + 0.6, fx + 7, B, (x, y, i) => { const f = (y - py) / 74, w = 3.4 + f * 4.4 + (vn(y * 0.2, 1, 2) - 0.5) * 1.6; if (abs(x - fx) > w || y > 168) return; P.set(i, M.FALL, 0.66 - 0.26 * ((x - fx) / w) ** 2, 0.2, 0, 0); P.extra(i, f < 0.10 ? 0.3 : 0.2 + 0.8 * sm(0.3, 1.1, f)); }); P.each(fx - 30, 138, fx + 30, 176, (x, y, i) => { if (P.mat(i) > 2) P.extra(i, 0.9 * exp(-(((x - fx) / 15) ** 2) - (((y - 160) / 12) ** 2))); });
      const hx = cx + (wide ? 16 : 13); P.house(hx, TC(hx) + 1, 25, 14, { wall: M.putz, roof: M.dach, beam: M.holz, glass: M.glas, stone: M.fels, style: "fach", rh: 15, chimney: 0.24, win: [[0.20, 0.36, 4, 4.6], [0.80, 0.36, 4, 4.6]], door: 0.5, dh: 8, light: 0.45 });
      // Windmühle
      const mx = cx + (wide ? 50 : 42), my = TC(mx) + 1; P.each(mx - 10, my - 30, mx + 10, my, (x, y, i, c, q) => { const f = (y - my + 30) / 30, h = lerp(5.4, 9, f), u = (x - mx) / h; if (abs(u) > 1) return; const z = floor(y / 2.8); P.set(i, M.putz, 0.74 - u * 0.28 + (hash(floor(x / 3.6 + (z % 2) * 0.5), z, 4) - 0.5) * 0.14, 0, 0, 0); }); P.poly([[mx - 8, my - 29], [mx, my - 40], [mx + 8, my - 29]], (x, y, i, u, v, c) => P.set(i, M.ziegel, 0.76 - u * 0.36 - (floor(y / 2) % 2 ? 0.08 : 0) + (hash(c >> 1, floor(y / 2), 4) - 0.5) * 0.14, 0.9, 0, 0)); P.window(mx - 2, my - 14, mx + 2, my - 9, M.glas); P.each(mx - 2, my - 7, mx + 2.2, my, (x, y, i) => P.set(i, M.holz, 0.36, 0, 0, 0)); P.lamp(mx, my - 10, 20, 0.4);
      P.sails(M.creme, mx, my - 30, wide ? 21 : 18); tree(cx - cw * 0.34, TC(cx - cw * 0.34) + 1, wide ? 22 : 15, wide ? 1.25 : 0.82, 11); tree(cx + cw * 0.27 + (wide ? -2 : 20), TC(cx + cw * 0.27) + 1, 9, 0.55, 12, M.wald); P.bush(M.laub, cx - cw * 0.05, TC(cx) + 2, 9, 6); P.bush(M.laub, cx + cw * 0.44, TC(cx + cw * 0.44) + 2, 10, 6);
      for (const x of [cx + 1, hx + 17]) { const y = TC(x) + 1; P.line(x, y, x, y - 10, 1, 1, (X, Y, i) => P.set(i, M.holz, 0.4, 0, 0, 0)); P.lantern(M.holz, M.glas, x, y - 11, 1.15); }
      // Hängebrücken
      const bridge = (x0, y0, x1, y1, s0) => { for (let x = x0; x <= x1; x += 0.3) { const u = (x - x0) / (x1 - x0), y = lerp(y0, y1, u) + s0 * 4 * u * (1 - u), k = floor((x - x0) / 1.8), e = (x - x0) / 1.8 - k; if (e < 0.72) P.each(x, y, x, y + 1.4, (X, Y, i) => P.set(i, M.holz, 0.62 + (hash(k, 1, 3) - 0.5) * 0.3, 0.8, 0, 0)); P.each(x, y - 6, x, y - 6, (X, Y, i) => P.set(i, M.seil, 0.72, 0.5, 0, 0)); if (k % 4 === 0 && e < 0.25) P.each(x, y - 6, x, y, (X, Y, i) => P.set(i, M.seil, 0.42, 0, 0, 0)); } for (const [x, y] of [[x0, y0], [x1, y1]]) P.line(x, y + 1, x, y - 9, 1.4, 1.2, (X, Y, i, u, v) => P.set(i, M.holz, 0.5 - v * 0.2, u > 0.85 ? 0.9 : 0, 0, 0)); };
      if (wide) { bridge(lx + 27, TL(lx + 27) + 1, cx - cw / 2 + 5, TC(cx - cw / 2 + 5) + 1, 5); bridge(cx + cw / 2 - 4, TC(cx + cw / 2 - 4) + 1, rx - 26, TR(rx - 26) + 1, 4); }
      // Wolken vorn
      sea(wide ? 176 : 210, 17, 30, 0.52, 0.06, 15);

      // Luftschiff und kleiner Ballon
      P.sprite(56, 32, 0.5, (Q) => { Q.each(-27, 0, 27, 20, (x, y, i, c) => { const u = x / 26, v = (y - 9) / 8.6; if (u * u + v * v > 1) return; const s = floor((v + 1) * 3.4); Q.set(i, s % 2 ? M.rot : M.creme, 0.80 - v * 0.34 - u * 0.06, 0.6 * max(0, -v), 0, 0); }); Q.poly([[20, 9], [28, 1], [28, 17]], (x, y, i, u, v) => Q.set(i, M.dach, 0.7 - v * 0.3, 0.3, 0, 0)); for (const x of [-9, 0, 9]) Q.line(x, 16, x * 0.8, 23, 0.6, 0.6, (X, Y, i) => Q.set(i, M.seil, 0.5, 0, 0, 0)); Q.poly([[-13, 22], [12, 22], [9, 28], [-9, 28]], (x, y, i, u, v) => Q.set(i, M.holz, 0.72 - v * 0.4, v < 0.2 ? 0.7 : 0, 0, 0)); for (let k = 0; k < 4; k++) Q.window(-9 + k * 4.8, 23.4, -6.4 + k * 4.8, 26, M.glas); Q.line(13, 21, 13, 29, 0.9, 0.9, (x, y, i) => Q.set(i, M.seil, 0.9, 0, 0, 0)); });
      P.sprite(16, 24, 0.5, (Q) => { Q.each(-7, 0, 7, 16, (x, y, i) => { const v = (y - 7) / 7.4, w = v < 0 ? sqrt(1 - v * v) : 1 - 0.55 * v * v, u = x / (6.6 * w); if (abs(u) > 1 || v > 1) return; Q.set(i, floor((u + 1) * 2.5) % 2 ? M.dach : M.creme, 0.78 - u * 0.26 - max(0, v) * 0.2, 0.5 * max(0, -v), 0, 0); }); for (const q of [-1, 1]) Q.line(q * 3, 14, q * 1.8, 19, 0.5, 0.5, (x, y, i) => Q.set(i, M.seil, 0.5, 0, 0, 0)); Q.each(-2.4, 19, 2.4, 22.6, (x, y, i) => Q.set(i, M.holz, 0.6 - (y - 19) * 0.08, 0, 0, 0)); });
    },
  });
})();
