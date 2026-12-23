// Mein Desktop – frei anordenbare Kacheln (Uhr, Datum, Kalender, Wetter …) auf einem ASCII-Hintergrund.
// Das Layout kommt als JSON in der Eigenschaft "layout" und wird im Editor der Galerie gestaltet.
// Im Editor (?edit=1) nimmt die Seite Layout-Änderungen live entgegen und meldet die Umrisse der Kacheln zurück.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene, T = window.AsciiTiles;
  const EDIT = new URLSearchParams(location.search).get("edit") === "1";
  let layout = null, S = null, sys = null, media = null, pomo = null, lastBoxes = "";

  function parseLayout(v) {
    if (v && typeof v === "object") return v;
    try { const o = JSON.parse(v); if (o && Array.isArray(o.tiles)) return o; } catch (e) { /* leer oder kaputt */ }
    return T.defaultLayout();
  }

  // Systemdaten (CPU, RAM, Festplatte, Akku) kommen von der App, sobald eine Systemmonitor-Kachel existiert
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (e) => {
      const d = e.data;
      if (!d) return;
      if (d.type === "system") sys = Object.assign({ at: Date.now() }, d);
      // laufende Musik (Windows-Mediensteuerung); das Albumbild kommt nur bei einem neuen Titel mit
      else if (d.type === "media") {
        const art = "art" in d ? (d.art ? Uint8Array.from(atob(d.art), (c) => c.charCodeAt(0)) : null) : media && media.art;
        media = d.title ? Object.assign({ at: Date.now() }, d, { art: art && art.length === 1728 ? art : null }) : null;
      } else if (d.type === "pomodoro") pomo = { running: !!d.running, elapsed: +d.elapsed || 0, at: Date.now() };
    });
  }
  // Editor: Layout live übernehmen
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.asciilive !== "layout") return;
    layout = parseLayout(d.layout);
    if (S) S.bgKey = "";
  });

  // Rahmenzeichen: oben links, oben, oben rechts, Seite, unten links, unten rechts
  const FRAMES = {
    line: ["\u250C", "\u2500", "\u2510", "\u2502", "\u2514", "\u2518"],
    round: ["\u256D", "\u2500", "\u256E", "\u2502", "\u2570", "\u256F"],
    double: ["\u2554", "\u2550", "\u2557", "\u2551", "\u255A", "\u255D"],
    ascii: ["+", "-", "+", "|", "+", "+"],
  };
  // dieselben Rahmenstile in reinem ASCII
  const FRAMES_ASCII = {
    line: ["+", "-", "+", "|", "+", "+"],
    round: [".", "-", ".", "|", "'", "'"],
    double: ["#", "=", "#", "H", "#", "#"],
    ascii: ["+", "-", "+", "|", "+", "+"],
  };
  const MATRIX_UNI = "01\uFF71\uFF72\uFF73\uFF74\uFF75\uFF76\uFF77\uFF78\uFF79\uFF7A";
  const MATRIX_ASCII = "01<>{}[]/\\|=+*:";

  AW.run({
    props: { fontSize: 12, glow: 0.35, layout: "" },
    init(s) {
      if (!layout) layout = parseLayout(s.props.layout);
      S = { cols: new Map(), pals: new Map(), stars: AS.makeStars(s, AW.rng(4), 0.012), n: AW.noise(9), drops: [], rnd: AW.rng(2), bgKey: "" };
      if (EDIT && window.parent !== window) window.parent.postMessage({ asciilive: "schema", schema: T.schema() }, "*");
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows;
      const col = (hex) => { let c = S.cols.get(hex); if (c == null) { c = s.color(hex); S.cols.set(hex, c); } return c; };
      const pal = (cols, n) => { const k = cols.join() + n; let p = S.pals.get(k); if (!p) { p = AS.pal(s, cols, n || 16); S.pals.set(k, p); } return p; };

      s.clear();
      const uni = (layout.bg && layout.bg.charset) === "unicode";
      T.setCharset(uni ? "unicode" : "ascii");
      drawBackground(s, t, dt, layout.bg || {}, pal, col);

      const now = new Date();
      const unit = Math.min(C * s.cw, R * s.ch);
      const boxes = [];
      for (const tile of layout.tiles) {
        const type = T.TYPES[tile.type];
        if (!type) continue;
        const tl = Object.assign({}, type.defaults, tile);
        tl.size = +tl.size || 1;
        const main = tl.color || "#e8e8ec", acc = tl.accent || "#e9be43";
        const mainPal = pal([AW.shade(main, -0.35), main, AW.shade(main, 0.3)], 12);
        const accPal = pal([AW.shade(acc, -0.3), acc, AW.shade(acc, 0.35)], 12);
        const ctx = {
          s, t, now, unit, media, pomo, preview: EDIT || s.preview,
          // Farben des Albumbilds grob gerastert, damit das Farbregister klein bleibt
          rgb: (r, g, b) => col("#" + [r, g, b].map((v) => (Math.min(255, (v >> 4) * 17)).toString(16).padStart(2, "0")).join("")),
          sys: sys && Date.now() - sys.at < 10000 ? sys : null,
          pal: (v) => AS.pick(mainPal, AW.clamp(v, 0, 1)), accPal: (v) => AS.pick(accPal, AW.clamp(v, 0, 1)),
          acc: col(acc), dim: col(AW.shade(main, -0.6)), sun: col("#ffd24a"), warn: col("#ff6a5a"),
          grad: (v) => AS.pick(pal([main, acc], 16), AW.clamp(v, 0, 1)),
        };
        // Zeichen sammeln, Umriss messen
        const ops = [];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
        const out = {
          put(x, y, ch, ci, a) { x = Math.round(x); y = Math.round(y); ops.push(x, y, ch, ci, a); grow(x, y); },
          text(x, y, str, ci, a) { x = Math.round(x); y = Math.round(y); let i = 0; for (const ch of String(str)) { if (ch !== " ") ops.push(x + i, y, ch, ci, a); grow(x + i, y); i++; } },
          bounds(ax, ay, bx, by) { grow(Math.round(ax), Math.round(ay)); grow(Math.round(bx), Math.round(by)); },
          box: () => ({ x0, y0, x1, y1 }),
        };
        try { type.render(tl, ctx, out); } catch (e) { console.error("Kachel " + tl.type, e); continue; }
        if (x1 < x0) continue;
        // zentriert an der Position der Kachel
        const ox = Math.round(tl.x * C - (x0 + x1) / 2), oy = Math.round(tl.y * R - (y0 + y1) / 2);
        const fr = tl.frame || "none";
        const pad = fr === "none" ? 0 : 1, padX = fr === "none" ? 0 : 2;
        const bx0 = ox + x0 - padX, by0 = oy + y0 - pad, bx1 = ox + x1 + padX, by1 = oy + y1 + pad;
        if (fr !== "none") {
          // Fläche hinter der Kachel freiräumen, damit sie gut lesbar ist
          for (let y = Math.max(0, by0); y <= Math.min(R - 1, by1); y++) for (let x = Math.max(0, bx0); x <= Math.min(C - 1, bx1); x++) { const i = y * C + x; s.chars[i] = 32; s.alpha[i] = 0; }
          const f = (uni ? FRAMES : FRAMES_ASCII)[fr];
          if (f) {
            const fc = col(AW.shade(main, -0.45));
            for (let x = bx0 + 1; x < bx1; x++) { s.put(x, by0, f[1], fc, 0.9); s.put(x, by1, f[1], fc, 0.9); }
            for (let y = by0 + 1; y < by1; y++) { s.put(bx0, y, f[3], fc, 0.9); s.put(bx1, y, f[3], fc, 0.9); }
            s.put(bx0, by0, f[0], fc, 0.9); s.put(bx1, by0, f[2], fc, 0.9); s.put(bx0, by1, f[4], fc, 0.9); s.put(bx1, by1, f[5], fc, 0.9);
          }
        }
        for (let i = 0; i < ops.length; i += 5) s.put(ox + ops[i], oy + ops[i + 1], ops[i + 2], ops[i + 3], ops[i + 4]);
        boxes.push({ id: tl.id, x0: bx0 / C, y0: by0 / R, x1: (bx1 + 1) / C, y1: (by1 + 1) / R });
      }
      if (EDIT && window.parent !== window) {
        const key = JSON.stringify(boxes);
        if (key !== lastBoxes) { lastBoxes = key; window.parent.postMessage({ asciilive: "boxes", boxes }, "*"); }
      }
    },
  });

  // ------------------------------------------------------------------ Hintergründe
  function drawBackground(s, t, dt, bg, pal, col) {
    const C = s.cols, R = s.rows;
    const style = bg.style || "sterne", c1 = bg.color1 || "#0a1428", c2 = bg.color2 || "#3a4a7a";
    const dim = bg.dim == null ? 0.6 : +bg.dim;
    if (style === "leer") return;
    const g = pal([AW.shade(c1, -0.2), c1, c2, AW.shade(c2, 0.4)], 24);
    if (style === "sterne") {
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const h = AS.hash(x, y, 7);
        if (h < 0.035) s.put(x, y, ".", AS.pick(g, 0.2 + 0.6 * y / R), dim * 0.6);
      }
      AS.drawStars(s, S.stars, t, col(AW.shade(c2, 0.5)), dim);
    } else if (style === "verlauf" || style === "wellen") {
      const f = AS.slowField(s, "bg" + style, t, 0.12, (a) => {
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          const v = style === "wellen"
            ? 0.5 + 0.25 * Math.sin(x * 0.06 + t * 0.4 + Math.sin(y * 0.09 + t * 0.2) * 2) + 0.25 * Math.sin(y * 0.11 - t * 0.3)
            : y / R * 0.8 + 0.2 * S.n.fbm(x * 0.03 + t * 0.02, y * 0.06, 3);
          a[y * C + x] = v;
        }
      });
      const chars = " .:-=+";
      for (let i = 0, N = C * R; i < N; i++) {
        const v = f[i];
        if (AS.hash(i, 1, 3) > 0.25 + v * 0.5) continue;
        s.chars[i] = chars.charCodeAt(Math.min(chars.length - 1, 1 + ((v * (chars.length - 1)) | 0)));
        s.fg[i] = AS.pick(g, v); s.alpha[i] = (0.25 + v * 0.5) * dim;
      }
    } else if (style === "punkte") {
      const sp = 4;
      for (let y = 1; y < R; y += 2) for (let x = 1; x < C; x += sp) {
        const p = 0.5 + 0.5 * Math.sin(t * 0.6 + x * 0.08 + y * 0.15);
        s.put(x, y, p > 0.8 ? "+" : ".", AS.pick(g, p), (0.3 + p * 0.5) * dim);
      }
    } else if (style === "regen") {
      const want = Math.round(C * R / 120);
      while (S.drops.length < want) S.drops.push({ x: S.rnd() * C, y: S.rnd() * R, v: 10 + S.rnd() * 14, l: 2 + (S.rnd() * 4) | 0 });
      for (const d of S.drops) {
        d.y += d.v * dt;
        if (d.y - d.l > R) { d.y = -S.rnd() * 5; d.x = S.rnd() * C; }
        for (let k = 0; k < d.l; k++) s.put(d.x, d.y - k, "|", AS.pick(g, 0.6 - k / d.l * 0.4), dim * (1 - k / d.l) * 0.8);
      }
    } else if (style === "matrix") {
      for (let x = 0; x < C; x += 2) {
        const sp = 6 + AS.hash(x, 0, 1) * 14, len = 6 + AS.hash(x, 1, 1) * 14;
        const head = ((t * sp + AS.hash(x, 2, 1) * 200) % (R + len));
        for (let k = 0; k < len; k++) {
          const y = Math.floor(head - k);
          if (y < 0 || y >= R) continue;
          const set = T.isUnicode() ? MATRIX_UNI : MATRIX_ASCII;
          const ch = set[(AS.hash(x, y, (t * 4) | 0) * set.length) | 0];
          s.put(x, y, ch, AS.pick(g, 1 - k / len), dim * (1 - k / len) * (k === 0 ? 1 : 0.7));
        }
      }
    }
  }
})();
