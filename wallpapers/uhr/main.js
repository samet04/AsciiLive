// Uhr – große Uhrzeit aus Zeichen mit Datum. Ziffern bauen sich beim Wechsel neu auf.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // 5x7-Ziffern
  const FONT = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ":": ["0", "1", "1", "0", "1", "1", "0"],
    " ": ["0", "0", "0", "0", "0", "0", "0"],
  };

  AW.run({
    props: { fontSize: 12, glow: 0.35, color: "#e8e8ec", h24: true, seconds: true, date: true, fps: 15 },
    init(s) {
      const col = s.props.color || "#e8e8ec";
      S = {
        pal: AS.pal(s, [AW.shade(col, -0.55), AW.shade(col, -0.2), col, AW.shade(col, 0.5)], 24),
        dim: s.color(AW.shade(col, -0.8)), mid: s.color(AW.shade(col, -0.45)), txt: s.color(AW.shade(col, -0.15)),
        dust: s.color(AW.shade(col, -0.86)),
        changed: {}, prev: "", n: AW.noise(2),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, p = s.props;
      const now = new Date();
      let h = now.getHours();
      const ampm = h < 12 ? "AM" : "PM";
      if (p.h24 === false) h = h % 12 || 12;
      const str = (p.h24 === false ? String(h).padStart(2, " ") : String(h).padStart(2, "0")) + ":" + String(now.getMinutes()).padStart(2, "0");
      // Wechsel merken → neue Ziffer baut sich auf
      for (let k = 0; k < str.length; k++) if (P.prev[k] !== str[k]) P.changed[k] = t;
      P.prev = str;

      s.clear();
      // ruhiger Hintergrund aus treibenden Punkten
      const bg = AS.slowField(s, "staub", t, 0.2, (f) => { for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) f[y * C + x] = P.n(x * 0.04 + t * 0.02, y * 0.08 - t * 0.01); });
      const hf = AS.hashField(s, 6);
      for (let i = 0, N = C * R; i < N; i++) if (hf[i] < 0.05 * bg[i]) { s.chars[i] = 46; s.fg[i] = P.dust; s.alpha[i] = 0.5; }

      // Größe: Uhr nimmt ca. 60 % der Breite ein, Pixel bleiben quadratisch
      const glyphW = str.split("").reduce((a, c) => a + FONT[c][0].length + 1, -1);
      const bw = Math.max(1, Math.floor(C * 0.62 / glyphW));
      const bh = Math.max(1, Math.round(bw * s.cw / s.ch));
      const totalW = glyphW * bw, totalH = 7 * bh;
      const ox = Math.floor((C - totalW) / 2), oy = Math.floor((R - totalH) / 2) - (p.date !== false ? 2 : 0);
      let gx = ox;
      for (let k = 0; k < str.length; k++) {
        const g = FONT[str[k]];
        const isColon = str[k] === ":";
        const blink = isColon && p.seconds !== false ? 0.35 + 0.65 * (now.getMilliseconds() < 500 ? 1 : 0.25) : 1;
        const age = t - (P.changed[k] == null ? -10 : P.changed[k]);
        for (let r = 0; r < 7; r++) for (let c = 0; c < g[r].length; c++) {
          if (g[r][c] !== "1") continue;
          for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) {
            const x = gx + c * bw + xx, y = oy + r * bh + yy;
            // beim Wechsel: Zellen erscheinen nacheinander von oben
            const delay = (r * bh + yy) / totalH * 0.45 + AS.hash(x, y, 3) * 0.25;
            if (age < delay) continue;
            const fresh = Math.max(0, 1 - (age - delay) * 3);
            const v = 0.55 + 0.35 * (1 - (r * bh + yy) / totalH) + fresh * 0.4;
            const edge = xx === 0 || yy === 0 || xx === bw - 1 || yy === bh - 1;
            s.put(x, y, fresh > 0.3 ? "@" : edge ? "#" : "%", AS.pick(P.pal, Math.min(1, v)), blink);
          }
        }
        gx += (g[0].length + 1) * bw;
      }
      let ty = oy + totalH + Math.max(2, bh);
      // Sekunden als feine Linie
      if (p.seconds !== false) {
        const sec = now.getSeconds() + now.getMilliseconds() / 1000;
        const lw = totalW;
        for (let k = 0; k < lw; k++) {
          const on = k / lw < sec / 60;
          s.put(ox + k, ty, on ? "-" : ".", on ? P.mid : P.dim, on ? 0.9 : 0.6);
        }
        s.put(ox + Math.min(lw - 1, (sec / 60 * lw) | 0), ty, "|", P.txt, 1);
        ty += 2;
      }
      if (p.date !== false) {
        let d;
        try { d = now.toLocaleDateString(AW.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" }); } catch (e) { d = now.toDateString(); }
        if (p.h24 === false) d += "  ·  " + ampm;
        d = d.toUpperCase().split("").join(" ");
        s.text(Math.floor((C - d.length) / 2), ty, d, P.txt, 0.9);
      }
    },
  });
})();
