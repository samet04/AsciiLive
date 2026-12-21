// Gewitter über der Prärie – verzweigte Blitze, grollende Wolken, Regenvorhänge in der Ferne.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.7, lightning: 1, rain: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(17);
      const ground = AS.ridge(s, 5, R * 0.8, R * 0.05, 0.02);
      S = {
        rnd, ground, n: AW.noise(30), bolt: null, flash: 0, next: 2,
        cloud: AS.pal(s, ["#08080e", "#1a1a28", "#3a3a52", "#7a7a9a", "#e0e0ff"], 32),
        sky: AS.pal(s, ["#040408", "#0c0c16", "#1a1a26"]),
        grass: AS.pal(s, ["#0a0e08", "#1e2a14", "#4a5a2a", "#a0b070"]),
        boltC: AS.pal(s, ["#6a6aff", "#c8c8ff", "#ffffff"]),
        rainC: s.color("#5a6078"),
        rainSys: new AS.Rain(s, rnd, s.props.rain * 0.7),
        curtains: [{ x: 0.2, w: 0.12 }, { x: 0.68, w: 0.18 }],
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      // Blitz auslösen
      P.next -= dt;
      if (P.next <= 0 && (+p.lightning || 0) > 0) {
        const x = Math.round(C * (0.15 + P.rnd() * 0.7));
        P.bolt = { pts: AS.bolt(P.rnd, x, Math.round(R * 0.3), Math.round(P.ground[x]), 2), life: 0.5 };
        P.flash = 1;
        P.next = (2 + P.rnd() * 7) / (+p.lightning || 1);
      }
      P.flash = Math.max(0, P.flash - dt * 2.5);
      const fl = P.flash > 0.75 ? 1 : P.flash > 0.5 ? 0.3 : P.flash > 0.3 ? 0.7 : P.flash * 0.6;
      AS.sky(s, { pal: P.sky, density: 0.1, y1: R });
      // Mächtige Wolkendecke
      const cb = R * 0.38;
      for (let y = 0; y < cb + 4; y++) for (let x = 0; x < C; x++) {
        const v = n.fbm(x * 0.03 - t * 0.03, y * 0.09 + t * 0.01, 5) + (1 - y / cb) * 0.35 - 0.35;
        if (v < 0.05) continue;
        const under = Math.max(0, 1 - Math.abs(y - cb) / 6) * 0.3;
        const l = AW.clamp(v * 0.9 + under + fl * 0.6, 0, 1);
        s.put(x, y, l > 0.75 ? "@" : l > 0.55 ? "%" : l > 0.35 ? "o" : l > 0.2 ? "~" : ".", AS.pick(P.cloud, l), 0.5 + l * 0.5);
      }
      // Regenvorhänge in der Ferne
      for (const c of P.curtains) for (let x = Math.round(C * (c.x - c.w / 2)); x < C * (c.x + c.w / 2); x++) for (let y = Math.round(cb); y < P.ground[Math.max(0, Math.min(C - 1, x))]; y++) {
        const d = Math.abs(x / C - c.x) / (c.w / 2);
        if (AS.hash(x, y, (t * 10) | 0) > (1 - d) * 0.35) continue;
        s.put(x + (y - cb) * 0.15, y, "/", AS.pick(P.cloud, 0.35 + fl * 0.4), 0.4 * (1 - d));
      }
      // Prärie
      for (let x = 0; x < C; x++) for (let y = Math.floor(P.ground[x]); y < R; y++) {
        const h = AS.hash(x, y, 2);
        const sway = n(x * 0.05 - t * 0.6, y * 0.3) > 0.5;
        s.put(x, y, y === Math.floor(P.ground[x]) ? (sway ? "/" : "|") : ",.'\""[(h * 4) | 0], AS.pick(P.grass, 0.3 + h * 0.3 + fl * 0.5), 0.7);
      }
      // Blitz
      if (P.bolt) {
        P.bolt.life -= dt;
        const on = P.bolt.life > 0.35 || (P.bolt.life > 0.15 && P.bolt.life < 0.25);
        if (on) for (const [x, y, c] of P.bolt.pts) { s.put(x, y, c, P.boltC[22], 1); s.put(x + 1, y, ".", P.boltC[8], 0.5); }
        if (P.bolt.life <= 0) P.bolt = null;
      }
      P.rainSys.draw(s, dt, { col: fl > 0.3 ? P.boltC[10] : P.rainC, wind: 0.5, alpha: 0.5, floor: P.ground });
    },
  });
})();
