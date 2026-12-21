// Fenster mit Regen – Tropfen laufen die Scheibe hinab, dahinter verschwimmen die Lichter der Stadt.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const BOKEH = ["#ffb347", "#ff6b6b", "#ffd36e", "#7ad0ff", "#c38bff", "#ff9ec7", "#fff2c2"];

  AW.run({
    props: { fontSize: 12, glow: 0.7, rain: 1, frame: true, warmth: 0.6 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(23);
      const lights = [];
      for (let k = 0; k < Math.round(C * R / 260); k++) {
        const c = BOKEH[(rnd() * BOKEH.length) | 0];
        lights.push({ x: rnd() * C, y: R * (0.25 + rnd() * 0.6), r: 1.5 + rnd() * 4.5, pal: AS.pal(s, [AW.shade(c, -0.7), AW.shade(c, -0.2), c, AW.shade(c, 0.5)], 12), ph: rnd() * 6, sp: 0.2 + rnd() * 0.8, drift: (rnd() - 0.5) * 0.4 });
      }
      const drops = [];
      for (let k = 0; k < Math.round(C * R * 0.012); k++) drops.push({ x: rnd() * C, y: rnd() * R, size: rnd(), still: 2 + rnd() * 10 });
      S = {
        rnd, lights, drops, runners: [],
        glass: s.color("#9fb6c8"), trail: s.color("#6f8aa0"),
        wood: AS.pal(s, ["#140b06", "#2e1a0e", "#4a2c16", "#6a4224"]),
        sill: AS.pal(s, ["#2a1a10", "#5a3a22", "#8a5c36"]),
        warm: s.color("#ffcf8a"),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      // Unscharfe Stadtlichter (Bokeh): weiche Scheiben, langsames Pulsieren
      for (const L of P.lights) {
        const x0 = L.x + Math.sin(t * 0.05 + L.ph) * 2 + t * L.drift * 0.1;
        const pulse = 0.75 + 0.25 * Math.sin(t * L.sp + L.ph);
        const rx = L.r * 2, ry = L.r;
        for (let y = Math.floor(L.y - ry); y <= Math.ceil(L.y + ry); y++) for (let x = Math.floor(x0 - rx); x <= Math.ceil(x0 + rx); x++) {
          const xx = ((x % C) + C) % C;
          const d = Math.hypot((x - x0) / rx, (y - L.y) / ry);
          if (d > 1) continue;
          const v = (1 - d * d) * pulse;
          if (s.alpha[y * C + xx] > v * 0.8) continue;
          s.put(xx, y, v > 0.7 ? "@" : v > 0.45 ? "O" : v > 0.25 ? "o" : ".", AS.pick(L.pal, v), 0.25 + v * 0.55);
        }
      }
      // Stehende Tropfen auf dem Glas
      for (const d of P.drops) {
        d.still -= dt;
        if (d.still < 0 && d.size > 0.55 && P.rnd() < dt * 0.6 * (+p.rain || 1)) {
          P.runners.push({ x: d.x, y: d.y, v: 3 + P.rnd() * 6, wob: P.rnd() * 6, trail: [] });
          d.x = P.rnd() * C; d.y = P.rnd() * R; d.size = P.rnd() * 0.6; d.still = 3 + P.rnd() * 10;
        }
        d.size = Math.min(1, d.size + dt * 0.02 * (+p.rain || 1));
        s.put(d.x, d.y, d.size > 0.7 ? "o" : d.size > 0.35 ? "°" : ".", P.glass, 0.45 + d.size * 0.5);
      }
      // Laufende Tropfen mit Spur, leicht schlängelnd
      P.runners = P.runners.filter((r) => {
        r.y += r.v * dt * (0.6 + 0.4 * Math.sin(t * 3 + r.wob));
        r.x += Math.sin(r.y * 0.7 + r.wob) * dt * 1.5;
        r.trail.push([r.x, r.y]);
        if (r.trail.length > 18) r.trail.shift();
        r.trail.forEach(([x, y], i) => s.put(x, y, i % 3 === 0 ? ":" : "'", P.trail, (i / r.trail.length) * 0.45));
        s.put(r.x, r.y, "O", P.glass, 0.95);
        s.put(r.x, r.y - 1, "o", P.glass, 0.6);
        return r.y < R;
      });
      // Fensterrahmen + Fensterbank (warmes Innenlicht von unten)
      if (p.frame !== false) {
        const midX = Math.round(C / 2), midY = Math.round(R * 0.48);
        const warm = +p.warmth || 0;
        for (let y = 0; y < R; y++) {
          for (const x of [0, 1, midX - 1, midX, midX + 1, C - 2, C - 1]) s.put(x, y, x === midX ? "|" : "#", AS.pick(P.wood, 0.4 + warm * 0.3 * (y / R)), 1);
        }
        for (let x = 0; x < C; x++) {
          s.put(x, midY, "=", AS.pick(P.wood, 0.6), 1);
          s.put(x, 0, "=", AS.pick(P.wood, 0.5), 1);
        }
        for (let y = R - 3; y < R; y++) for (let x = 0; x < C; x++) s.put(x, y, y === R - 3 ? "_" : "=", AS.pick(P.sill, 0.3 + warm * 0.6 * (1 - (y - R + 3) / 3)), 1);
        // Tasse auf der Fensterbank
        const cx = Math.round(C * 0.78);
        s.text(cx, R - 6, " ( ) ", P.warm, 0.4 + 0.2 * Math.sin(t * 1.3));
        s.text(cx, R - 5, " ___ ", AS.pick(P.sill, 0.9), 1);
        s.text(cx, R - 4, "|   |]", AS.pick(P.sill, 0.95), 1);
        s.text(cx, R - 3, "\\___/", AS.pick(P.sill, 0.95), 1);
      }
    },
  });
})();
