// Neon-Gasse bei Regen – flackernde Leuchtschilder in Fantasieschrift, spiegelnde Pfützen, Dampf aus einer Garküche.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Fantasie-Schriftzeichen (keine echten Markennamen)
  const GLYPHS = "ﾗﾒﾝｶﾌｪﾊﾞｰｺﾄﾘﾔｷｻｹﾋﾐﾑﾛﾜﾝ";
  const NEON = ["#ff3a8a", "#3af0ff", "#ffcf3a", "#9a5aff", "#ff6a2a", "#5aff8a"];

  AW.run({
    props: { fontSize: 13, glow: 0.8, rain: 1, flicker: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(42);
      const vpX = C / 2, vpY = R * 0.42;            // Fluchtpunkt
      const ground = Math.round(R * 0.7);
      const signs = [];
      for (let k = 0; k < 10; k++) {
        const left = k % 2 === 0;
        const depth = 0.15 + (k / 9) * 0.85;          // 0 fern, 1 nah
        const len = 2 + ((rnd() * 4) | 0);
        let text = "";
        for (let i = 0; i < len; i++) text += GLYPHS[(rnd() * GLYPHS.length) | 0];
        const xEdge = left ? vpX - (vpX - 2) * depth : vpX + (C - vpX - 2) * depth;
        signs.push({
          x: Math.round(xEdge + (left ? 2 : -4)), y: Math.round(vpY - R * 0.35 * depth + rnd() * R * 0.15), text, vertical: rnd() < 0.6,
          pal: AS.pal(s, [AW.shade(NEON[k % NEON.length], -0.7), NEON[k % NEON.length], AW.shade(NEON[k % NEON.length], 0.6)], 12),
          ph: rnd() * 10, bad: rnd() < 0.3, depth,
        });
      }
      S = {
        rnd, vpX, vpY, ground, signs, steam: [],
        wall: AS.pal(s, ["#0c0a16", "#24203a", "#423a62"]),
        street: AS.pal(s, ["#05050a", "#14121e", "#2a2638"]),
        rainSys: new AS.Rain(s, rnd, s.props.rain), rainC: s.color("#5a6080"),
        lamp: AS.pal(s, ["#3a2a10", "#ffb050", "#fff0c0"]),
        steamC: s.color("#9a9aa8"),
      };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      // Wände der Gasse in Perspektive (Fluchtlinien)
      for (let y = 0; y < P.ground; y++) {
        const k = Math.abs(y - P.vpY) / (R * 0.6);
        const lw = Math.round(P.vpX - (P.vpX) * Math.min(1, k + 0.15)), rw = Math.round(P.vpX + (C - P.vpX) * Math.min(1, k + 0.15));
        for (let x = 0; x < C; x++) {
          if (x > lw && x < rw) continue;
          const h = AS.hash(x, y, 1);
          const winRow = y % 4 === 1, winCol = (x + (x < lw ? 0 : 2)) % 7 < 3;
          if (winRow && winCol && h < 0.25) { s.put(x, y, "#", AS.pick(P.lamp, 0.4 + h), 0.35); continue; }
          if (h > 0.4) continue;
          s.put(x, y, x === lw || x === rw ? "|" : ".:"[(h * 2 / 0.4) | 0], AS.pick(P.wall, 0.3 + h), 0.5);
        }
      }
      // Kabel über der Gasse
      for (let k = 0; k < 4; k++) {
        const y0 = Math.round(R * (0.08 + k * 0.07));
        for (let x = 0; x < C; x++) {
          const u = x / C;
          s.put(x, y0 + Math.round(Math.sin(u * Math.PI) * (3 + k)), "-", P.wall[20], 0.7);
        }
      }
      // Leuchtschilder
      for (const sg of P.signs) {
        let on = 1;
        if (sg.bad && (+p.flicker || 0) > 0) { const f = Math.sin(t * 13 + sg.ph) * Math.sin(t * 2.3 + sg.ph); on = f > 0.6 ? 0.15 : 1; }
        const b = (0.75 + 0.25 * Math.sin(t * 2 + sg.ph)) * on;
        const chars = Array.from(sg.text);
        // Leuchtende Tafel mit Rahmen und Schriftzeichen
        const wCh = sg.vertical ? 3 : chars.length * 2 + 2, hCh = sg.vertical ? chars.length * 2 + 1 : 3;
        const x0 = sg.vertical ? sg.x - 1 : sg.x - 1, y0 = sg.vertical ? sg.y - 1 : sg.y - 1;
        for (let yy = y0; yy < y0 + hCh; yy++) for (let xx = x0; xx < x0 + wCh; xx++) {
          const border = yy === y0 || yy === y0 + hCh - 1 || xx === x0 || xx === x0 + wCh - 1;
          s.put(xx, yy, border ? (yy === y0 || yy === y0 + hCh - 1 ? "=" : "|") : ".", AS.pick(sg.pal, border ? b * 0.9 : b * 0.35), border ? b : b * 0.5);
        }
        chars.forEach((c, i) => {
          const x = sg.vertical ? sg.x : sg.x + i * 2, y = sg.vertical ? sg.y + i * 2 : sg.y;
          s.put(x, y, c, AS.pick(sg.pal, Math.min(1, b + 0.2)), b);
        });
        // Lichtschein an der Wand
        for (let k = 0; k < 14; k++) {
          const xx = x0 + (AS.hash(k, 1, sg.ph * 10 | 0) - 0.25) * (wCh + 6), yy = y0 + (AS.hash(k, 2, sg.ph * 10 | 0) - 0.25) * (hCh + 4);
          if (s.get(xx, yy) === 32) s.put(xx, yy, ".", AS.pick(sg.pal, 0.5), 0.35 * b);
        }
      }
      // Straße mit Spiegelungen der Schilder
      for (let y = P.ground; y < R; y++) for (let x = 0; x < C; x++) {
        const h = AS.hash(x, y, 7);
        if (h < 0.35) s.put(x, y, h < 0.1 ? "=" : "-", AS.pick(P.street, 0.3 + h), 0.45);
      }
      for (const sg of P.signs) {
        const chars = Array.from(sg.text);
        const len = sg.vertical ? chars.length * 2 : 1;
        for (let k = 0; k < len + 6; k++) {
          const y = P.ground + (P.ground - sg.y) * 0.25 + k;
          if (y >= R) break;
          const wob = Math.round(Math.sin(t * 2 + y + sg.ph));
          const x = Math.round(sg.x + (sg.vertical ? 0 : chars.length)) + wob;
          if (AS.hash(x, y | 0, (t * 4) | 0) < 0.35) continue;
          s.put(x, y, "|", AS.pick(sg.pal, 0.6), 0.35 * (1 - k / (len + 6)));
        }
      }
      // Dampf aus der Garküche (unten links)
      if (P.rnd() < dt * 10) P.steam.push({ x: C * 0.14 + P.rnd() * 4, y: P.ground - 1, life: 0, ph: P.rnd() * 6 });
      P.steam = P.steam.filter((q) => {
        q.life += dt; q.y -= dt * 3; q.x += Math.sin(q.life * 2 + q.ph) * dt * 2;
        s.put(q.x, q.y, q.life < 1 ? "o" : "~", P.steamC, Math.max(0, 0.5 - q.life * 0.12));
        return q.life < 4;
      });
      s.text(Math.round(C * 0.11), P.ground - 2, "[=====]", AS.pick(P.lamp, 0.8), 1);
      s.text(Math.round(C * 0.11), P.ground - 1, "|_____|", AS.pick(P.lamp, 0.5), 1);
      P.rainSys.draw(s, dt, { col: P.rainC, wind: 0.1, alpha: 0.55 });
    },
  });
})();
