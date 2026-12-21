// Bambuswald im Wind – hohe Halme wiegen sich, Lichtflecken wandern über den Boden.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.45, wind: 1, light: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(55);
      const stalks = [];
      for (let x = -2; x < C + 2; x += 4 + ((rnd() * 9) | 0)) {
        const depth = rnd();
        stalks.push({ x, depth, w: depth > 0.7 ? 3 : depth > 0.35 ? 2 : 1, node: 4 + ((rnd() * 4) | 0), ph: rnd() * 6, leaves: [] });
      }
      stalks.sort((a, b) => a.depth - b.depth);
      for (const st of stalks) for (let k = 0; k < 6; k++) st.leaves.push({ y: (rnd() * R * 0.7) | 0, dir: rnd() < 0.5 ? -1 : 1, len: 2 + ((rnd() * 4) | 0) });
      S = {
        rnd, stalks, n: AW.noise(9),
        bg: AS.pal(s, ["#0a1a10", "#1a3a22", "#3e6a3a", "#a8d48a"]),
        stalkPal: [0, 1, 2].map((k) => AS.pal(s, [AW.shade("#2e5a2a", -0.5 + k * 0.25), AW.shade("#6aa04a", -0.4 + k * 0.25), AW.shade("#c8e89a", -0.4 + k * 0.25)])),
        leaf: AS.pal(s, ["#1e4a1e", "#4a8a3a", "#9ad06a"]),
        ground: AS.pal(s, ["#1a1a10", "#3a3a20", "#8a8a50", "#e8e0a0"]),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      const gy = Math.round(R * 0.86);
      // Hintergrund: dichtes, gedämpftes Grün mit Lichtschächten
      for (let y = 0; y < gy; y++) for (let x = 0; x < C; x++) {
        const shaft = Math.max(0, Math.sin(x * 0.05 + y * 0.03 + t * 0.05) * 0.5 + n(x * 0.02 + t * 0.02, y * 0.02) - 0.55) * (+p.light || 1);
        const h = AS.hash(x, y, 1);
        if (h > 0.5 + shaft) continue;
        s.put(x, y, shaft > 0.3 ? ":" : h < 0.2 ? "|" : ".", AS.pick(P.bg, 0.25 + shaft * 1.2 + (1 - y / R) * 0.2), 0.35 + shaft);
      }
      // Boden mit wandernden Lichtflecken
      for (let y = gy; y < R; y++) for (let x = 0; x < C; x++) {
        const spot = n(x * 0.08 + t * 0.15 * (+p.wind || 1), y * 0.3 + t * 0.05);
        const l = AW.clamp((spot - 0.5) * 2.5 * (+p.light || 1), 0, 1);
        const h = AS.hash(x, y, 3);
        s.put(x, y, l > 0.6 ? "#" : l > 0.3 ? "=" : h < 0.5 ? "." : ",", AS.pick(P.ground, 0.15 + l * 0.85), 0.4 + l * 0.6);
      }
      // Halme von hinten nach vorn
      const wind = +p.wind || 1;
      for (const st of P.stalks) {
        const pal = P.stalkPal[st.depth > 0.7 ? 2 : st.depth > 0.35 ? 1 : 0];
        const sway = (Math.sin(t * 0.7 + st.ph) * 0.6 + (n(t * 0.2, st.ph) - 0.5)) * wind * (1 + st.depth);
        for (let y = 0; y < gy; y++) {
          const k = 1 - y / gy;                       // oben schwingt mehr
          const x = Math.round(st.x + sway * k * k * 3);
          const isNode = (y + st.ph * 3 | 0) % st.node === 0;
          for (let w = 0; w < st.w; w++) {
            const l = w === 0 ? 0.8 : w === st.w - 1 ? 0.35 : 0.6;
            s.put(x + w, y, isNode ? "=" : w === 0 ? "|" : w === st.w - 1 ? "|" : "#", AS.pick(pal, isNode ? 0.95 : l), 1);
          }
          for (const lf of st.leaves) if (lf.y === y) for (let i = 1; i <= lf.len; i++)
            s.put(x + (lf.dir > 0 ? st.w - 1 + i : -i), y + (i > lf.len / 2 ? 1 : 0), lf.dir > 0 ? (i === lf.len ? ">" : "-") : (i === lf.len ? "<" : "-"), AS.pick(P.leaf, 0.3 + st.depth * 0.6), 0.9);
        }
      }
    },
  });
})();
