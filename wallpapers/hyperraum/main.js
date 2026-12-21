// Hyperraum – Sterne fliegen dem Betrachter entgegen, mit Lichtschweifen.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const RAMP = [".", ".", ":", "+", "*", "#", "@"];
  let S;

  function reset(st, rnd, far) {
    st.x = (rnd() * 2 - 1) * 1.2;
    st.y = (rnd() * 2 - 1) * 1.2;
    st.z = far ? 0.6 + rnd() * 0.4 : 0.05 + rnd() * 0.95;
    st.hue = rnd();
  }

  AW.run({
    props: { fontSize: 13, warp: 1, count: 1, tint: "#9fc4ff", trails: true, glow: 0.5 },
    init(s) {
      const p = s.props, rnd = AW.rng(9);
      const n = Math.round(s.cols * s.rows * 0.02 * (+p.count || 1));
      const stars = [];
      for (let i = 0; i < n; i++) { const st = {}; reset(st, rnd, false); stars.push(st); }
      const pal = AW.gradient(["#10131f", AW.shade(p.tint, -0.4), p.tint, "#ffffff"], 24).map(s.color);
      const warm = AW.gradient(["#1f140a", "#ff9e57", "#fff0d8"], 24).map(s.color);
      S = { rnd, stars, pal, warm };
    },
    frame(s, t, dt) {
      const p = s.props, W = s.cols * s.cw, H = s.rows * s.ch;
      const focal = Math.max(W, H) * 0.5;
      s.clear();
      const v = (0.18 + 0.1 * Math.sin(t * 0.21)) * (+p.warp || 1);
      for (const st of S.stars) {
        const zOld = st.z;
        st.z -= v * dt;
        if (st.z <= 0.02) { reset(st, S.rnd, true); continue; }
        const sx = W / 2 + (st.x / st.z) * focal, sy = H / 2 + (st.y / st.z) * focal;
        const col = sx / s.cw, row = sy / s.ch;
        if (col < 0 || row < 0 || col >= s.cols || row >= s.rows) { reset(st, S.rnd, true); continue; }
        const near = AW.clamp(1 - st.z, 0, 1);
        const pal = st.hue < 0.12 ? S.warm : S.pal;
        const ci = pal[Math.min(23, (6 + near * 17.99) | 0)];
        // Schweif
        if (p.trails !== false && near > 0.35) {
          const z2 = Math.min(1, zOld + v * 0.25 + 0.02);
          const tx = (W / 2 + (st.x / z2) * focal) / s.cw, ty = (H / 2 + (st.y / z2) * focal) / s.ch;
          const steps = Math.min(30, Math.ceil(Math.hypot(col - tx, row - ty)));
          const ang = Math.atan2(row - ty, (col - tx) * 0.5);
          const a8 = ((Math.round(ang / (Math.PI / 4)) % 4) + 4) % 4;
          const tc = ["-", "\\", "|", "/"][a8];
          for (let k = 1; k <= steps; k++) {
            const f = k / (steps + 1);
            s.put(AW.lerp(col, tx, f), AW.lerp(row, ty, f), tc, pal[Math.min(23, (4 + (1 - f) * near * 18) | 0)], 0.25 + (1 - f) * near * 0.75);
          }
        }
        s.put(col, row, RAMP[Math.min(RAMP.length - 1, (near * RAMP.length) | 0)], ci, 0.55 + near * 0.45);
      }
    },
  });
})();
