// Fischerdorf – eine gemalte Bucht: bunte Häuser auf Stelzen, ein Steg mit Laternen, Segelboote ziehen vorbei, und auf der Klippe dreht der Leuchtturm nachts seinen Strahl.
(() => {
  const LH = (S) => (S.W > 200 ? [104, 25.5] : [48, 25.5]);
  AsciiPaint({
    line: 104, horizon: 102, seed: 58, still: 8, stillHour: 19.0, stillSeason: 1, petals: 26, petal: [1, 0.86, 0.9],
    beam: (S) => [...LH(S), 150],
    move: (t, S) => { const a = S.W + 60, b = S.W + 90; return [[-S.W / 2 - 30 + ((t * 2.6 + a * 0.52) % a), 108.5 + Math.round(Math.sin(t * 0.9) * 0.6) * 0.8], [S.W / 2 + 40 - ((t * 4.2 + b * 0.55) % b), 131 + Math.round(Math.sin(t * 1.1 + 1) * 0.7) * 0.8, 1]]; },
    ramps: {
      WATER: { fr: "0c3c5c,14608a,2a8cae,58b6c8,a4e0de,effffa", he: "143458,24527a,427c9a,749eac,b2c8bc,f8f0da", wi: "18305c,284e80,4676a4,769ec4,b0cee6,f4faff" },
      fern: { fr: "5a7cac,749ac0,92b4d0,b2ccdc,d0e0e6,eef6f2", he: "706a9c,8a80ae,a898bc,c8b6c8,e4cece,f8eade" },
      fels: { fr: "28303e,424a56,646a6e,8c8e86,b6b4a0,e2dcc0", he: "302a3a,4e4450,72646a,9a8a82,c4b09a,ecd8b6", wi: "242e4a,3a4866,5a6a88,8490aa,b0bcce,e2e8f0" },
      gras: { fr: "1c5030,2e6e36,4e943e,80b64e,b4d866,e6f09a", so: "18482e,287034,46883c,74ac48,a8ca5e,dce688", he: "4c3a20,6e562a,967634,be9c40,deBE60,f6e498", wi: "6478ac,8698c4,a8bcdc,c8d8ee,e4eef8,ffffff" },
      laub: { fr: "1c4e34,307040,569a46,88c054,c0de7a,f0f6b2", so: "104230,1c5e38,348246,5ca04e,94c462,d6e488", he: "661c1c,98361c,c65c22,e88c2c,f8be50,ffe89a", wi: "6c80b0,8ea2ca,b0c4e2,cfdef0,e8f1fa,ffffff" },
      blume: { fr: "f4a0c4,ffd0e2,fff0a0,ffffff", so: "e86a5a,ffb84a,ffe46a,fff6d0", he: "b0482a,dc7e32,f0b44e,f8dc84", wi: "b8c8e4,d4e0f0,ecf2fa,ffffff" },
      sand: { fr: "8a7462,b09878,d4bc94,ecd8b0,faecce,fff8e4" }, holz: { fr: "22181e,3e2a2c,644238,8e6248,b88e60,e2bc88" },
      rot: { fr: "44141e,7a2026,ae3630,d65c42,f08c62,ffc6a0" }, blau: { fr: "162a4a,24466e,3a6c96,629cbc,9accd8,daf2ee" }, gelb: { fr: "6a4422,9c6c2c,cc983e,ecc05c,fadc8c,fff4c8" }, tuerkis: { fr: "123e44,1f6462,3a9088,6cb8a4,a8dcc0,e4f8e0" }, weiss: { fr: "6c7488,98a0ae,c4c8cc,e6e6de,f8f6ec,ffffff" },
      dach: { fr: "1c2234,2e384e,48566c,6c7a8c,98a4ac,ccd4d0" }, ziegel: { fr: "381a20,622a2a,8e3e32,b85c40,da8658,f4b888" }, glas: { fr: "2c3850,4c6078,8ca4ac,d0dcd2" }, netz: { fr: "4a4438,7a7058,aca07c,dcd0a8" },
    },
    paint(P, M) {
      const { W, vn, fbm, sm, r, hash, lerp } = P, w2 = W / 2, B = P.bottom, L = 104, { abs, exp, max, min, sin, cos, floor, PI, sqrt } = Math, wide = W > 200, lx = wide ? 104 : 48;
      // ferne Küste
      P.peaks(M.fern, (x) => 96 - 17 * exp(-(((x + 66) / 34) ** 2)) - 24 * exp(-(((x + 122) / 40) ** 2)) - 9 * exp(-(((x - 8) / 26) ** 2)) + 8 * sm(20, 60, x) + 3 * vn(x * 0.12, 3, 5), L, { scale: 0.05, seed: 53, depth: 0.52, snow: 0.6 });
      P.each(-w2, L, w2, B, (x, y, i) => { P.set(i, M.WATER, 0.5, 0, 0, 0.0); P.extra(i, 1); P.b[i * 4] = 60 * (1 - sm(L, L + 34, y)) + 30; });

      // Klippe rechts mit Leuchtturm
      const top = (x) => { const l = lx - (wide ? 44 : 34); return x < l ? 200 : 74 + 26 * sm(l + 24, l, x) + 5 * vn(x * 0.10, 2, 4) - 5 * sm(lx, w2, x); }, foot = (x) => 116 + 6 * sm(lx - 40, w2, x) + 3 * vn(x * 0.14, 3, 3);
      P.rock(M.fels, lx - 50, 60, w2, 132, (x, y) => min(y - top(x), foot(x) - y), { seed: 12, bw: 9, bh: 10, tilt: -0.08, lit: 0.24, depth: 0.04, after: (x, y, i, u, v, t, e) => { if (y - top(x) < 3.4 + 3 * vn(x * 0.4, 1, 3) || (v < 0.22 && t > 0.62)) P.set(i, M.gras, 0.56 + (vn(x * 0.7, y * 0.8, 9) - 0.5) * 0.5 - (y - top(x)) * 0.02, 0.95, 0.05, 0.03); } });
      P.each(lx - 56, 108, w2, 126, (x, y, i) => { if (P.mat(i) === M.fels) P.extra(i, 0.5 * exp(-(((y - foot(x)) / 3) ** 2))); });
      const by = top(lx) + 2, tw = (y) => lerp(5.0, 8.4, (y - 32) / (by - 32)); P.each(lx - 9, 32, lx + 9, by, (x, y, i) => { const h = tw(y), u = (x - lx) / h; if (abs(u) > 1) return; P.set(i, floor((y - 32) / 8.4) % 2 ? M.rot : M.weiss, 0.72 - u * 0.30 - max(0, u) ** 2 * 0.18, u < -0.7 ? 0.3 : 0, 0, 0.02); });
      for (const y of [46, 62]) P.window(lx - 1.2, y, lx + 1.6, y + 4, M.glas); P.each(lx - 8, 30, lx + 8, 32.4, (x, y, i) => P.set(i, M.dach, y < 31 ? 0.8 : 0.35, y < 31 ? 0.9 : 0, 0, 0.02)); P.each(lx - 8, 26.6, lx + 8, 30, (x, y, i, c) => { if (y < 27.6 || c % 4 === 0) P.set(i, M.dach, 0.6, 0, 0, 0.02); }); P.each(lx - 4, 21, lx + 4, 30, (x, y, i, c) => { const b = abs(abs(x - lx) - 3.6) < 0.5; P.set(i, b ? M.dach : M.gelb, b ? 0.3 : 0.85, 0, 0, 0.01); if (!b) P.glow(i, 1); }); P.poly([[lx - 6, 21.4], [lx, 14], [lx + 6, 21.4]], (x, y, i, u) => P.set(i, M.rot, 0.72 - u * 0.36, 0.95, 0, 0.01)); P.line(lx, 10.5, lx, 14.6, 0.8, 0.8, (x, y, i) => P.set(i, M.dach, 0.6, 0, 0, 0.01)); P.lamp(lx, 25.5, 30, 0.8);
      P.house(lx + 20, by + 0.5, 22, 11, { wall: M.weiss, roof: M.ziegel, beam: M.holz, glass: M.glas, stone: M.fels, rh: 10, chimney: 0.24, win: [[0.24, 0.45, 3.6, 4.2], [0.76, 0.45, 3.6, 4.2]], door: 0.5, depth: 0.02, light: 0.35 });
      P.bush(M.laub, lx - 19, top(lx - 19) + 2, 13, 8, { depth: 0.02 }); if (wide) { P.bush(M.laub, lx + 38, by + 3, 15, 10, { depth: 0.02 }); }
      for (let k = 0; k < 13; k++) { const u = k / 12, x = lerp(lx - 10, lx - (wide ? 34 : 26), u) + 3 * sin(u * 9), y = lerp(by + 3, 117, u); P.each(x - 3.4, y, x + 3.4, y + 1.6, (X, Y, i) => P.set(i, M.sand, Y < y + 0.9 ? 0.6 : 0.2, 0.7, 0, 0.01)); }

      // Häuser auf Stelzen
      const plank = (x0, x1, y, dp) => { for (let x = x0 + 2; x < x1; x += 8.5) P.line(x, y, x, y + 11, 1.5, 1.5, (X, Y, i, u, v) => P.set(i, M.holz, 0.28 - v * 0.14 - u * 0.08, 0, 0, dp)); P.each(x0, y, x1, y + 2.6, (X, Y, i, c) => P.set(i, M.holz, (Y < y + 1.2 ? 0.78 : 0.36) - (floor(X / 2.4) !== floor((X - 0.7) / 2.4) ? 0.16 : 0), Y < y + 1.1 ? 0.9 : 0.05, 0, dp)); }, rail = (x0, x1, y) => { for (let x = x0; x <= x1; x += 6) P.line(x, y - 6, x, y, 0.9, 0.9, (X, Y, i) => P.set(i, M.holz, 0.56, 0, 0, 0)); P.each(x0, y - 6, x1, y - 5.2, (X, Y, i) => P.set(i, M.holz, 0.80, 0.85, 0, 0)); };
      const S = wide ? 1 : 0.9, o = (wall, roof, e) => Object.assign({ wall, roof, beam: M.holz, glass: M.glas, stone: M.fels, style: "brett", light: 0.4 }, e), hx = wide ? -w2 : -w2 - 6;
      plank(hx - 4, hx + 128 * S, 113, 0.03);
      P.house(hx + 18 * S, 113, 24, 24, o(M.blau, M.ziegel, { lie: 1, rh: 12, chimney: 0.22, win: [[0.27, 0.27, 5, 5.6], [0.73, 0.27, 5, 5.6], [0.72, 0.75, 5, 5]], door: 0.28, dh: 9, depth: 0.02 }));
      P.house(hx + 44 * S, 113, 21, 17, o(M.gelb, M.dach, { gable: 1, rh: 14, win: [[0.5, -0.30, 4.6, 5], [0.26, 0.45, 4.4, 5]], door: 0.70, dh: 9, depth: 0.02 }));
      P.house(hx + 69 * S, 113, 23, 27, o(M.rot, M.dach, { lie: 1, rh: 11, chimney: -0.24, win: [[0.26, 0.23, 4.6, 5.4], [0.74, 0.23, 4.6, 5.4], [0.26, 0.70, 4.6, 5]], door: 0.70, dh: 9, depth: 0.02 }));
      P.house(hx + 95 * S, 113, 21, 15, o(M.tuerkis, M.ziegel, { gable: 1, rh: 13, win: [[0.5, -0.28, 4.4, 4.8], [0.74, 0.45, 4.4, 5]], door: 0.30, dh: 9, depth: 0.02 }));
      if (wide) { P.house(hx + 117, 113, 15, 11, o(M.weiss, M.dach, { rh: 8, win: [[0.68, 0.45, 4, 4.4]], door: 0.28, dh: 7.6, depth: 0.02 })); }
      for (const x of [31, 57, 82, 107]) { P.line(hx + x * S, 113, hx + x * S, 98, 0.9, 0.9, (X, Y, i) => P.set(i, M.holz, 0.4, 0, 0, 0)); P.lantern(M.holz, M.glas, hx + x * S, 97, 1.15); }
      // langer Steg nach vorn mit Netzen, Fässern und Kisten
      const py = wide ? 134 : 142, px1 = wide ? -8 : 22; for (let k = 0; k < 5; k++) { const y = 116 + k * (py - 116) / 4, x = hx + (wide ? 62 : 46) - k * 3; P.each(x - 7 - k * 1.2, y, x + 7 + k * 1.2, y + 5.2, (X, Y, i) => P.set(i, M.holz, (Y < y + 4 ? 0.62 + 0.1 * hash(k, 1, 2) : 0.24) - (floor(Y / 1.6) % 2 ? 0.10 : 0), 0.85, 0, 0)); } P.each(hx - 4, py, px1, py + 7, (x, y, i, c) => { const k = floor((x + (y - py) * 0.5) / 4.2); P.set(i, M.holz, y < py + 5 ? 0.64 + (hash(k, 2, 3) - 0.5) * 0.22 - ((x + (y - py) * 0.5) / 4.2 - k < 0.16 ? 0.24 : 0) + (y < py + 0.9 ? 0.14 : 0) : 0.26, y < py + 5 ? 0.88 : 0, 0, 0); }); for (let x = hx + 8; x < px1; x += 17) P.line(x, py + 7, x, py + 17, 2.4, 2.2, (X, Y, i, u, v) => P.set(i, M.holz, 0.32 - v * 0.18 - u * 0.1, 0, 0, 0));
      for (const x of wide ? [-w2 + 34, -w2 + 92, px1 - 5] : [-w2 + 12, px1 - 5]) { P.line(x, py + 2, x, py - 17, 1.8, 1.5, (X, Y, i, u, v) => P.set(i, M.holz, 0.42 - v * 0.2, 0, 0, 0)); P.line(x, py - 16, x + 5, py - 16, 1, 1, (X, Y, i) => P.set(i, M.holz, 0.55, 0.8, 0, 0)); P.lantern(M.holz, M.glas, x + 4.6, py - 11.8, 1.6); }
      // Lichterkette zwischen den Laternenpfählen
      { const ps = wide ? [-w2 + 34, -w2 + 92, px1 - 5] : [-w2 + 12, px1 - 5]; for (let k = 0; k + 1 < ps.length; k++) for (let x = ps[k], n = 0; x < ps[k + 1]; x += 0.4) { const u = (x - ps[k]) / (ps[k + 1] - ps[k]), y = py - 16 + 36 * u * (1 - u) * 0.8, z = floor((x - ps[k]) / 5.4); P.each(x, y, x, y, (X, Y, i) => P.set(i, M.holz, 0.3, 0, 0, 0)); if (z > n) { n = z; P.each(x - 0.7, y + 0.7, x + 0.7, y + 2.3, (X, Y, i) => { P.set(i, [M.gelb, M.rot, M.tuerkis][z % 3], 0.60, 0, 0, 0); P.shine(i); }); } } }
      const barrel = (x, y) => P.each(x - 3.4, y - 8, x + 3.4, y, (X, Y, i) => { const u = (X - x) / (3 + 0.4 * sin((y - Y) / 8 * PI)); if (abs(u) > 1) return; const b = abs(Y - y + 2) < 0.6 || abs(Y - y + 6) < 0.6; P.set(i, b ? M.dach : M.holz, b ? 0.45 : 0.60 - u * 0.24, Y < y - 7 ? 0.95 : 0, 0, 0); }), crate = (x, y, q) => P.each(x - q, y - q * 1.5, x + q, y, (X, Y, i) => { const e = min(X - x + q, x + q - X, y - Y, Y - y + q * 1.5); P.set(i, M.holz, e < 1 ? 0.76 : 0.46 + (floor(Y / 1.6) % 2 ? 0.08 : -0.06), Y < y - q * 1.5 + 1.2 ? 0.95 : 0, 0, 0); });
      if (wide) { barrel(-w2 + 50, py + 3); barrel(-w2 + 58, py + 4); crate(-w2 + 72, py + 3.4, 5); crate(-w2 + 73, py - 4, 3.6); P.poly([[-w2 + 100, py + 4], [-w2 + 105, py - 7], [-w2 + 114, py - 9], [-w2 + 124, py + 4]], (x, y, i, u, v, c, q) => P.set(i, M.netz, (c + q) % 3 === 0 || (c - q + 900) % 3 === 0 ? 0.76 - v * 0.2 : 0.26, 0.6, 0, 0)); } else { barrel(-14, py + 3); crate(-2, py + 3, 4); }
      // Ruderboot am Steg
      const rx = wide ? 14 : 48, ry = py + 10; P.poly([[rx - 17, ry - 5], [rx + 17, ry - 6], [rx + 12, ry + 3], [rx - 11, ry + 3.6]], (x, y, i, u, v) => P.set(i, v < 0.3 ? M.weiss : M.blau, 0.80 - v * 0.46 - u * 0.12, v < 0.3 ? 0.9 : 0, 0, 0)); P.each(rx - 13, ry - 4.2, rx + 13, ry - 2.8, (x, y, i) => P.set(i, M.holz, 0.2, 0, 0, 0)); P.line(rx - 4, ry - 2, rx + 15, ry - 11, 1, 1, (x, y, i) => P.set(i, M.holz, 0.72, 0.3, 0, 0));

      // Strand und Dünen im Vordergrund
      const sand = (x) => (wide ? 177 : 214) - 34 * sm(w2 * 0.10, w2 * 1.02, x) + 2 * vn(x * 0.06, 2, 40) - 4 * sm(-w2 * 0.5, -w2, x); P.each(-w2, 130, w2, B, (x, y, i, c, q) => { const d = y - sand(x); if (d < 0) return; P.set(i, M.sand, 0.62 + (vn(x * 0.10, y * 0.5, 7) - 0.5) * 0.36 + (hash(c, q, 3) - 0.5) * 0.12 - (d < 3 ? 0.30 : 0), d < 3 ? 0.1 : 0.62, 0, 0); if (d < 2.2) P.extra(i, 0.55); });
      const dune = (x) => sand(x) + 9 - 7 * sm(w2 * 0.5, w2, x) + 3 * vn(x * 0.07, 5, 9); P.meadow(M.gras, wide ? 34 : -w2, w2, (x) => dune(x) + (wide ? 34 * sm(70, 34, x) : 4), B, { flowers: 0.05, bloom: M.blume, seed: 47, fade: 0.004 }); P.meadow(M.gras, -w2, wide ? -70 : -50, (x) => sand(x) + 5 + (wide ? 30 : 30) * sm(-118, -72, x), B, { flowers: 0.05, bloom: M.blume, seed: 48 });
      for (let k = 0; k < W * 0.36; k++) { const x = r() < 0.72 ? lerp(wide ? 62 : 0, w2, r()) : lerp(-w2, -w2 * 0.72, r()), y0 = dune(x) + 2 + r() * 5, h = 5 + r() * 9; for (let q = -1; q < 2; q++) P.line(x, y0, x + q * 2.6 + r() * 2, y0 - h * (1 - abs(q) * 0.25), 0.7, 0.5, (X, Y, i, u) => P.set(i, M.gras, 0.36 + u * 0.5, 0.35, 0.6 * u, 0)); }
      for (const [x, q] of [[w2 * 0.28, 7], [w2 * 0.36, 4.5], [w2 * 0.80, 9]]) P.stone(M.fels, x, sand(x) + 2, q, q * 0.62); P.each(-w2, 116, w2, B, () => {});

      // Segelboote
      const sail = (q, m1, m2) => P.sprite(26 * q, 27 * q, q > 1 ? 0.10 : 0.16, (Q) => { const b = 27 * q, z = (v) => v * q; Q.poly([[z(-11), b - z(6)], [z(12), b - z(7)], [z(9), b - z(0.6)], [z(-8.5), b - z(0.2)]], (x, y, i, u, v) => Q.set(i, v < 0.3 ? M.weiss : m1, 0.82 - v * 0.42 - u * 0.1, v < 0.25 ? 0.8 : 0, 0, 0)); Q.line(z(-1), b - z(6), z(-1), z(0.6), 1, 0.9, (x, y, i) => Q.set(i, M.holz, 0.5, 0, 0, 0)); Q.poly([[z(0), z(1.6)], [z(11.5), b - z(9)], [z(0), b - z(8)]], (x, y, i, u, v) => Q.set(i, M.weiss, 0.94 - u * 0.36 - (floor(y / z(3.4)) % 2 ? 0.06 : 0), 0, 0, 0)); Q.poly([[z(-2), z(4)], [z(-10), b - z(8.6)], [z(-2), b - z(8)]], (x, y, i, u) => Q.set(i, m2, 0.56 + u * 0.24, 0, 0, 0)); Q.each(z(-8.6), b - z(9.4), z(-7), b - z(7), (x, y, i) => { Q.set(i, M.gelb, 0.9, 0, 0, 0); Q.glow(i, 1); }); });
      sail(0.62, M.rot, M.gelb); sail(1.3, M.rot, M.rot);
    },
  });
})();
