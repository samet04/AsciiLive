/*
 * AsciiLive – Kacheln für das Wallpaper "Mein Desktop".
 *
 * Jede Kachel zeichnet relativ zu (0,0) in einen Sammler (out.put / out.text). main.js
 * misst danach den Umriss, zentriert die Kachel an ihrer Position und zeichnet den Rahmen.
 * "schema" beschreibt die Optionen jeder Kachel; daraus baut der Editor in der Galerie seine
 * Bedienelemente. Alles ist reines JSON (keine Funktionen), damit es per postMessage passt.
 *
 * Lizenz: CC BY-NC-SA 4.0
 */
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const L = (de, en, tr, es, fr) => ({ de, en, tr, es, fr });
  const LANGS = ["de", "en", "tr", "es", "fr"];
  const li = () => Math.max(0, LANGS.indexOf(AW.lang));
  const tr = (o) => (typeof o === "string" ? o : o[AW.lang] || o.en || o.de);

  // ------------------------------------------------------------------ Hilfen
  /** Richtung eines Strichs (in Zellen) → passendes Zeichen */
  function dirChar(dx, dy) {
    let a = Math.atan2(dy, dx);
    if (a < 0) a += Math.PI;
    const b = Math.round(a / (Math.PI / 4)) % 4;
    return ["-", "\\", "|", "/"][b];
  }
  const pad2 = (n) => String(n).padStart(2, "0");

  /**
   * Zeichensatz: "ascii" (Standard, nur druckbare ASCII-Zeichen) oder "unicode"
   * (Vollblöcke, Linien, Punkte, Gradzeichen). main.js setzt ihn pro Bild aus layout.bg.charset.
   */
  let UNI = false;
  const deg = () => (UNI ? "\u00B0" : "");

  /**
   * Text groß darstellen: mit einer echten Schrift auf ein Canvas zeichnen und pro Zelle
   * abtasten. Ergebnis wird zwischengespeichert, ändert sich also nur, wenn der Text sich ändert.
   */
  const bigCache = new Map();
  const sampler = document.createElement("canvas");
  const sctx = sampler.getContext("2d", { willReadFrequently: true });
  function bigText(s, str, heightCells, font) {
    const key = str + "|" + heightCells + "|" + font + "|" + s.cw + "x" + s.ch;
    let r = bigCache.get(key);
    if (r) return r;
    const px = Math.max(8, heightCells * s.ch);
    const css = (font === "serif" ? "500 " : font === "bold" ? "800 " : font === "mono" ? "600 " : "400 ") + px + "px " +
      (font === "serif" ? "Georgia, 'Times New Roman', serif" : font === "mono" ? "'Cascadia Mono', Consolas, 'DejaVu Sans Mono', monospace" : "'Segoe UI Variable Display', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif");
    sctx.font = css;
    const w = Math.ceil(sctx.measureText(str).width / s.cw) + 1;
    const h = Math.ceil(px * 1.15 / s.ch) + 1;
    sampler.width = Math.max(1, w * s.cw); sampler.height = Math.max(1, h * s.ch);
    sctx.font = css; sctx.fillStyle = "#fff"; sctx.textBaseline = "middle";
    sctx.fillText(str, 0, sampler.height / 2);
    const data = sctx.getImageData(0, 0, sampler.width, sampler.height).data;
    const cov = new Float32Array(w * h);
    const sx = Math.max(1, (s.cw / 3) | 0), sy = Math.max(1, (s.ch / 4) | 0); // Stichproben pro Zelle
    for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
      let sum = 0, n = 0;
      for (let y = cy * s.ch + (sy >> 1); y < (cy + 1) * s.ch; y += sy) for (let x = cx * s.cw + (sx >> 1); x < (cx + 1) * s.cw; x += sx) { sum += data[(y * sampler.width + x) * 4 + 3]; n++; }
      cov[cy * w + cx] = sum / (n * 255);
    }
    // leere Ränder abschneiden
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cov[y * w + x] > 0.06) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    r = { w, h, cov, x0: Math.max(0, x0), x1: Math.max(0, x1), y0: Math.max(0, y0), y1: Math.max(0, y1) };
    if (bigCache.size > 60) bigCache.delete(bigCache.keys().next().value);
    bigCache.set(key, r);
    return r;
  }
  /** großen Text in den Sammler schreiben; gibt Breite/Höhe in Zellen zurück */
  function drawBig(out, s, str, heightCells, font, pal, ox, oy) {
    const r = bigText(s, str, heightCells, font);
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
      const c = r.cov[y * r.w + x];
      if (c < 0.08) continue;
      // volle Blöcke, Helligkeit nach Abdeckung → weiche Kanten, gut lesbar auch bei kleiner Höhe
      const p = pal((y - r.y0) / Math.max(1, r.y1 - r.y0));
      if (UNI) out.put(ox + x - r.x0, oy + y - r.y0, "\u2588", p, Math.min(1, Math.pow(c, 0.8) * 1.15));
      // ASCII: gefüllte Zellen "#", Kanten "+" und "." – so bleibt die Form ruhig und lesbar
      else if (c >= 0.45) out.put(ox + x - r.x0, oy + y - r.y0, "#", p, Math.min(1, 0.6 + c * 0.45));
      else if (c >= 0.2) out.put(ox + x - r.x0, oy + y - r.y0, "+", p, 0.45 + c);
      else out.put(ox + x - r.x0, oy + y - r.y0, ".", p, 0.55);
    }
    return { w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1 };
  }

  // 5x7-Pixelschrift für "Blöcke"
  const PIX = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"], "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ":": ["0", "1", "1", "0", "1", "1", "0"], " ": ["00", "00", "00", "00", "00", "00", "00"],
  };
  // 7-Segment-Anzeige: welche Segmente (a b c d e f g) pro Ziffer
  const SEG = { "0": "abcdef", "1": "bc", "2": "abdeg", "3": "abcdg", "4": "bcfg", "5": "acdfg", "6": "acdefg", "7": "abc", "8": "abcdefg", "9": "abcdfg", " ": "" };

  function drawDigits(out, s, str, size, font, pal, colonOn) {
    if (font === "block") {
      const bw = Math.max(1, Math.round(size * 1.4)), bh = Math.max(1, Math.round(bw * s.cw / s.ch));
      let x = 0;
      for (const c of str) {
        const g = PIX[c] || PIX[" "];
        for (let r = 0; r < 7; r++) for (let k = 0; k < g[r].length; k++) {
          if (g[r][k] !== "1" || (c === ":" && !colonOn)) continue;
          for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) out.put(x + k * bw + xx, r * bh + yy, UNI ? "\u2588" : "#", pal((r * bh + yy) / (7 * bh)), 1);
        }
        x += (g[0].length + 1) * bw;
      }
      return;
    }
    if (font === "segment") {
      const w = Math.max(3, Math.round(4 * size)), h = Math.max(2, Math.round(2.2 * size)); // Breite / halbe Höhe in Zellen
      let x = 0;
      for (const c of str) {
        if (c === ":") { if (colonOn) { out.put(x, Math.round(h * 0.6), "o", pal(0.4), 1); out.put(x, Math.round(h * 1.5), "o", pal(0.7), 1); } x += 2; continue; }
        const on = SEG[c] || "";
        const hz = (y, k) => { if (on.includes(k)) for (let i = 1; i < w - 1; i++) out.put(x + i, y, "_", pal(y / (2 * h)), 1); };
        const vt = (xx, y0, k) => { if (on.includes(k)) for (let y = y0 + 1; y <= y0 + h; y++) out.put(x + xx, y, "|", pal(y / (2 * h)), 1); };
        hz(0, "a"); hz(h, "g"); hz(2 * h, "d");
        vt(0, 0, "f"); vt(w - 1, 0, "b"); vt(0, h, "e"); vt(w - 1, h, "c");
        x += w + 1;
      }
      return;
    }
    const s2 = colonOn ? str : str.replace(/:/g, " ");
    drawBig(out, s, s2, Math.max(6, Math.round(7 * size)), font, pal, 0, 0);
  }

  // ------------------------------------------------------------------ Texte
  const WX = {
    clear: L("Klar", "Clear", "Açık", "Despejado", "Dégagé"), partly: L("Teils bewölkt", "Partly cloudy", "Parçalı bulutlu", "Parcialmente nublado", "Partiellement nuageux"),
    overcast: L("Bedeckt", "Overcast", "Kapalı", "Cubierto", "Couvert"), fog: L("Nebel", "Fog", "Sis", "Niebla", "Brouillard"),
    drizzle: L("Niesel", "Drizzle", "Çisenti", "Llovizna", "Bruine"), rain: L("Regen", "Rain", "Yağmur", "Lluvia", "Pluie"),
    snow: L("Schnee", "Snow", "Kar", "Nieve", "Neige"), storm: L("Gewitter", "Thunderstorm", "Fırtına", "Tormenta", "Orage"),
    loading: L("Wetter wird geladen …", "Loading weather …", "Hava durumu yükleniyor …", "Cargando el tiempo …", "Chargement de la météo …"),
    failed: L("Wetter nicht verfügbar", "Weather unavailable", "Hava durumu alınamadı", "Tiempo no disponible", "Météo indisponible"),
  };
  const WORDS = {
    days: L("Tage", "days", "gün", "días", "jours"), day: L("Tag", "day", "gün", "día", "jour"), reached: L("Erreicht!", "Reached!", "Ulaşıldı!", "¡Llegó!", "Atteint !"),
    today: L("Heute", "Today", "Bugün", "Hoy", "Aujourd'hui"), week: L("Woche", "Week", "Hafta", "Semana", "Semaine"), month: L("Monat", "Month", "Ay", "Mes", "Mois"), year: L("Jahr", "Year", "Yıl", "Año", "Année"),
    cpu: L("CPU", "CPU", "CPU", "CPU", "CPU"), ram: L("RAM", "RAM", "RAM", "RAM", "RAM"), disk: L("Festplatte", "Disk", "Disk", "Disco", "Disque"), battery: L("Akku", "Battery", "Pil", "Batería", "Batterie"),
    charging: L("lädt", "charging", "şarj", "cargando", "en charge"), preview: L("Vorschau", "Preview", "Önizleme", "Vista previa", "Aperçu"),
    hint: L("Text im Editor eintragen", "Enter text in the editor", "Metni düzenleyicide gir", "Escribe el texto en el editor", "Saisir le texte dans l'éditeur"),
    countdownLabel: L("Neujahr", "New Year", "Yılbaşı", "Año Nuevo", "Nouvel An"),
  };
  function wxKind(code) {
    if (code === 0) return "clear";
    if (code <= 2) return "partly";
    if (code === 3) return "overcast";
    if (code === 45 || code === 48) return "fog";
    if (code >= 51 && code <= 57) return "drizzle";
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if (code >= 95) return "storm";
    return "overcast";
  }
  const ICON = {
    clear: ["   \\ | /   ", "  -- O --  ", "   / | \\   "],
    partly: ["  \\ /      ", " - O .--.  ", "  /.(    ).", "   (___.__)"],
    overcast: ["    .--.   ", " .-(    ). ", "(___.__)__)"],
    fog: [" _ - _ - _ ", "  _ - _ -  ", " _ - _ - _ "],
    drizzle: ["    .--.   ", "  .(    ). ", " (___.__)  ", "   ' ' '   "],
    rain: ["    .--.   ", "  .(    ). ", " (___.__)  ", "  ,',',',  "],
    snow: ["    .--.   ", "  .(    ). ", " (___.__)  ", "   * * *   "],
    storm: ["    .--.   ", "  .(    ). ", " (___.__)  ", "    /_/    "],
  };

  // ------------------------------------------------------------------ Wetter (Open-Meteo, ohne Konto)
  const weather = new Map(); // Ort → { data, err, at }
  function getWeather(place) {
    const key = (place || "").trim().toLowerCase();
    if (!key) return { err: true };
    let w = weather.get(key);
    const now = Date.now();
    if (w && (w.loading || now - w.at < 15 * 60000)) return w;
    if (!w) { w = { at: 0 }; weather.set(key, w); }
    w.loading = true;
    (async () => {
      try {
        const g = await (await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=" + AW.lang + "&name=" + encodeURIComponent(place))).json();
        const p = g.results && g.results[0];
        if (!p) throw new Error("Ort nicht gefunden");
        const f = await (await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + p.latitude + "&longitude=" + p.longitude +
          "&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=4&timezone=auto")).json();
        if (!f.current) throw new Error("keine Daten");
        w.data = { place: p.name, temp: f.current.temperature_2m, code: f.current.weather_code, wind: f.current.wind_speed_10m, daily: f.daily };
        w.err = false;
      } catch (e) { w.err = true; }
      w.at = Date.now(); w.loading = false;
    })();
    return w;
  }

  // ------------------------------------------------------------------ Kacheln
  const BAR = { blocks: ["\u2588", "\u2591"], ascii: ["#", "-"], dots: ["\u25CF", "\u00B7"] };
  const BAR_ASCII = { blocks: ["#", "."], ascii: ["#", "-"], dots: ["o", "."] };
  function bar(out, x, y, width, frac, style, pal, dim) {
    const set = UNI ? BAR : BAR_ASCII;
    const [on, off] = set[style] || set.blocks;
    const n = Math.round(AW.clamp(frac, 0, 1) * width);
    for (let i = 0; i < width; i++) out.put(x + i, y, i < n ? on : off, i < n ? pal(0.35 + 0.6 * i / width) : dim, i < n ? 1 : 0.7);
  }

  const TYPES = {
    clock: {
      name: L("Uhr", "Clock", "Saat", "Reloj", "Horloge"),
      defaults: { mode: "digital", font: "block", face: "classic", h24: true, seconds: false, blink: true, size: 1.4, color: "#e8e8ec", accent: "#e9be43" },
      render(tile, c, out) {
        const now = c.now;
        if (tile.mode === "analog") {
          const R = Math.max(4, c.unit * 0.12 * tile.size); // Radius in Pixeln
          const toCell = (px, py) => [px / c.s.cw, py / c.s.ch];
          const face = tile.face || "classic";
          // Ziffernblatt
          const steps = face === "minimal" ? 12 : 60;
          for (let k = 0; k < steps; k++) {
            const a = k / steps * Math.PI * 2 - Math.PI / 2;
            const big = face === "minimal" || k % 5 === 0;
            const rr = R * (big ? 0.92 : 0.95);
            const [x, y] = toCell(Math.cos(a) * rr, Math.sin(a) * rr);
            if (face === "numbers" && big) {
              const n = String(((k / 5) | 0) || 12);
              const [nx, ny] = toCell(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82);
              out.text(nx - (n.length - 1) / 2, ny, n, c.pal(0.8), 1);
            } else out.put(x, y, big ? (face === "minimal" ? "o" : "+") : ".", big ? c.pal(0.85) : c.dim, big ? 1 : 0.7);
          }
          if (face === "classic") for (const [k, n] of [[0, "12"], [15, "3"], [30, "6"], [45, "9"]]) {
            const a = k / 60 * Math.PI * 2 - Math.PI / 2;
            const [nx, ny] = toCell(Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76);
            out.text(nx - (n.length - 1) / 2, ny, n, c.pal(0.6), 0.9);
          }
          const hand = (frac, len, ch, col, alpha) => {
            const a = frac * Math.PI * 2 - Math.PI / 2;
            const ex = Math.cos(a) * R * len, ey = Math.sin(a) * R * len;
            const n = Math.ceil(Math.hypot(ex / c.s.cw, ey / c.s.ch) * 1.5);
            const d = dirChar(ex / c.s.cw, ey / c.s.ch);
            for (let i = 1; i <= n; i++) { const [x, y] = toCell(ex * i / n, ey * i / n); out.put(x, y, ch || d, col, alpha); }
          };
          const sec = now.getSeconds() + now.getMilliseconds() / 1000, min = now.getMinutes() + sec / 60, hr = (now.getHours() % 12) + min / 60;
          hand(hr / 12, 0.5, null, c.pal(1), 1);
          hand(min / 60, 0.78, null, c.pal(0.85), 1);
          if (tile.seconds) hand(sec / 60, 0.86, ".", c.acc, 1);
          out.put(0, 0, "o", c.acc, 1);
          // Umriss vollständig angeben (auch wenn oben/unten nur Punkte stehen)
          const [rx, ry] = toCell(R, R);
          out.bounds(-rx, -ry, rx, ry);
          return;
        }
        let h = now.getHours();
        const pm = h >= 12;
        if (!tile.h24) h = h % 12 || 12;
        let str = (tile.h24 ? pad2(h) : String(h)) + ":" + pad2(now.getMinutes());
        if (tile.seconds) str += ":" + pad2(now.getSeconds());
        const colonOn = !tile.blink || now.getMilliseconds() < 500;
        drawDigits(out, c.s, str, tile.size, tile.font || "block", c.pal, colonOn);
        if (!tile.h24) { const b = out.box(); out.text(b.x1 + 2, b.y1, pm ? "PM" : "AM", c.acc, 1); }
      },
    },

    date: {
      name: L("Datum", "Date", "Tarih", "Fecha", "Date"),
      defaults: { format: "long", style: "spaced", size: 1, color: "#c8c8d0" },
      render(tile, c, out) {
        const opt = {
          long: { weekday: "long", day: "numeric", month: "long", year: "numeric" }, weekdayDate: { weekday: "long", day: "numeric", month: "long" },
          short: { day: "2-digit", month: "2-digit", year: "numeric" }, weekday: { weekday: "long" }, month: { month: "long", year: "numeric" },
        }[tile.format] || { weekday: "long", day: "numeric", month: "long", year: "numeric" };
        let str;
        try { str = c.now.toLocaleDateString(AW.lang, opt); } catch (e) { str = c.now.toDateString(); }
        textBlock(tile, c, out, str);
      },
    },

    text: {
      name: L("Text", "Text", "Metin", "Texto", "Texte"),
      defaults: { text: "", style: "normal", align: "center", size: 1, color: "#e8e8ec" },
      render(tile, c, out) { textBlock(tile, c, out, tile.text || tr(WORDS.hint)); },
    },

    calendar: {
      name: L("Kalender", "Calendar", "Takvim", "Calendario", "Calendrier"),
      defaults: { weekStart: "mo", size: 1, color: "#c8c8d0", accent: "#e9be43" },
      render(tile, c, out) {
        const now = c.now, y = now.getFullYear(), m = now.getMonth();
        const cw = tile.size >= 1.5 ? 4 : 3, gap = tile.size >= 2 ? 2 : 1;
        let title;
        try { title = now.toLocaleDateString(AW.lang, { month: "long", year: "numeric" }); } catch (e) { title = (m + 1) + " / " + y; }
        title = title.charAt(0).toUpperCase() + title.slice(1);
        const width = cw * 7 - 1;
        out.text(Math.floor((width - title.length) / 2), 0, title, c.pal(1), 1);
        const start = tile.weekStart === "su" ? 0 : 1;
        for (let d = 0; d < 7; d++) {
          const wd = (d + start) % 7;
          let n;
          try { n = new Date(2023, 0, 1 + wd).toLocaleDateString(AW.lang, { weekday: "short" }).replace(".", "").slice(0, 2); } catch (e) { n = "MoTuWeThFrSaSu".substr(((wd + 6) % 7) * 2, 2); }
          out.text(d * cw + (cw - 1 - n.length), 2, n, wd === 0 || wd === 6 ? c.dim : c.pal(0.55), 1);
        }
        const first = (new Date(y, m, 1).getDay() - start + 7) % 7;
        const days = new Date(y, m + 1, 0).getDate();
        for (let d = 1; d <= days; d++) {
          const i = first + d - 1, col = i % 7, row = (i / 7) | 0;
          const wd = (col + start) % 7;
          const today = d === now.getDate();
          const s = String(d);
          const x = col * cw + (cw - 1 - s.length), yy = 3 + gap + row * gap;
          if (today) { out.put(x - 1, yy, "[", c.acc, 1); out.put(x + s.length, yy, "]", c.acc, 1); }
          out.text(x, yy, s, today ? c.acc : wd === 0 || wd === 6 ? c.dim : c.pal(0.85), 1);
        }
      },
    },

    weather: {
      name: L("Wetter", "Weather", "Hava durumu", "Tiempo", "Météo"),
      defaults: { place: "Berlin", unit: "c", forecast: true, icon: true, size: 1, color: "#e8e8ec", accent: "#7ec8ff" },
      render(tile, c, out) {
        const w = getWeather(tile.place);
        if (!w.data) { out.text(0, 0, tr(w.err ? WX.failed : WX.loading), c.dim, 1); if (tile.place) out.text(0, 1, tile.place, c.dim, 0.7); return; }
        const d = w.data, kind = wxKind(d.code);
        const conv = (v) => (tile.unit === "f" ? v * 9 / 5 + 32 : v);
        const unit = deg() + (tile.unit === "f" ? "F" : "C");
        let x = 0;
        if (tile.icon !== false) {
          const ic = ICON[kind];
          ic.forEach((line, k) => out.text(0, k, line, kind === "clear" || kind === "partly" ? c.sun : c.acc, 1));
          x = 13;
        }
        const temp = Math.round(conv(d.temp)) + unit;
        let h = 1;
        if (tile.size >= 1.4) { const b = drawBig(out, c.s, temp, Math.max(5, Math.round(4 * tile.size)), "modern", c.pal, x, 0); h = b.h; }
        else out.text(x, 0, temp, c.pal(1), 1);
        out.text(x, h + 0, tr(WX[kind]), c.pal(0.7), 1);
        out.text(x, h + 1, d.place, c.dim, 1);
        if (tile.forecast && d.daily) {
          const y0 = Math.max(h + 3, 5);
          for (let k = 1; k <= 3 && k < d.daily.time.length; k++) {
            let wd;
            try { wd = new Date(d.daily.time[k] + "T12:00").toLocaleDateString(AW.lang, { weekday: "short" }).replace(".", ""); } catch (e) { wd = d.daily.time[k].slice(5); }
            const col = (k - 1) * 12;
            out.text(col, y0, wd, c.pal(0.6), 1);
            out.text(col, y0 + 1, Math.round(conv(d.daily.temperature_2m_max[k])) + deg() + "/" + Math.round(conv(d.daily.temperature_2m_min[k])) + deg(), c.pal(0.85), 1);
          }
        }
      },
    },

    countdown: {
      name: L("Countdown", "Countdown", "Geri sayım", "Cuenta atrás", "Compte à rebours"),
      defaults: { target: "", label: "", style: "days", size: 1.2, color: "#e8e8ec", accent: "#e9be43" },
      render(tile, c, out) {
        let target = Date.parse((tile.target || "").trim().replace(" ", "T"));
        if (isNaN(target)) target = new Date(c.now.getFullYear() + 1, 0, 1).getTime();
        const label = tile.label || (tile.target ? "" : tr(WORDS.countdownLabel));
        const ms = target - c.now.getTime();
        let y = 0;
        if (label) { out.text(0, 0, label.toUpperCase().split("").join(" "), c.pal(0.6), 1); y = 2; }
        if (ms <= 0) { out.text(0, y, tr(WORDS.reached), c.acc, 1); return; }
        const s = Math.floor(ms / 1000), d = Math.floor(s / 86400);
        if (tile.style === "detail") {
          const str = d + ":" + pad2(Math.floor(s / 3600) % 24) + ":" + pad2(Math.floor(s / 60) % 60) + ":" + pad2(s % 60);
          const b = drawBig(out, c.s, str, Math.max(6, Math.round(6 * tile.size)), "modern", c.pal, 0, y);
          out.text(0, y + b.h + 1, "d : h : m : s", c.dim, 1);
        } else {
          const b = drawBig(out, c.s, String(d), Math.max(6, Math.round(7 * tile.size)), "modern", c.pal, 0, y);
          out.text(b.w + 2, y + b.h - 1, tr(d === 1 ? WORDS.day : WORDS.days), c.acc, 1);
        }
      },
    },

    progress: {
      name: L("Fortschritt", "Progress", "İlerleme", "Progreso", "Progression"),
      defaults: { day: true, week: false, month: true, year: true, bar: "blocks", size: 1, color: "#e8e8ec", accent: "#e9be43" },
      render(tile, c, out) {
        const now = c.now, y = now.getFullYear();
        const span = (a, b) => (now - a) / (b - a);
        const dayStart = new Date(y, now.getMonth(), now.getDate());
        const wd = (now.getDay() + 6) % 7, weekStart = new Date(y, now.getMonth(), now.getDate() - wd);
        const rows = [];
        if (tile.day) rows.push([WORDS.today, span(dayStart, new Date(dayStart.getTime() + 86400000))]);
        if (tile.week) rows.push([WORDS.week, span(weekStart, new Date(weekStart.getTime() + 7 * 86400000))]);
        if (tile.month) rows.push([WORDS.month, span(new Date(y, now.getMonth(), 1), new Date(y, now.getMonth() + 1, 1))]);
        if (tile.year) rows.push([WORDS.year, span(new Date(y, 0, 1), new Date(y + 1, 0, 1))]);
        const lw = Math.max(...rows.map((r) => tr(r[0]).length), 4) + 2, bw = Math.round(24 * tile.size);
        rows.forEach(([name, f], k) => {
          const yy = k * (tile.size >= 1.5 ? 2 : 1);
          out.text(0, yy, tr(name), c.pal(0.6), 1);
          bar(out, lw, yy, bw, f, tile.bar, c.accPal, c.dim);
          out.text(lw + bw + 2, yy, String(Math.floor(f * 100)).padStart(3, " ") + "%", c.acc, 1);
        });
      },
    },

    system: {
      name: L("Systemmonitor", "System monitor", "Sistem izleyici", "Monitor del sistema", "Moniteur système"),
      defaults: { cpu: true, ram: true, disk: true, battery: true, bar: "blocks", size: 1, color: "#e8e8ec", accent: "#7ee08a" },
      render(tile, c, out) {
        let d = c.sys;
        const demo = !d;
        if (demo) { const t = c.t; d = { cpu: 0.25 + 0.15 * Math.sin(t * 0.7), ram: 0.52 + 0.03 * Math.sin(t * 0.2), ramUsed: 8.3, ramTotal: 16, disk: 0.61, diskFree: 186, battery: 0.82, charging: false }; }
        const rows = [];
        if (tile.cpu) rows.push([tr(WORDS.cpu), d.cpu, Math.round(d.cpu * 100) + "%"]);
        if (tile.ram) rows.push([tr(WORDS.ram), d.ram, d.ramUsed != null ? d.ramUsed.toFixed(1) + "/" + Math.round(d.ramTotal) + " GB" : Math.round(d.ram * 100) + "%"]);
        if (tile.disk && d.disk != null) rows.push([tr(WORDS.disk), d.disk, Math.round(d.disk * 100) + "%"]);
        if (tile.battery && d.battery != null) rows.push([tr(WORDS.battery), d.battery, Math.round(d.battery * 100) + "%" + (d.charging ? " " + tr(WORDS.charging) : "")]);
        const lw = Math.max(...rows.map((r) => r[0].length), 3) + 2, bw = Math.round(20 * tile.size);
        rows.forEach(([name, f, val], k) => {
          const yy = k * (tile.size >= 1.5 ? 2 : 1);
          out.text(0, yy, name, c.pal(0.6), 1);
          bar(out, lw, yy, bw, f, tile.bar, (v) => (f > 0.85 ? c.warn : c.accPal(v)), c.dim);
          out.text(lw + bw + 2, yy, val, c.pal(0.9), 1);
        });
        if (demo) out.text(0, rows.length * (tile.size >= 1.5 ? 2 : 1) + 1, "(" + tr(WORDS.preview) + ")", c.dim, 0.6);
      },
    },

    spectrum: {
      name: L("Musik-Spektrum", "Music spectrum", "Müzik spektrumu", "Espectro musical", "Spectre musical"),
      defaults: { style: "bars", bars: 32, height: 8, size: 1, color: "#ff5ab4", accent: "#5ad0ff" },
      render(tile, c, out) {
        const n = Math.max(4, Math.round(tile.bars || 32)), H = Math.max(2, Math.round((tile.height || 8) * tile.size));
        const bands = window.AsciiLive.audio, live = window.AsciiLive.hasAudio && window.AsciiLive.hasAudio();
        const step = tile.style === "dots" ? 2 : tile.size >= 1.5 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          let v;
          if (live && bands) { const a = Math.floor(i / n * bands.length), b = Math.max(a + 1, Math.floor((i + 1) / n * bands.length)); v = 0; for (let k = a; k < b; k++) v = Math.max(v, bands[k]); }
          else v = 0.3 + 0.28 * Math.sin(c.t * 2.1 + i * 0.45) * Math.sin(c.t * 0.7 + i * 0.13) + 0.15 * Math.sin(c.t * 5 + i);
          const h = Math.round(AW.clamp(v, 0, 1) * H);
          const col = c.grad(i / n);
          for (let y = 0; y < H; y++) {
            const on = H - y <= h;
            if (tile.style === "line") { if (H - y === h) out.put(i * step, y, "^", col, 1); else if (y === H - 1) out.put(i * step, y, "_", c.dim, 0.6); continue; }
            if (!on) { if (y === H - 1) out.put(i * step, y, "_", c.dim, 0.5); continue; }
            const ch = tile.style === "dots" ? "o" : H - y === h ? "=" : "#";
            out.put(i * step, y, ch, col, 1);
            if (tile.style !== "dots" && step > 2) out.put(i * step + 1, y, ch, col, 1);
          }
        }
        out.bounds(0, 0, (n - 1) * step + 1, H - 1);
      },
    },
  };

  /** gemeinsame Textdarstellung (Datum, Text): normal, gesperrt, Großbuchstaben oder groß gerendert */
  function textBlock(tile, c, out, str) {
    const lines = String(str).split("|").map((x) => x.trim());
    if (tile.style === "big" || tile.style === "bigserif" || tile.style === "bigbold") {
      const font = tile.style === "bigserif" ? "serif" : tile.style === "bigbold" ? "bold" : "modern";
      const blocks = lines.map((l) => bigText(c.s, l || " ", Math.max(5, Math.round(5 * tile.size)), font));
      const width = Math.max(...blocks.map((b) => b.x1 - b.x0 + 1));
      let y = 0;
      blocks.forEach((b, k) => {
        const w = b.x1 - b.x0 + 1;
        const ox = tile.align === "left" ? 0 : tile.align === "right" ? width - w : Math.floor((width - w) / 2);
        drawBig(out, c.s, lines[k] || " ", Math.max(5, Math.round(5 * tile.size)), font, c.pal, ox, y);
        y += b.y1 - b.y0 + 2;
      });
      return;
    }
    const fmt = (l) => (tile.style === "spaced" ? l.toUpperCase().split("").join(" ") : tile.style === "upper" ? l.toUpperCase() : l);
    const ls = lines.map(fmt), width = Math.max(...ls.map((l) => l.length));
    const gap = tile.size >= 1.5 ? 2 : 1;
    ls.forEach((l, k) => {
      const ox = tile.align === "left" ? 0 : tile.align === "right" ? width - l.length : Math.floor((width - l.length) / 2);
      out.text(ox, k * gap, l, c.pal(k === 0 ? 1 : 0.75), 1);
    });
  }

  // ------------------------------------------------------------------ Schema für den Editor
  const F = {
    size: { key: "size", type: "slider", min: 0.5, max: 4, step: 0.1, label: L("Größe", "Size", "Boyut", "Tamaño", "Taille") },
    color: { key: "color", type: "color", label: L("Farbe", "Color", "Renk", "Color", "Couleur") },
    accent: { key: "accent", type: "color", label: L("Akzentfarbe", "Accent color", "Vurgu rengi", "Color de acento", "Couleur d'accent") },
    frame: { key: "frame", type: "select", label: L("Rahmen", "Frame", "Çerçeve", "Marco", "Cadre"), options: [
      { value: "none", label: L("Keiner", "None", "Yok", "Ninguno", "Aucun") },
      { value: "panel", label: L("Fläche", "Panel", "Panel", "Panel", "Panneau") },
      { value: "line", label: L("Linie", "Line", "Çizgi", "Línea", "Ligne") },
      { value: "round", label: L("Abgerundet", "Rounded", "Yuvarlak", "Redondeado", "Arrondi") },
      { value: "double", label: L("Doppelt", "Double", "Çift", "Doble", "Double") },
      { value: "ascii", label: L("ASCII", "ASCII", "ASCII", "ASCII", "ASCII") }] },
    textStyle: { key: "style", type: "select", label: L("Stil", "Style", "Stil", "Estilo", "Style"), options: [
      { value: "normal", label: L("Normal", "Normal", "Normal", "Normal", "Normal") },
      { value: "spaced", label: L("Gesperrt", "Spaced", "Aralıklı", "Espaciado", "Espacé") },
      { value: "upper", label: L("Großbuchstaben", "Uppercase", "Büyük harf", "Mayúsculas", "Majuscules") },
      { value: "big", label: L("Groß", "Large", "Büyük", "Grande", "Grand") },
      { value: "bigbold", label: L("Groß, fett", "Large, bold", "Büyük, kalın", "Grande, negrita", "Grand, gras") },
      { value: "bigserif", label: L("Groß, Serif", "Large, serif", "Büyük, serif", "Grande, serif", "Grand, serif") }] },
    align: { key: "align", type: "select", label: L("Ausrichtung", "Alignment", "Hizalama", "Alineación", "Alignement"), options: [
      { value: "left", label: L("Links", "Left", "Sol", "Izquierda", "Gauche") },
      { value: "center", label: L("Mitte", "Center", "Orta", "Centro", "Centre") },
      { value: "right", label: L("Rechts", "Right", "Sağ", "Derecha", "Droite") }] },
    bar: { key: "bar", type: "select", label: L("Balken", "Bars", "Çubuklar", "Barras", "Barres"), options: [
      { value: "blocks", label: L("Blöcke", "Blocks", "Bloklar", "Bloques", "Blocs") },
      { value: "ascii", label: L("ASCII", "ASCII", "ASCII", "ASCII", "ASCII") },
      { value: "dots", label: L("Punkte", "Dots", "Noktalar", "Puntos", "Points") }] },
  };
  const opt = (v, l) => ({ value: v, label: l });
  const SCHEMA = {
    clock: [
      { key: "mode", type: "select", label: L("Anzeige", "Display", "Görünüm", "Tipo", "Affichage"), options: [opt("digital", L("Digital", "Digital", "Dijital", "Digital", "Numérique")), opt("analog", L("Analog", "Analog", "Analog", "Analógico", "Analogique"))] },
      { key: "font", type: "select", when: { mode: "digital" }, label: L("Schrift", "Font", "Yazı tipi", "Fuente", "Police"), options: [
        opt("block", L("Blöcke", "Blocks", "Bloklar", "Bloques", "Blocs")), opt("segment", L("7-Segment", "7-segment", "7 segment", "7 segmentos", "7 segments")),
        opt("modern", L("Modern", "Modern", "Modern", "Moderna", "Moderne")), opt("bold", L("Fett", "Bold", "Kalın", "Negrita", "Gras")),
        opt("mono", L("Monospace", "Monospace", "Eş aralıklı", "Monoespaciada", "Monospace")), opt("serif", L("Serif", "Serif", "Serif", "Serif", "Serif"))] },
      { key: "face", type: "select", when: { mode: "analog" }, label: L("Zifferblatt", "Dial", "Kadran", "Esfera", "Cadran"), options: [
        opt("classic", L("Klassisch", "Classic", "Klasik", "Clásica", "Classique")), opt("minimal", L("Minimal", "Minimal", "Minimal", "Minimalista", "Minimal")), opt("numbers", L("Alle Ziffern", "All numbers", "Tüm rakamlar", "Todos los números", "Tous les chiffres"))] },
      { key: "h24", type: "bool", when: { mode: "digital" }, label: L("24-Stunden-Format", "24-hour format", "24 saat biçimi", "Formato 24 horas", "Format 24 heures") },
      { key: "seconds", type: "bool", label: L("Sekunden", "Seconds", "Saniyeler", "Segundos", "Secondes") },
      { key: "blink", type: "bool", when: { mode: "digital" }, label: L("Doppelpunkt blinkt", "Blinking colon", "Yanıp sönen iki nokta", "Dos puntos parpadeantes", "Deux-points clignotants") },
      F.size, F.color, F.accent, F.frame],
    date: [{ key: "format", type: "select", label: L("Format", "Format", "Biçim", "Formato", "Format"), options: [
      opt("long", L("Wochentag, Tag Monat Jahr", "Weekday, day month year", "Gün, gün ay yıl", "Día, día mes año", "Jour, jour mois année")),
      opt("weekdayDate", L("Wochentag, Tag Monat", "Weekday, day month", "Gün, gün ay", "Día, día mes", "Jour, jour mois")),
      opt("short", L("TT.MM.JJJJ", "DD/MM/YYYY", "GG.AA.YYYY", "DD/MM/AAAA", "JJ/MM/AAAA")),
      opt("weekday", L("Nur Wochentag", "Weekday only", "Sadece gün", "Solo día", "Jour seulement")),
      opt("month", L("Monat und Jahr", "Month and year", "Ay ve yıl", "Mes y año", "Mois et année"))] }, F.textStyle, F.align, F.size, F.color, F.frame],
    text: [{ key: "text", type: "text", label: L("Text (Zeilen mit | trennen)", "Text (separate lines with |)", "Metin (satırları | ile ayır)", "Texto (separa líneas con |)", "Texte (séparer les lignes par |)") }, F.textStyle, F.align, F.size, F.color, F.frame],
    calendar: [{ key: "weekStart", type: "select", label: L("Woche beginnt am", "Week starts on", "Hafta başlangıcı", "La semana empieza el", "La semaine commence le"), options: [opt("mo", L("Montag", "Monday", "Pazartesi", "Lunes", "Lundi")), opt("su", L("Sonntag", "Sunday", "Pazar", "Domingo", "Dimanche"))] }, F.size, F.color, F.accent, F.frame],
    weather: [{ key: "place", type: "text", label: L("Ort", "Location", "Konum", "Lugar", "Lieu") },
      { key: "unit", type: "select", label: L("Einheit", "Unit", "Birim", "Unidad", "Unité"), options: [opt("c", L("°C", "°C", "°C", "°C", "°C")), opt("f", L("°F", "°F", "°F", "°F", "°F"))] },
      { key: "icon", type: "bool", label: L("Symbol", "Icon", "Simge", "Icono", "Icône") },
      { key: "forecast", type: "bool", label: L("Vorhersage (3 Tage)", "Forecast (3 days)", "Tahmin (3 gün)", "Previsión (3 días)", "Prévisions (3 jours)") }, F.size, F.color, F.accent, F.frame],
    countdown: [{ key: "target", type: "text", label: L("Ziel (JJJJ-MM-TT oder JJJJ-MM-TT HH:MM)", "Target (YYYY-MM-DD or YYYY-MM-DD HH:MM)", "Hedef (YYYY-AA-GG veya YYYY-AA-GG SS:DD)", "Objetivo (AAAA-MM-DD o AAAA-MM-DD HH:MM)", "Cible (AAAA-MM-JJ ou AAAA-MM-JJ HH:MM)") },
      { key: "label", type: "text", label: L("Beschriftung", "Label", "Etiket", "Etiqueta", "Libellé") },
      { key: "style", type: "select", label: L("Anzeige", "Display", "Görünüm", "Tipo", "Affichage"), options: [opt("days", L("Tage", "Days", "Gün", "Días", "Jours")), opt("detail", L("Tage:Std:Min:Sek", "Days:h:m:s", "Gün:sa:dk:sn", "Días:h:m:s", "Jours:h:m:s"))] }, F.size, F.color, F.accent, F.frame],
    progress: [{ key: "day", type: "bool", label: WORDS.today }, { key: "week", type: "bool", label: WORDS.week }, { key: "month", type: "bool", label: WORDS.month }, { key: "year", type: "bool", label: WORDS.year }, F.bar, F.size, F.color, F.accent, F.frame],
    system: [{ key: "cpu", type: "bool", label: WORDS.cpu }, { key: "ram", type: "bool", label: L("Arbeitsspeicher", "Memory", "Bellek", "Memoria", "Mémoire") }, { key: "disk", type: "bool", label: WORDS.disk }, { key: "battery", type: "bool", label: WORDS.battery }, F.bar, F.size, F.color, F.accent, F.frame],
    spectrum: [{ key: "style", type: "select", label: L("Stil", "Style", "Stil", "Estilo", "Style"), options: [opt("bars", L("Balken", "Bars", "Çubuklar", "Barras", "Barres")), opt("line", L("Linie", "Line", "Çizgi", "Línea", "Ligne")), opt("dots", L("Punkte", "Dots", "Noktalar", "Puntos", "Points"))] },
      { key: "bars", type: "slider", min: 8, max: 64, step: 1, label: L("Anzahl Balken", "Number of bars", "Çubuk sayısı", "Número de barras", "Nombre de barres") },
      { key: "height", type: "slider", min: 3, max: 20, step: 1, label: L("Höhe", "Height", "Yükseklik", "Altura", "Hauteur") }, F.size, F.color, F.accent, F.frame],
  };

  const BG = {
    style: { key: "style", type: "select", label: L("Hintergrund", "Background", "Arka plan", "Fondo", "Arrière-plan"), options: [
      opt("sterne", L("Sternenhimmel", "Starry sky", "Yıldızlı gök", "Cielo estrellado", "Ciel étoilé")),
      opt("verlauf", L("Farbverlauf", "Gradient", "Renk geçişi", "Degradado", "Dégradé")),
      opt("punkte", L("Punkteraster", "Dot grid", "Nokta ızgarası", "Cuadrícula de puntos", "Grille de points")),
      opt("regen", L("Regen", "Rain", "Yağmur", "Lluvia", "Pluie")),
      opt("wellen", L("Wellen", "Waves", "Dalgalar", "Ondas", "Vagues")),
      opt("matrix", L("Digitaler Regen", "Digital rain", "Dijital yağmur", "Lluvia digital", "Pluie numérique")),
      opt("leer", L("Leer", "Empty", "Boş", "Vacío", "Vide"))] },
    color1: { key: "color1", type: "color", label: L("Farbe 1", "Color 1", "Renk 1", "Color 1", "Couleur 1") },
    color2: { key: "color2", type: "color", label: L("Farbe 2", "Color 2", "Renk 2", "Color 2", "Couleur 2") },
    dim: { key: "dim", type: "slider", min: 0.1, max: 1, step: 0.05, label: L("Helligkeit", "Brightness", "Parlaklık", "Brillo", "Luminosité") },
    charset: { key: "charset", type: "select", label: L("Zeichensatz", "Character set", "Karakter seti", "Juego de caracteres", "Jeu de caractères"), options: [
      opt("ascii", L("Reines ASCII", "Pure ASCII", "Saf ASCII", "ASCII puro", "ASCII pur")),
      opt("unicode", L("Unicode (Blöcke, Linien)", "Unicode (blocks, lines)", "Unicode (bloklar, çizgiler)", "Unicode (bloques, líneas)", "Unicode (blocs, lignes)"))] },
  };

  function defaultLayout() {
    return {
      v: 1,
      bg: { style: "sterne", color1: "#0a1428", color2: "#3a4a7a", dim: 0.6, charset: "ascii" },
      tiles: [
        Object.assign({ id: "t1", type: "clock", x: 0.5, y: 0.4, frame: "none" }, TYPES.clock.defaults),
        Object.assign({ id: "t2", type: "date", x: 0.5, y: 0.56, frame: "none" }, TYPES.date.defaults),
        Object.assign({ id: "t3", type: "progress", x: 0.5, y: 0.82, frame: "none" }, TYPES.progress.defaults, { size: 0.8, week: false, month: false }),
      ],
    };
  }

  window.AsciiTiles = {
    TYPES, SCHEMA, BG, defaultLayout, tr, L,
    setCharset(cs) { UNI = cs === "unicode"; },
    isUnicode: () => UNI,
    /** Schema für den Editor: alles serialisierbar */
    schema() {
      const types = {};
      for (const k in TYPES) types[k] = { name: TYPES[k].name, defaults: TYPES[k].defaults, fields: SCHEMA[k] };
      return { types, bg: [BG.style, BG.color1, BG.color2, BG.dim, BG.charset], defaultLayout: defaultLayout() };
    },
  };
})();
