// Cyberpunk-Skyline – Hochhäuser in drei Ebenen, fliegende Autos ziehen Lichtspuren, Werbetafeln flackern.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const NEON = ["#ff2a8a", "#2af0ff", "#ffd02a", "#a05aff"];

  AW.run({
    props: { fontSize: 11, glow: 0.75, traffic: 1, rain: 0.6, haze: "#ff2a8a" },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(2077), p = s.props;
      const layers = [];
      for (let L = 0; L < 3; L++) {
        const blds = [];
        let x = -2;
        while (x < C) {
          const w = 5 + ((rnd() * (10 + L * 6)) | 0), h = Math.round(R * (0.25 + rnd() * (0.45 - L * 0.08)) + (2 - L) * R * 0.08);
          const ant = rnd() < 0.3;
          blds.push({ x, w, top: R - h, ant, seed: (rnd() * 1e6) | 0, ad: L > 0 && rnd() < 0.25 ? { pal: AS.pal(s, [AW.shade(NEON[(rnd() * 4) | 0], -0.6), NEON[(rnd() * 4) | 0], "#ffffff"], 10), ph: rnd() * 6 } : null });
          x += w + ((rnd() * 3) | 0);
        }
        layers.push(blds);
      }
      S = {
        rnd, layers, cars: [],
        sky: AS.pal(s, ["#05020c", "#12062a", "#2a0a3a", AW.shade(p.haze, -0.45)]),
        bld: [0, 1, 2].map((L) => AS.pal(s, [AW.shade("#1a1630", -0.5 + L * 0.2), AW.shade("#3a3060", -0.5 + L * 0.2), AW.shade("#6a5aa0", -0.5 + L * 0.2)])),
        win: NEON.map((c) => AS.pal(s, [AW.shade(c, -0.6), c, "#ffffff"], 8)),
        warm: AS.pal(s, ["#3a2a10", "#ffb050", "#fff0c0"], 8),
        car: [s.color("#ff3a3a"), s.color("#fff0d0"), s.color("#2af0ff")],
        rainSys: new AS.Rain(s, rnd, p.rain), rainC: s.color("#6a5a9a"),
        blink: s.color("#ff3030"),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.2, y1: R, clouds: 0.3, cloudPal: AS.pal(s, ["#2a0a3a", AW.shade(p.haze, -0.2)]), t, wind: 0.02 });
      P.layers.forEach((blds, L) => {
        for (const b of blds) {
          for (let y = b.top; y < R; y++) for (let x = b.x; x < b.x + b.w; x++) {
            if (x < 0 || x >= C) continue;
            const h = AS.hash(x, y, b.seed);
            const edge = x === b.x || x === b.x + b.w - 1;
            const isWin = !edge && (y - b.top) % 2 === 1 && (x - b.x) % 2 === 1;
            if (isWin) {
              const on = AS.hash(x, y, b.seed + ((t * 0.05 + h * 3) | 0)) < 0.45 - L * 0.08;
              if (on) { const pal = h < 0.7 ? P.warm : P.win[(h * 40 | 0) % 4]; s.put(x, y, L === 2 ? "#" : ":", pal[3 + L], 0.6 + L * 0.15); continue; }
            }
            s.put(x, y, edge ? "|" : y === b.top ? "_" : h < 0.3 ? "." : " ", AS.pick(P.bld[L], 0.3 + h * 0.4), 0.9);
          }
          if (b.ant) { for (let k = 1; k < 5; k++) s.put(b.x + (b.w >> 1), b.top - k, "|", P.bld[L][10], 1); if (Math.sin(t * 3 + b.seed) > 0.3) s.put(b.x + (b.w >> 1), b.top - 5, "*", P.blink, 1); }
          if (b.ad) {
            const on = Math.sin(t * 9 + b.ad.ph) * Math.sin(t * 1.3 + b.ad.ph) < 0.7;
            const ay = b.top + 2, ah = Math.min(6, (R - b.top) >> 2);
            for (let y = ay; y < ay + ah; y++) for (let x = b.x + 1; x < b.x + b.w - 1; x++) {
              const v = 0.5 + 0.5 * Math.sin(x * 0.8 + y * 0.6 + t * 3 + b.ad.ph);
              if (x >= 0 && x < C) s.put(x, y, on ? "#%=-"[(v * 3.99) | 0] : ".", AS.pick(b.ad.pal, on ? v : 0.1), on ? 0.9 : 0.3);
            }
          }
        }
        // Fliegende Autos zwischen den Ebenen
        if (L === 1) {
          if (P.rnd() < dt * 3 * (+p.traffic || 0)) {
            const dir = P.rnd() < 0.5 ? 1 : -1;
            P.cars.push({ x: dir > 0 ? -5 : C + 5, y: R * (0.2 + P.rnd() * 0.45), v: dir * (15 + P.rnd() * 25), c: P.rnd() < 0.5 ? 0 : 2 });
          }
          P.cars = P.cars.filter((c) => {
            c.x += c.v * dt;
            const dir = Math.sign(c.v);
            for (let k = 0; k < 14; k++) s.put(c.x - dir * k, c.y, k === 0 ? "=" : "-", k < 2 ? P.car[1] : P.car[c.c], 1 - k / 14);
            return c.x > -20 && c.x < C + 20;
          });
        }
      });
      P.rainSys.draw(s, dt, { col: P.rainC, wind: 0.2, alpha: 0.45 });
    },
  });
})();
