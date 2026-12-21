// Plasma – überlagerte Sinusfelder wie in der Demoszene, mit wandernden Farben.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const RAMP = " .,:-=+*oO#%@";
  const PALS = {
    synthwave: ["#1a0533", "#6a0dad", "#ff2e97", "#ff9e3d", "#ffe66d", "#ff2e97", "#1a0533"],
    ozean:     ["#001a2c", "#004e7c", "#00a6c0", "#8af3ff", "#00a6c0", "#004e7c", "#001a2c"],
    lava:      ["#120000", "#6b0000", "#d62300", "#ff8c00", "#ffd54a", "#d62300", "#120000"],
    regenbogen:["#ff004c", "#ff8a00", "#ffe600", "#29ff6b", "#00c8ff", "#7a00ff", "#ff004c"],
  };
  let S;

  AW.run({
    props: { fontSize: 12, palette: "synthwave", scale: 1, contrast: 1, glow: 0.4 },
    init(s) {
      const p = s.props;
      S = { pal: AW.gradient(PALS[p.palette] || PALS.synthwave, 96).map(s.color) };
    },
    frame(s, t) {
      const p = s.props, C = s.cols, R = s.rows;
      const sc = 0.012 / (+p.scale || 1), con = +p.contrast || 1;
      const cx = C * s.cw * (0.5 + 0.3 * Math.sin(t * 0.13)), cy = R * s.ch * (0.5 + 0.3 * Math.cos(t * 0.17));
      if (!S.colSin || S.colSin.length !== C) { S.colSin = new Float32Array(C); S.rowSin = new Float32Array(R); }
      for (let x = 0; x < C; x++) S.colSin[x] = Math.sin(x * s.cw * sc + t * 0.9);
      for (let y = 0; y < R; y++) S.rowSin[y] = Math.sin(y * s.ch * sc * 1.3 - t * 0.7);
      for (let y = 0, i = 0; y < R; y++) {
        const py = y * s.ch, rs = S.rowSin[y];
        for (let x = 0; x < C; x++, i++) {
          const px = x * s.cw;
          let v = S.colSin[x]
                + rs
                + Math.sin((px + py) * sc * 0.7 + t * 0.5)
                + Math.sin(Math.hypot(px - cx, py - cy) * sc * 1.1 - t * 1.2);
          v = v / 4; // -1..1
          const lum = AW.clamp(0.5 + 0.5 * Math.sin(v * Math.PI * 1.5 * con), 0, 1);
          s.chars[i] = RAMP.codePointAt(Math.min(RAMP.length - 1, (lum * RAMP.length) | 0));
          s.fg[i] = S.pal[(((v + 1) * 48 + t * 8) | 0) % 96];
          s.alpha[i] = 0.2 + lum * 0.8;
        }
      }
    },
  });
})();
