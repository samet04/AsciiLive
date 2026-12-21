// Katze auf der Fensterbank – schaut dem Mauszeiger nach, schlägt mit dem Schwanz und schläft ein, wenn nichts passiert.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Abstand Punkt–Strecke
  function seg(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
    const k = AW.clamp((wx * vx + wy * vy) / (vx * vx + vy * vy), 0, 1);
    return Math.hypot(wx - vx * k, wy - vy * k);
  }

  AW.run({
    props: { fontSize: 10, glow: 0.35, fur: "#d9a05b", eyes: "#9be15d" },
    init(s) {
      const fur = s.props.fur || "#d9a05b";
      S = {
        fur: AS.pal(s, ["#140c06", AW.shade(fur, -0.65), AW.shade(fur, -0.35), fur, AW.shade(fur, 0.35)], 24),
        stripe: s.color(AW.shade(fur, -0.55)),
        eye: AS.pal(s, [AW.shade(s.props.eyes || "#9be15d", -0.5), s.props.eyes || "#9be15d", "#f4ffd8"]),
        pupil: s.color("#050505"), nose: s.color("#e07a8a"), white: s.color("#f4f0e8"),
        wall: AS.pal(s, ["#07080c", "#0e1018", "#171a24"]),
        sill: AS.pal(s, ["#1a120c", "#4a3424", "#7a5a40"]),
        glass: AS.pal(s, ["#050a18", "#0c1a34", "#1a2c50"]),
        moon: AS.pal(s, ["#6a7080", "#e6e8f0", "#ffffff"]),
        star: s.color("#9aa8c8"), z: s.color("#c8d0e8"),
        stars: AS.makeStars(s, AW.rng(3), 0.01),
        look: [0, 0], idle: 0, sleep: 0, blink: 0, nextBlink: 2, tail: 0, lastPtr: [0, 0], ear: 0,
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S;
      const W = C * s.cw, H = R * s.ch;
      const ptr = AS.pointer(s, t, dt, (t) => [0.5 + 0.4 * Math.sin(t * 0.11), 0.35 + 0.25 * Math.sin(t * 0.17 + 1)]);
      // Aktivität: bewegt sich der Zeiger, wird die Katze wach
      const moved = Math.hypot(ptr.px - P.lastPtr[0], ptr.py - P.lastPtr[1]);
      P.lastPtr = [ptr.px, ptr.py];
      if (moved > 2 && (ptr.real || s.preview)) P.idle = 0; else P.idle += dt;
      if (!ptr.real && !s.preview) P.idle += dt * 0.4; // ohne Maus schläft sie schneller ein
      const wantSleep = P.idle > 14 ? 1 : 0;
      P.sleep += (wantSleep - P.sleep) * Math.min(1, dt * (wantSleep ? 0.6 : 4));
      if (s.mouse.clicks.length) { P.idle = 0; P.sleep = 0; P.ear = 1; }
      P.ear = Math.max(0, P.ear - dt * 2);

      // Raum: Wand, Fenster mit Nachthimmel und Mond – ändert sich nicht, wird nur einmal gezeichnet
      const fx0 = C * 0.12, fx1 = C * 0.88, fy0 = R * 0.06, fy1 = R * 0.7;
      const sillY = (fy1 + 1) | 0;
      if (!P.room || P.room.buf !== s.chars) {
      s.clear();
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const inWin = x > fx0 && x < fx1 && y > fy0 && y < fy1;
        if (inWin) {
          const frame = Math.abs(x - (fx0 + fx1) / 2) < 0.6 || Math.abs(y - (fy0 + fy1) / 2) < 0.5;
          if (frame) { s.put(x, y, "#", AS.pick(P.sill, 0.5), 1); continue; }
          if (AS.hash(x, y, 4) < 0.25) s.put(x, y, ".", AS.pick(P.glass, (y - fy0) / (fy1 - fy0)), 0.5);
        } else if (y < fy1 + 1 && AS.hash(x, y, 8) < 0.3) s.put(x, y, AS.hash(x, y, 9) < 0.5 ? ":" : ".", AS.pick(P.wall, AS.hash(x, y, 10)), 0.5);
        if ((Math.abs(x - fx0) < 0.6 || Math.abs(x - fx1) < 0.6) && y > fy0 && y < fy1) s.put(x, y, "#", AS.pick(P.sill, 0.6), 1);
        if (Math.abs(y - fy0) < 0.5 && x >= fx0 && x <= fx1) s.put(x, y, "=", AS.pick(P.sill, 0.6), 1);
      }
      AS.disc(s, W * 0.72, H * 0.2, Math.min(W, H) * 0.06, P.moon, { craters: true, halo: 0.6 });
      for (let y = sillY; y < R; y++) for (let x = 0; x < C; x++) s.put(x, y, y === sillY ? "=" : y === sillY + 1 ? "_" : AS.hash(x, y, 2) < 0.5 ? "-" : " ", AS.pick(P.sill, y === sillY ? 0.9 : 0.35), y === sillY ? 1 : 0.5);
      P.room = { buf: s.chars, chars: s.chars.slice(), fg: s.fg.slice(), alpha: s.alpha.slice() };
      }
      s.chars.set(P.room.chars); s.fg.set(P.room.fg); s.alpha.set(P.room.alpha);
      for (const st of P.stars) if (st.x > fx0 && st.x < fx1 && st.y > fy0 && st.y < fy1 && s.get(st.x, st.y) === 32) s.put(st.x, st.y, st.c, P.star, st.b * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph)));

      // Katze (Pixelkoordinaten), sitzt mittig auf der Fensterbank, Rücken zum Fenster
      const u = Math.min(W, H) * 0.0125; // Maßeinheit
      const cx = W * 0.5, base = sillY * s.ch;
      const breathe = 1 + Math.sin(t * (1.6 - P.sleep * 0.8)) * 0.012;
      const body = { x: cx, y: base - u * 13, rx: u * 13, ry: u * 14 * breathe };
      const headDrop = P.sleep * u * 6;
      const head = { x: cx + P.look[0] * u * 0.8, y: base - u * 31 + headDrop, r: u * 9.5 };
      // Blickrichtung sanft nachführen
      const lx = AW.clamp((ptr.px - head.x) / (W * 0.35), -1, 1), ly = AW.clamp((ptr.py - head.y) / (H * 0.35), -1, 1);
      P.look[0] += (lx - P.look[0]) * Math.min(1, dt * 6); P.look[1] += (ly - P.look[1]) * Math.min(1, dt * 6);
      // Blinzeln
      P.nextBlink -= dt;
      if (P.nextBlink <= 0) { P.blink = 1; P.nextBlink = 2.5 + Math.random() * 4; }
      P.blink = Math.max(0, P.blink - dt * 7);
      const lid = Math.max(P.sleep, P.blink > 0.5 ? 1 : 0);
      // Schwanz: schlägt schneller, wenn sich der Zeiger viel bewegt
      P.tail += dt * (1 + Math.min(4, moved * 0.3)) * (1 - P.sleep * 0.8);
      const tailPts = [];
      for (let k = 0; k <= 14; k++) {
        const q = k / 14;
        const sw = Math.sin(P.tail * 1.4 - q * 2.4) * q * u * 7;
        tailPts.push([cx + u * 12 + q * u * 14 + sw * 0.3, base - u * 2 - Math.sin(q * 2.6) * u * 12 + sw]);
      }
      let tbx0 = 1e9, tbx1 = -1e9, tby0 = 1e9, tby1 = -1e9;
      for (const [x, y] of tailPts) { tbx0 = Math.min(tbx0, x - u * 2); tbx1 = Math.max(tbx1, x + u * 2); tby0 = Math.min(tby0, y - u * 2); tby1 = Math.max(tby1, y + u * 2); }
      const earAng = P.ear * 0.25;
      const ears = [[-1, earAng], [1, -earAng]].map(([sx, ea]) => {
        const bx = head.x + sx * u * 6, by = head.y - u * 5;
        return [[bx - sx * u * 3, by], [bx + sx * u * 2.5, by + u * 1.5], [bx + sx * u * (2 + ea * 8), by - u * (9 - P.sleep * 2)]];
      });
      const inTri = (px, py, tr) => {
        const [a, b, c] = tr;
        const d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]);
        const d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1]);
        const d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1]);
        return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
      };
      const eyeOff = [P.look[0] * u * 1.6, P.look[1] * u * 1.2];
      const eyes = [-1, 1].map((sx) => ({ x: head.x + sx * u * 3.6, y: head.y + u * 0.2 }));
      const x0 = Math.floor((cx - u * 16) / s.cw), x1 = Math.ceil((cx + u * 30) / s.cw);
      const y0 = Math.floor((head.y - u * 14) / s.ch), y1 = Math.ceil(base / s.ch);
      for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) * s.cw, py = (y + 0.5) * s.ch;
        let inside = false, l = 0.5, ch = "#";
        // Körper
        const bd = Math.pow((px - body.x) / body.rx, 2) + Math.pow((py - body.y) / body.ry, 2);
        if (bd < 1 && py < base) { inside = true; l = 0.35 + (1 - bd) * 0.4 - (px - body.x) / body.rx * 0.15; }
        // Vorderpfoten
        for (const sx of [-1, 1]) if (seg(px, py, cx + sx * u * 4, base - u * 12, cx + sx * u * 4.5, base - u * 1.5) < u * 2.2) { inside = true; l = 0.6; }
        // Schwanz (nur in seinem Bereich prüfen)
        if (px > tbx0 && px < tbx1 && py > tby0 && py < tby1) for (let k = 0; k < tailPts.length - 1; k++) if (seg(px, py, tailPts[k][0], tailPts[k][1], tailPts[k + 1][0], tailPts[k + 1][1]) < u * (2 - k / 14)) { inside = true; l = 0.45 + (k % 3 === 0 ? -0.15 : 0); }
        // Kopf und Ohren
        const hd = Math.hypot(px - head.x, (py - head.y) * 1.1) / head.r;
        if (hd < 1) { inside = true; l = 0.45 + (1 - hd) * 0.45; }
        for (const tr of ears) if (inTri(px, py, tr)) { inside = true; l = 0.55; ch = "^"; }
        if (!inside) continue;
        // Streifen
        const stripe = Math.sin((px - cx) * 0.05 + (py - base) * 0.012) > 0.75 && hd > 0.55;
        const fc = l > 0.75 ? "@" : l > 0.6 ? "%" : l > 0.45 ? "#" : "*";
        s.put(x, y, ch === "^" ? "^" : fc, stripe ? P.stripe : AS.pick(P.fur, AW.clamp(l, 0, 1)), 1);
      }
      // Augen
      for (const e of eyes) {
        const ex = e.x / s.cw, ey = e.y / s.ch;
        if (lid > 0.6) { s.text(ex - 1, ey, "\\_/", P.pupil, 1); continue; }
        s.text(ex - 1, ey - 0.5, "(", AS.pick(P.eye, 0.2), 1); s.text(ex + 1, ey - 0.5, ")", AS.pick(P.eye, 0.2), 1);
        s.put(ex, ey, "O", AS.pick(P.eye, 0.8), 1);
        s.put((e.x + eyeOff[0]) / s.cw, (e.y + eyeOff[1]) / s.ch, "|", P.pupil, 1);
      }
      // Nase, Mund, Schnurrhaare
      const nx = head.x / s.cw, ny = (head.y + u * 3.6) / s.ch;
      s.put(nx, ny, "v", P.nose, 1);
      s.text(nx - 1, ny + 1, "w", P.white, 0.8);
      for (const sx of [-1, 1]) { s.text(nx + sx * 3 - (sx < 0 ? 2 : 0), ny, sx < 0 ? "==" : "==", P.white, 0.55); s.text(nx + sx * 3 - (sx < 0 ? 2 : 0), ny + 1, sx < 0 ? "--" : "--", P.white, 0.4); }
      // Schlaf-Zs
      if (P.sleep > 0.7) for (let k = 0; k < 3; k++) {
        const ph = (t * 0.4 + k / 3) % 1;
        s.put((head.x + u * 10 + ph * u * 10) / s.cw, (head.y - u * 8 - ph * u * 14) / s.ch, k % 2 ? "z" : "Z", P.z, (1 - ph) * P.sleep);
      }
    },
  });
})();
