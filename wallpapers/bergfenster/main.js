// Regentag in den Bergen – Blick von drinnen durch ein nasses Fenster auf Berge, Wald und See im grauen Tageslicht.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.35, rain: 1, fog: 0.5, room: true, background: "#18222b" },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(41);
      const room = s.props.room !== false;
      // Fensteröffnung: links und rechts Vorhang, unten Fensterbank
      const x0 = room ? Math.round(C * 0.1) : 0, x1 = room ? C - x0 - 1 : C - 1, y0 = room ? 3 : 0, y1 = room ? Math.round(R * 0.84) : R - 1;
      const H = y1 - y0, lake = Math.round(y0 + H * 0.84);
      S = {
        rnd, room, x0, x1, y0, y1, H, lake,
        sky: AS.pal(s, ["#9db4c8", "#bccddb", "#dce7ef", "#ffffff"], 32),
        far: AS.pal(s, ["#5f7c98", "#7f9cb6", "#b0c6d8", "#ffffff"], 32), mid: AS.pal(s, ["#3a5a74", "#557a94", "#86a8be", "#dce8ee"], 32),
        near: AS.pal(s, ["#2c6a48", "#4c8f62", "#7cb888", "#b8dcb0"], 32), pine: AS.pal(s, ["#2a6844", "#3f8a5a", "#6cb482"], 12), trunk: s.color("#6a5138"),
        water: AS.pal(s, ["#6b8598", "#94abbb", "#c6d5df", "#f2f8fb"], 24), mist: s.color("#e2eaf0"), rainC: s.color("#dce8f2"),
        drop: AS.pal(s, ["#4c6072", "#a8bccb", "#e8f1f7", "#ffffff"], 16),
        wood: AS.pal(s, ["#4a3018", "#86592f", "#c08c56", "#f0cc98"], 24), wall: AS.pal(s, ["#4a4238", "#6a5f50", "#8c806c"], 12),
        cloth: AS.pal(s, ["#6a6258", "#a0968a", "#d4cabc", "#fffaf0"], 24), cup: AS.pal(s, ["#6e2f22", "#b8543c", "#e88a68"], 12), steam: s.color("#eef0ee"),
        leaf: AS.pal(s, ["#1c3c1e", "#3c7a3a", "#7ab85e"], 12), pot: AS.pal(s, ["#5a4a40", "#a08a78", "#d8c4b0"], 12), book: ["#2f4f74", "#8c3b36", "#c69a45"].map((c) => AS.pal(s, [AW.shade(c, -0.4), c, AW.shade(c, 0.3)], 8)),
        farR: AS.peaks(s, 17, y0 + H * 0.74, H * 0.3, H * 0.56, 5), midR: AS.peaks(s, 29, y0 + H * 0.84, H * 0.16, H * 0.4, 6), nearR: AS.ridge(s, 12, y0 + H * 0.86, H * 0.16, 0.012),
        clear: new Float32Array(C * R), beads: [], runners: [], pines: [], streaks: [], n: AW.noise(77), cloud: new Float32Array(C * R), cloudT: -9,
      };
      const P = S, area = (x1 - x0) * H;
      for (let k = 0; k < C / 2.2; k++) { const x = (rnd() * C) | 0; P.pines.push([x, 3 + (rnd() * H * 0.1 | 0), rnd()]); }
      for (let k = 0; k < area * 0.02; k++) P.beads.push(bead(rnd()));
      for (let k = 0; k < C * 0.55; k++) P.streaks.push({ x: rnd() * C, y: rnd() * R, v: 0.8 + rnd() * 0.5 });
      // schon gelaufene Spuren, damit die Scheibe gleich nass aussieht
      for (let k = 0; k < C / 14; k++) { const x = x0 + rnd() * (x1 - x0), a = y0 + rnd() * H * 0.5, b = a + H * (0.2 + rnd() * 0.5); for (let y = a | 0; y < b && y < y1; y++) wipe(x + Math.sin(y * 0.4) * 0.8, y, 0.7 * rnd() + 0.3); }
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd, { x0, x1, y0, y1, H, lake } = P;
      const rain = s.props.rain == null ? 1 : +s.props.rain, fog = s.props.fog == null ? 0.5 : +s.props.fog;
      s.clear();

      // ---------------------------------------------------------- draußen
      // heller, grauer Himmel mit ziehenden Wolken (nur alle 0,2 s neu berechnet)
      if (t - P.cloudT > 0.2 || t < P.cloudT) { P.cloudT = t; for (let y = y0; y < y0 + H * 0.75; y++) for (let x = x0; x <= x1; x++) P.cloud[y * C + x] = P.n.fbm(x * 0.022 - t * 0.02, y * 0.075, 4); }
      for (let y = y0; y < y0 + H * 0.75; y++) for (let x = x0; x <= x1; x++) {
        const v = AW.clamp((P.cloud[y * C + x] - 0.3) * 2.1, 0, 1) * 0.75 + (y - y0) / H * 0.3;
        s.put(x, y, v > 0.66 ? "@" : v > 0.48 ? "#" : v > 0.32 ? "%" : v > 0.18 ? "=" : "+", AS.pick(P.sky, v), 0.8 + v * 0.2);
      }
      const slope = (r, x) => (r[x - 1] || r[x]) - (r[x + 1] || r[x]);
      AS.fillRidge(s, P.farR, { pal: P.far, chars: "+=x%#", yEnd: lake, light: (x, y, d) => 0.46 + slope(P.farR, x) * 0.2 + (d < H * 0.13 + AS.hash(x >> 1, 1, 1) * 4 ? 0.42 : 0) - d / H * 0.25 });
      AS.mist(s, Math.round(y0 + H * 0.4), Math.round(y0 + H * 0.74), t, P.mist, 1.1, 0.05);
      AS.fillRidge(s, P.midR, { pal: P.mid, chars: "+=x%#", yEnd: lake, light: (x, y, d) => 0.4 + slope(P.midR, x) * 0.17 + (d < 3 ? 0.3 : 0) - d / H * 0.2 });
      AS.mist(s, Math.round(y0 + H * 0.58), Math.round(y0 + H * 0.84), t * 1.2 + 50, P.mist, 1.0, 0.06);
      AS.fillRidge(s, P.nearR, { pal: P.near, chars: "x%&#", yEnd: lake, light: (x, y, d) => 0.6 - d * 0.05 + (AS.hash(x, y, 4) - 0.5) * 0.3 });
      for (const [x, h, r] of P.pines) AS.pine(s, x, Math.min(lake - 1, Math.round(P.nearR[x] + r * H * 0.07)) - h, h, AS.pick(P.pine, r), P.trunk, 1, Math.sin(t * 0.9 + x) * 0.4);
      // See mit verwaschener Spiegelung und Regenkringeln
      for (let y = lake; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d = (y - lake) / Math.max(1, y1 - lake), w = Math.sin(x * 0.13 + Math.sin(y * 1.7 + t * 0.6) * 2 + t * 0.5);
        const v = 0.25 + d * 0.4 + w * 0.12;
        s.put(x, y, w > 0.55 ? "~" : w > -0.2 ? "-" : "=", AS.pick(P.water, v), 0.85);
      }
      for (let k = 0; k < 26 * rain; k++) { const q = Math.floor(t * 3 + k * 0.37), x = x0 + AS.hash(k, q, 1) * (x1 - x0), y = lake + 1 + AS.hash(k, q, 2) * (y1 - lake); s.put(x, y, (t * 3 + k * 0.37) % 1 < 0.5 ? "." : "o", P.rainC, 0.9); }
      // Regenfäden
      const nS = Math.min(P.streaks.length, P.streaks.length * rain * 0.6);
      for (let k = 0; k < nS; k++) { const q = P.streaks[k]; q.y += q.v * R * 1.1 * dt; q.x -= q.v * R * 0.18 * dt; if (q.y > y1) { q.y = y0 - rnd() * 8; q.x = rnd() * C * 1.1; } s.put(q.x, q.y, "/", P.rainC, 0.7); s.put(q.x + 0.4, q.y - 1, "/", P.rainC, 0.45); }

      // ---------------------------------------------------------- Scheibe
      // Beschlag: unten und am Rand stärker; gelaufene Tropfen wischen ihn frei
      const dry = Math.exp(-dt * 0.035);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * C + x; P.clear[i] *= dry;
        const edge = Math.min(1, Math.min(x - x0, x1 - x) / (C * 0.09)), f = fog * (0.35 + 0.65 * Math.pow((y - y0) / H, 1.5) + 0.35 * (1 - edge)) * (1 - P.clear[i]);
        s.alpha[i] *= 1 - Math.min(0.75, f * 0.8);
      }
      // hängende Tropfen: wachsen, bis sie losrollen
      for (const b of P.beads) {
        b.m += dt * b.g * 0.035 * rain;
        if (b.m > 1 && P.runners.length < 26) { P.runners.push({ x: b.x, y: b.y, m: 1, v: 0, w: rnd() * 6, hold: 0 }); Object.assign(b, bead(0)); }
        drawDrop(s, b.x, b.y, Math.min(1, b.m));
      }
      if (P.beads.length < (x1 - x0) * H * 0.02 * (0.5 + rain * 0.5)) P.beads.push(bead(0));
      P.runners = P.runners.filter((q) => {
        // ruckeliges Laufen: kurz hängen bleiben, dann weiter
        q.hold -= dt; if (q.hold < 0 && rnd() < dt * 0.9) q.hold = 0.2 + rnd() * 0.7;
        const want = q.hold > 0 ? 0.6 : 7 + q.m * 7; q.v += (want - q.v) * Math.min(1, dt * 5);
        const n = Math.max(1, Math.ceil(q.v * dt));
        for (let k = 0; k < n; k++) { q.y += q.v * dt / n; q.x += Math.sin(q.y * 0.55 + q.w) * 0.35 * q.v * dt / n; wipe(q.x, q.y, 1); if (rnd() < 0.05 * q.v * dt) P.beads.length < 900 && P.beads.push(Object.assign(bead(0), { x: q.x, y: q.y - 2, m: 0.12 + rnd() * 0.2 })); }
        for (const b of P.beads) if (Math.abs(b.x - q.x) < 1.3 && Math.abs(b.y - q.y) < 1) { q.m = Math.min(2, q.m + b.m * 0.3); Object.assign(b, bead(0)); }
        if (q.y > y1 + 1) return false;
        for (let k = 2; k < 15; k++) s.put(q.x + 0.64 * (Math.cos(q.y * 0.55 + q.w) - Math.cos((q.y - k) * 0.55 + q.w)), q.y - k, k < 6 ? "|" : k < 11 ? ":" : "'", AS.pick(P.drop, 1 - k * 0.03), 1 - k * 0.05);
        drawDrop(s, q.x, q.y, 1); s.put(q.x, q.y - 1, "o", AS.pick(P.drop, 0.7), 1);
        return true;
      });
      while (P.beads.length > 900) P.beads.shift();

      if (P.room) drawRoom(s, t);
    },
  });

  const bead = (m) => { const P = S; return { x: P.x0 + 1 + P.rnd() * (P.x1 - P.x0 - 1), y: P.y0 + P.rnd() * P.H, m: m * 0.9, g: 0.2 + P.rnd() * P.rnd() * 2.2 }; };
  function wipe(x, y, v) { const P = S, C = P.midR.length, X = Math.round(x), Y = Math.floor(y); if (X < P.x0 || X > P.x1 || Y < P.y0 || Y > P.y1) return; P.clear[Y * C + X] = Math.max(P.clear[Y * C + X], v); }
  /** Tropfen wirken wie kleine Linsen: oben dunkler Rand, unten heller Himmel */
  function drawDrop(s, x, y, m) {
    if (y > S.y1 + 0.5) return;
    if (m > 0.75) { s.put(x, y, "O", AS.pick(S.drop, 1), 1); return; }
    s.put(x, y, m > 0.45 ? "o" : m > 0.2 ? "," : ".", AS.pick(S.drop, 0.55 + m * 0.5), 0.75 + m * 0.25);
  }

  function drawRoom(s, t) {
    const C = s.cols, R = s.rows, P = S, { x0, x1, y0, y1 } = P, hash = AS.hash;
    // Wand
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (x < x0 || x > x1 || y < y0 || y > y1) s.put(x, y, x % 14 === 0 ? "|" : "#", AS.pick(P.wall, x % 14 === 0 ? 0.1 : 0.3 + 0.35 * hash(x, y, 3)), 1);
    // Rahmen und Sprossen, zum Licht hin heller
    const bar = (xa, xb, ya, yb, l, c) => { for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) s.put(x, y, c || (hash(x, y >> 1, 6) < 0.3 ? "|" : "#"), AS.pick(P.wood, l + 0.12 * (hash(x, y, 8) - 0.5)), 1); };
    const mx = Math.round((x0 + x1) / 2), my = Math.round(y0 + P.H * 0.3);
    bar(x0, x1, my, my, 0.55, "="); bar(mx - 1, mx + 1, y0, y1, 0.5); s.put(mx - 1, my, "+", AS.pick(P.wood, 0.8), 1); s.put(mx + 1, my, "+", AS.pick(P.wood, 0.8), 1);
    bar(x0 - 3, x0 - 1, y0 - 2, y1, 0.5); bar(x1 + 1, x1 + 3, y0 - 2, y1, 0.5); bar(x0 - 3, x1 + 3, y0 - 2, y0 - 1, 0.42, "=");
    s.text(mx - 1, Math.round(y0 + P.H * 0.62), "(o)", AS.pick(P.pot, 0.9), 1);
    // Fensterbank mit Tageslicht
    const sy = y1 + 1, sh = Math.max(3, Math.round(R * 0.06));
    for (let y = sy; y < sy + sh; y++) for (let x = x0 - 8; x <= x1 + 8; x++) { const k = (y - sy) / sh, inn = x > x0 && x < x1 && Math.abs(x - mx) > 3; s.put(x, y, y === sy ? "_" : y === sy + sh - 1 ? "=" : hash(x >> 2, y, 5) < 0.4 ? "-" : "=", AS.pick(P.wood, y === sy + sh - 1 ? 0.3 : (inn ? 0.95 : 0.6) - k * 0.35), 1); }
    // Vorhänge, bewegen sich ganz leicht
    const cw = Math.round(x0 * 1.02);
    for (let y = 0; y < R; y++) {
      const pull = Math.exp(-Math.pow((y / R - 0.62) / 0.16, 2)) * 0.45; // gerafft
      for (const side of [0, 1]) {
        const w = Math.round(cw * (1 - pull) + Math.sin(t * 0.5 + y * 0.08 + side) * 0.7);
        for (let k = 0; k <= w; k++) {
          const u = k / Math.max(1, w), f = 0.5 + 0.5 * Math.sin(u * 21 + Math.sin(y * 0.05 + t * 0.3) * 0.5), l = 0.2 + f * 0.42 + u * 0.3;
          s.put(side ? C - 1 - k : k, y, k === w ? (side ? "(" : ")") : f > 0.72 ? "#" : f > 0.35 ? "%" : "|", AS.pick(P.cloth, l), 0.95);
        }
      }
    }
    for (const side of [0, 1]) { const w = Math.round(cw * 0.56), y = Math.round(R * 0.62); for (let k = 0; k <= w; k++) s.put(side ? C - 1 - k : k, y, "=", AS.pick(P.wood, 0.75), 1); }

    // Auf der Fensterbank: Tasse mit Dampf, Bücher, Pflanze
    const by = sy + 1, cx = Math.round(x0 + (x1 - x0) * 0.27);
    ["._________. ", "|         |_", "|         | )", "|         |/", " \\_______/ "].forEach((l, k) => { for (let i = 0; i < l.length; i++) { const inside = k && i > 0 && i < 10; if (l[i] !== " " || inside) s.put(cx + i, by - 4 + k, l[i] === " " ? "#" : l[i], AS.pick(P.cup, l[i] === " " ? 0.75 - i * 0.05 : 0.95), 1); } });
    for (let k = 0; k < 26; k++) { const v = ((t * 0.12 + (k >> 1) / 13) % 1), x = cx + 3 + (k & 1) * 4 + Math.sin(v * 8 - t * 0.7 + (k & 1) * 2) * (0.6 + v * 2.2); s.put(x, by - 5 - v * 12, v < 0.3 ? "(" : v < 0.6 ? ")" : "'", P.steam, 0.95 * (1 - v)); }
    const bx = Math.round(x0 + (x1 - x0) * 0.58);
    [[0, 22, 0], [2, 19, 1], [1, 17, 2]].forEach(([dx, w, c], k) => { for (let i = 0; i < w; i++) s.put(bx + dx + i, by - k, i === 0 ? "[" : i === w - 1 ? "]" : i > 3 && i < 6 ? "|" : "=", AS.pick(P.book[c], 0.75 - i / w * 0.3), 1); });
    const px = Math.round(x0 + (x1 - x0) * 0.84);
    for (let k = 0; k < 7; k++) { // schmale Blätter in Bögen
      const a = -2.7 + k * 0.38, len = 9 + hash(k, 2, 2) * 6, sw = Math.sin(t * 0.7 + k) * 0.3;
      for (let q = 0; q <= len; q += 0.4) { const v = q / len, x = px + 5.5 + Math.cos(a) * q * 1.7 * (0.35 + v * 0.65) + sw * v * 2, y = by - 3 + Math.sin(a) * q * 1.05 + v * v * v * 2.2; s.put(x, y, v > 0.94 ? (Math.cos(a) < 0 ? "/" : "\\") : v < 0.3 ? "|" : "%", AS.pick(P.leaf, 0.3 + v * 0.65), 1); }
    }
    ["[=========]", " \\#######/ ", "  \\#####/  ", "  |#####|  "].forEach((l, k) => { for (let i = 0; i < l.length; i++) if (l[i] !== " ") s.put(px + i, by - 4 + k + 1, l[i], AS.pick(P.pot, 0.85 - i * 0.05), 1); });
  }
})();
