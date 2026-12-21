// Kerze – minimalistisch: nur die Flamme bewegt sich ganz leicht. Zum Konzentrieren.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 14, glow: 0.8, flameColor: "#ffb54a", draft: 0.5, smoke: true },
    init(s) {
      const C = s.cols, R = s.rows, p = s.props;
      const W = C * s.cw, H = R * s.ch;
      const scale = Math.min(W, H);
      S = {
        cx: W / 2, base: H * 0.88, wax: { w: scale * 0.09, h: scale * 0.34 },
        flame: AS.pal(s, ["#3a1000", AW.shade(p.flameColor, -0.4), p.flameColor, "#ffe9a8", "#ffffff"], 32),
        blue: s.color("#4a6aff"),
        waxPal: AS.pal(s, ["#2a2420", "#8a7a68", "#e8dcc8", "#fff6e6"]),
        table: AS.pal(s, ["#0a0806", "#2a1e14", "#5a4028"]),
        smokeC: s.color("#6a6660"),
        n: AW.noise(2), smokeL: [], rnd: AW.rng(3),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      const top = P.base - P.wax.h;
      const draft = +p.draft || 0;
      const sway = (n(t * 0.4, 1) - 0.5) * draft * 1.6 + Math.sin(t * 1.7) * 0.05;
      const fl = 0.9 + 0.1 * Math.sin(t * 11) * n(t * 2, 3);
      const fh = P.wax.w * 3.2 * fl, fw = P.wax.w * 0.55;

      // Lichtschein (Halo)
      const hr = P.wax.w * 7;
      for (let y = Math.floor((top - fh - hr * 0.6) / s.ch); y <= Math.ceil((top + hr * 0.4) / s.ch); y++)
        for (let x = Math.floor((P.cx - hr) / s.cw); x <= Math.ceil((P.cx + hr) / s.cw); x++) {
          const d = Math.hypot((x + 0.5) * s.cw - P.cx, (y + 0.5) * s.ch - (top - fh * 0.4)) / hr;
          if (d > 1 || AS.hash(x, y, 1) > 0.35) continue;
          s.put(x, y, ".", P.flame[14], (1 - d) * (1 - d) * 0.5 * fl);
        }
      // Tisch mit Spiegelung des Lichts
      const ty = Math.ceil(P.base / s.ch);
      for (let y = ty; y < R; y++) for (let x = 0; x < C; x++) {
        const d = Math.abs((x + 0.5) * s.cw - P.cx) / (P.wax.w * 8);
        const l = Math.max(0, 1 - d) * fl * (1 - (y - ty) / (R - ty) * 0.6);
        if (AS.hash(x, y, 2) > 0.25 + l) continue;
        s.put(x, y, y === ty ? "_" : "-", AS.pick(P.table, 0.2 + l * 0.8), 0.3 + l * 0.6);
      }
      // Wachs mit geschmolzenem Rand
      for (let y = Math.floor(top / s.ch); y < ty; y++) for (let x = Math.floor((P.cx - P.wax.w) / s.cw); x <= Math.ceil((P.cx + P.wax.w) / s.cw); x++) {
        const dx = ((x + 0.5) * s.cw - P.cx) / P.wax.w;
        if (Math.abs(dx) > 1) continue;
        const py = (y + 0.5) * s.ch;
        const drip = Math.abs(dx) > 0.7 && py < top + P.wax.h * 0.12 * (1 + Math.sin(x * 2.1)) ? 1 : 0;
        const l = AW.clamp(0.75 - dx * 0.35 - (py - top) / P.wax.h * 0.35 + drip * 0.2, 0, 1);
        s.put(x, y, py < top + s.ch ? "~" : Math.abs(dx) > 0.85 ? "|" : "#%&8"[(AS.hash(x, y, 4) * 4) | 0], AS.pick(P.waxPal, l), 0.9);
      }
      // Docht
      s.put(Math.round(P.cx / s.cw - 0.5), Math.floor(top / s.ch) - 1, "|", P.table[3], 1);
      // Flamme: Tropfenform, oben schmal, Spitze schwankt
      const y0 = Math.floor((top - fh) / s.ch), y1 = Math.floor(top / s.ch) - 1;
      for (let y = y0; y <= y1; y++) {
        const v = ((y + 0.5) * s.ch - (top - fh)) / fh;           // 0 Spitze, 1 Basis
        const width = fw * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.62) * (v > 0.9 ? 0.85 : 1);
        const off = sway * (1 - v) * (1 - v) * fw * 2.2;
        for (let x = Math.floor((P.cx - width + off) / s.cw); x <= Math.ceil((P.cx + width + off) / s.cw); x++) {
          const dx = ((x + 0.5) * s.cw - (P.cx + off)) / Math.max(1, width);
          if (Math.abs(dx) > 1) continue;
          let l = (1 - Math.abs(dx) * 0.7) * (0.55 + v * 0.5);
          const core = v > 0.75 && Math.abs(dx) < 0.35;
          if (core && v > 0.92) { s.put(x, y, "o", P.blue, 0.8); continue; }
          l = AW.clamp(l + (n(x * 0.5, y * 0.3 - t * 3) - 0.5) * 0.15, 0, 1);
          s.put(x, y, core ? "@" : l > 0.7 ? "#" : l > 0.5 ? "*" : l > 0.3 ? "+" : ".", AS.pick(P.flame, core ? 0.95 : l), 0.6 + l * 0.4);
        }
      }
      // Rauchfaden, ab und zu
      if (p.smoke !== false && P.rnd() < dt * (draft > 0.7 ? 6 : 1.2)) P.smokeL.push({ x: P.cx / s.cw + sway, y: y0 - 1, life: 0, ph: P.rnd() * 6 });
      P.smokeL = P.smokeL.filter((q) => {
        q.life += dt; q.y -= dt * 3; q.x += Math.sin(q.life * 2 + q.ph) * dt * 1.5;
        s.put(q.x, q.y, q.life < 1 ? "'" : "~", P.smokeC, Math.max(0, 0.45 - q.life * 0.1));
        return q.life < 4.5;
      });
    },
  });
})();
