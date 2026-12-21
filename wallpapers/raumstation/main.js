// Raumstation über der Erde – Wolken ziehen, auf der Nachtseite leuchten Städte, die Station dreht sich langsam.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 10, glow: 0.5, station: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(1998);
      S = {
        rnd, land: AW.noise(51), cloud: AW.noise(52), city: AW.noise(53),
        ocean: AS.pal(s, ["#020a20", "#06204a", "#0e3c7a", "#2a6aaa"]),
        green: AS.pal(s, ["#0a1a0a", "#1e4a1e", "#4a7a32", "#9aa05a"]),
        desert: AS.pal(s, ["#2a1a0a", "#7a5a2a", "#c8a060"]),
        ice: AS.pal(s, ["#4a5a6a", "#c8d8e8", "#ffffff"]),
        cloudCol: AS.pal(s, ["#3a4458", "#b8c4d4", "#ffffff"]),
        cityCol: AS.pal(s, ["#3a2a0a", "#ffb04a", "#fff0b0"]),
        atmo: AS.pal(s, ["#0a1a3a", "#2a6ad0", "#8ad0ff"]),
        metal: AS.pal(s, ["#2a2e36", "#6a707c", "#b8c0cc", "#eef2f8"]),
        panel: AS.pal(s, ["#0a1440", "#1a3a8a", "#3a6ad0", "#8ab0ff"]),
        gold: AS.pal(s, ["#4a3a10", "#c89a3a", "#ffe08a"]),
        light: s.color("#ff4a4a"), star: s.color("#a8b4d0"),
        stars: AS.makeStars(s, rnd, 0.008),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S;
      const W = C * s.cw, H = R * s.ch;
      s.clear();
      AS.drawStars(s, P.stars, t, P.star, 1);
      // Erde: riesiger Kreis, dessen Rand unten durchs Bild läuft
      const er = W * 1.1, ecx = W * 0.62, ecy = H * 0.55 + er;
      const sun = [-0.75, -0.45, 0.5]; // Licht von links oben vorne
      const rot = t * 0.004;
      const earth = AS.slowField(s, "erde", t, 0.15, (f) => {
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          const dx = ((x + 0.5) * s.cw - ecx) / er, dy = ((y + 0.5) * s.ch - ecy) / er;
          const d2 = dx * dx + dy * dy;
          f[y * C + x] = d2 > 1 ? -1 - (Math.sqrt(d2) - 1) * 40 : 0;
          if (d2 > 1) continue;
          const nz = Math.sqrt(1 - d2);
          // Kugelkoordinaten → Textur
          const lon = Math.atan2(dx, nz) + rot, lat = Math.asin(-dy);
          const u = lon * 3, v = lat * 3;
          const l = P.land.fbm(u * 1.2, v * 1.2, 5);
          const c = P.cloud.fbm(u * 2.2 - t * 0.006, v * 3, 4);
          const ci = P.city.fbm(u * 9, v * 9, 2);
          const lit = Math.max(0, dx * sun[0] + dy * sun[1] + nz * sun[2]);
          // Kodierung: 0..1 Helligkeit + 10*Typ
          let type = l > 0.56 ? (Math.abs(lat) > 1.1 ? 4 : l > 0.66 ? 2 : 1) : 0;
          if (Math.abs(lat) > 1.25) type = 4;
          if (c > 0.58) type = 3;
          if (lit < 0.06 && type !== 0 && type !== 3 && ci > 0.6) type = 5; // Stadtlichter auf der Nachtseite
          f[y * C + x] = 10 * type + Math.min(0.999, lit * (type === 3 ? (c - 0.58) * 4 + 0.4 : 1) + (type === 5 ? ci : 0));
        }
      });
      for (let y = 0, i = 0; y < R; y++) for (let x = 0; x < C; x++, i++) {
        const e = earth[i];
        if (e < 0) {
          // Atmosphäre als dünner leuchtender Saum
          const a = Math.max(0, 1 + e * 0.6 + 0.6);
          if (e > -1.6) s.put(x, y, a > 0.7 ? "~" : "-", AS.pick(P.atmo, Math.min(1, a)), Math.min(0.9, a));
          continue;
        }
        const type = (e / 10) | 0, v = e - type * 10;
        if (type === 5) { s.put(x, y, v > 0.75 ? "*" : ".", AS.pick(P.cityCol, v), 0.6 + v * 0.4); continue; }
        if (v < 0.03) continue;
        const pal = [P.ocean, P.green, P.desert, P.cloudCol, P.ice][type];
        const ch = type === 3 ? (v > 0.6 ? "@" : v > 0.3 ? "%" : "=") : type === 0 ? (v > 0.6 ? "~" : v > 0.25 ? "-" : ".") : v > 0.5 ? "#" : v > 0.25 ? "+" : ":";
        s.put(x, y, ch, AS.pick(pal, Math.min(1, v * 1.1)), 0.35 + v * 0.65);
      }
      if (s.props.station === false) return;
      // Raumstation: Mittelträger, Module, vier Solarflügel; schwebt und neigt sich leicht
      const sx = W * 0.34 + Math.sin(t * 0.05) * W * 0.03, sy = H * 0.3 + Math.sin(t * 0.07) * H * 0.02;
      const ang = Math.sin(t * 0.04) * 0.12 - 0.08;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const u = Math.min(W, H) * 0.01;
      const parts = [
        { x0: -26, y0: -0.6, x1: 26, y1: 0.6, k: "truss" },
        { x0: -5, y0: -2.2, x1: 5, y1: 2.2, k: "mod" }, { x0: 5, y0: -1.6, x1: 13, y1: 1.6, k: "mod" }, { x0: -13, y0: -1.6, x1: -5, y1: 1.6, k: "mod" },
        { x0: -2, y0: 2.2, x1: 2, y1: 7, k: "mod" }, { x0: -1.3, y0: 7, x1: 1.3, y1: 9, k: "gold" },
      ];
      for (const px of [-23, -17, 17, 23]) for (const sgn of [-1, 1]) parts.push({ x0: px - 2.4, y0: sgn > 0 ? 1.2 : -14, x1: px + 2.4, y1: sgn > 0 ? 14 : -1.2, k: "panel" });
      const reach = 30 * u;
      for (let y = Math.floor((sy - reach) / s.ch); y <= Math.ceil((sy + reach) / s.ch); y++) for (let x = Math.floor((sx - reach) / s.cw); x <= Math.ceil((sx + reach) / s.cw); x++) {
        const px = (x + 0.5) * s.cw - sx, py = (y + 0.5) * s.ch - sy;
        const lx = (px * ca + py * sa) / u, ly = (-px * sa + py * ca) / u;
        for (let k = parts.length - 1; k >= 0; k--) {
          const pr = parts[k];
          if (lx < pr.x0 || lx > pr.x1 || ly < pr.y0 || ly > pr.y1) continue;
          if (pr.k === "panel") {
            const grid = (Math.abs((lx - pr.x0) % 1.6) < 0.3) || (Math.abs((ly - pr.y0) % 1.6) < 0.3);
            const glint = 0.5 + 0.5 * Math.sin(t * 0.3 + lx * 0.1 - ly * 0.05);
            s.put(x, y, grid ? "+" : "#", AS.pick(P.panel, grid ? 0.25 : 0.45 + glint * 0.5), 1);
          } else if (pr.k === "truss") {
            s.put(x, y, ((lx * 1.2) | 0) % 2 ? "X" : "=", AS.pick(P.metal, 0.6), 1);
          } else if (pr.k === "gold") {
            s.put(x, y, "%", AS.pick(P.gold, 0.6 + 0.3 * Math.sin(t + lx)), 1);
          } else {
            const shade = 0.45 + (-ly / 5) * 0.4 + (AS.hash(Math.round(lx), 0, 3) - 0.5) * 0.2;
            s.put(x, y, Math.abs(lx % 3) < 0.4 ? "|" : "@", AS.pick(P.metal, AW.clamp(shade, 0, 1)), 1);
          }
          break;
        }
      }
      // Positionslicht blinkt
      if (Math.sin(t * 3) > 0.7) {
        const lx = 26 * u, ly = 0;
        s.put((sx + lx * ca - ly * sa) / s.cw, (sy + lx * sa + ly * ca) / s.ch, "*", P.light, 1);
      }
    },
  });
})();
