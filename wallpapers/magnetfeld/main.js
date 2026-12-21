// Magnetfeld – Eisenspäne richten sich nach dem Mauszeiger aus. Ein Klick dreht die Pole um.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Zeichen nach Richtung (0..π): waagerecht, schräg, senkrecht, schräg
  const DIR = ["-", "\\", "\\", "|", "|", "/", "/", "-"];

  AW.run({
    props: { fontSize: 12, glow: 0.35, color: "#c8d0d8", hole: 1 },
    init(s) {
      const C = s.cols, R = s.rows, N = C * R, rnd = AW.rng(9);
      // jeder Span hat eine zufällige Ruhelage und eine leichte Versetzung
      const rest = new Float32Array(N), on = new Uint8Array(N);
      for (let i = 0; i < N; i++) { rest[i] = rnd() * Math.PI; on[i] = rnd() < 0.78 ? 1 : 0; }
      const col = s.props.color || "#c8d0d8";
      S = {
        rest, on, ang: new Float32Array(rest), pol: 1, polT: 0, flip: 0,
        pal: AS.pal(s, ["#15181c", AW.shade(col, -0.6), AW.shade(col, -0.25), col, "#ffffff"], 32),
        hot: AS.pal(s, ["#3a2a10", "#c87a2a", "#ffcf6a", "#fff4d8"]),
        north: s.color("#ff5a4a"), south: s.color("#4a8aff"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S;
      const ptr = AS.pointer(s, t, dt);
      if (s.mouse.clicks.length) { P.pol *= -1; P.flip = 1; }
      P.flip = Math.max(0, P.flip - dt * 1.2);
      const unit = Math.min(C * s.cw, R * s.ch);
      const hole = unit * 0.05 * (+s.props.hole || 0);
      const range = unit * 0.55;
      // Magnet: Dipol, schwenkt langsam (mx, my = Richtung des Moments)
      const ma = t * 0.15 + (P.pol < 0 ? Math.PI : 0);
      const mx = Math.cos(ma), my = Math.sin(ma);
      const k = Math.min(1, dt * 6);
      s.clear();
      for (let y = 0, i = 0; y < R; y++) {
        const py = (y + 0.5) * s.ch - ptr.py;
        for (let x = 0; x < C; x++, i++) {
          if (!P.on[i]) continue;
          const px = (x + 0.5) * s.cw - ptr.px;
          const r = Math.hypot(px, py) + 1e-3;
          if (r < hole) continue; // weggedrückt
          const rx = px / r, ry = py / r;
          const dot = mx * rx + my * ry;
          // Dipolfeld: B ~ 3(m·r)r - m
          const bx = 3 * dot * rx - mx, by = 3 * dot * ry - my;
          const strength = Math.min(1, Math.pow(range / r, 1.6) * 0.18);
          const target = Math.atan2(by * s.cw / s.ch, bx); // Zellen sind höher als breit
          // Winkel weich nachziehen (Richtung ohne Vorzeichen: modulo π)
          let a = P.ang[i];
          let want = strength > 0.03 ? target : P.rest[i];
          let d = ((want - a) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2;
          a += d * k * (0.3 + strength * 0.7);
          P.ang[i] = a;
          const ai = ((((a % Math.PI) + Math.PI) % Math.PI) / Math.PI * 8) | 0;
          // Rand des weggedrückten Bereichs: aufgehäufte Späne
          const pile = hole > 0 ? Math.max(0, 1 - (r - hole) / (unit * 0.04)) : 0;
          const lum = AW.clamp(0.1 + strength * 1.1 + pile * 0.5, 0, 1);
          if (pile > 0.3) { s.put(x, y, pile > 0.7 ? "#" : "%", AS.pick(P.pal, Math.min(1, lum + 0.1)), 1); continue; }
          const flash = P.flip * Math.max(0, 1 - Math.abs(r - (1 - P.flip) * range * 1.4) / (unit * 0.06));
          s.put(x, y, DIR[ai & 7], flash > 0.1 ? AS.pick(P.hot, flash) : AS.pick(P.pal, lum), 0.18 + lum * 0.82);
        }
      }
      // Pole des Magneten
      const pr = hole > 0 ? hole * 0.55 : unit * 0.02;
      s.put((ptr.px + mx * pr) / s.cw, (ptr.py + my * pr) / s.ch, "N", P.north, 1);
      s.put((ptr.px - mx * pr) / s.cw, (ptr.py - my * pr) / s.ch, "S", P.south, 1);
    },
  });
})();
