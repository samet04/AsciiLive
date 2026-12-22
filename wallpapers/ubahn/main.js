// U-Bahn-Fahrt – Blick aus der Fahrerkabine: Tunnelringe, Lampen und Schienen rauschen vorbei, zwischendurch hält der Zug an hellen Stationen.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  const CYCLE = 520, STA = 380, LEN = 120;   // Meter: Strecke pro Station, Beginn und Länge des Bahnsteigs
  const W = 2.7, UP = 2.6, DOWN = 1.7, PW = 7.5; // halbe Tunnelbreite, Decke, Boden, Bahnsteigwand
  const THEMES = [["#0e3a5a", "#2a8ac8", "#d4f0ff"], ["#5a1c1c", "#d85a4a", "#ffe2d8"], ["#1c4a2c", "#4ab878", "#dcffe8"], ["#5a4410", "#e0b040", "#fff4d0"], ["#3a2060", "#9a6ae8", "#efe2ff"]];
  const NAMES = ["ASCII SQUARE", "HASH STREET", "PIPE LANE", "TILDE PARK", "SLASH CENTRAL", "CURSOR GATE", "MONOSPACE", "SEMICOLON"];
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.6, speed: 1, stops: true },
    init(s) {
      S = {
        pos: 40, v: 14, wait: 0, stopped: -1, sway: 0, curve: 0, rnd: AW.rng(5),
        wall: AS.pal(s, ["#0a0c14", "#28304a", "#5c6a8c", "#b0bed8"], 32), ring: AS.pal(s, ["#10141e", "#46546e", "#a4b4d0", "#f0f6ff"], 32),
        floor: AS.pal(s, ["#0a0908", "#2a251a", "#6a5c42", "#b8a078"], 32), rail: AS.pal(s, ["#14161c", "#6a7688", "#f0f6ff"], 32),
        lamp: AS.pal(s, ["#4a3410", "#ffb84a", "#fff4d4"], 24), cable: AS.pal(s, ["#080606", "#3a1e18", "#7a3e30"], 24), red: s.color("#ff4a3a"), green: s.color("#4aff8a"),
        plat: AS.pal(s, ["#0a0a0c", "#4a4c54", "#b0b4be", "#f4f6fa"], 32), warn: AS.pal(s, ["#3a3008", "#ffd83a"], 16), dark: s.color("#0a0c12"),
        themes: THEMES.map((c) => AS.pal(s, ["#05060a", c[0], c[1], c[2]], 32)), sign: s.color("#ffffff"), signBg: s.color("#1a2a5a"), people: ["#1a1c26", "#2a2030", "#1c2a30", "#30261c"].map(s.color),
        dash: s.color("#05060a"), dashE: s.color("#1c2230"), led: s.color("#ffb03a"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S;
      // Fahrt: vor der Station bremsen, kurz halten, wieder anfahren
      const cyc = Math.floor(P.pos / CYCLE), inC = P.pos - cyc * CYCLE, stopAt = STA + LEN - 14;
      let target = 26;
      if (s.props.stops !== false && P.stopped !== cyc) {
        const d = stopAt - inC;
        if (d > 0) target = Math.min(target, Math.sqrt(2 * 3.0 * Math.max(0, d)) + 0.25);
        if (d < 0.6 && d > -4) { P.v = 0; P.wait += dt; target = 0; if (P.wait > 5) { P.stopped = cyc; P.wait = 0; } }
      }
      P.v += AW.clamp(target - P.v, -6 * dt, 4.2 * dt);
      if (P.v < 0) P.v = 0;
      P.pos += P.v * dt;
      const wantC = Math.sin(P.pos * 0.011) * 0.0042 + Math.sin(P.pos * 0.0047 + 2) * 0.0036;
      const near = inC > STA - 90 && inC < STA + LEN; // an der Station ist die Strecke gerade
      P.curve += ((near ? 0 : wantC) - P.curve) * Math.min(1, dt * 0.9);
      const shake = P.v / 26;
      const cx = C * 0.5 + Math.sin(t * 7.3) * 0.25 * shake, cy = R * 0.47 + Math.sin(t * 11) * 0.16 * shake;
      const f = Math.min(C * s.cw * 0.62, R * s.ch * 1.05); // Brennweite in Pixeln

      s.clear();
      const pos = P.pos, dashY = Math.round(R * 0.9);
      for (let y = 0; y < dashY; y++) {
        const dy = (y + 0.5 - cy) * s.ch / f;
        for (let x = 0; x < C; x++) {
          const dx0 = (x + 0.5 - cx) * s.cw / f;
          // Kurve: die Mitte des Tunnels wandert mit der Entfernung quadratisch zur Seite
          let z = 30, dx = dx0, sta = false, plat = false, wx = 0;
          const zv = dy > 0 ? DOWN / dy : dy < 0 ? UP / -dy : 1e9;
          for (let k = 0; k < 3; k++) { dx = dx0 - P.curve * z; z = Math.min(zv, W / Math.max(1e-6, Math.abs(dx)), 260); }
          let w = pos + z, m = w % CYCLE;
          // Station: rechts öffnet sich der Bahnsteig
          if (dx > 0) {
            const zp = PW / dx, zEdge = W / dx;
            if (z >= zEdge - 1e-6 && z < 259) {
              const mE = (pos + zEdge) % CYCLE;
              if (mE > STA && mE < STA + LEN) {
                const hE = dy * zEdge; // Höhe an der Bahnsteigkante
                if (hE > 0.75) { sta = true; plat = "edge"; z = zEdge; }
                else {
                  // Boden des Bahnsteigs (Höhe 0,75), Decke oder Rückwand
                  const zf = dy > 0 ? 0.75 / dy : 1e9, zc = dy < 0 ? UP / -dy : 1e9;
                  const zz = Math.min(zp, zf, zc);
                  if ((pos + zz) % CYCLE < STA + LEN && zz < 200) { sta = true; z = zz; plat = zz === zf ? "floor" : zz === zc ? "ceil" : "wall"; }
                }
              }
            }
          }
          w = pos + z; m = w % CYCLE; wx = dx * z; const h = dy * z;
          const fog = Math.max(0, 1 - z / 150), n = Math.floor(w / CYCLE), th = P.themes[n % P.themes.length];
          const inSta = m > STA && m < STA + LEN;
          const li = 1 / (1 + z * 0.045);
          if (z >= 220) continue;
          const lampD = Math.abs(((w + 6) % 12) - 6), lamp = Math.exp(-lampD * 0.55); // Licht der Lampen
          if (sta) {
            if (plat === "edge") { s.put(x, y, h < 0.95 ? "=" : ":", h < 0.95 ? AS.pick(P.warn, fog) : AS.pick(P.plat, 0.35 * fog + 0.1), 0.95 * fog + 0.05); continue; }
            if (plat === "floor") {
              const tile = (Math.floor(wx * 1.6) + Math.floor(w * 0.8)) & 1, strip = wx < W + 0.55;
              s.put(x, y, strip ? "o" : tile ? "." : ":", strip ? AS.pick(P.warn, 0.4 + 0.6 * fog) : AS.pick(P.plat, (tile ? 0.55 : 0.72) * (0.35 + 0.65 * li)), 0.35 + 0.6 * fog); continue;
            }
            if (plat === "ceil") {
              const tube = Math.abs(wx - 5) < 0.28 && (w % 6) < 4.2;
              s.put(x, y, tube ? "#" : (w % 3) < 0.3 ? "-" : ".", tube ? AS.pick(P.lamp, 1) : AS.pick(P.plat, 0.42 * (0.4 + li)), tube ? 1 : 0.5 * fog + 0.1); continue;
            }
            // Rückwand mit Kacheln, farbigem Streifen und Stationsschild
            const band = h > -1.15 && h < -0.35, sg = (m - STA) % 24;
            if (band && sg > 7 && sg < 17) {
              s.put(x, y, "#", P.signBg, 0.95);
              continue;
            }
            const tl = ((Math.floor(w * 1.4) ^ Math.floor(h * 3)) & 1) ? "+" : "=", stripe = h > 0.0 && h < 0.3;
            s.put(x, y, stripe ? "#" : tl, AS.pick(th, stripe ? 0.62 : (0.45 + 0.35 * li)), 0.5 + 0.45 * fog); continue;
          }
          const floor = dy > 0 && z >= DOWN / dy - 1e-6, ceil = dy < 0 && z >= UP / -dy - 1e-6;
          if (floor) {
            const ax = Math.abs(wx);
            if (Math.abs(ax - 0.75) < 0.07 + z * 0.0022) { s.put(x, y, dx < 0 ? "/" : "\\", AS.pick(P.rail, 0.25 + 0.6 * lamp * li + 0.35 * li), 0.35 + 0.65 * fog); continue; }
            const sl = (w % 0.9) < 0.42 && ax < 1.25;
            const l = (sl ? 0.75 : 0.3) * (0.25 + 0.9 * li) * (0.55 + 0.6 * lamp) * (inSta ? 1.3 : 1);
            if (l > 0.06) s.put(x, y, sl ? "=" : AS.hash(x, Math.floor(w * 3), 4) < 0.5 ? "." : ":", AS.pick(P.floor, l), 0.25 + 0.7 * fog * (sl ? 1 : 0.7));
            continue;
          }
          const rib = (w % 4) < 0.32 + z * 0.01;
          if (ceil) {
            // Lampen an der Decke
            if (Math.abs(Math.abs(wx) - 1.5) < 0.3 && lampD < 1.5) { s.put(x, y, z < 40 ? "#" : "o", AS.pick(P.lamp, 0.7 + 0.3 * li), 0.7 + 0.3 * fog); continue; }
            const l = (rib ? 0.85 : 0.55) * (0.3 + li) * (0.45 + 0.95 * lamp);
            if (l > 0.05) s.put(x, y, rib ? "=" : l > 0.45 ? "-" : ".", AS.pick(rib ? P.ring : P.wall, l), 0.2 + 0.75 * fog);
            continue;
          }
          const cab = h > -0.35 && h < 0.35 && Math.abs(((h + 0.35) % 0.24) - 0.08) < 0.05 + z * 0.002;
          if (inSta && dx < 0) { const tl = ((Math.floor(w * 1.2) ^ Math.floor(h * 2.4)) & 1) ? "+" : "="; s.put(x, y, tl, AS.pick(th, 0.25 + 0.42 * li), 0.4 + 0.5 * fog); continue; }
          // Signale an der linken Wand
          const sgn = (w + 30) % 130;
          if (dx < 0 && sgn < 0.8 + z * 0.01 && h > -1.3 && h < -0.7) { s.put(x, y, "O", s.props.stops !== false && m > 200 && m < STA ? P.red : P.green, 1); continue; }
          const l = (rib ? 0.9 : 0.55) * (0.3 + li) * (0.45 + 0.95 * lamp);
          if (l > 0.045) s.put(x, y, rib ? "|" : cab ? "-" : l > 0.5 ? "=" : AS.hash(Math.floor(w * 2), Math.floor(h * 5), 3) < 0.5 ? ":" : "-", AS.pick(rib ? P.ring : cab ? P.cable : P.wall, cab && !rib ? l * 1.6 : l), 0.22 + 0.75 * fog);
        }
      }

      // Stationsnamen auf die Schilder schreiben, sobald die Buchstaben mindestens eine Zelle breit sind
      for (let n = cyc; n <= cyc + 1; n++) for (let q = 0; q < 5; q++) {
        const name = NAMES[n % NAMES.length], z0 = n * CYCLE + STA + q * 24 + 7 - pos, at = (z) => cx + (PW / z + P.curve * z) * f / s.cw;
        let last = -9;
        const L = name.length + 2, zm = z0 + 5;
        if (zm < 4 || at(Math.max(3, z0)) - at(z0 + 10) < name.length + 1) continue;
        // Reihenfolge umgekehrt: rechts am Bildrand ist das nahe Ende des Schilds
        for (let i = 0; i < name.length; i++) {
          const z = z0 + 10 * (1 - (i + 1.5) / L); if (z < 2.6) break;
          const x = Math.max(last + 1, Math.round(at(z))), y = Math.round(cy - 0.75 * f / z / s.ch - 0.5);
          if (x >= C - 1 || y < 0 || y >= dashY) continue;
          last = x; if (name[i] !== " ") s.put(x, y, name[i], P.sign, 1);
        }
      }

      // Wartende am Bahnsteig
      for (let n = cyc; n <= cyc + 1; n++) for (let k = 0; k < 16; k++) {
        const r1 = AS.hash(k, n, 1), r2 = AS.hash(k, n, 2), wz = n * CYCLE + STA + 6 + (15 - k) * 7 + r1 * 4, z = wz - pos;
        if (z < 2.2 || z > 130) continue;
        const X = W + 1.2 + r2 * 3, px = cx + (X + P.curve * z * z) * f / z / s.cw, ph = 1.62 * f / z / s.ch, foot = cy + 0.75 * f / z / s.ch;
        const hw = Math.max(0.5, 0.24 * f / z / s.cw), col = P.people[(k + n) % 4], bob = Math.sin(t * 1.3 + k) * 0.02 * ph;
        for (let y = 0; y < ph; y++) {
          const v = y / ph; // 0 = Kopf
          const wd = v < 0.16 ? hw * 0.5 : v < 0.55 ? hw : hw * 0.7;
          for (let xx = -Math.floor(wd); xx <= Math.floor(wd); xx++) if (foot - ph + y < dashY) s.put(px + xx, foot - ph + y + bob, v < 0.16 ? "@" : v < 0.55 ? "#" : "H", col, 1);
        }
      }

      // Führerstand
      for (let y = dashY; y < R; y++) for (let x = 0; x < C; x++) s.put(x, y, y === dashY ? "_" : "#", y === dashY ? P.dashE : P.dash, 1);
      const pil = Math.round(C * 0.035);
      for (let y = 0; y < dashY; y++) { const k = Math.round(pil + y * 0.12); for (let x = 0; x < k; x++) { s.put(x, y, x === k - 1 ? "/" : "#", x === k - 1 ? P.dashE : P.dash, 1); s.put(C - 1 - x, y, x === k - 1 ? "\\" : "#", x === k - 1 ? P.dashE : P.dash, 1); } }
      const kmh = String(Math.round(P.v * 3.6)).padStart(2, " ") + " km/h", nx = NAMES[(inC > STA + LEN ? cyc + 1 : cyc) % NAMES.length], yy = Math.min(R - 2, dashY + Math.max(2, Math.round((R - dashY) / 2)));
      s.text(Math.round(C * 0.5 - (kmh.length + nx.length + 7) / 2), yy, "[" + kmh + "]  > " + nx, P.led, 1);
      for (let k = 0; k < 5; k++) { s.put(C * 0.2 + k * 3, yy, "o", (k * 7 + ((t * 0.7) | 0)) % 5 < 2 ? P.green : P.dashE, 1); s.put(C * 0.8 - k * 3, yy, "o", k === 1 && P.v < 0.1 ? P.red : P.dashE, 1); }
    },
  });
})();
