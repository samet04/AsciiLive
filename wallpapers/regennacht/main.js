// Regennacht – ein Strommast mit Straßenlaterne, Kabel spannen sich übers Bild, es regnet.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  let S = null;

  function build(s) {
    const p = s.props, C = s.cols, R = s.rows;
    const rnd = AW.rng(77), noise = AW.noise(31);
    const W = C * s.cw, H = R * s.ch;
    const lamp = p.lampColor || "#ffc46b";
    const pal = {
      lamp: AW.gradient(["#2a1a08", AW.shade(lamp, -0.5), lamp, AW.shade(lamp, 0.6), "#fffaf0"], 24).map(s.color),
      rain: AW.gradient(["#0d1522", "#2b3d57", "#5d7594", "#9fb4cf"], 16).map(s.color),
      pole: AW.gradient(["#07080c", "#1b1f29", "#323848"], 8).map(s.color),
      cable: s.color("#2c3345"),
      cableLit: s.color("#8a7350"),
      bld: AW.gradient(["#0a0c12", "#1b2030", "#323a52"], 6).map(s.color),
      win: AW.gradient(["#3a2a12", "#a8782c", "#f2c46a"], 8).map(s.color),
      winCool: AW.gradient(["#12283a", "#3b7fa8", "#9fd6f2"], 8).map(s.color),
      street: AW.gradient(["#05060a", "#121722", "#222a3a"], 6).map(s.color),
      flash: s.color("#dfe8ff"),
    };

    const ground = Math.round(R * 0.8);
    const poleX = Math.round(C * 0.36);
    const poleTop = Math.round(R * 0.12);
    const armLen = Math.max(6, Math.round(C * 0.08));
    const lampY = Math.round(R * 0.3);
    const lampX = poleX + armLen;
    // Querträger oben am Mast, daran hängen die Kabel
    const crossY = poleTop + 2, crossW = Math.max(4, Math.round(C * 0.03));
    const anchors = [poleX - crossW, poleX, poleX + crossW];

    // Kabel als Kettenlinien: links vom Rand zum Mast, rechts vom Mast zum Rand
    const cables = [];
    for (const k of [0, 2]) {
      const ax = anchors[k], ay = crossY;
      cables.push({ x0: -2, y0: ay + 2 + k * 2, x1: ax, y1: ay, sag: R * (0.05 + k * 0.01) });
      cables.push({ x0: ax, y0: ay, x1: C + 2, y1: ay + 1 + k * 2, sag: R * (0.08 + k * 0.008) });
    }
    // eine Leitung schräg zu einem Haus rechts
    cables.push({ x0: poleX + crossW, y0: crossY, x1: Math.round(C * 0.82), y1: Math.round(R * 0.42), sag: R * 0.03 });

    const cableCells = [];
    for (const c of cables) {
      const n = Math.abs(c.x1 - c.x0) * 2 + 2;
      let px = null, py = null;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = AW.lerp(c.x0, c.x1, t);
        const y = AW.lerp(c.y0, c.y1, t) + c.sag * 4 * t * (1 - t);
        const xi = Math.round(x), yi = Math.round(y);
        if (xi === px && yi === py) continue;
        let ch = "-";
        if (px !== null) {
          const dy = yi - py;
          ch = dy > 0 ? "\\" : dy < 0 ? "/" : "-";
        }
        cableCells.push({ x: xi, y: yi, ch });
        px = xi; py = yi;
      }
    }
    // Tropfen, die an den Kabeln hängen
    const hanging = [];
    for (let k = 5; k < cableCells.length; k += 14 + ((rnd() * 20) | 0)) hanging.push({ i: k, grow: rnd(), rate: 0.15 + rnd() * 0.35 });

    // Häuser-Silhouetten mit Fenstern
    const bld = new Uint8Array(C * R), wins = [];
    let x = 0;
    while (x < C) {
      const w = 8 + ((rnd() * 18) | 0), h = Math.round(R * (0.18 + rnd() * 0.32));
      const top = ground - h;
      const inGap = x + w > poleX - 10 && x < poleX + 14; // um den Mast herum Lücke lassen
      if (!inGap) {
        for (let yy = top; yy < ground; yy++) for (let xx = x; xx < Math.min(C, x + w); xx++)
          bld[yy * C + xx] = yy === top ? 2 : (xx === x || xx === x + w - 1) ? 3 : 1;
        for (let yy = top + 2; yy < ground - 2; yy += 3) for (let xx = x + 2; xx < Math.min(C, x + w) - 2; xx += 4) {
          if (rnd() < 0.3) wins.push({ x: xx, y: yy, cool: rnd() < 0.3, ph: rnd() * 6.28, on: rnd() < 0.85 });
        }
      }
      x += w + ((rnd() * 4) | 0);
    }

    const N = C * R;
    const seed = new Uint16Array(N);
    for (let i = 0; i < N; i++) seed[i] = (rnd() * 65535) | 0;

    // Regentropfen
    const drops = [];
    const nDrops = Math.round(C * R * 0.035 * (+p.rain || 1));
    for (let k = 0; k < nDrops; k++) drops.push({ x: rnd() * C, y: rnd() * R, v: 25 + rnd() * 25, z: 0.3 + rnd() * 0.7 });

    const coneDrops = [];
    for (let k = 0; k < Math.round(R * 1.2 * (+p.rain || 1)); k++) coneDrops.push({ x: 0, y: rnd() * R, v: 30 + rnd() * 20, z: 0.6 + rnd() * 0.4, off: rnd() * 2 - 1 });
    S = { coneDrops, rnd, noise, pal, ground, poleX, poleTop, lampX, lampY, armLen, crossY, crossW, cableCells, hanging, bld, wins, seed, drops, splashes: [], falling: [], flash: 0, nextFlash: 8 + rnd() * 20 };
  }

  // Lichtkegel: wie hell ist (x, y) durch die Laterne?
  function light(x, y) {
    const dx = (x - S.lampX) * 0.5, dy = y - S.lampY;
    if (dy < -1) return Math.max(0, 0.5 - Math.hypot(dx, dy * 1.2) / 6); // kleiner Hof oberhalb
    const spread = 1.5 + dy * 0.55;                                     // Kegel wird nach unten breiter
    const across = Math.abs(dx) / spread;
    if (across > 1.2) return 0;
    const fall = 1 / (1 + dy * 0.04);
    return AW.clamp((1.2 - across) * fall, 0, 1);
  }

  AW.run({
    props: { fontSize: 13, rain: 1, wind: 0.3, lampColor: "#ffc46b", flicker: true, lightning: true, glow: 0.55 },
    init: build,
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S;
      s.clear();
      const wind = +p.wind || 0;

      // Blitz
      if (p.lightning !== false) {
        P.nextFlash -= dt;
        if (P.nextFlash <= 0) { P.flash = 1; P.nextFlash = 12 + P.rnd() * 30; }
      }
      P.flash = Math.max(0, P.flash - dt * 2.2);
      const fl = P.flash > 0.5 ? 1 : P.flash > 0.25 ? 0.2 : P.flash > 0.1 ? 0.6 : 0;

      // Laterne flackert manchmal
      let lampOn = 1;
      if (p.flicker !== false) {
        const fz = Math.sin(t * 0.37) + Math.sin(t * 1.13);
        if (fz > 1.75) lampOn = (Math.sin(t * 40) > 0) ? 0.35 : 1;
      }

      // Häuser
      for (let y = 0; y < P.ground; y++) for (let x = 0; x < C; x++) {
        const i = y * C + x;
        if (!P.bld[i]) continue;
        const h = P.seed[i];
        const b = P.bld[i];
        if (b === 2) s.put(x, y, "_", fl ? P.pal.flash : P.pal.bld[5], fl ? 0.6 : 0.9);
        else if (b === 3) s.put(x, y, "|", fl ? P.pal.flash : P.pal.bld[5], fl ? 0.5 : 0.7);
        else if ((h & 7) < 3 || fl) s.put(x, y, ".:;"[h % 3], fl ? P.pal.flash : P.pal.bld[3 + (h % 3)], fl ? 0.3 * fl : 0.55);
      }
      for (const w of P.wins) {
        if (!w.on) continue;
        const b = 0.6 + 0.4 * Math.sin(t * 0.2 + w.ph);
        const pal = w.cool ? P.pal.winCool : P.pal.win;
        s.put(w.x, w.y, "#", pal[Math.min(7, (b * 7.99) | 0)], 0.4 + 0.3 * b);
        s.put(w.x + 1, w.y, "#", pal[Math.min(7, (b * 6) | 0)], 0.35 + 0.3 * b);
      }

      // Straße mit nasser Spiegelung
      for (let y = P.ground; y < R; y++) for (let x = 0; x < C; x++) {
        const h = P.seed[y * C + x];
        const lit = light(x, P.ground - (y - P.ground) * 0.3) * lampOn;
        // Spiegelung der Laterne: senkrechter, zitternder Streifen
        const refl = Math.max(0, 1 - Math.abs(x - P.lampX + Math.sin(t * 3 + y) * 0.8) / (1.5 + (y - P.ground) * 0.25)) * lampOn;
        if (refl > 0.15 && ((h + Math.floor(t * 8)) & 3) !== 0) {
          s.put(x, y, refl > 0.6 ? "|" : "!", P.pal.lamp[Math.min(23, (8 + refl * 15) | 0)], 0.3 + refl * 0.6);
          continue;
        }
        if (y === P.ground) { s.put(x, y, "_", lit > 0.1 ? P.pal.lamp[6] : P.pal.street[4], 0.6 + lit * 0.4); continue; }
        if ((h & 3) === 0 || lit > 0.25) s.put(x, y, "-~=."[h & 3], lit > 0.15 ? P.pal.lamp[Math.min(23, (3 + lit * 10) | 0)] : P.pal.street[2 + (h & 3)], 0.25 + lit * 0.5);
      }

      // Mast, Querträger, Arm und Laterne
      for (let y = P.poleTop; y < P.ground; y++) {
        const lit = light(P.poleX, y) * lampOn;
        s.put(P.poleX, y, "|", lit > 0.2 ? P.pal.lamp[6] : P.pal.pole[6], 1);
        s.put(P.poleX + 1, y, "|", P.pal.pole[3], 0.9);
        if ((y - P.poleTop) % 9 === 5) s.put(P.poleX - 1, y, "=", P.pal.pole[5], 0.8); // Steigeisen
      }
      for (let x = P.poleX - P.crossW - 1; x <= P.poleX + P.crossW + 2; x++) s.put(x, P.crossY, "=", P.pal.pole[7], 1);
      for (const ax of [P.poleX - P.crossW, P.poleX + P.crossW]) s.put(ax, P.crossY - 1, "o", P.pal.pole[7], 1); // Isolatoren
      for (let k = 1; k <= P.armLen; k++) {
        const y = P.lampY - 2 - Math.round(Math.sin((k / P.armLen) * Math.PI * 0.5) * 1.5);
        s.put(P.poleX + 1 + k, y, k === P.armLen ? "\\" : "_", P.pal.pole[7], 1);
      }
      const on = lampOn > 0.5;
      s.text(P.lampX - 3, P.lampY - 2, "_____", P.pal.pole[7], 1);
      s.text(P.lampX - 4, P.lampY - 1, "/=====\\", on ? P.pal.lamp[9] : P.pal.pole[7], 1);
      s.text(P.lampX - 3, P.lampY, "\\@@@/", P.pal.lamp[on ? 23 : 8], 1);
      // Lichthof
      for (let dy = -3; dy <= 3; dy++) for (let dx = -7; dx <= 7; dx++) {
        const d = Math.hypot(dx * 0.5, dy);
        if (d < 1.2 || d > 3.5) continue;
        const x = P.lampX + dx, y = P.lampY + dy;
        if (s.get(x, y) !== 32) continue;
        if ((P.seed[(y * C + x) % P.seed.length] & 1) === 0) s.put(x, y, ".", P.pal.lamp[14], (3.5 - d) / 3.5 * 0.6 * lampOn);
      }

      // Kabel + hängende Tropfen
      for (const c of P.cableCells) {
        const lit = light(c.x, c.y) * lampOn;
        s.put(c.x, c.y, c.ch, lit > 0.2 ? P.pal.cableLit : fl ? P.pal.flash : P.pal.cable, fl ? 1 : 0.85);
      }
      for (const hd of P.hanging) {
        hd.grow += dt * hd.rate;
        const c = P.cableCells[hd.i];
        if (!c) continue;
        if (hd.grow >= 1) {
          hd.grow = 0;
          P.falling.push({ x: c.x, y: c.y + 1, v: 2 });
        }
        if (hd.grow > 0.4) s.put(c.x, c.y + 1, hd.grow > 0.8 ? "o" : ".", P.pal.rain[12], 0.5 + hd.grow * 0.4);
      }

      // Lichtkegel: feiner Dunst im Licht
      for (let y = P.lampY + 1; y < P.ground; y++) {
        const half = Math.ceil((1.5 + (y - P.lampY) * 0.55) * 2.4);
        for (let x = P.lampX - half; x <= P.lampX + half; x++) {
          if (x < 0 || x >= C) continue;
          const lit = light(x, y) * lampOn;
          if (lit < 0.05 || s.get(x, y) !== 32) continue;
          const h = P.seed[y * C + x];
          const shimmer = 0.6 + 0.4 * Math.sin(t * 2 + h);
          if ((h & 1) === 0) s.put(x, y, (h & 4) ? "." : (h & 8) ? "`" : ":", P.pal.lamp[Math.min(23, (5 + lit * 12) | 0)], AW.clamp(lit * 0.6 * shimmer, 0, 0.6));
        }
      }

      // Regen
      const slant = wind * 0.6;
      const rch = wind > 0.35 ? "/" : wind < -0.35 ? "\\" : "|";
      for (const d of P.drops) {
        d.y += d.v * d.z * dt;
        d.x += wind * 8 * d.z * dt;
        if (d.y >= P.ground + (1 - d.z) * (R - P.ground) * 0.9 + 1) {
          if (P.rnd() < 0.35) P.splashes.push({ x: d.x, y: Math.min(R - 1, d.y), life: 0.25 });
          d.y = -P.rnd() * 5; d.x = P.rnd() * (C + 20) - 10;
          continue;
        }
        if (d.x < 0) d.x += C; else if (d.x >= C) d.x -= C;
        const lit = light(d.x, d.y) * lampOn;
        const len = lit > 0.15 ? 3 : d.z > 0.75 ? 2 : 1;
        for (let k = 0; k < len; k++) {
          const yy = d.y - k, xx = d.x - k * slant;
          const ci = lit > 0.1 ? P.pal.lamp[Math.min(23, (6 + lit * 17) | 0)] : fl ? P.pal.flash : P.pal.rain[Math.min(15, (3 + d.z * 10) | 0)];
          s.put(xx, yy, k === 0 && d.z < 0.5 ? (rch === "|" ? "'" : ",") : rch, ci, (0.3 + d.z * 0.55 + lit * 0.6) * (k ? 0.65 : 1));
        }
      }
      // dichterer Regen im Lichtkegel (dort sieht man ihn ja)
      for (const d of P.coneDrops) {
        d.y += d.v * dt;
        if (d.y >= P.ground) { d.y = P.lampY + P.rnd() * 3; d.off = P.rnd() * 2 - 1; if (P.rnd() < 0.4) P.splashes.push({ x: d.x, y: P.ground, life: 0.25 }); }
        const spread = (1.5 + (d.y - P.lampY) * 0.55) * 2;
        d.x = P.lampX + d.off * spread + wind * (d.y - P.lampY) * 0.3;
        const lit = light(d.x, d.y) * lampOn;
        if (lit < 0.05) continue;
        for (let k = 0; k < 3; k++) s.put(d.x - k * slant, d.y - k, rch, P.pal.lamp[Math.min(23, (8 + lit * 15) | 0)], (0.35 + lit * 0.65) * (1 - k * 0.3));
      }

      // Tropfen von den Kabeln
      const fk = [];
      for (const f of P.falling) {
        f.v += 60 * dt; f.y += f.v * dt;
        if (f.y >= P.ground) { P.splashes.push({ x: f.x, y: P.ground, life: 0.3 }); continue; }
        s.put(f.x, f.y, "'", P.pal.rain[14], 0.9);
        fk.push(f);
      }
      P.falling = fk;
      // Spritzer
      const sk = [];
      for (const sp of P.splashes) {
        sp.life -= dt;
        if (sp.life <= 0) continue;
        const lit = light(sp.x, sp.y) * lampOn;
        const ci = lit > 0.1 ? P.pal.lamp[16] : P.pal.rain[12];
        if (sp.life > 0.15) s.put(sp.x, sp.y, "o", ci, 0.8);
        else { s.put(sp.x - 1, sp.y, "*", ci, 0.5); s.put(sp.x + 1, sp.y, ".", ci, 0.5); }
        sk.push(sp);
      }
      P.splashes = sk.length > 3000 ? sk.slice(-3000) : sk;

      // Laternenkopf zuletzt, damit Regen ihn nicht überdeckt
      s.text(P.lampX - 3, P.lampY - 2, "_____", P.pal.pole[7], 1);
      s.text(P.lampX - 4, P.lampY - 1, "/=====\\", on ? P.pal.lamp[9] : P.pal.pole[7], 1);
      s.text(P.lampX - 3, P.lampY, "\\@@@/", P.pal.lamp[on ? 23 : 8], 1);
    },
  });
})();
