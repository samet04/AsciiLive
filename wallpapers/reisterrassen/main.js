// Reisterrassen im Regen – Tropfen ziehen Ringe in die gefluteten Stufen, Nebel liegt auf den Hügeln.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.4, rain: 1, mist: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(31);
      // Terrassenlinien: geschwungene Höhenlinien von oben nach unten
      const lines = [];
      let y = R * 0.32;
      let k = 0;
      while (y < R + 4) {
        const ph = rnd() * 6, amp = 2.5 + k * 0.9, f = 0.012 + rnd() * 0.008;
        const row = new Float32Array(C);
        for (let x = 0; x < C; x++) row[x] = y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph) * amp * 0.3 - Math.max(0, 1 - x / (C * 0.5)) * k * 0.4;
        lines.push(row);
        y += 2 + k * 0.6;
        k++;
      }
      S = {
        rnd, lines,
        hills: AS.ridge(s, 41, R * 0.36, R * 0.22, 0.012),
        far: AS.ridge(s, 42, R * 0.3, R * 0.14, 0.02),
        sky: AS.pal(s, ["#5b6b78", "#8796a0", "#b7c2c6"]),
        farPal: AS.pal(s, ["#4d5f5a", "#71847c", "#9aab9e"]),
        hillPal: AS.pal(s, ["#2c4a30", "#4f7a44", "#7aa65a"]),
        grass: AS.pal(s, ["#3d6b2c", "#6fa83d", "#a8d86a"]),
        water: AS.pal(s, ["#5d7080", "#9db0bc", "#dfe9ee"]),
        rainC: s.color("#a9b8c4"), mistC: s.color("#dfe6ea"),
        rainSys: new AS.Rain(s, rnd, s.props.rain * 0.8),
        ripples: [],
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.35, y1: R, clouds: 0.5, cloudPal: AS.pal(s, ["#8a98a2", "#c9d2d6"]), t, wind: 0.015 });
      AS.fillRidge(s, P.far, { pal: P.farPal, chars: ".:;=+", light: (x, y, d) => 0.6 - d * 0.02 });
      AS.fillRidge(s, P.hills, { pal: P.hillPal, chars: ".:;=+*", light: (x, y, d) => 0.55 - d * 0.015 + ((P.hills[x - 1] || 0) - (P.hills[x + 1] || 0)) * 0.3 });

      // Terrassen: jede Stufe = grüne Kante + Wasserfläche darunter (spiegelt den hellen Himmel)
      for (let k = 0; k < P.lines.length - 1; k++) {
        const a = P.lines[k], b = P.lines[k + 1];
        for (let x = 0; x < C; x++) {
          const y0 = Math.round(a[x]), y1 = Math.round(b[x]);
          if (y0 < 0 || y0 >= R) continue;
          const h = AS.hash(x, k, 3);
          s.put(x, y0, h < 0.4 ? "^" : h < 0.7 ? "\"" : "v", AS.pick(P.grass, 0.4 + h * 0.6), 0.9);
          for (let y = y0 + 1; y < y1 && y < R; y++) {
            const w = Math.sin(x * 0.15 + t * 0.8 + y) * 0.5 + 0.5;
            const hh = AS.hash(x, y, 8);
            if (hh < 0.2) continue;
            s.put(x, y, w > 0.75 ? "~" : hh > 0.8 ? "=" : "-", AS.pick(P.water, 0.45 + w * 0.4 + (y - y0) * 0.04), 0.45 + w * 0.35);
          }
        }
      }

      // Regentropfen erzeugen Ringe auf dem Wasser
      if (P.rnd() < dt * 40 * (+p.rain || 1)) {
        const x = (P.rnd() * C) | 0, k = (P.rnd() * (P.lines.length - 1)) | 0;
        const y = Math.round(P.lines[k][x]) + 1 + ((P.rnd() * 2) | 0);
        if (y < R && y > R * 0.35) P.ripples.push({ x, y, life: 0 });
      }
      P.ripples = P.ripples.filter((r) => {
        r.life += dt;
        const ph = r.life / 0.9;
        if (ph < 0.25) s.put(r.x, r.y, "o", P.water[22], 1);
        else if (ph < 0.6) { s.put(r.x - 1, r.y, "(", P.water[20], 0.9); s.put(r.x + 1, r.y, ")", P.water[20], 0.9); }
        else { s.put(r.x - 2, r.y, "(", P.water[16], 0.6); s.put(r.x + 2, r.y, ")", P.water[16], 0.6); }
        return ph < 1;
      });

      const m = +p.mist || 0;
      if (m > 0) { AS.mist(s, Math.round(R * 0.22), Math.round(R * 0.45), t, P.mistC, m, 0.05); AS.mist(s, Math.round(R * 0.5), Math.round(R * 0.62), t + 50, P.mistC, m * 0.6, 0.07); }
      P.rainSys.draw(s, dt, { col: P.rainC, wind: 0.15, alpha: 0.55 });
    },
  });
})();
