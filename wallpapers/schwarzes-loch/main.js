// Schwarzes Loch – eine leuchtende Akkretionsscheibe rotiert, das Licht wird um das Loch gebogen, Sterne werden hineingezogen.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.8, diskColor: "#ffa040", spin: 1, tilt: 0.22 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(1), p = s.props;
      const W = C * s.cw, H = R * s.ch;
      const parts = [];
      for (let k = 0; k < 220; k++) parts.push({ a: rnd() * 6.28, d: 1.6 + rnd() * 3.5, sp: 0.3 + rnd() * 0.5 });
      S = {
        rnd, n: AW.noise(3), parts,
        stars: AS.makeStars(s, rnd, 0.02, R), star: s.color("#dfe6ff"),
        disk: AS.pal(s, ["#2a0800", AW.shade(p.diskColor, -0.5), p.diskColor, "#ffe0a0", "#ffffff"], 32),
        ringC: AS.pal(s, ["#5a3010", "#ffd080", "#ffffff"]),
        cx: W / 2, cy: H / 2, rs: Math.min(W, H) * 0.12,
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      s.clear();
      const tilt = +p.tilt || 0.22, spin = +p.spin || 1;
      // Sterne, nahe am Loch verzerrt (einfache Linsenwirkung: nach außen gedrückt)
      for (const st of P.stars) {
        const px = (st.x + 0.5) * s.cw - P.cx, py = (st.y + 0.5) * s.ch - P.cy;
        const d = Math.hypot(px, py) / P.rs;
        if (d < 1.2) continue;
        const push = 1 + 1.2 / (d * d);
        const x = (P.cx + px * push) / s.cw, y = (P.cy + py * push) / s.ch;
        s.put(x, y, st.c, P.star, st.b * (0.4 + 0.6 * Math.sin(t * st.sp + st.ph) ** 2));
      }
      const rIn = P.rs * 1.6, rOut = P.rs * 4.2;
      const diskPix = (front) => {
        const ry = Math.max(rOut * tilt, P.rs * 2) * 1.05, rx = rOut * 1.02;
        const ya = Math.max(0, Math.floor((P.cy - ry) / s.ch)), yb = Math.min(R - 1, Math.ceil((P.cy + ry) / s.ch));
        const xa = Math.max(0, Math.floor((P.cx - rx) / s.cw)), xb = Math.min(C - 1, Math.ceil((P.cx + rx) / s.cw));
        for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
          const px = (x + 0.5) * s.cw - P.cx, pyR = (y + 0.5) * s.ch - P.cy;
          // flache Scheibe (Ellipse)
          const py = pyR / tilt;
          const d = Math.hypot(px, py);
          let l = 0, lensed = false;
          if (d >= rIn && d <= rOut && (py > 0) === front) {
            const a = Math.atan2(py, px);
            const sw = n(d / P.rs * 2 - t * 0.0, a * 3 + t * 0.8 * spin + d / P.rs);
            const doppler = 0.65 + 0.35 * Math.cos(a - Math.PI);   // linke Seite kommt auf uns zu → heller
            l = (1 - (d - rIn) / (rOut - rIn)) * (0.5 + sw * 0.7) * doppler;
          }
          // gebogenes Licht der Rückseite: Bogen über und unter dem Loch
          if (!front) {
            const rr = Math.hypot(px, pyR);
            const arc = Math.abs(rr - P.rs * 1.5) < P.rs * 0.35 && Math.abs(px) < P.rs * 1.6;
            if (arc) {
              const a = Math.atan2(pyR, px);
              const sw = n(a * 3 + t * 0.8 * spin, rr / P.rs * 3);
              l = Math.max(l, (0.6 + sw * 0.5) * (1 - Math.abs(rr - P.rs * 1.5) / (P.rs * 0.35)) * 0.9);
              lensed = true;
            }
          }
          if (l < 0.06) continue;
          l = AW.clamp(l, 0, 1);
          s.put(x, y, l > 0.8 ? "@" : l > 0.6 ? "%" : l > 0.4 ? "=" : l > 0.2 ? "-" : ".", AS.pick(P.disk, l), 0.5 + l * 0.5);
          if (lensed) s.alpha[y * C + x] *= 0.95;
        }
      };
      diskPix(false);
      // Ereignishorizont: schwarz, mit dünnem Photonenring
      for (let y = Math.max(0, Math.floor((P.cy - P.rs * 1.2) / s.ch)); y <= Math.min(R - 1, Math.ceil((P.cy + P.rs * 1.2) / s.ch)); y++) for (let x = Math.max(0, Math.floor((P.cx - P.rs * 1.2) / s.cw)); x <= Math.min(C - 1, Math.ceil((P.cx + P.rs * 1.2) / s.cw)); x++) {
        const d = Math.hypot((x + 0.5) * s.cw - P.cx, (y + 0.5) * s.ch - P.cy) / P.rs;
        if (d < 1) { s.chars[y * C + x] = 32; s.alpha[y * C + x] = 0; }
        else if (d < 1.12) s.put(x, y, "o", AS.pick(P.ringC, 0.7 + 0.3 * Math.sin(t * 2 + Math.atan2(y, x) * 4)), 0.9);
      }
      diskPix(true);
      // Teilchen spiralen hinein
      for (const q of P.parts) {
        q.a += dt * q.sp * spin * (3 / q.d);
        q.d -= dt * 0.05 * q.sp;
        if (q.d < 1.1) { q.d = 3 + P.rnd() * 2.5; q.a = P.rnd() * 6.28; }
        const px = Math.cos(q.a) * q.d * P.rs, py = Math.sin(q.a) * q.d * P.rs * tilt;
        if (py < 0 && Math.hypot(px, py) < P.rs * 1.1) continue;
        s.put((P.cx + px) / s.cw, (P.cy + py) / s.ch, q.d < 1.6 ? "*" : ".", AS.pick(P.disk, Math.min(1, 1.6 / q.d)), 0.8);
      }
    },
  });
})();
