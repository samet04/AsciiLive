/*
 * AsciiLive – Foto-Wallpaper: verwandelt ein Bild in animierte ASCII-Kunst.
 * Lizenz: CC BY-NC-SA 4.0
 *
 * Verwendung in main.js:
 *   AsciiPhoto({
 *     image: "photo.jpg",
 *     fit: "cover",                 // oder "contain" (z. B. für Hochformat)
 *     effects: [
 *       { type: "water",  rect: [0, 0.75, 1, 1] },        // [u0, v0, u1, v1] in Bildkoordinaten 0..1
 *       { type: "clouds", rect: [0, 0, 1, 0.5], minLum: 0.4 },
 *     ],
 *   });
 *
 * Effekte:
 *   water     Wellen: Spiegelungen schwingen seitlich, Glitzerpunkte
 *   clouds    Wolken ziehen: wandernde Helligkeit
 *   mist      Nebelschwaden ziehen über das Bild
 *   fall      Wasserfall: Helligkeit strömt nach unten
 *   foam      Gischt/Strudel: wirbelnde Helligkeit, Glitzern
 *   float     Schweben: Bildbereich wippt sanft auf und ab (z. B. Heißluftballone)
 *   rustle    Blätterrauschen: leises Flimmern
 *   lightplay Lichtspiel über das ganze Bild (Wolkenschatten)
 *
 * Optionale Filter pro Effekt: minLum, maxLum (Helligkeit 0..1), maxSat (Sättigung 0..1),
 * strength (Stärke, Standard 1).
 *
 * Eigene/importierte Fotos können die Effekte auch über Eigenschaften steuern:
 *   waterFrom (0..1, ab welcher Bildhöhe Wasser ist; 1 = aus), skyTo (0..1, bis wohin Himmel/Wolken; 0 = aus),
 *   mist (0..1), lightplay (true/false)
 */
(function () {
  "use strict";
  const AW = window.AsciiLive;

  const CHARSETS = {
    fein: " .'`^\",:;Il!i~+_-?][}{1)(|tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    klassisch: " .:-=+*#%@",
    bloecke: " ░▒▓█",
    binaer: " .01",
    punkte: " ·•●",
  };

  function hash(x, y, t) {
    let h = (x * 374761393 + y * 668265263 + t * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const smooth = (a, b, x) => { const t = AW.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  window.AsciiPhoto = async function (cfg) {
    const img = new Image();
    img.src = cfg.image || "photo.jpg";
    try { await img.decode(); } catch (e) { console.error("Bild konnte nicht geladen werden:", img.src, e); }

    let S = null;

    AW.run({
      colorMode: "rgb",
      props: Object.assign({
        fontSize: 10, glow: 0.3, charset: "fein", colorMode: "foto", tint: "#9fe8ff",
        brightness: 1.35, contrast: 1.1, edges: true, motion: 1, fit: cfg.fit || "cover",
        waterFrom: 1, skyTo: 0, mist: 0, lightplay: true,
      }, cfg.props || {}),

      init(s) {
        const p = s.props, C = s.cols, R = s.rows, N = C * R;
        // Bild in das Zeichenraster einpassen (cover = füllen, contain = ganz zeigen)
        const W = C * s.cw, H = R * s.ch;
        const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
        const scale = p.fit === "contain" ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
        const dw = iw * scale, dh = ih * scale, ox = (W - dw) / 2, oy = (H - dh) / 2;

        const cv = document.createElement("canvas");
        cv.width = C; cv.height = R;
        const c2 = cv.getContext("2d", { willReadFrequently: true });
        c2.fillStyle = "#000"; c2.fillRect(0, 0, C, R);
        c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = "high";
        // Erst in eine mittlere Größe, dann aufs Raster – schärfer als ein einziger großer Sprung
        const mid = document.createElement("canvas");
        mid.width = Math.max(1, Math.round(dw / s.cw * 4)); mid.height = Math.max(1, Math.round(dh / s.ch * 4));
        const m2 = mid.getContext("2d");
        m2.imageSmoothingQuality = "high";
        m2.drawImage(img, 0, 0, mid.width, mid.height);
        c2.drawImage(mid, ox / s.cw, oy / s.ch, dw / s.cw, dh / s.ch);
        const data = c2.getImageData(0, 0, C, R).data;

        const r = new Float32Array(N), g = new Float32Array(N), b = new Float32Array(N), L = new Float32Array(N), sat = new Float32Array(N);
        const u = new Float32Array(N), v = new Float32Array(N), inside = new Uint8Array(N);
        const con = +p.contrast || 1;
        const satBoost = p.saturation == null ? 1.35 : +p.saturation;
        // Tonwertausgleich: 1. und 99. Perzentil der Helligkeit auf 0..1 strecken
        const hist = new Uint32Array(256);
        let cnt = 0;
        for (let k = 0; k < N; k++) {
          const xx = k % C, yy = (k / C) | 0;
          const uu = ((xx + 0.5) * s.cw - ox) / dw, vv = ((yy + 0.5) * s.ch - oy) / dh;
          if (uu < 0 || uu > 1 || vv < 0 || vv > 1) continue;
          hist[Math.round(0.2126 * data[k * 4] + 0.7152 * data[k * 4 + 1] + 0.0722 * data[k * 4 + 2])]++; cnt++;
        }
        let lo = 0, hi = 255, acc = 0;
        for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= cnt * 0.01) { lo = k; break; } }
        acc = 0;
        for (let k = 255; k >= 0; k--) { acc += hist[k]; if (acc >= cnt * 0.01) { hi = k; break; } }
        if (p.autoLevels === false || hi - lo < 20) { lo = 0; hi = 255; }
        const span = (hi - lo) / 255, lo1 = lo / 255;
        for (let y = 0, i = 0; y < R; y++) for (let x = 0; x < C; x++, i++) {
          let rr = AW.clamp((data[i * 4] / 255 - lo1) / span, 0, 1);
          let gg = AW.clamp((data[i * 4 + 1] / 255 - lo1) / span, 0, 1);
          let bb = AW.clamp((data[i * 4 + 2] / 255 - lo1) / span, 0, 1);
          const l0 = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
          r[i] = AW.clamp(l0 + (rr - l0) * satBoost, 0, 1);
          g[i] = AW.clamp(l0 + (gg - l0) * satBoost, 0, 1);
          b[i] = AW.clamp(l0 + (bb - l0) * satBoost, 0, 1);
          const lum = l0;
          L[i] = AW.clamp((lum - 0.5) * con + 0.5, 0, 1);
          const mx = Math.max(r[i], g[i], b[i]), mn = Math.min(r[i], g[i], b[i]);
          sat[i] = mx > 0 ? (mx - mn) / mx : 0;
          u[i] = ((x + 0.5) * s.cw - ox) / dw; v[i] = ((y + 0.5) * s.ch - oy) / dh;
          inside[i] = u[i] >= 0 && u[i] <= 1 && v[i] >= 0 && v[i] <= 1 ? 1 : 0;
        }

        // Kanten (Sobel) – geben Bergkämmen, Dächern usw. klare Linien
        const edge = new Uint8Array(N); // 0 = keine, sonst Zeichencode
        if (p.edges !== false) {
          for (let y = 1; y < R - 1; y++) for (let x = 1; x < C - 1; x++) {
            const i = y * C + x;
            const gx = -L[i - C - 1] - 2 * L[i - 1] - L[i + C - 1] + L[i - C + 1] + 2 * L[i + 1] + L[i + C + 1];
            const gy = -L[i - C - 1] - 2 * L[i - C] - L[i - C + 1] + L[i + C - 1] + 2 * L[i + C] + L[i + C + 1];
            const mag = Math.hypot(gx, gy);
            if (mag > 1.25) {
              // Richtung der Kante = senkrecht zum Gradienten; Zellen sind ~2x höher als breit
              const a = Math.atan2(gy * 0.5, gx);
              const k = ((Math.round(a / (Math.PI / 4)) % 4) + 4) % 4;
              edge[i] = ["|", "/", "-", "\\"][k].charCodeAt(0);
            }
          }
        }

        // Effekte: Liste aus Konfiguration + Eigenschaften
        const effects = (cfg.effects || []).slice();
        if (+p.waterFrom < 1) effects.push({ type: "water", rect: [0, +p.waterFrom, 1, 1] });
        if (+p.skyTo > 0) effects.push({ type: "clouds", rect: [0, 0, 1, +p.skyTo], minLum: 0.35 });
        if (+p.mist > 0) effects.push({ type: "mist", rect: [0, 0, 1, 1], strength: +p.mist });
        const lightplay = p.lightplay !== false && !cfg.noLightplay;

        const TYPES = ["water", "clouds", "mist", "fall", "foam", "float", "rustle"];
        const masks = {}, strength = {};
        for (const t of TYPES) { masks[t] = new Float32Array(N); strength[t] = 0; }
        for (const e of effects) {
          const m = masks[e.type];
          if (!m) continue;
          const [u0, v0, u1, v1] = e.rect || [0, 0, 1, 1];
          const st = e.strength == null ? 1 : e.strength;
          const fe = e.feather == null ? 0.03 : e.feather;
          for (let i = 0; i < N; i++) {
            if (!inside[i] && e.type !== "mist") continue;
            if (e.minLum != null && L[i] < e.minLum) continue;
            if (e.maxLum != null && L[i] > e.maxLum) continue;
            if (e.maxSat != null && sat[i] > e.maxSat) continue;
            // weicher Rand
            const w = Math.min(smooth(u0 - fe, u0 + fe, u[i]), 1 - smooth(u1 - fe, u1 + fe, u[i]),
                               smooth(v0 - fe, v0 + fe, v[i]), 1 - smooth(v1 - fe, v1 + fe, v[i]));
            if (w > 0) m[i] = Math.max(m[i], w * st);
          }
        }
        let charset = CHARSETS[p.charset] || CHARSETS.fein;
        const chars = Array.from(charset).map((c) => c.codePointAt(0));
        const tint = AW.hexToRgb(p.tint || "#9fe8ff").map((x) => x / 255);
        S = { r, g, b, L, edge, masks, lightplay, chars, tint, noise: AW.noise(4242), inside };
      },

      frame(s, t) {
        const p = s.props, C = s.cols, R = s.rows, N = C * R, P = S;
        const mot = +p.motion || 0;
        const bright = +p.brightness || 1.35;
        const chars = P.chars, nc = chars.length - 1;
        const mono = p.colorMode === "einfarbig";
        const n = P.noise;
        const M = P.masks;
        const t6 = Math.floor(t * 6), t2 = Math.floor(t * 2);
        const rgba = s.rgba;
        const floatAmp = Math.max(1, R * 0.012);

        for (let y = 0, i = 0; y < R; y++) {
          for (let x = 0; x < C; x++, i++) {
            let sx = x, sy = y, mul = 1, mistA = 0, sparkle = 0, flicker = 0;
            let displaced = false;

            const fl = M.float[i] * mot;
            if (fl > 0) { sy = y + Math.round(Math.sin(t * 0.55 + x * 0.025) * floatAmp * fl); displaced = true; }

            const wa = M.water[i] * mot;
            if (wa > 0) {
              const off = Math.sin(y * 0.9 + t * 1.7) * 1.3 + Math.sin(y * 0.41 - t * 1.1 + x * 0.02) * 0.9;
              sx = x + Math.round(off * wa);
              mul *= 1 + (n(x * 0.12 + t * 0.6, y * 0.7 - t * 0.3) - 0.5) * 0.5 * wa;
              displaced = true;
            }
            const cl = M.clouds[i] * mot;
            if (cl > 0) mul *= 1 + (n.fbm(x * 0.035 - t * 0.09, y * 0.09 + t * 0.01, 3) - 0.5) * 0.9 * cl;
            const fa = M.fall[i] * mot;
            if (fa > 0) { mul *= 1 + (n(x * 0.45, y * 0.22 - t * 5) - 0.45) * 0.9 * fa; flicker = fa; }
            const fo = M.foam[i] * mot;
            if (fo > 0) {
              mul *= 1 + (n.fbm(x * 0.09 + Math.sin(t * 0.7 + y * 0.1) * 0.8, y * 0.18 - t * 0.9, 3) - 0.5) * 0.9 * fo;
              flicker = Math.max(flicker, fo * 0.6);
            }
            const ru = M.rustle[i] * mot;
            if (ru > 0) { mul *= 1 + (n(x * 0.25 + t * 0.8, y * 0.3 + t * 0.3) - 0.5) * 0.35 * ru; flicker = Math.max(flicker, ru * 0.15); }
            if (P.lightplay && mot > 0) mul *= 1 + (n.fbm(x * 0.012 - t * 0.035, y * 0.03 + 7, 3) - 0.5) * 0.3 * mot;

            const mi = M.mist[i] * mot;
            if (mi > 0) {
              const m = n.fbm(x * 0.022 - t * 0.11, y * 0.06 + t * 0.015, 4);
              mistA = smooth(0.42, 0.78, m) * 0.85 * mi;
            }

            if (sx < 0) sx = 0; else if (sx >= C) sx = C - 1;
            if (sy < 0) sy = 0; else if (sy >= R) sy = R - 1;
            const j = sy * C + sx;

            let lum = P.L[j] * mul;
            let cr = P.r[j] * mul, cg = P.g[j] * mul, cb = P.b[j] * mul;
            if (mistA > 0) {
              lum = lum + (0.8 - lum) * mistA;
              cr += (0.86 - cr) * mistA; cg += (0.9 - cg) * mistA; cb += (0.94 - cb) * mistA;
            }
            if ((wa > 0.3 || fo > 0.3) && P.L[j] > 0.45 && hash(x, y, t6) < 0.035 * Math.max(wa, fo)) sparkle = 1;
            lum = AW.clamp(lum, 0, 1);

            // Gamma: dunkle Bildteile (Wald, Fels) sollen noch Zeichen bekommen
            const lc = Math.pow(lum, 0.5);
            let code;
            if (sparkle) { code = 42; lum = 1; cr = cg = cb = 1; }
            else if (!displaced && mistA < 0.2 && P.edge[j] && mul > 0.85) code = P.edge[j];
            else {
              let k = Math.round(lc * nc);
              // leises "Atmen" der Zeichen, damit das Bild lebendig wirkt
              const jit = hash(x, y, t2 + (flicker > 0 ? t6 * 7 : 0));
              if (jit < 0.02 + flicker * 0.5) k += jit < 0.01 + flicker * 0.25 ? 1 : -1;
              code = chars[AW.clamp(k, 0, nc)];
            }

            if (lum < 0.02 || code === 32) { s.chars[i] = 32; s.alpha[i] = 0; continue; }
            s.chars[i] = code;
            s.alpha[i] = 0.7 + 0.3 * lc;
            const o = i * 4;
            if (mono) {
              const l2 = Math.min(1, (0.3 + 0.7 * lc) * bright * 0.8);
              rgba[o] = P.tint[0] * l2 * 255; rgba[o + 1] = P.tint[1] * l2 * 255; rgba[o + 2] = P.tint[2] * l2 * 255;
            } else {
              // sanfte Kurve: dunkle Töne anheben, Helligkeitsunterschiede aber erhalten
              // gemeinsam skalieren statt pro Kanal abschneiden – sonst werden helle Farben weiß
              const pr = Math.pow(Math.max(0, cr), 0.55), pg = Math.pow(Math.max(0, cg), 0.55), pb = Math.pow(Math.max(0, cb), 0.55);
              const k3 = Math.min(bright, 1 / Math.max(pr, pg, pb, 0.004)) * 255;
              rgba[o] = pr * k3; rgba[o + 1] = pg * k3; rgba[o + 2] = pb * k3;
            }
            rgba[o + 3] = 255;
          }
        }
      },
    });
  };
})();
