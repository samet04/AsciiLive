// Unterwasser – Lichtstrahlen fallen durch die Oberfläche, Luftblasen steigen auf, ein Fischschwarm zieht vorbei.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.55, fish: 1, rays: 1, waterColor: "#1aa0c0" },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(5), p = s.props;
      const school = [];
      for (let k = 0; k < Math.round(40 * (p.fish || 1)); k++) school.push({ ox: (rnd() - 0.5) * 30, oy: (rnd() - 0.5) * 8, ph: rnd() * 6 });
      const weeds = [];
      for (let x = 0; x < C; x += 2 + ((rnd() * 6) | 0)) weeds.push({ x, h: 4 + ((rnd() * R * 0.3) | 0), ph: rnd() * 6, c: rnd() });
      S = {
        rnd, n: AW.noise(12), school, weeds, bubbles: [],
        sx: C * 0.3, sy: R * 0.45, sa: 0,
        water: AS.pal(s, [AW.shade(p.waterColor, -0.85), AW.shade(p.waterColor, -0.55), AW.shade(p.waterColor, -0.2), AW.shade(p.waterColor, 0.2)]),
        ray: AS.pal(s, [AW.shade(p.waterColor, -0.3), AW.shade(p.waterColor, 0.4), "#e8ffff"]),
        sand: AS.pal(s, ["#2a2a1a", "#6a6040", "#c8b880"]),
        weed: AS.pal(s, ["#0a2a1a", "#1e6a3a", "#5ac06a"]),
        fishC: AS.pal(s, ["#4a6a80", "#b8d8e8", "#ffffff"]),
        bub: s.color("#c8f0ff"),
        floor: AS.ridge(s, 3, R * 0.95, R * 0.08, 0.03),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      // Wasser: heller nach oben, Oberfläche wellt sich
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const depth = y / R;
        if (y < 2) { const w = Math.sin(x * 0.2 + t * 2 + y) > 0.2; if (w) s.put(x, y, "~", P.ray[18], 0.7); continue; }
        if (AS.hash(x, y, 1) > 0.45 - depth * 0.25) continue;
        s.put(x, y, AS.hash(x, y, 2) < 0.3 ? ":" : ".", AS.pick(P.water, 1 - depth * 0.75), 0.45);
      }
      // Lichtstrahlen (schräg, langsam wandernd)
      const rays = +p.rays || 0;
      for (let k = 0; k < 7 && rays > 0; k++) {
        const x0 = ((k * 0.17 + t * 0.008 * (k % 2 ? 1 : -1)) % 1.2) * C;
        const w = 2 + (k % 3) * 2;
        for (let y = 0; y < R * 0.85; y++) {
          const fade = (1 - y / (R * 0.85)) * (0.6 + 0.4 * Math.sin(t * 0.7 + k * 2)) * rays;
          for (let dx = 0; dx < w; dx++) {
            const x = Math.round(x0 + y * 0.35 + dx);
            if (AS.hash(x, y, k + ((t * 3) | 0)) > fade * 0.9) continue;
            s.put(x, y, fade > 0.5 ? "|" : ":", AS.pick(P.ray, fade), fade * 0.8);
          }
        }
      }
      // Seegras
      for (const w of P.weeds) {
        const base = Math.floor(P.floor[w.x]);
        for (let k = 0; k < w.h; k++) {
          const sway = Math.sin(t * 1.1 + w.ph + k * 0.25) * (k / w.h) * 2.5;
          s.put(w.x + sway, base - k, k % 2 ? ")" : "(", AS.pick(P.weed, 0.3 + w.c * 0.5 + (k / w.h) * 0.2), 0.9);
        }
      }
      // Sandboden mit Kaustik
      for (let x = 0; x < C; x++) for (let y = Math.floor(P.floor[x]); y < R; y++) {
        const c = 1 - Math.min(1, Math.abs(n(x * 0.15 + t * 0.3, y * 0.4) - n(x * 0.15 - t * 0.25, y * 0.4 + 3)) * 6);
        s.put(x, y, c > 0.7 ? "~" : AS.hash(x, y, 3) < 0.5 ? "." : ",", AS.pick(P.sand, 0.3 + c * 0.6), 0.6 + c * 0.4);
      }
      // Fischschwarm folgt einer weichen Bahn
      P.sa += dt * 0.25;
      const tx = C * (0.5 + 0.38 * Math.sin(P.sa)), ty = R * (0.45 + 0.15 * Math.sin(P.sa * 1.7));
      const dir = Math.cos(P.sa) >= 0 ? 1 : -1;
      P.sx += (tx - P.sx) * dt * 0.8; P.sy += (ty - P.sy) * dt * 0.8;
      for (const f of P.school) {
        const x = P.sx + f.ox + Math.sin(t * 1.5 + f.ph) * 1.5, y = P.sy + f.oy + Math.sin(t * 2 + f.ph) * 0.5;
        const l = 0.5 + 0.5 * Math.sin(t * 3 + f.ph);
        s.text(x, y, dir > 0 ? "><>" : "<><", AS.pick(P.fishC, l), 0.9);
      }
      // Blasen
      if (P.rnd() < dt * 6) P.bubbles.push({ x: P.rnd() * C, y: R - 2, v: 3 + P.rnd() * 4, ph: P.rnd() * 6, big: P.rnd() < 0.3 });
      P.bubbles = P.bubbles.filter((b) => {
        b.y -= b.v * dt; b.x += Math.sin(t * 3 + b.ph) * dt * 1.5;
        s.put(b.x, b.y, b.big ? "O" : "o", P.bub, 0.8);
        return b.y > 1;
      });
    },
  });
})();
