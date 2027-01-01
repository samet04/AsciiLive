/*
 * AsciiLive – gemeinsame ASCII-Render-Engine für alle Wallpaper.
 * Lizenz: CC BY-NC-SA 4.0
 *
 * Ein Wallpaper ruft AsciiLive.run({...}) auf und schreibt in jedem Frame
 * Zeichen in ein Raster. Die Engine kümmert sich um:
 *   - Raster-Größe (Spalten/Zeilen) passend zum Monitor und zur Schriftgröße
 *   - schnelles Zeichnen über einen Glyph-Atlas (statt tausender fillText-Aufrufe)
 *   - optionalen Glow (Bloom) über eine weichgezeichnete Kopie
 *   - FPS-Limit, Geschwindigkeit, Pausieren (vom Host gesteuert)
 *   - Eigenschaften (Properties) aus wallpaper.json + URL (?p={json})
 *
 * Minimal-Beispiel:
 *   AsciiLive.run({
 *     init(s)  { },                          // einmal (und bei Größenänderung)
 *     frame(s, t, dt) {                      // jeden Frame
 *       s.text(2, 2, "Hallo Welt", s.color("#7CFC8A"), 1);
 *     }
 *   });
 */
(function () {
  "use strict";

  // ältere Android-WebViews kennen Array.at noch nicht
  if (!Array.prototype.at) Object.defineProperty(Array.prototype, "at", { value: function (i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; }, writable: true, configurable: true });
  const query = new URLSearchParams(location.search);
  const PREVIEW = query.get("preview") === "1";
  // Handy-App: kleinere Zeichen, eigene Startwerte ("mobile" im Manifest), begrenzte Auflösung (?dpr=2)
  const MOBILE = query.get("mobile") === "1";
  const dprMax = parseFloat(query.get("dpr"));
  if (dprMax > 0 && window.devicePixelRatio > dprMax) Object.defineProperty(window, "devicePixelRatio", { value: dprMax, configurable: true });
  /** Standbild: kurz vorrechnen, dann anhalten, bis setPaused(false) kommt (Galerie: erst beim Darüberfahren abspielen). */
  const STILL = query.get("still") === "1";

  const AW = (window.AsciiLive = {
    paused: false,
    preview: PREVIEW,
    mobile: MOBILE,
    version: "1.0.0",
    /** Sprache der App (de/en/tr/es/fr), kommt als ?lang= von der App. */
    lang: (query.get("lang") || (navigator.language || "de").slice(0, 2)).toLowerCase(),
    setPaused(p) {
      AW.paused = !!p;
      if (!AW.paused && AW._wake) AW._wake();
    },
  });

  // Chinesische, japanische und koreanische Zeichen sind doppelt so breit wie eine Zelle: Texte im Raster dort auf Englisch.
  // Die Galerie selbst ist trotzdem übersetzt.
  if (/^(ja|ko|zh)/.test(AW.lang)) AW.lang = "en";
  // <texte> erzeugt von tools/i18n/build_more.py
  AW.texts = {"it":{"weather":{"klar":"Sereno","heiter":"Quasi sereno","wolkig":"Parzialmente nuvoloso","bedeckt":"Coperto","nebel":"Nebbia","niesel":"Pioviggine","regen":"Pioggia","starkregen":"Pioggia forte","schauer":"Rovesci","schnee":"Neve","schneeschauer":"Rovesci di neve","gewitter":"Temporale","loading":"Caricamento meteo …","failed":"Meteo non disponibile"},
    "here":"La mia posizione","newyear":["giorni al","giorno al","fino al","Felice anno nuovo!"],"open":"APERTO","hint":"Aggiungi il tuo testo nella galleria.","novideo":"Impossibile riprodurre questo video."},
    "pt":{"weather":{"klar":"Limpo","heiter":"Quase limpo","wolkig":"Parcialmente nublado","bedeckt":"Encoberto","nebel":"Neblina","niesel":"Garoa","regen":"Chuva","starkregen":"Chuva forte","schauer":"Pancadas de chuva","schnee":"Neve","schneeschauer":"Pancadas de neve","gewitter":"Tempestade","loading":"Carregando clima …","failed":"Clima indisponível"},
    "here":"Meu local","newyear":["dias até","dia até","até","Feliz Ano Novo!"],"open":"ABERTO","hint":"Adicione seu próprio texto na galeria.","novideo":"Não é possível reproduzir este vídeo."},
    "nl":{"weather":{"klar":"Helder","heiter":"Vrijwel helder","wolkig":"Half bewolkt","bedeckt":"Bewolkt","nebel":"Mist","niesel":"Motregen","regen":"Regen","starkregen":"Zware regen","schauer":"Buien","schnee":"Sneeuw","schneeschauer":"Sneeuwbuien","gewitter":"Onweer","loading":"Weer laden …","failed":"Weer niet beschikbaar"},
    "here":"Mijn locatie","newyear":["dagen tot","dag tot","tot","Gelukkig nieuwjaar!"],"open":"OPEN","hint":"Voeg je eigen tekst toe in de galerij.","novideo":"Deze video kan niet worden afgespeeld."},
    "pl":{"weather":{"klar":"Bezchmurnie","heiter":"Przeważnie bezchmurnie","wolkig":"Częściowe zachmurzenie","bedeckt":"Pochmurno","nebel":"Mgła","niesel":"Mżawka","regen":"Deszcz","starkregen":"Ulewa","schauer":"Przelotny deszcz","schnee":"Śnieg","schneeschauer":"Przelotny śnieg","gewitter":"Burza","loading":"Ładowanie pogody …","failed":"Pogoda niedostępna"},
    "here":"Moja lokalizacja","newyear":["dni do","dzień do","do","Szczęśliwego Nowego Roku!"],"open":"OTWARTE","hint":"Dodaj własny tekst w galerii.","novideo":"Nie można odtworzyć tego wideo."},
    "ru":{"weather":{"klar":"Ясно","heiter":"Преимущественно ясно","wolkig":"Переменная облачность","bedeckt":"Пасмурно","nebel":"Туман","niesel":"Морось","regen":"Дождь","starkregen":"Сильный дождь","schauer":"Ливни","schnee":"Снег","schneeschauer":"Снежные заряды","gewitter":"Гроза","loading":"Загрузка погоды …","failed":"Погода недоступна"},
    "here":"Моё местоположение","newyear":["дн. до","день до","до","С Новым годом!"],"open":"ОТКРЫТО","hint":"Добавьте свой текст в галерее.","novideo":"Это видео нельзя воспроизвести."}};
  // </texte>
  const more = AW.texts[AW.lang];
  AW.text = (key, own) => own || (more && more[key]); // eigener Text des Wallpapers, sonst einer der weiteren Sprachen

  // ---------------------------------------------------------------- Audio (vom Host)
  // Die Windows-App schickt bei Audio-Wallpapern ca. 30x pro Sekunde Frequenzbänder (0..1).
  AW.audio = null;
  AW.audioAt = 0;
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (e) => {
      const d = e.data;
      if (d && d.type === "audio" && d.bands) { AW.audio = d.bands; AW.audioAt = performance.now(); if (AW._child) AW._child({ asciilive: "audio", bands: d.bands }); }
      if (d && d.type === "focus") AW.setFocus(d.focus);
      if (d && d.type === "weather") { AW.weather = { code: +d.code, wind: +d.wind }; if (AW.extra) AW.extra.weather(); }
    });
  }
  // Die Galerie pausiert Vorschauen, die gerade nicht zu sehen sind
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (d && d.asciilive === "pause") AW.setPaused(!!d.paused);
    if (d && d.asciilive === "view") { AW.viewScale = AW.clamp(+d.scale || 1, 0.1, 1); if (AW.paused && AW._step) AW._step(1, 0); }
    if (d && d.asciilive === "theme") AW.setTheme(d.theme);
    if (d && d.asciilive === "tilt") AW.tiltTo(d.x, d.y);
    if (d && d.asciilive === "focus") AW.setFocus(d.focus);
    if (d && d.asciilive === "audio" && d.bands) { AW.audio = d.bands; AW.audioAt = performance.now(); } // zweite Szene (siehe extra.js)
  });

  // ---------------------------------------------------------------- Räumliche Tiefe
  // ?depth=0..1.5 schaltet sie ein. Auf dem Handy kommt die Neigung vom Gyroskop (tiltTo), am PC aus der Mausposition.
  // AW.tilt ist geglättet, x/y etwa -1..1, schon mit der Stärke multipliziert. Nahes bewegt sich stärker als Fernes:
  // rig.js verschiebt nach Tiefe, deep.js und play.js bewegen die Kamera, das Zeichenraster verschiebt die Zeilen.
  AW.depth = STILL ? 0 : Math.max(0, Math.min(1.5, parseFloat(query.get("depth")) || 0));
  AW.tilt = { x: 0, y: 0 };
  const aim = { x: 0, y: 0, sensor: false };
  AW.tiltTo = (x, y) => { aim.sensor = true; aim.x = Math.max(-1, Math.min(1, +x || 0)); aim.y = Math.max(-1, Math.min(1, +y || 0)); };
  function easeTilt(dt, m, W, H) {
    if (!AW.depth) return;
    if (!aim.sensor && !MOBILE) { aim.x = m.inside ? AW.clamp(m.px / W * 2 - 1, -1, 1) : 0; aim.y = m.inside ? AW.clamp(m.py / H * 2 - 1, -1, 1) : 0; }
    const k = 1 - Math.exp(-dt * (aim.sensor ? 11 : 3.2));
    AW.tilt.x += (aim.x * AW.depth - AW.tilt.x) * k; AW.tilt.y += (aim.y * AW.depth - AW.tilt.y) * k;
  }

  // ---------------------------------------------------------------- Fokus-Modus
  // {start: Zeitpunkt in ms, work, rest: Minuten, held: angehalten nach so vielen ms (oder nichts)}; null = aus.
  // Beim Arbeiten läuft jede Szene ruhig und dunkler, in der Pause lebendiger. Die Uhr zeichnet extra.js.
  AW.focus = null; AW.pace = 1;
  AW.setFocus = (f) => { AW.focus = f && +f.start > 0 && +f.work > 0 && +f.rest > 0 ? { start: +f.start, work: +f.work, rest: +f.rest, held: +f.held || 0 } : null; if (AW.focus && AW._extra) AW._extra(); };
  /** { phase: "work"|"rest", left, total (Sekunden), round, held } oder null */
  AW.focusNow = () => {
    const f = AW.focus; if (!f) return null;
    const w = f.work * 60, r = f.rest * 60, el = Math.max(0, (f.held || Date.now() - f.start) / 1000), at = el % (w + r), work = at < w;
    return { phase: work ? "work" : "rest", left: work ? w - at : w + r - at, total: work ? w : r, round: Math.floor(el / (w + r)) + 1, held: !!f.held };
  };
  try { AW.setFocus(JSON.parse(query.get("focus") || "null")); } catch (e) { /* unlesbar: aus */ }

  // ---------------------------------------------------------------- Maus
  // Drei Quellen, ein Zustand:
  //  - die Windows-App (Wallpaper hinter den Symbolen bekommt selbst keine Mausereignisse): {type:"mouse", x, y, inside, down, wheel} in Gerätepixeln; wheel nur mit "wheel": true im Manifest, 120 je Raste
  //  - die Galerie (Vorschauen): {asciilive:"mouse", fx, fy, inside, down} als Anteil 0..1
  //  - normale Mausereignisse (Browser, Testfenster)
  // Im Wallpaper steht er als s.mouse bereit (siehe AsciiLive.run).
  const M = (AW.mouse = { px: 0, py: 0, fx: 0.5, fy: 0.5, useF: false, inside: false, down: false, moved: -1e9, clicks: [], wheel: 0 });
  function mouseInput(inside, down, setPos, wheel) {
    if (inside && Number.isFinite(wheel)) M.wheel += wheel / 120; // in Rasten, nach oben positiv
    const wasDown = M.down;
    if (inside) { setPos(); M.moved = performance.now(); }
    M.inside = !!inside;
    M.down = !!down && !!inside;
    if (M.down && !wasDown) M.clicks.push(1);
  }
  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (e) => {
      const d = e.data;
      if (d && d.type === "mouse") mouseInput(d.inside, d.down, () => { M.useF = false; M.px = d.x; M.py = d.y; }, d.wheel);
    });
  }
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (d && d.asciilive === "mouse") mouseInput(d.inside, d.down, () => { M.useF = true; M.fx = d.fx; M.fy = d.fy; }, d.wheel);
  });
  const domPos = (e) => () => { const r = PREVIEW ? 1 : (window.devicePixelRatio || 1); M.useF = false; M.px = e.clientX * r; M.py = e.clientY * r; };
  window.addEventListener("pointermove", (e) => mouseInput(true, M.down, domPos(e)));
  // Mit dem Finger zählt erst kurzes Antippen als Klick; Halten und Ziehen bewegen nur den Zeiger
  let tap = null;
  window.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return; clearTimeout(lift); const touch = e.pointerType === "touch"; tap = touch && e.isPrimary ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
    mouseInput(true, !touch, domPos(e));
  });
  // Ein Finger hat keinen Schwebezustand: kurz nach dem Loslassen ist er "weg"
  let lift = 0;
  const lifted = (e) => { clearTimeout(lift); if (e.pointerType === "touch") lift = setTimeout(() => mouseInput(false, false), 2500); };
  window.addEventListener("pointerup", (e) => {
    if (tap && e.timeStamp - tap.at < 300 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12) mouseInput(true, true, domPos(e));
    tap = null; mouseInput(true, false, domPos(e)); lifted(e);
  });
  window.addEventListener("wheel", (e) => mouseInput(true, M.down, domPos(e), -e.deltaY * (e.deltaMode ? 40 : 1.2)), { passive: true });
  window.addEventListener("pointercancel", (e) => { M.down = false; lifted(e); });
  document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) mouseInput(false, false); });
  window.addEventListener("blur", () => { M.down = false; });

  /** true, wenn in den letzten 1,5 s Audiodaten vom Host kamen. */
  AW.hasAudio = () => AW.audio !== null && performance.now() - AW.audioAt < 1500;

  // ---------------------------------------------------------------- Hilfen
  /** Deterministischer Zufall (mulberry32). */
  AW.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /** 2D Value-Noise + fbm, ausreichend für organische Formen. */
  AW.noise = function (seed) {
    const r = AW.rng(seed || 1337);
    const P = new Uint8Array(512);
    const V = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const sm = (t) => t * t * (3 - 2 * t);
    function n2(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]];
      const c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]];
      const u = sm(xf), v = sm(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    n2.fbm = function (x, y, oct) {
      let s = 0, amp = 0.5, f = 1, norm = 0;
      for (let i = 0; i < (oct || 4); i++) { s += amp * n2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2; }
      return s / norm;
    };
    return n2;
  };

  AW.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  AW.lerp = (a, b, t) => a + (b - a) * t;

  function hexToRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.round(AW.clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  }
  AW.hexToRgb = hexToRgb;
  AW.rgbToHex = rgbToHex;

  /** Erzeugt n Farben als Verlauf über die angegebenen Stützfarben. */
  AW.gradient = function (stops, n) {
    const rgb = stops.map(hexToRgb);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i / Math.max(1, n - 1)) * (rgb.length - 1);
      const k = Math.min(rgb.length - 2, Math.floor(t));
      const f = t - k;
      out.push(rgbToHex(
        AW.lerp(rgb[k][0], rgb[k + 1][0], f),
        AW.lerp(rgb[k][1], rgb[k + 1][1], f),
        AW.lerp(rgb[k][2], rgb[k + 1][2], f)));
    }
    return out;
  };

  /** Mischt eine Farbe mit Weiß (amt>0) oder Schwarz (amt<0). */
  AW.shade = function (hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const tgt = amt > 0 ? 255 : 0;
    const a = Math.abs(amt);
    return rgbToHex(AW.lerp(r, tgt, a), AW.lerp(g, tgt, a), AW.lerp(b, tgt, a));
  };

  // ---------------------------------------------------------------- Farbthemen
  // Ein Thema färbt jedes Wallpaper um: Helligkeit → Verlauf aus der Themenfarbe. Kommt als ?theme= von der
  // App (Name oder #rrggbb, z. B. die Windows-Akzentfarbe) oder per Nachricht von der Galerie.
  AW.themes = { amber: "#ffb020", green: "#37ff6b", ice: "#6cc8ff", rose: "#ff6fa8", violet: "#a988ff", mono: "#dcdce2" };
  let themeLut = null; // 256 Farben, Index = Helligkeit; null = Originalfarben
  AW.theme = "";
  function buildTheme(v) {
    v = String(v || "").toLowerCase();
    const hex = AW.themes[v] || (/^#[0-9a-f]{6}$/.test(v) ? v : "");
    AW.theme = hex ? v : "";
    if (!hex) { themeLut = null; return; }
    // sehr dunkle Farben (Akzentfarbe) anheben, sonst wäre alles schwarz
    let c = hexToRgb(hex);
    const m = Math.max(c[0], c[1], c[2]);
    if (m < 170) c = c.map((x) => (m ? x * 170 / m : 170));
    themeLut = [];
    for (let i = 0; i < 256; i++) {
      const k = i / 255;
      if (k < 0.62) { const f = Math.pow(k / 0.62, 0.95); themeLut.push([c[0] * f, c[1] * f, c[2] * f]); }
      else { const f = (k - 0.62) / 0.38 * 0.72; themeLut.push(c.map((x) => x + (255 - x) * f)); }
      themeLut[i] = themeLut[i].map(Math.round);
    }
  }
  // Mischung aus Leuchtdichte und Maximum: so bleiben auch kräftige Blau- und Rottöne sichtbar
  const lumOf = (r, g, b) => (0.5 * (0.299 * r + 0.587 * g + 0.114 * b) + 0.5 * Math.max(r, g, b)) | 0;
  const themed = AW.themed = (rgb) => (themeLut ? themeLut[lumOf(rgb[0], rgb[1], rgb[2])] : rgb);
  AW.setTheme = (v) => { buildTheme(v); if (AW._retheme) AW._retheme(); };
  buildTheme(query.get("theme"));

  /** Standort von der App (?loc=Breite,Länge), falls der Nutzer die automatische Erkennung eingeschaltet hat. */
  AW.location = (function () {
    const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(query.get("loc") || "");
    return m ? { lat: +m[1], lon: +m[2] } : null;
  })();

  /** Südhalbkugel? Dort ist im Dezember Sommer. Die Zeitzone verrät es, ganz ohne Standort. */
  AW.south = (function () {
    let z = ""; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { /* unbekannt */ }
    return /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Noumea|Port_Moresby|Apia|Rarotonga|Tahiti|Easter)|^America\/(Argentina\/|Buenos_Aires|Sao_Paulo|Santiago|Punta_Arenas|Montevideo|Asuncion|La_Paz|Lima|Bahia|Campo_Grande|Cuiaba|Recife|Fortaleza|Maceio|Porto_Velho|Rio_Branco)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane|Luanda|Lubumbashi|Blantyre)|^Indian\/(Antananarivo|Mauritius|Reunion)|^Atlantic\/Stanley/.test(z);
  })();
  /** Heutige Jahreszeit nach dem Kalender: 0 Frühling (ab März), 1 Sommer, 2 Herbst, 3 Winter; die Nachkommastelle sagt, wie weit sie ist. */
  AW.season = (d) => { d = d || new Date(); const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return ((d.getMonth() + (d.getDate() - 1) / days - 2 + 12) % 12 / 3 + (AW.south ? 2 : 0)) % 4; };
  /** „Echte Jahreszeit“ in den Einstellungen der App: Szenen im Wandel folgen dem Datum, fest gewählte Jahreszeiten bleiben. */
  AW.realSeason = query.get("rs") === "1";
  /** „Echtes Schwarz (AMOLED)“: Neon-Szenen lassen alles Dunkle ganz aus, der Code dahinter leuchtet nur beim Klicken. */
  AW.black = query.get("bk") === "1";

  // ---------------------------------------------------------------- Props
  async function loadProps(extraDefaults) {
    const props = Object.assign({ fontSize: 14, fps: 30, speed: 1, glow: 0.35, background: "#000000" }, extraDefaults || {});
    try {
      const res = await fetch("wallpaper.json", { cache: "no-store" });
      if (res.ok) {
        const manifest = await res.json();
        const defs = manifest.properties || {};
        for (const k in defs) if ("default" in defs[k]) props[k] = defs[k].default;
        if (MOBILE) Object.assign(props, manifest.mobile);
      }
    } catch (_) { /* file:// oder offline – dann nur JS-Defaults */ }
    const p = query.get("p");
    if (p) {
      try { Object.assign(props, JSON.parse(p)); } catch (e) { console.warn("AsciiLive: ungültige Props", e); }
    }
    return props;
  }

  // ---------------------------------------------------------------- Selbst gezeichnete Muster
  // Eigene Zeichen im privaten Unicode-Bereich, unabhängig davon, was die Schrift des Rechners kennt:
  //   E100–E1FF Braille: Bit n = Punkt in Zeile n>>1, Spalte n&1 (2 x 4 Punkte)
  //   E200 + Muster*16 + Stufe (0..15): 0 Punkt, 1 Raute, 2 Kreuz, 3 Schrägstrich, 4 Senkrechte, 5 Kachel
  AW.glyph = { braille: 0xe100, dot: 0xe200, diamond: 0xe210, cross: 0xe220, slash: 0xe230, line: 0xe240, tile: 0xe250 };
  function drawGlyph(g, code, x, y, w, h, dpr) {
    if (code < 0xe100 || code > 0xe25f) { g.fillText(String.fromCodePoint(code), x + w / 2, y + h / 2 + dpr * 0.5); return; }
    const disc = (cx, cy, r) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); };
    if (code < 0xe200) {
      for (let n = 0; n < 8; n++) if ((code - 0xe100) >> n & 1) disc(x + w * (0.25 + (n & 1) * 0.5), y + h * (0.125 + (n >> 1) * 0.25), Math.max(0.55, Math.min(w / 4, h / 8) * 0.8));
      return;
    }
    const kind = (code - 0xe200) >> 4, v = ((code & 15) + 1) / 16, cx = x + w / 2, cy = y + h / 2, a = Math.sqrt(v);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (kind === 0) { g.beginPath(); g.ellipse(cx, cy, w * 0.56 * a, h * 0.5 * a, 0, 0, 7); g.fill(); }
    else if (kind === 1) { const p = w * 0.66 * a, q = h * 0.6 * a; g.beginPath(); g.moveTo(cx, cy - q); g.lineTo(cx + p, cy); g.lineTo(cx, cy + q); g.lineTo(cx - p, cy); g.fill(); }
    else if (kind === 5) { const m = Math.max(0.5, w * 0.06); g.fillRect(x + m, y + m, w - 2 * m, h - 2 * m); }
    else {
      g.strokeStyle = g.fillStyle; g.lineCap = "butt"; g.beginPath();
      if (kind === 2) { const p = w * (0.2 + 0.32 * a), q = h * (0.14 + 0.24 * a); g.lineWidth = Math.max(0.6, w * (0.06 + 0.3 * v)); g.moveTo(cx - p, cy - q); g.lineTo(cx + p, cy + q); g.moveTo(cx + p, cy - q); g.lineTo(cx - p, cy + q); }
      else if (kind === 3) { g.lineWidth = Math.max(0.5, w * (0.06 + 0.75 * v)); for (const d of [-w, 0, w]) { g.moveTo(cx - w + d, cy + h); g.lineTo(cx + w + d, cy - h); } }
      else { g.lineWidth = Math.max(0.5, w * (0.05 + 0.85 * v)); g.moveTo(cx, y); g.lineTo(cx, y + h); }
      g.stroke();
    }
    g.restore();
  }

  // ---------------------------------------------------------------- Zeichen-Look
  // Eigenschaft look: zeichnet jedes Wallpaper in einem anderen Zeichensatz neu. Die Dichte des ursprünglichen
  // Zeichens und seine Farbhelligkeit bestimmen, welches Zeichen des neuen Satzes erscheint.
  const steps = (k) => Array.from({ length: 16 }, (_, i) => AW.glyph[k] + i);
  const codes = (t) => [...t].map((c) => c.codePointAt(0));
  AW.looks = {
    ascii: codes(".:-=+*#%@"), dicht: codes(".'`^\",:;Il!i~+_-?][}{1)(|tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"), zahlen: codes("1742350698"), binaer: codes("10"),
    buchstaben: codes("ilcvjtrsxzoeaunkhbdpqgwmTLYJCVXZSUOAKHENRDGQBWM"), bloecke: codes("░▒▓█"), punkte: steps("dot"), mosaik: [AW.glyph.tile], raster: [AW.glyph.tile],
    linien: steps("line"), schraffur: steps("slash"), rauten: steps("diamond"), kreuz: steps("cross"),
  };
  const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  // ---------------------------------------------------------------- Bildeffekte
  // Gelten für jedes Wallpaper: Eigenschaften fxScan, fxCurve, fxChroma, fxVignette, fxGrain, fxGlitch (je 0..1).
  // Die Galerie hängt die Regler an jedes Wallpaper an. Sind alle auf 0, läuft der einfache Shader ohne Mehrkosten.
  AW.effects = ["fxScan", "fxCurve", "fxChroma", "fxVignette", "fxGrain", "fxGlitch"];
  const LEAN = `uniform vec4 uTilt; // Verschiebung in Bildpunkten, Tiefe oben und unten
vec2 lean(vec2 px){ if (uTilt.z + uTilt.w == 0.0) return px; // am Rand gespiegelt, damit keine Lücke entsteht
  px.y += floor(uTilt.y * (uTilt.z + uTilt.w) * 0.5 + 0.5); px.x += floor(uTilt.x * mix(uTilt.z, uTilt.w, clamp((floor(px.y / uCell.y) + 0.5) / uGrid.y, 0.0, 1.0)) + 0.5); vec2 c = floor(px / uCell), l = px - c * uCell, n = floor(uCanvas / uCell); c = mix(c, -1.0 - c, step(c, vec2(-0.5))); c = mix(c, 2.0 * n - 1.0 - c, step(n - 0.5, c)); return clamp(c, vec2(0.0), uGrid - 1.0) * uCell + l; }`;
  const FX_SHADER = `
uniform sampler2D uCells, uColors, uAtlas, uGlow, uUnder;
uniform vec2 uGrid, uCell, uAtlasSize, uCanvas;
uniform float uPerRow, uTime, uGlowAmt, uUnderAmt, uDpr, uLine;
uniform vec3 uBg, uFxA, uFxB;
${LEAN}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 at(vec2 px){
  px = lean(clamp(px, vec2(0.0), uCanvas - 0.01));
  vec3 base = uBg;
  if (uUnderAmt > 0.0) base = mix(uBg, texture2D(uUnder, px / uCanvas).rgb, uUnderAmt);
  vec2 cell = floor(px / uCell), cuv = (cell + 0.5) / uGrid;
  vec4 c = texture2D(uCells, cuv);
  if (c.b < 0.008) return base;
  float slot = floor(c.r * 255.0 + 0.5) + floor(c.g * 255.0 + 0.5) * 256.0;
  vec2 sp = vec2(mod(slot, uPerRow), floor(slot / uPerRow));
  vec2 lp = clamp(px - cell * uCell, vec2(0.5), uCell - 0.5);
  float g = texture2D(uAtlas, (sp * uCell + lp) / uAtlasSize).a;
  return mix(base, texture2D(uColors, cuv).rgb, g * c.b);
}
vec3 halo(vec2 uv){
  vec2 d = 1.0 / uGrid; uv *= uCanvas / (uGrid * uCell);
  vec3 a = texture2D(uGlow, uv).rgb * 0.28;
  a += (texture2D(uGlow, uv + vec2(d.x, 0.0)).rgb + texture2D(uGlow, uv - vec2(d.x, 0.0)).rgb + texture2D(uGlow, uv + vec2(0.0, d.y * 0.6)).rgb + texture2D(uGlow, uv - vec2(0.0, d.y * 0.6)).rgb) * 0.12;
  a += (texture2D(uGlow, uv + d * 0.8).rgb + texture2D(uGlow, uv - d * 0.8).rgb + texture2D(uGlow, uv + vec2(d.x, -d.y) * 0.8).rgb + texture2D(uGlow, uv + vec2(-d.x, d.y) * 0.8).rgb) * 0.06;
  return min(a * 1.5, 1.0) * uGlowAmt;
}
void main(){
  float scan = uFxA.x, curve = uFxA.y, chroma = uFxA.z, vig = uFxB.x, grain = uFxB.y, glitch = uFxB.z;
  vec2 uv = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) / uCanvas, c = uv * 2.0 - 1.0;
  float inside = 1.0;
  if (curve > 0.0) {
    c *= 1.0 + curve * 0.16 * c.yx * c.yx + curve * 0.02;
    uv = c * 0.5 + 0.5;
    vec2 e = smoothstep(vec2(1.0), vec2(1.0 - 6.0 * uDpr / uCanvas), abs(c));
    inside = e.x * e.y;
    if (inside <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  }
  vec2 off = c * chroma * 0.0045;
  if (glitch > 0.0) {
    float t = floor(uTime * 11.0), burst = step(1.0 - 0.12 - 0.5 * glitch, hash(vec2(floor(uTime * 2.3), 7.0)));
    float band = floor(uv.y * (9.0 + 22.0 * hash(vec2(t, 3.0)))), hit = burst * step(1.0 - 0.28 * glitch, hash(vec2(band, t)));
    uv.x = fract(uv.x + hit * (hash(vec2(t, band + 5.0)) - 0.5) * 0.22 * glitch);
    off.x += burst * glitch * 0.0035 + hit * 0.007 * glitch;
  }
  vec2 px = uv * uCanvas;
  vec3 col;
  if (abs(off.x) + abs(off.y) > 0.00001) col = vec3(at(px + off * uCanvas).r, at(px).g, at(px - off * uCanvas).b); else col = at(px);
  if (uGlowAmt > 0.01) { vec3 h = halo(uv); col = col + h - col * h; }
  if (scan > 0.0) {
    col *= 1.0 - scan * 0.55 * (0.5 + 0.5 * cos(uv.y * uCanvas.y * 6.28318 / uLine));
    col *= 1.0 + scan * 0.10 * smoothstep(0.12, 0.0, abs(fract(uv.y - uTime * 0.07) - 0.5)) + scan * 0.14;
  }
  if (vig > 0.0) col *= 1.0 - vig * smoothstep(0.35, 1.45, length(c));
  if (grain > 0.0) { float n = hash(floor(gl_FragCoord.xy / uDpr) + fract(uTime) * 571.0) - 0.5; col += n * grain * (0.12 + 0.35 * sqrt(max(col.g, 0.0))); }
  gl_FragColor = vec4(col * inside, 1.0);
}`;

  // ---------------------------------------------------------------- Glyph-Atlas
  function makeAtlas(font, cw, ch, dpr) {
    const size = 2048;
    const canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext("2d");
    const perRow = Math.floor(size / cw);
    const maxSlots = perRow * Math.floor(size / ch);
    const map = new Map();
    let next = 0;
    function reset() { ctx.clearRect(0, 0, size, size); map.clear(); next = 0; }
    function slot(code, colorIdx, colorStr) {
      const key = colorIdx * 0x110000 + code;
      let s = map.get(key);
      if (s !== undefined) return s;
      if (next >= maxSlots) reset();
      s = next++;
      const x = (s % perRow) * cw, y = Math.floor(s / perRow) * ch;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = colorStr;
      drawGlyph(ctx, code, x, y, cw, ch, dpr);
      ctx.restore();
      map.set(key, s);
      return s;
    }
    return { canvas, ctx, slot, perRow, reset };
  }

  // ---------------------------------------------------------------- Hauptschleife
  AW.run = async function (def) {
    const props = await loadProps(def.props);
    const fpsMax = parseFloat(query.get("fpsMax"));
    if (fpsMax > 0) props.fps = Math.min(+props.fps || 30, fpsMax); // Leistungsprofil der App
    if (MOBILE) props.fontSize = Math.max(4, (+props.fontSize || 14) * 0.55); // Handy: schmaler Bildschirm, also kleinere Zeichen
    if (PREVIEW) {
      props.fontSize = window.AsciiCells || window.AsciiPlay ? Math.max(3, Math.round(props.fontSize * 0.36)) : Math.max(5, Math.round(props.fontSize * 0.45));
      props.fps = Math.min(props.fps, 12);
    }

    const bgHex = props.background || "#000000";
    let bgRGB = themed(hexToRgb(bgHex)), bgCss = rgbToHex(...bgRGB);
    const paintPage = () => { for (const el of [document.documentElement, document.body]) el.style.cssText = "margin:0;height:100%;overflow:hidden;" + (MOBILE ? "touch-action:none;user-select:none;-webkit-user-select:none;" : "") + "background:" + bgCss; };
    paintPage();

    let main = document.createElement("canvas");
    const glowCanvas = document.createElement("canvas");
    const base = "position:fixed;left:0;top:0;width:100%;height:100%;display:block;";
    main.style.cssText = base;
    // Leuchten: ein winziges Bild (1 Pixel pro Zelle), vom Browser weich hochskaliert und weichgezeichnet.
    // Kostet fast nichts – früher wurde dafür das ganze Bild kopiert.
    glowCanvas.style.cssText = base + "filter:blur(" + (PREVIEW ? 2 : 6) + "px) brightness(1.5);mix-blend-mode:screen;pointer-events:none;";
    document.body.appendChild(main);
    document.body.appendChild(glowCanvas);
    const gctx = glowCanvas.getContext("2d");
    const scratch = document.createElement("canvas").getContext("2d"); // nur zum Messen der Schrift

    const fontStack = MOBILE ? "monospace" : '"Cascadia Mono", "Cascadia Code", Consolas, "DejaVu Sans Mono", "Courier New", monospace';

    // Farbregister: Wallpaper holen sich einen Index pro Farbe.
    const colors = [];    // angezeigte Farbe (nach Farbthema)
    const colorRGB = [];
    const colorSrc = [];  // Originalfarbe des Wallpapers
    const colorIndex = new Map();
    function color(hex) {
      hex = hex.toLowerCase();
      let i = colorIndex.get(hex);
      if (i === undefined) { i = colors.length; const src = hexToRgb(hex), c = themed(src); colorSrc.push(src); colorRGB.push(c); colors.push(themeLut ? rgbToHex(c[0], c[1], c[2]) : hex); colorIndex.set(hex, i); }
      return i;
    }

    const s = {
      props, cols: 0, rows: 0, cw: 0, ch: 0, preview: PREVIEW,
      /**
       * Maus in Zellen: x, y; px, py in Gerätepixeln; inside (über dem Desktop / Fenster),
       * active (in den letzten 4 s bewegt), down, vx/vy (Zellen pro Sekunde), clicks (Klicks seit dem letzten Frame, je {x, y}), wheel (Rasten des Mausrads seit dem letzten Frame, nach oben positiv).
       */
      mouse: { x: 0, y: 0, px: 0, py: 0, inside: false, active: false, down: false, vx: 0, vy: 0, clicks: [], wheel: 0 },
      chars: null, fg: null, alpha: null,
      color,
      clear() { s.chars.fill(32); s.alpha.fill(0); },
      inBounds(x, y) { return x >= 0 && y >= 0 && x < s.cols && y < s.rows; },
      /** Setzt ein Zeichen. c: String (1 Zeichen) oder Codepoint; col: Farbindex; a: 0..1 */
      put(x, y, c, col, a) {
        x |= 0; y |= 0;
        if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) return;
        const i = y * s.cols + x;
        s.chars[i] = typeof c === "number" ? c : c.codePointAt(0);
        s.fg[i] = col;
        s.alpha[i] = a === undefined ? 1 : a;
      },
      get(x, y) {
        if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) return 32;
        return s.chars[(y | 0) * s.cols + (x | 0)];
      },
      text(x, y, str, col, a) {
        let i = 0;
        for (const c of str) { if (c !== " ") s.put(x + i, y, c, col, a); i++; }
      },
    };

    let dpr = 1, W = 0, H = 0, font = "";
    // Echtfarben-Modus (z. B. für Fotos): jede Zelle hat eine eigene RGB-Farbe in s.rgba.
    const RGB = def.colorMode === "rgb";
    let glowImg = null;

    // ================================================================ WebGL-Renderer
    // Ein einziger Zeichenaufruf pro Frame: Der Shader schlägt für jedes Pixel die Zelle nach,
    // holt das Zeichen aus einem (weißen) Glyph-Atlas und färbt es mit der Zellfarbe ein.
    // Mit Bildeffekten bekommt auch die große Vorschau WebGL, nur die vielen Kacheln (Standbilder) nicht.
    const fxOn = () => AW.effects.some((k) => +props[k] > 0) || +props.under > 0;
    const FX = query.has("edit") || fxOn();
    const wantGL = query.get("renderer") !== "canvas" && (!PREVIEW || (FX && !STILL)); // Vorschauen: zu viele WebGL-Kontexte vermeiden
    let gl = wantGL ? main.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" }) : null;
    const ctx = gl ? null : main.getContext("2d", { alpha: false });
    AW.renderer = gl ? "webgl" : "canvas";
    let G = null; // GL-Zustand

    const VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
    const FS = [
      "#ifdef GL_FRAGMENT_PRECISION_HIGH", "precision highp float;", "#else", "precision mediump float;", "#endif",
      "uniform sampler2D uCells, uColors, uAtlas;",
      "uniform vec2 uGrid, uCell, uAtlasSize, uCanvas;",
      "uniform float uPerRow; uniform vec3 uBg;",
      LEAN,
      "void main(){",
      "  vec2 px = lean(vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y));",
      "  vec2 cell = floor(px / uCell);",
      "  vec2 cuv = (cell + 0.5) / uGrid;",
      "  vec4 c = texture2D(uCells, cuv);",
      "  if (c.b < 0.008) { gl_FragColor = vec4(uBg, 1.0); return; }",
      "  float slot = floor(c.r * 255.0 + 0.5) + floor(c.g * 255.0 + 0.5) * 256.0;",
      "  vec2 sp = vec2(mod(slot, uPerRow), floor(slot / uPerRow));",
      "  vec2 auv = (sp * uCell + (px - cell * uCell)) / uAtlasSize;",
      "  float g = texture2D(uAtlas, auv).a;",
      "  vec3 col = texture2D(uColors, cuv).rgb;",
      "  gl_FragColor = vec4(mix(uBg, col, g * c.b), 1.0);",
      "}",
    ].join("\n");

    function glInit() {
      const sh = (type, src) => {
        const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
        return o;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FX ? FS.split("\n").slice(0, 5).join("\n") + FX_SHADER : FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const tex = (unit) => {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      G = { prog, cells: tex(0), colors: tex(1), atlas: tex(2), u: {} };
      for (const n of ["uCells", "uColors", "uAtlas", "uGrid", "uCell", "uAtlasSize", "uCanvas", "uPerRow", "uBg", "uTilt"]) G.u[n] = gl.getUniformLocation(prog, n);
      if (FX) {
        G.glow = tex(3); G.under = tex(4); G.t0 = performance.now();
        for (const n of ["uGlow", "uUnder", "uGlowAmt", "uUnderAmt", "uFxA", "uFxB", "uTime", "uDpr", "uLine"]) G.u[n] = gl.getUniformLocation(prog, n);
        gl.uniform1i(G.u.uGlow, 3); gl.uniform1i(G.u.uUnder, 4);
        for (const [unit, t] of [[2, G.atlas], [3, G.glow], [4, G.under]]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      }
      gl.uniform1i(G.u.uCells, 0); gl.uniform1i(G.u.uColors, 1); gl.uniform1i(G.u.uAtlas, 2);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    }

    function glLayout() {
      const n = s.cols * s.rows;
      G.cellBuf = new Uint8Array(n * 4);
      G.colBuf = new Uint8Array(n * 4);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.cells);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.cols, s.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.cellBuf);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.colors);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.cols, s.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.colBuf);
      // Atlas: weiße Zeichen, Platz für einige tausend verschiedene Zeichen
      G.atlasSize = 2048;
      G.perRow = Math.floor(G.atlasSize / s.cw);
      G.maxSlots = G.perRow * Math.floor(G.atlasSize / s.ch);
      G.slots = new Map(); G.next = 0;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, G.atlasSize, G.atlasSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      G.glyph = document.createElement("canvas");
      G.glyph.width = s.cw; G.glyph.height = s.ch;
      G.gctx = G.glyph.getContext("2d");
      gl.viewport(0, 0, W, H);
      gl.uniform2f(G.u.uGrid, s.cols, s.rows);
      gl.uniform2f(G.u.uCell, s.cw, s.ch);
      gl.uniform2f(G.u.uAtlasSize, G.atlasSize, G.atlasSize);
      gl.uniform2f(G.u.uCanvas, W, H);
      gl.uniform1f(G.u.uPerRow, G.perRow);
      gl.uniform3f(G.u.uBg, bgRGB[0] / 255, bgRGB[1] / 255, bgRGB[2] / 255);
    }

    function glSlot(code) {
      let slot = G.slots.get(code);
      if (slot !== undefined) return slot;
      if (G.next >= G.maxSlots) { G.slots.clear(); G.next = 0; }
      slot = G.next++;
      const g = G.gctx;
      g.clearRect(0, 0, s.cw, s.ch);
      g.font = font; g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = "#ffffff";
      drawGlyph(g, code, 0, 0, s.cw, s.ch, dpr);
      gl.activeTexture(gl.TEXTURE2);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, (slot % G.perRow) * s.cw, Math.floor(slot / G.perRow) * s.ch, gl.RGBA, gl.UNSIGNED_BYTE, G.glyph);
      G.slots.set(code, slot);
      return slot;
    }

    if (gl) {
      try { glInit(); }
      catch (e) {
        console.warn("WebGL nicht nutzbar, nutze Canvas:", e);
        gl = null; AW.renderer = "canvas";
        const fresh = document.createElement("canvas"); // ein Canvas mit WebGL kann kein 2D mehr
        fresh.style.cssText = base; main.replaceWith(fresh); main = fresh;
      }
      main.addEventListener("webglcontextlost", (e) => { e.preventDefault(); recover("webgl"); });
    }
    const ctx2d = ctx || (gl ? null : main.getContext("2d", { alpha: false }));

    // ================================================================ Canvas-2D-Rückfall
    let atlas = null, colorImg = null, whiteIdx = 0;
    const colorCanvas = document.createElement("canvas");
    const cctx = colorCanvas.getContext("2d");

    // ================================================================ Absturz-Schutz
    // Stürzt der Grafikprozess ab (Treiber, zu wenig Grafikspeicher …), sind alle Zeichenflächen leer:
    // Vorschauen zeigen nur noch den unscharfen Leucht-Layer, Wallpaper bleiben weiß oder schwarz.
    // Dann die Seite neu laden. Passiert das öfter, auf den sparsameren Canvas-Renderer wechseln.
    let recovering = false;
    function recover(why) {
      if (recovering) return;
      recovering = true;
      console.warn("AsciiLive: Zeichenfläche verloren (" + why + "), lade neu");
      let n = 0;
      try {
        const now = Date.now();
        const hist = JSON.parse(sessionStorage.getItem("aw-lost") || "[]").filter((t) => now - t < 120000);
        hist.push(now); n = hist.length;
        sessionStorage.setItem("aw-lost", JSON.stringify(hist));
      } catch (e) { /* kein Speicher */ }
      setTimeout(() => {
        const u = new URL(location.href);
        if (n >= 3 && !PREVIEW) u.searchParams.set("renderer", "canvas");
        location.replace(u.toString());
      }, 1000 + Math.random() * 1000);
    }
    const lost = (c) => !!(c && c.isContextLost && c.isContextLost());
    setInterval(() => {
      if (recovering) return;
      if ((gl && gl.isContextLost()) || lost(ctx2d) || lost(gctx) || lost(atlas && atlas.ctx) || lost(G && G.gctx)) recover("2d");
    }, 2000);
    for (const c of [main, glowCanvas]) c.addEventListener("contextlost", () => recover("2d"));

    function layout() {
      // Vorschauen in einfacher Auflösung: spart viel Grafikspeicher bei 36 gleichzeitigen Vorschauen
      dpr = PREVIEW ? 1 : (window.devicePixelRatio || 1);
      W = Math.max(1, Math.floor(window.innerWidth * dpr));
      H = Math.max(1, Math.floor(window.innerHeight * dpr));
      main.width = W; main.height = H;

      const px = Math.max(4, Math.round(props.fontSize * dpr));
      font = px + "px " + fontStack;
      scratch.font = font;
      const mw = scratch.measureText("M").width;
      s.cw = Math.max(3, Math.round(mw));
      s.ch = Math.max(5, Math.round(px * 1.18));
      s.cols = Math.ceil(W / s.cw);
      s.rows = Math.ceil(H / s.ch);
      const n = s.cols * s.rows;
      s.chars = new Uint32Array(n).fill(32);
      s.fg = new Uint16Array(n);
      s.alpha = new Float32Array(n);
      glowCanvas.width = s.cols; glowCanvas.height = s.rows;
      glowImg = gctx.createImageData(s.cols, s.rows);
      if (RGB) {
        whiteIdx = color("#ffffff");
        s.fg.fill(whiteIdx);
        if (gl) s.rgba = new Uint8ClampedArray(n * 4);
        else {
          colorCanvas.width = s.cols; colorCanvas.height = s.rows;
          colorImg = cctx.createImageData(s.cols, s.rows);
          s.rgba = colorImg.data;
        }
      }
      if (AW.pet) AW.pet.reset();
      if (gl) glLayout();
      else atlas = makeAtlas(font, s.cw, s.ch, dpr);
      if (def.init) def.init(s);
    }

    let lookBuf = null; const inkOf = new Map();
    /** Tinte eines Zeichens: wie viel Fläche es bedeckt (0..1) */
    function ink(code) {
      let v = inkOf.get(code); if (v !== undefined) return v;
      const c = document.createElement("canvas"); c.width = 24; c.height = 40;
      const g = c.getContext("2d", { willReadFrequently: true }); g.font = "32px " + fontStack; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
      drawGlyph(g, code, 0, 0, 24, 40, 1);
      const d = g.getImageData(0, 0, 24, 40).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i];
      v = Math.min(1, a / (24 * 40 * 255) / 0.36); inkOf.set(code, v); return v;
    }
    const sorted = new Map(), lookSet = (name) => { let set = sorted.get(name); if (!set) { set = AW.looks[name].slice(); if (set[0] < 0xe100) set.sort((a, b) => ink(a) - ink(b)); sorted.set(name, set); } return set; };
    /** für Engines mit eigener Zeichenfläche (paint.js): Zeichen eines Looks von licht nach dicht, und wie man eines malt */
    AW._look = { set: lookSet, draw: drawGlyph };
    function relook(name) {
      const n = s.cols * s.rows, C = s.cols, { chars, fg, alpha, rgba } = s;
      if (!lookBuf || lookBuf.c.length !== n) lookBuf = { c: new Uint32Array(n), a: new Float32Array(n) };
      const set = lookSet(name), oc = lookBuf.c, oa = lookBuf.a, m = set.length, tile = name === "mosaik", dith = name === "raster";
      for (let i = 0; i < n; i++) {
        const a = alpha[i], c = chars[i];
        if (a <= 0.02 || c === 32) { oa[i] = 0; oc[i] = 32; continue; }
        let r, g, b; if (RGB) { r = rgba[i * 4]; g = rgba[i * 4 + 1]; b = rgba[i * 4 + 2]; } else { const q = colorSrc[fg[i]]; r = q[0]; g = q[1]; b = q[2]; }
        const v = Math.sqrt(ink(c) * a * (0.25 + 0.75 * Math.max(r, g, b) / 255));
        if (dith) { if (v < DITHER[(((i / C) | 0) & 3) * 4 + (i % C & 3)]) { oa[i] = 0; oc[i] = 32; } else { oc[i] = set[0]; oa[i] = Math.max(a, 0.75); } }
        else { oc[i] = set[Math.min(m - 1, (v * m) | 0)]; oa[i] = tile ? Math.max(0.08, v) : Math.max(a, 0.6); }
      }
      return lookBuf;
    }

    function render() {
      const { cols, rows, fg } = s, look = AW.looks[props.look] ? relook(props.look) : null;
      const chars = look ? look.c : s.chars, alpha = look ? look.a : s.alpha;
      const n = cols * rows;
      const glow = +props.glow || 0;
      const gd = glowImg.data;
      const doGlow = glow > 0.01;

      if (gl) {
        const cb = G.cellBuf, kb = G.colBuf, rgba = s.rgba;
        let lastCode = -1, lastSlot = 0;
        for (let i = 0, o = 0; i < n; i++, o += 4) {
          const a = alpha[i], c = chars[i];
          if (a <= 0.02 || c === 32) { cb[o + 2] = 0; if (doGlow) gd[o] = gd[o + 1] = gd[o + 2] = 0; continue; }
          const slot = c === lastCode ? lastSlot : (lastCode = c, lastSlot = glSlot(c));
          cb[o] = slot & 255; cb[o + 1] = slot >> 8; cb[o + 2] = a >= 1 ? 255 : (a * 255) | 0;
          let r, g, b;
          if (RGB) {
            r = rgba[o]; g = rgba[o + 1]; b = rgba[o + 2];
            if (themeLut) { const q = themeLut[lumOf(r, g, b)]; r = q[0]; g = q[1]; b = q[2]; }
          }
          else { const rgb = colorRGB[fg[i]]; r = rgb[0]; g = rgb[1]; b = rgb[2]; }
          kb[o] = r; kb[o + 1] = g; kb[o + 2] = b;
          if (doGlow) { const k = a * 0.6; gd[o] = r * k; gd[o + 1] = g * k; gd[o + 2] = b * k; }
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, cb);
        gl.activeTexture(gl.TEXTURE1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, kb);
        if (FX) {
          const q = (k) => AW.clamp(+props[k] || 0, 0, 1), under = s.under ? q("under") : 0;
          if (doGlow) { for (let o = 3; o < gd.length; o += 4) gd[o] = 255; gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glowImg); }
          if (under) { gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.under); }
          gl.uniform1f(G.u.uGlowAmt, doGlow ? AW.clamp(glow, 0, 1) : 0); gl.uniform1f(G.u.uUnderAmt, under); gl.uniform1f(G.u.uDpr, dpr); gl.uniform1f(G.u.uLine, 3 * dpr / (AW.viewScale || 1)); // verkleinerte Vorschau: gröbere Zeilen, sonst entstehen Wellenmuster
          gl.uniform3f(G.u.uFxA, q("fxScan"), q("fxCurve"), q("fxChroma")); gl.uniform3f(G.u.uFxB, q("fxVignette"), q("fxGrain"), q("fxGlitch"));
          gl.uniform1f(G.u.uTime, ((performance.now() - G.t0) / 1000) % 600);
        }
        if (AW.depth) { const k = AW._cam && performance.now() - AW._cam < 700 ? 0 : 30 * dpr, land = !!window.AsciiScene; gl.uniform4f(G.u.uTilt, AW.tilt.x * k, AW.tilt.y * k * 0.7, k ? (land ? 0.15 : 0.55) : 0, k ? (land ? 1 : 0.55) : 0); }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        const ctx = ctx2d, cw = s.cw, ch = s.ch;
        ctx.globalAlpha = 1;
        ctx.fillStyle = bgCss;
        ctx.fillRect(0, 0, W, H);
        const perRow = atlas.perRow, img = atlas.canvas;
        let lastA = -1;
        for (let y = 0, i = 0; y < rows; y++) {
          const py = y * ch;
          for (let x = 0; x < cols; x++, i++) {
            const o = i * 4;
            const a = alpha[i];
            const c = chars[i];
            if (a <= 0.02 || c === 32) { if (doGlow) gd[o] = gd[o + 1] = gd[o + 2] = 0; continue; }
            const ci = RGB ? whiteIdx : fg[i];
            const slot = atlas.slot(c, ci, colors[ci]);
            const qa = a >= 1 ? 1 : Math.round(a * 32) / 32;
            if (qa !== lastA) { ctx.globalAlpha = qa; lastA = qa; }
            ctx.drawImage(img, (slot % perRow) * cw, ((slot / perRow) | 0) * ch, cw, ch, x * cw, py, cw, ch);
            if (doGlow) {
              const k = a * 0.6;
              if (RGB) { const q = themeLut ? themeLut[lumOf(s.rgba[o], s.rgba[o + 1], s.rgba[o + 2])] : null; gd[o] = (q ? q[0] : s.rgba[o]) * k; gd[o + 1] = (q ? q[1] : s.rgba[o + 1]) * k; gd[o + 2] = (q ? q[2] : s.rgba[o + 2]) * k; }
              else { const rgb = colorRGB[fg[i]]; gd[o] = rgb[0] * k; gd[o + 1] = rgb[1] * k; gd[o + 2] = rgb[2] * k; }
            }
          }
        }
        if (RGB) {
          let img2 = colorImg;
          if (themeLut) { // Kopie einfärben, das Wallpaper arbeitet mit den Originalfarben weiter
            img2 = cctx.createImageData(cols, rows);
            for (let o = 0; o < img2.data.length; o += 4) { const q = themeLut[lumOf(colorImg.data[o], colorImg.data[o + 1], colorImg.data[o + 2])]; img2.data[o] = q[0]; img2.data[o + 1] = q[1]; img2.data[o + 2] = q[2]; img2.data[o + 3] = colorImg.data[o + 3]; }
          }
          cctx.putImageData(img2, 0, 0);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "multiply";
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(colorCanvas, 0, 0, cols * cw, rows * ch);
          ctx.globalCompositeOperation = "source-over";
        }
        if (FX) canvasFx(ctx);
      }
      if (doGlow && !(gl && FX)) {
        for (let o = 3; o < gd.length; o += 4) gd[o] = 255;
        gctx.putImageData(glowImg, 0, 0);
        glowCanvas.style.opacity = AW.clamp(glow, 0, 1);
        glowCanvas.style.display = "block";
      } else {
        glowCanvas.style.display = "none";
      }
      if (AW.depth && !(AW._cam && performance.now() - AW._cam < 700)) {
        const x = -AW.tilt.x * 17, y = -AW.tilt.y * 11, tr = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
        glowCanvas.style.transform = "scale(1.05) " + tr; if (!gl) main.style.transform = "scale(1.06) " + tr;
      }
    }

    /** Kleine Kacheln ohne WebGL: die Effekte, die auch so günstig gehen */
    function canvasFx(ctx) {
      const q = (k) => AW.clamp(+props[k] || 0, 0, 1);
      ctx.globalAlpha = 1;
      if (s.under && q("under")) { ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = q("under"); ctx.drawImage(s.under, 0, 0, W, H); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
      if (q("fxScan")) { ctx.fillStyle = "rgba(0,0,0," + q("fxScan") * 0.45 + ")"; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1); }
      if (q("fxVignette")) { const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0.3, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0," + q("fxVignette") * 0.95 + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    }

    /** Farbthema im laufenden Betrieb wechseln */
    AW._retheme = () => {
      for (let i = 0; i < colorSrc.length; i++) { colorRGB[i] = themed(colorSrc[i]); colors[i] = rgbToHex(...colorRGB[i]); }
      bgRGB = themed(hexToRgb(bgHex)); bgCss = rgbToHex(...bgRGB);
      paintPage();
      if (gl) gl.uniform3f(G.u.uBg, bgRGB[0] / 255, bgRGB[1] / 255, bgRGB[2] / 255);
      else if (atlas) atlas.reset();
      if (s.chars) render();
    };

    layout();
    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { layout(); if (AW.paused) AW._step(60, 0.05); }, 150);
    });

    let simT = 0, last = performance.now(), acc = 0;
    const frameMs = 1000 / AW.clamp(+props.fps || 30, 1, 144);
    let raf = 0;

    function updateMouse(now, dt) {
      const m = s.mouse;
      const px = M.useF ? M.fx * W : M.px, py = M.useF ? M.fy * H : M.py;
      const x = px / s.cw, y = py / s.ch;
      const k = Math.min(1, dt * 12);
      m.vx += ((x - m.x) / dt - m.vx) * k; m.vy += ((y - m.y) / dt - m.vy) * k;
      if (!M.inside) m.vx = m.vy = 0;
      m.x = x; m.y = y; m.px = px; m.py = py;
      m.inside = M.inside; m.down = M.down;
      m.active = M.inside && now - M.moved < 4000;
      m.clicks = M.clicks.map(() => ({ x, y }));
      M.clicks.length = 0;
      m.wheel = M.wheel; M.wheel = 0;
    }

    /** Ein Schritt des Wallpapers. Ein Haustier liegt darüber: vor dem nächsten Schritt kommt der alte Inhalt zurück. */
    function step(dt) {
      if (AW.pet) AW.pet.restore(s);
      def.frame(s, simT, dt);
      if (AW.pet) AW.pet.draw(s, dt, RGB);
    }

    function tick(now) {
      raf = 0;
      if (AW.paused) { last = now; return; } // Schleife ruht, bis setPaused(false)
      const elapsed = now - last;
      acc += elapsed;
      last = now;
      const now2 = AW.focus ? AW.focusNow() : null, calm = !!now2 && now2.phase === "work";
      if (acc >= (calm ? Math.max(frameMs, 62) : frameMs) - 1) { // beim Arbeiten höchstens 16 Bilder pro Sekunde
        const real = Math.min(0.1, acc / 1000);
        AW.pace += ((calm ? 0.35 : now2 ? 1.25 : 1) - AW.pace) * Math.min(1, real * 0.8);
        const dt = real * (+props.speed || 1) * AW.pace;
        easeTilt(real, s.mouse, W, H);
        acc = 0;
        simT += dt;
        updateMouse(now, Math.max(0.001, dt));
        step(dt);
        s.mouse.clicks = []; s.mouse.wheel = 0;
        render();
        if (AW.extra) AW.extra.frame(real, s.mouse, W, H);
      }
      raf = requestAnimationFrame(tick);
    }
    AW._wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    // Messwerkzeug: n Frames, Zeit für Szenenlogik und Zeichnen getrennt (ms pro Frame)
    AW._bench = (n, dt) => {
      let tf = 0, tr = 0, cells = 0;
      for (let i = 0; i < n; i++) {
        const a = performance.now(); simT += dt; step(dt);
        const b = performance.now(); render(); const c = performance.now();
        tf += b - a; tr += c - b;
      }
      for (let i = 0; i < s.alpha.length; i++) if (s.alpha[i] > 0.02 && s.chars[i] !== 32) cells++;
      return { frame: tf / n, render: tr / n, cells, cols: s.cols, rows: s.rows };
    };
    // Zusätze der App: Haustier (Einstellungen) und Clip-Aufnahme (Galerie)
    const root = ((document.querySelector('script[src*="_shared/ascii.js"]') || {}).src || "").replace(/ascii\.js.*$/, "");
    const load = (file) => new Promise((ok, no) => { const e = document.createElement("script"); e.onload = ok; e.onerror = no; e.src = root + file; document.head.appendChild(e); });
    if (query.get("pet") && !STILL && root) (window.AsciiCells ? Promise.resolve() : load("cells.js")).then(() => load("pet.js")).then(() => { AW.pet = window.AsciiPet(query.get("pet"), { floor: PREVIEW ? 0 : +query.get("petFloor") || 0, preview: PREVIEW }); }).catch(() => { /* ältere _shared-Kopie */ });
    if (query.get("clip") === "1" && root) load("clip.js");
    // Schicht über der Szene: Wetter, Effekte, zweite Szene und die Uhr des Fokus-Modus
    let extra = false;
    AW._extra = () => { if (extra || STILL || !root) return; extra = true; load("extra.js").then(() => { AW.extra = window.AsciiExtra(props, { root, preview: PREVIEW, mobile: MOBILE, query }); }).catch(() => { /* ältere _shared-Kopie */ }); };
    if (AW.focus || (props.layer && props.layer !== "none") || props.mix || query.get("wx") === "1") AW._extra();
    /** Zeichenflächen für die Aufnahme: glow liegt weichgezeichnet darüber (nur, wenn der Shader es nicht schon tut) */
    AW._surface = () => AW._shot ? { main: AW._shot, glow: AW.pet ? main : null, amount: 1, blur: 0 } : ({ main, glow: glowCanvas.style.display === "none" ? null : glowCanvas, amount: AW.clamp(+props.glow || 0, 0, 1), blur: 6 * dpr });
    AW._ready = true;
    // Zum Testen/Aufnehmen: n Schritte simulieren und einmal zeichnen.
    AW._sim = (sec) => { for (let i = 0, n = Math.round(sec * 30); i < n; i++) { AW._skip = i < n - 1; simT += 1 / 30; updateMouse(performance.now(), 1 / 30); easeTilt(1 / 30, s.mouse, W, H); step(1 / 30); if (AW.extra) AW.extra.frame(1 / 30, s.mouse, W, H); s.mouse.clicks = []; } render(); }; // Test: Zeit mit Maus vorspulen
    AW._step = (n, dt) => { for (let i = 0; i < n; i++) { AW._skip = i < n - 1; simT += dt; step(dt); } render(); };
    /** Die Galerie fragt nach einem Bild der Vorschau: Zeichen und Leuchten zusammen als kleines WebP. */
    window.addEventListener("message", (e) => {
      if (!e.data || e.data.asciilive !== "shot" || !e.source || gl) return;
      try {
        const k = Math.min(2, 640 / main.width), c = document.createElement("canvas"); c.width = Math.round(main.width * k); c.height = Math.round(main.height * k);
        const x = c.getContext("2d"); x.drawImage(AW._shot || main, 0, 0, c.width, c.height);
        if (!AW._shot && glowCanvas.style.display !== "none") { x.globalCompositeOperation = "screen"; x.globalAlpha = AW.clamp(+props.glow || 0, 0, 1); x.filter = "blur(" + 2 * k + "px) brightness(1.5)"; x.drawImage(glowCanvas, 0, 0, c.width, c.height); }
        e.source.postMessage({ asciilive: "shot", image: c.toDataURL("image/webp", 0.82) }, "*");
      } catch (err) { e.source.postMessage({ asciilive: "shot", image: null }, "*"); }
    });
    if (STILL) { AW.paused = true; if (def.stillAt) AW._step(1, def.stillAt); else AW._step(60, 0.05); }
    raf = requestAnimationFrame(tick);
    // Der Galerie sagen, dass das erste Bild steht, damit sie ihr Standbild weich ausblenden kann
    if (PREVIEW && parent !== window) { let n = 0; const seen = () => { if (n++ < 3) requestAnimationFrame(seen); else parent.postMessage({ asciilive: "drawn" }, "*"); }; seen(); }

    document.addEventListener("visibilitychange", () => { if (!document.hidden) AW._wake(); });
  };
})();
