// Leuchtturm an der Küste – kreisender Lichtstrahl durch Nebel und Regen, Brandung an den Felsen.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.6, beamColor: "#fff0b3", rain: 0.6, rotation: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(4);
      const sea = Math.round(R * 0.66);
      // Klippe rechts
      const cliff = new Float32Array(C);
      const n = AW.noise(14);
      for (let x = 0; x < C; x++) {
        const u = x / C;
        cliff[x] = u < 0.62 ? R + 5 : R * (0.52 + 0.12 * Math.max(0, 0.7 - u) * 6) - n.fbm(x * 0.08, 1, 3) * R * 0.06 + (u > 0.9 ? (u - 0.9) * R * 0.5 : 0);
      }
      const lx = Math.round(C * 0.76);
      const towerTop = Math.round(cliff[lx] - R * 0.3);
      S = {
        rnd, sea, cliff, lx, towerTop, base: Math.floor(cliff[lx]),
        sky: AS.pal(s, ["#03050b", "#0a1222", "#141f35", "#1d2a40"]),
        cloud: AS.pal(s, ["#0e1626", "#26324a", "#3f4d68"]),
        seaPal: AS.pal(s, ["#0e2236", "#244a6c", "#4a7ea4", "#a8d0ea"]),
        rock: AS.pal(s, ["#0b0e13", "#252b35", "#454e5c"]),
        beam: AS.pal(s, ["#3a3420", AW.shade(s.props.beamColor, -0.3), s.props.beamColor, "#ffffff"]),
        red: s.color("#c4383a"), white: s.color("#e8e6e0"), dark: s.color("#1a1d24"),
        foam: AS.pal(s, ["#3d5468", "#a9c4d6", "#ffffff"]),
        rain: new AS.Rain(s, rnd, s.props.rain), rainC: s.color("#5a6c85"),
        spray: [], noise: n,
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.12, y1: P.sea, clouds: 0.15, cloudPal: P.cloud, t, wind: 0.04 });

      // Meer
      for (let y = P.sea; y < R; y++) for (let x = 0; x < C; x++) {
        const d = (y - P.sea) / (R - P.sea);
        const w = Math.sin(x * (0.12 - d * 0.06) + t * 1.3 + y * 1.7) + P.noise(x * 0.05 + t * 0.2, y * 0.4) - 0.5;
        if (w < -0.3) continue;
        s.put(x, y, w > 1 ? "~" : w > 0.4 ? "-" : ".", AS.pick(P.seaPal, 0.35 + d * 0.3 + w * 0.15), 0.35 + (w + 0.3) * 0.3);
      }

      // Lichtstrahl: dreht sich, sichtbar als Kegel nach links und rechts
      const ang = t * 0.8 * (+p.rotation || 1);
      const lampY = P.towerTop + 1;
      const side = Math.cos(ang);         // + = nach rechts, - = nach links
      const strength = Math.abs(side);
      const dir = side > 0 ? 1 : -1;
      if (strength > 0.05) {
        const len = C * 0.9 * strength;
        for (let k = 3; k < len; k++) {
          const x = P.lx + dir * k;
          if (x < 0 || x >= C) break;
          const spread = 0.8 + k * 0.1 * (1.3 - strength * 0.8);
          for (let dy = -Math.ceil(spread); dy <= Math.ceil(spread); dy++) {
            const y = lampY + dy + Math.round(k * 0.03);
            const a = (1 - Math.abs(dy) / (spread + 1)) * strength * (1 - k / len) * 0.9;
            if (a <= 0.04 || AS.hash(x, y, (t * 4) | 0) > 0.6 + a) continue;
            s.put(x, y, a > 0.55 ? "#" : a > 0.35 ? "=" : a > 0.18 ? "-" : ".", AS.pick(P.beam, 0.3 + a * 0.7), Math.min(1, a * 1.3 + 0.15));
          }
        }
      }

      // Klippe
      for (let x = 0; x < C; x++) for (let y = Math.max(0, Math.floor(P.cliff[x])); y < R; y++) {
        const h = AS.hash(x, y, 4);
        s.put(x, y, y === Math.floor(P.cliff[x]) ? "_" : ".:;%#"[(h * 5) | 0], AS.pick(P.rock, 0.3 + h * 0.6), 0.8);
      }
      // Turm mit roten Streifen
      for (let y = P.towerTop + 2; y < P.base; y++) {
        const w = 1 + Math.round((y - P.towerTop) / (P.base - P.towerTop) * 2);
        const stripe = Math.floor((y - P.towerTop) / 3) % 2 === 0;
        for (let dx = -w; dx <= w; dx++) s.put(P.lx + dx, y, dx === -w ? "/" : dx === w ? "\\" : "#", stripe ? P.red : P.white, dx === w ? 0.6 : 0.9);
      }
      s.text(P.lx - 2, P.towerTop - 1, "_/^\\_", P.dark, 1);
      s.text(P.lx - 2, P.towerTop, "|", P.dark, 1);
      s.text(P.lx + 2, P.towerTop, "|", P.dark, 1);
      s.text(P.lx - 1, P.towerTop, "@@@", AS.pick(P.beam, 0.6 + 0.4 * strength), 1);
      s.text(P.lx - 3, P.towerTop + 1, "=======", P.dark, 1);

      // Brandung an der Klippe
      if (P.rnd() < dt * 6) {
        let x = Math.round(C * 0.6 + P.rnd() * C * 0.08);
        while (x < C && P.cliff[x] > P.sea + 1) x++;
        for (let k = 0; k < 10; k++) P.spray.push({ x, y: P.sea, vx: -2 - P.rnd() * 8, vy: -6 - P.rnd() * 10, life: 1 });
      }
      P.spray = P.spray.filter((q) => {
        q.life -= dt; q.vy += 20 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        s.put(q.x, q.y, q.life > 0.5 ? "*" : ".", AS.pick(P.foam, q.life), q.life);
        return q.life > 0 && q.y < R;
      });

      P.rain.draw(s, dt, { col: P.rainC, wind: -0.4, alpha: 0.5, colorAt: (x, y) => Math.abs(y - lampY) < 4 && strength > 0.4 && (x - P.lx) * dir > 0 ? P.beam[14] : P.rainC });
    },
  });
})();
