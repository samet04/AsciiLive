// Weihnachtsdorf – verschneites Dorf bei Nacht mit großem Baum, Lichterketten, Rauch aus den Schornsteinen und ab und zu einem Schlitten vor dem Mond.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  /** Haus als Liste von [dx, dy, Zeichen, Teil]; dy 0 = Boden, negativ nach oben */
  function house(rnd, w, h, chimney) {
    const out = [], lit = [], half = w / 2, roofH = Math.max(3, Math.round(w * 0.32));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push([x, -y, x === 0 || x === w - 1 ? "|" : (y % 2 ? "=" : "-"), "wall"]);
    for (let r = 0; r <= roofH; r++) {
      const hw = (half + 1.5) * (1 - r / (roofH + 0.6));
      const a = Math.round(half - 0.5 - hw), b = Math.round(half - 0.5 + hw);
      for (let x = a; x <= b; x++) out.push([x, -h - r, r === roofH ? "_" : x === a ? "/" : x === b ? "\\" : r === 0 ? "\"" : (AS.hash(x, r, w) < 0.5 ? "*" : "#"), "snow"]);
    }
    const cx = Math.round(w * 0.72);
    if (chimney) for (let k = 0; k < 3; k++) { out.push([cx, -h - Math.round(roofH * 0.55) - k, "#", "wall"]); out.push([cx + 1, -h - Math.round(roofH * 0.55) - k, "#", "wall"]); }
    // Tür und Fenster
    const door = Math.round(w * 0.5) - 1;
    for (let y = 0; y < Math.min(3, h - 1); y++) for (let x = 0; x < 3; x++) out.push([door + x, -y, y === Math.min(3, h - 1) - 1 ? "_" : x === 1 ? "|" : "#", "door"]);
    for (let yy = h > 5 ? 1 : 2; yy < h - 1; yy += 3) for (let x = 2; x + 2 < w - 1; x += 4) {
      if (yy < 3 && x + 2 >= door - 0 && x <= door + 3) continue;
      lit.push([x, -yy, rnd()]);
    }
    return { out, lit, w, h, roofH, chimney: chimney ? [cx + 0.5, -h - Math.round(roofH * 0.55) - 3] : null };
  }

  AW.run({
    props: { fontSize: 11, glow: 0.6, snow: 1, sleigh: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(24);
      const ground = Math.round(R * 0.8);
      S = {
        rnd, ground,
        sky: AS.pal(s, ["#02040e", "#070d24", "#10183a", "#1e2a52"]),
        far: AS.pal(s, ["#10182e", "#24304e", "#5a6c90"]), hill: AS.pal(s, ["#2a3858", "#6a80a8", "#c4d4ee"]),
        snowPal: AS.pal(s, ["#3a4a70", "#8ea4cc", "#dce8fa", "#ffffff"]),
        moon: AS.pal(s, ["#6a6a58", "#e8e4c4", "#fffbe6"]),
        wall: AS.pal(s, ["#2a1a14", "#5a3a2a", "#8a6046"]), door: s.color("#7a2a22"),
        win: AS.pal(s, ["#7a4a10", "#ffb84a", "#fff0c0"]), warm: AS.pal(s, ["#1a1420", "#8a5a20", "#ffc870"]),
        tree: AS.pal(s, ["#0a2414", "#1a5a2c", "#3a9a4a"]), trunk: s.color("#4a2e1c"),
        lights: ["#ff4a4a", "#ffd24a", "#4ac8ff", "#6aff7a", "#ff7ad8"].map(s.color), gold: s.color("#ffe27a"),
        star: s.color("#dfe8ff"), flake: s.color("#f2f7ff"), smoke: AS.pal(s, ["#2a3048", "#6a7090"]), dark: s.color("#0c1020"), pine: AS.pal(s, ["#0c1a18", "#1c3a30"]),
        farR: AS.peaks(s, 3, R * 0.62, R * 0.12, R * 0.3, 6), hillR: AS.ridge(s, 8, R * 0.76, R * 0.16, 0.012),
        puffs: [], houses: [], pines: [], flakes: null, sl: 6,
      };
      const chx = Math.round(C * 0.335);
      for (let x = 0; x < C; x++) S.hillR[x] -= R * 0.13 * Math.exp(-Math.pow((x - chx) / (C * 0.085), 2)); // Hügel für die Kirche
      S.stars = AS.makeStars(s, rnd, 0.012, R * 0.55);
      S.snow = new AS.Snow(s, rnd, 1.6 * (s.props.snow == null ? 1 : +s.props.snow));
      // kleine Häuser am Hang, große vorn; in der Mitte bleibt Platz für den Baum
      const mid = C * 0.5, gap = Math.min(C * 0.16, R * 0.42);
      for (let x = C * 0.03; x < C * 0.97;) {
        const w = 8 + (rnd() * 4 | 0), y = Math.round(S.hillR[Math.min(C - 1, x + w / 2 | 0)] + 3 + rnd() * 2);
        S.houses.push({ x: Math.round(x), y, z: 0, h: house(rnd, w, 2, rnd() < 0.4) });
        x += w + 5 + rnd() * C * 0.06;
      }
      for (const side of [-1, 1]) {
        let d = gap;
        while (d < C * 0.56) {
          const w = 14 + (rnd() * 9 | 0), h = 5 + (rnd() * 4 | 0);
          const x = side < 0 ? mid - d - w : mid + d;
          S.houses.push({ x: Math.round(x), y: ground, z: 1, h: house(rnd, w, h, rnd() < 0.75) });
          d += w + 4 + rnd() * 6;
        }
      }
      // Kirche auf dem Hügel
      S.church = { x: chx - 3, y: Math.round(S.hillR[chx] + 1) };
      S.houses = S.houses.filter((o) => o.z || o.x + o.h.w < chx - 9 || o.x > chx + 12);
      for (let k = 0; k < C / 9; k++) { const x = (rnd() * C) | 0; if (Math.abs(x - chx) < 12) continue; S.pines.push({ x, h: 3 + (rnd() * 4 | 0) }); }
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd, g = P.ground;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.3, y1: g, t, chars: ".:'" });
      AS.drawStars(s, P.stars, t, P.star, 0.95);
      const mr = Math.min(C * s.cw, R * s.ch) * 0.075, mx = C * s.cw * 0.76, my = R * s.ch * 0.2;
      AS.disc(s, mx, my, mr, P.moon, { craters: true, halo: 0.9 });
      AS.fillRidge(s, P.farR, { pal: P.far, chars: ".:;=+", yEnd: g, light: (x, y, d) => 0.95 - d / (R * 0.2) + ((P.farR[x - 1] || 0) - (P.farR[x + 1] || 0)) * 0.2 });

      // Schlitten zieht vor dem Mond vorbei
      if (s.props.sleigh !== false) {
        P.sl += dt * 0.055;
        if (P.sl > 2.6) P.sl = -0.1;
        if (P.sl < 1.1) {
          const x = Math.round(P.sl * C * 1.1 - 26), y = Math.round(my / s.ch + Math.sin(P.sl * 9) * R * 0.02 + (0.7 - P.sl) * R * 0.1);
          const hop = Math.floor(t * 5) % 2;
          const deer = hop ? ["  \\/", "~~o>", "/ \\ "] : ["  \\/", "~~o>", " |\\ "];
          const put = (dx, lines, col) => lines.forEach((l, k) => { for (let i = 0; i < l.length; i++) if (l[i] !== " ") s.put(x + dx + i, y + k, l[i], col, 1); });
          put(0, ["  o  ", "\\_#__", " \\___)"], P.lights[0]);
          for (let k = 0; k < 3; k++) { put(8 + k * 6, deer, P.gold); s.put(x + 6 + k * 6, y + 1, "-", P.trunk, 0.9); s.put(x + 7 + k * 6, y + 1, "-", P.trunk, 0.9); }
          for (let k = 0; k < 10; k++) if (rnd() < 0.5) s.put(x - 2 - k * 1.6, y + 1 + Math.sin(k + t * 6) * 0.8, rnd() < 0.3 ? "*" : ".", P.gold, 0.9 * (1 - k / 10));
        }
      }

      AS.fillRidge(s, P.hillR, { pal: P.hill, chars: ".:-=+", yEnd: g + 1, light: (x, y, d) => 0.92 - d * 0.045 });
      for (const p of P.pines) { const y = Math.round(P.hillR[p.x]) + 1; AS.pine(s, p.x, y - p.h, p.h, AS.pick(P.pine, 0.4 + p.h * 0.08), P.trunk, 1); s.put(p.x, y - p.h, "*", P.flake, 0.8); }

      // Kirche
      const ch = P.church;
      for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) s.put(ch.x + x, ch.y - y, x === 0 || x === 12 ? "|" : ":", AS.pick(P.wall, 0.35), 1);
      for (let r = 0; r < 4; r++) for (let x = r * 1.7 | 0; x < 13 - (r * 1.7 | 0); x++) s.put(ch.x + x, ch.y - 5 - r, r === 3 ? "_" : "#", AS.pick(P.snowPal, 0.55), 1);
      for (let y = 0; y < 11; y++) for (let x = 0; x < 5; x++) s.put(ch.x - 4 + x, ch.y - y, x === 0 || x === 4 ? "|" : ":", AS.pick(P.wall, 0.55), 1);
      for (let r = 0; r < 6; r++) { const hw = 2.4 * (1 - r / 6); for (let x = -Math.round(hw); x <= Math.round(hw); x++) s.put(ch.x - 2 + x, ch.y - 11 - r, x === -Math.round(hw) ? "/" : x === Math.round(hw) ? "\\" : "#", AS.pick(P.snowPal, 0.75), 1); }
      s.put(ch.x - 2, ch.y - 18, "+", P.gold, 1); s.put(ch.x - 2, ch.y - 17, "|", P.gold, 0.9);
      s.put(ch.x - 2, ch.y - 8, "@", AS.pick(P.win, 0.9), 1); s.put(ch.x - 2, ch.y - 7, "#", AS.pick(P.win, 0.7), 1);
      for (let k = 0; k < 3; k++) { s.put(ch.x + 3 + k * 3, ch.y - 2, "#", AS.pick(P.win, 0.8), 1); s.put(ch.x + 3 + k * 3, ch.y - 3, "^", AS.pick(P.win, 0.6), 1); }

      // Schneeboden
      for (let y = g; y < R; y++) for (let x = 0; x < C; x++) {
        const d = (y - g) / Math.max(1, R - g), h = AS.hash(x, y, 5);
        const w = 0.5 + 0.35 * Math.sin(x * 0.045 + y * 0.6) - d * 0.35;
        s.put(x, y, y === g ? "_" : h < 0.3 ? "." : h < 0.55 ? "-" : h < 0.7 ? "~" : ":", AS.pick(P.snowPal, w), 0.4 + 0.5 * (1 - d));
      }

      // Häuser
      for (const o of P.houses) {
        const dimm = o.z ? 1 : 0.75;
        for (const [dx, dy, c, part] of o.h.out) {
          const col = part === "snow" ? AS.pick(P.snowPal, (o.z ? 0.72 : 0.5) + 0.2 * AS.hash(dx, dy, 3)) : part === "door" ? P.door : AS.pick(P.wall, 0.3 + 0.4 * AS.hash(dx, dy, 9));
          s.put(o.x + dx, o.y + dy, c, col, dimm);
        }
        for (const [dx, dy, r] of o.h.lit) {
          const on = Math.sin(t * 0.07 + r * 60) > -0.75, f = 0.75 + 0.12 * Math.sin(t * (1 + r) + r * 9);
          for (let k = 0; k < 2; k++) { s.put(o.x + dx + k, o.y + dy, "#", on ? AS.pick(P.win, f) : P.dark, 1); }
        }
        // Lichterkette an der Traufe
        if (o.z) for (let x = -1; x <= o.h.w; x += 2) {
          const k = (x + 1) / 2 + ((t * 1.6) | 0);
          s.put(o.x + x, o.y - o.h.h + 1, "o", P.lights[((k % 5) + 5) % 5], 0.65 + 0.35 * Math.sin(t * 4 + x));
        }
        // warmes Licht auf dem Schnee
        if (o.z) for (let y = 1; y < 4; y++) for (let x = 1; x < o.h.w - 1; x++) if (AS.hash(o.x + x, y, 2) < 0.55 - y * 0.12) s.put(o.x + x, o.y + y, "~", AS.pick(P.warm, 0.9 - y * 0.2), 0.6);
        if (o.h.chimney && rnd() < dt * (o.z ? 5 : 2.5)) P.puffs.push({ x: o.x + o.h.chimney[0], y: o.y + o.h.chimney[1], a: 1, z: o.z, ph: rnd() * 6 });
      }
      P.puffs = P.puffs.filter((q) => {
        q.a -= dt * 0.22; q.y -= dt * (q.z ? 2.6 : 1.4); q.x += dt * (1.1 + Math.sin(t + q.ph) * 0.9);
        if (q.a <= 0) return false;
        s.put(q.x, q.y, q.a > 0.7 ? "@" : q.a > 0.4 ? "o" : ".", AS.pick(P.smoke, q.a), q.a * 0.75);
        return true;
      });

      // großer Weihnachtsbaum auf dem Platz
      const H = Math.round(R * 0.44), cx = Math.round(C / 2), top = g + 1 - H, ar = s.ch / s.cw;
      for (let y = 0; y < 3; y++) for (let x = -2; x <= 2; x++) s.put(cx + x, g + y, "#", P.trunk, 1);
      for (let y = 0; y < H; y++) {
        const tier = Math.floor(y / (H / 4)), inT = (y % (H / 4)) / (H / 4);
        const hw = (y / H * 0.72 + inT * 0.16) * H * 0.36 * ar + 0.4 + tier * 0.1;
        for (let x = -Math.round(hw); x <= Math.round(hw); x++) {
          const h = AS.hash(x + 200, y, 6), edge = Math.abs(x) >= Math.round(hw) - 0.5;
          const wave = (x + y * 1.7 + 400) % 9;
          if (h < 0.085) { const k = (h * 1e4 | 0) % 5; s.put(cx + x, top + y, "o", P.lights[k], 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.4 + h * 900))); continue; }
          if (wave < 1) { s.put(cx + x, top + y, "~", P.gold, 0.75); continue; }
          const l = 0.55 - x / (hw * 3 + 1) + (h - 0.5) * 0.5 - inT * 0.2;
          if (edge && inT > 0.6 && h < 0.7) { s.put(cx + x, top + y, "*", P.flake, 0.9); continue; }
          s.put(cx + x, top + y, edge ? (x < 0 ? "/" : "\\") : h < 0.4 ? "^" : h < 0.7 ? "*" : "%", AS.pick(P.tree, l), 1);
        }
      }
      const tw = 0.75 + 0.25 * Math.sin(t * 3);
      s.put(cx, top - 1, "*", P.gold, 1); s.text(cx - 2, top - 1, "--*--", P.gold, tw); s.put(cx, top - 2, "|", P.gold, tw); s.put(cx - 1, top - 2, "\\", P.gold, tw * 0.7); s.put(cx + 1, top - 2, "/", P.gold, tw * 0.7);
      // Geschenke
      [[-11, 0], [-7, 1], [6, 1], [10, 0]].forEach(([x, k], i) => { s.text(cx + x, g + 1 + k, "[+]", P.lights[i], 1); });

      if ((+s.props.snow || 0) > 0 || s.props.snow == null) P.snow.draw(s, t, dt, { col: P.flake, wind: 0.25 + 0.2 * Math.sin(t * 0.1), speed: 0.9 });
    },
  });
})();
