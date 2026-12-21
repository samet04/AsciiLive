// Wasserfall im Dschungel – dichtes Grün, fallendes Wasser, Gischt, Lianen und Glühwürmchen.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.5, flow: 1, fireflies: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(90);
      const n = AW.noise(17);
      const fx = Math.round(C * 0.52), fw = Math.max(6, Math.round(C * 0.07));
      const lip = Math.round(R * 0.22), pool = Math.round(R * 0.74);
      // Laubmasse: links/rechts dicht, Mitte frei für den Fall
      const leaf = new Float32Array(C * R);
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const dc = Math.abs(x - fx) / (C * 0.5);
        const v = n.fbm(x * 0.05, y * 0.1, 5) + dc * 0.9 - 0.75 + (y < lip ? 0.1 : 0);
        leaf[y * C + x] = v;
      }
      const vines = [];
      for (let k = 0; k < Math.round(C / 12); k++) vines.push({ x: (rnd() * C) | 0, len: 4 + ((rnd() * R * 0.35) | 0), ph: rnd() * 6 });
      S = {
        rnd, n, fx, fw, lip, pool, leaf, vines,
        green: AS.pal(s, ["#0a2410", "#1c5a24", "#3f9a3a", "#9ee06a"], 32),
        rock: AS.pal(s, ["#1a1c1a", "#3a403a", "#6a726a"]),
        water: AS.pal(s, ["#2a6a7a", "#7ac8d8", "#e8fbff"]),
        poolPal: AS.pal(s, ["#0e3a40", "#1f7480", "#5ec2c8", "#d8fbff"]),
        vine: s.color("#4f8a3a"),
        fly: AS.pal(s, ["#3a4a10", "#c8ff5a", "#fbffd0"]),
        flies: new AS.Fireflies(s, rnd, Math.round(C * R * 0.002 * (s.props.fireflies || 0)), [0, R * 0.3, C, R * 0.95]),
        spray: [],
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      // Felswand hinter dem Fall
      for (let y = 0; y < P.pool; y++) for (let x = P.fx - P.fw * 3; x <= P.fx + P.fw * 3; x++) {
        const h = AS.hash(x, y, 2);
        s.put(x, y, ".:;#%"[(h * 5) | 0], AS.pick(P.rock, 0.2 + h * 0.5), 0.5);
      }
      // Wasserfall: Helligkeit strömt nach unten
      const flow = +p.flow || 1;
      for (let y = P.lip; y < P.pool; y++) {
        const spread = P.fw * (1 + (y - P.lip) / (P.pool - P.lip) * 0.4);
        for (let x = Math.round(P.fx - spread); x <= Math.round(P.fx + spread); x++) {
          const edge = 1 - Math.abs(x - P.fx) / spread;
          const v = n(x * 0.6, y * 0.18 - t * 5 * flow) * 0.7 + edge * 0.4;
          if (v < 0.3) continue;
          s.put(x, y, v > 0.85 ? "|" : v > 0.6 ? "!" : v > 0.45 ? ":" : "'", AS.pick(P.water, v), 0.5 + v * 0.5);
        }
      }
      // Becken mit Wellenringen
      for (let y = P.pool; y < R; y++) for (let x = 0; x < C; x++) {
        const d = Math.hypot((x - P.fx) * 0.5, (y - P.pool) * 1.5);
        const w = Math.sin(d * 0.8 - t * 3 * flow) * 0.5 + 0.5;
        const foam = Math.max(0, 1 - d / (P.fw * 1.5));
        const v = w * 0.5 + foam * 0.6 + n(x * 0.1 + t * 0.3, y * 0.5) * 0.2;
        if (v < 0.25) continue;
        s.put(x, y, foam > 0.4 ? "%" : w > 0.7 ? "~" : "-", AS.pick(P.poolPal, Math.min(1, v)), 0.4 + v * 0.5);
      }
      // Gischt
      if (P.rnd() < dt * 40 * flow) P.spray.push({ x: P.fx + (P.rnd() - 0.5) * P.fw * 2, y: P.pool, vx: (P.rnd() - 0.5) * 12, vy: -(3 + P.rnd() * 7), life: 1 });
      P.spray = P.spray.filter((q) => {
        q.life -= dt * 0.9; q.vy += 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        s.put(q.x, q.y, ".", P.water[22], q.life * 0.7);
        return q.life > 0;
      });
      // Laub (leicht bewegt)
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const v = P.leaf[y * C + x] + (n(x * 0.2 + t * 0.4, y * 0.2) - 0.5) * 0.08;
        if (v < 0.05) continue;
        const h = AS.hash(x, y, 5);
        const l = AW.clamp(v * 1.3 + (1 - y / R) * 0.25 + (h - 0.5) * 0.3, 0, 1);
        s.put(x, y, "&%@#*8o"[(h * 7) | 0], AS.pick(P.green, l), 0.6 + l * 0.4);
      }
      // Lianen
      for (const v of P.vines) {
        const sway = Math.sin(t * 0.8 + v.ph) * 1.5;
        for (let k = 0; k < v.len; k++) s.put(v.x + Math.round(sway * k / v.len), k, k % 4 === 3 ? "@" : (sway > 0 ? ")" : "("), v.vine || P.vine, 0.85);
      }
      P.flies.draw(s, t, dt, P.fly);
    },
  });
})();
