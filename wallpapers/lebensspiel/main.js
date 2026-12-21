// Lebensspiel – Conways Game of Life mit Nachleuchten; belebt sich selbst neu, wenn es erstarrt.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const PALS = {
    neon:  ["#0b1f3a", "#00e5ff", "#7c4dff", "#ff4fd8", "#ffe07a"],
    bernstein: ["#2a1500", "#ff9d00", "#ffcf6b", "#fff1cf"],
    phosphor: ["#002a0e", "#21ff6a", "#b6ffcc"],
  };
  let S;

  function seedRandom(S, density) {
    for (let i = 0; i < S.cur.length; i++) S.cur[i] = S.rnd() < density ? 1 : 0;
  }
  function sprinkle(S, C, R) {
    // R-Pentomino und Gleiter an zufälligen Stellen
    const shapes = [[[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 2]]];
    for (let k = 0; k < Math.max(3, (C * R) / 600); k++) {
      const sh = shapes[(S.rnd() * shapes.length) | 0];
      const ox = (S.rnd() * C) | 0, oy = (S.rnd() * R) | 0;
      for (const [dx, dy] of sh) S.cur[((oy + dy) % R) * C + ((ox + dx) % C)] = 1;
    }
  }

  AW.run({
    props: { fontSize: 13, palette: "neon", rate: 10, density: 0.22, glow: 0.5 },
    init(s) {
      const p = s.props, N = s.cols * s.rows;
      const pal = AW.gradient(PALS[p.palette] || PALS.neon, 32).map(s.color);
      S = { rnd: AW.rng(1), cur: new Uint8Array(N), nxt: new Uint8Array(N), age: new Uint16Array(N), ghost: new Float32Array(N), pal, acc: 0, hist: [], dim: s.color("#3a3f55") };
      seedRandom(S, +p.density || 0.22);
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows;
      S.acc += dt * (+p.rate || 10);
      while (S.acc >= 1) {
        S.acc -= 1;
        let pop = 0, hash = 0;
        const cur = S.cur, nxt = S.nxt;
        for (let y = 0; y < R; y++) {
          const ym = ((y + R - 1) % R) * C, y0 = y * C, yp = ((y + 1) % R) * C;
          for (let x = 0; x < C; x++) {
            const xm = (x + C - 1) % C, xp = (x + 1) % C;
            const n = cur[ym + xm] + cur[ym + x] + cur[ym + xp] + cur[y0 + xm] + cur[y0 + xp] + cur[yp + xm] + cur[yp + x] + cur[yp + xp];
            const i = y0 + x;
            const alive = n === 3 || (n === 2 && cur[i]) ? 1 : 0;
            nxt[i] = alive;
            if (alive) { pop++; hash = (hash * 31 + i) | 0; S.age[i] = Math.min(65000, S.age[i] + 1); }
            else { if (cur[i]) S.ghost[i] = 1; S.age[i] = 0; }
          }
        }
        S.cur = nxt; S.nxt = cur;
        // Stillstand erkennen (Periode bis 6) oder Aussterben
        S.hist.push(hash); if (S.hist.length > 12) S.hist.shift();
        const stale = S.hist.length >= 12 && S.hist.slice(0, 6).every((h, k) => h === S.hist[k + 6]);
        if (pop < C * R * 0.02 || stale) { sprinkle(S, C, R); S.hist.length = 0; }
      }
      s.clear();
      const N = C * R;
      for (let i = 0; i < N; i++) {
        if (S.cur[i]) {
          const a = S.age[i];
          const lvl = Math.min(31, 31 - Math.min(24, a));
          s.chars[i] = a < 2 ? 64 /*@*/ : a < 6 ? 35 /*#*/ : a < 20 ? 37 /*%*/ : 111 /*o*/;
          s.fg[i] = S.pal[lvl];
          s.alpha[i] = 1;
        } else if (S.ghost[i] > 0) {
          S.ghost[i] -= dt * 0.9;
          if (S.ghost[i] > 0) { s.chars[i] = S.ghost[i] > 0.5 ? 58 : 46; s.fg[i] = S.pal[4]; s.alpha[i] = S.ghost[i] * 0.6; }
        }
      }
    },
  });
})();
