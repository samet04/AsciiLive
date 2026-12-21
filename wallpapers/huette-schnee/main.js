// Hütte im Schneesturm – warm leuchtendes Fenster, Rauch aus dem Kamin, Schnee treibt schräg durchs Bild.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const HUT = [
    "            ||            ",
    "        ____||_______     ",
    "       /    ||       \\    ",
    "      /              \\\\   ",
    "     /________________\\\\  ",
    "     |  ____     ____  |  ",
    "     | |#|#|    |    | |  ",
    "     | |-+-|    |   o| |  ",
    "     | |#|#|    |    | |  ",
    "_____|_________ |____|_|__",
  ];

  AW.run({
    props: { fontSize: 13, glow: 0.6, storm: 1, wind: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(7);
      const ground = AS.ridge(s, 12, R * 0.82, R * 0.08, 0.02);
      const hx = Math.round(C * 0.38), hy = Math.round(ground[Math.round(C * 0.38) + 10] - HUT.length + 1);
      const trees = [];
      for (let k = 0; k < Math.round(C / 7); k++) {
        const x = (rnd() * C) | 0;
        if (x > hx - 4 && x < hx + 30) continue;
        trees.push({ x, h: 5 + ((rnd() * R * 0.18) | 0), far: rnd() < 0.5 });
      }
      trees.sort((a, b) => (b.far ? 1 : 0) - (a.far ? 1 : 0));
      S = {
        rnd, ground, hx, hy, trees, smoke: [], acc: 0,
        sky: AS.pal(s, ["#0b1020", "#1a2238", "#2c3550"]),
        snowPal: AS.pal(s, ["#2a3348", "#6c7a9a", "#c4d0e8", "#f4f8ff"]),
        tree: s.color("#1d3a3a"), treeFar: s.color("#2c4450"), snowCap: s.color("#d8e2f2"),
        wood: AS.pal(s, ["#2a1a12", "#5a3a26", "#8a5a3a"]),
        window: AS.pal(s, ["#6a3a10", "#ffb347", "#fff0b0"]),
        smokeC: s.color("#8a90a0"), flake: s.color("#eef3ff"),
        snow1: new AS.Snow(s, rnd, 1.2 * (s.props.storm || 1)),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.15, y1: R, clouds: 0.4, cloudPal: AS.pal(s, ["#1f2840", "#3a4560"]), t, wind: 0.05 });
      for (const tr of P.trees) if (tr.far) AS.pine(s, tr.x, Math.floor(P.ground[tr.x] - tr.h * 0.7), Math.round(tr.h * 0.7), P.treeFar, P.treeFar, 0.6);
      // Schneedecke
      AS.fillRidge(s, P.ground, { pal: P.snowPal, chars: ".-~=+*", light: (x, y, d) => 0.7 - d * 0.02 });
      // Lichtschein des Fensters auf dem Schnee
      const wx = P.hx + 9, wy = P.hy + 7;
      const flick = 0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 2.3);
      for (let y = wy + 2; y < Math.min(R, wy + 9); y++) for (let x = wx - 12; x < wx + 14; x++) {
        const d = Math.hypot((x - wx) * 0.4, y - wy - 2) / 5;
        if (d > 1 || AS.hash(x, y, 1) > 0.6) continue;
        s.put(x, y, ".", P.window[10], (1 - d) * 0.6 * flick);
      }
      // Hütte
      HUT.forEach((line, k) => {
        for (let i = 0; i < line.length; i++) {
          const c = line[i];
          if (c === " ") continue;
          const isWin = c === "#" || (c === "-" && k === 7) || (c === "+" && k === 7);
          s.put(P.hx + i, P.hy + k, c, isWin ? AS.pick(P.window, 0.7 * flick + (c === "#" ? 0.25 : 0)) : AS.pick(P.wood, k < 5 ? 0.6 : 0.85), 1);
        }
      });
      // Schnee auf dem Dach
      for (let i = 6; i <= 23; i++) s.put(P.hx + i, P.hy + 1, "~", P.snowCap, 0.9);
      // Kaminrauch, vom Wind verweht
      const wind = +p.wind || 0;
      P.acc += dt * 8;
      while (P.acc > 1) { P.acc -= 1; P.smoke.push({ x: P.hx + 12.5, y: P.hy - 1, life: 0, ph: P.rnd() * 6 }); }
      P.smoke = P.smoke.filter((q) => {
        q.life += dt; q.y -= dt * 2.5; q.x += dt * (wind * 5 * q.life + Math.sin(t + q.ph) * 0.8);
        const a = Math.max(0, 0.7 - q.life * 0.12);
        s.put(q.x, q.y, q.life < 1.5 ? "o" : q.life < 3.5 ? "O" : "~", P.smokeC, a);
        return a > 0.03 && q.y > 0;
      });
      for (const tr of P.trees) if (!tr.far) {
        const top = Math.floor(P.ground[tr.x] - tr.h);
        AS.pine(s, tr.x, top, tr.h, P.tree, P.tree, 1);
        s.put(tr.x, top, "*", P.snowCap, 0.9);
      }
      P.snow1.draw(s, t, dt, { col: P.flake, wind: 1.4 * wind, speed: 1.8 });
    },
  });
})();
