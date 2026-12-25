/*
 * AsciiLive – Live-Landschaft: folgt der echten Uhrzeit (Sonnenstand, Mondphase, Sterne)
 * und auf Wunsch dem echten Wetter (Open-Meteo, ohne API-Schlüssel).
 * Lizenz: CC BY-NC-SA 4.0
 *
 *   AsciiLivescape({ weather: "auto" })   // Live-Wetter
 *   AsciiLivescape({ weather: "klar" })   // nur Tageszeit
 */
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;

  // ------------------------------------------------------------------ Astronomie (vereinfacht)
  function dayOfYear(d) { return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); }
  function isDST(d) {
    const jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
    return d.getTimezoneOffset() < Math.max(jan, jul);
  }
  /** Sonnenauf- und -untergang in lokalen Stunden (Näherung, genügt für ein Wallpaper). */
  function sunTimes(d, lat, lon) {
    const N = dayOfYear(d);
    const decl = 23.44 * Math.sin((2 * Math.PI * (284 + N)) / 365) * Math.PI / 180;
    const phi = lat * Math.PI / 180;
    const cosH = AW.clamp(-Math.tan(phi) * Math.tan(decl), -1, 1);
    const dayLen = (2 * Math.acos(cosH) * 180 / Math.PI) / 15;
    // Sonnenmittag: Zeitzone minus Längengrad, plus Sommerzeit
    const tz = -d.getTimezoneOffset() / 60;
    const noon = 12 + (tz * 15 - lon) / 15;
    return { rise: noon - dayLen / 2, set: noon + dayLen / 2, noon };
  }
  /** Mondphase 0..1 (0 = Neumond, 0.5 = Vollmond). */
  function moonPhase(d) {
    const ref = Date.UTC(2000, 0, 6, 18, 14);
    const days = (d.getTime() - ref) / 864e5;
    return ((days % 29.530588) + 29.530588) % 29.530588 / 29.530588;
  }

  // ------------------------------------------------------------------ Texte
  const TXT = {
    de: { klar: "Klar", heiter: "Überwiegend klar", wolkig: "Teils bewölkt", bedeckt: "Bedeckt", nebel: "Nebel", niesel: "Nieselregen", regen: "Regen", starkregen: "Starker Regen", schauer: "Regenschauer", schnee: "Schnee", schneeschauer: "Schneeschauer", gewitter: "Gewitter", loading: "Wetter wird geladen …", failed: "Wetter nicht verfügbar" },
    en: { klar: "Clear", heiter: "Mostly clear", wolkig: "Partly cloudy", bedeckt: "Overcast", nebel: "Fog", niesel: "Drizzle", regen: "Rain", starkregen: "Heavy rain", schauer: "Showers", schnee: "Snow", schneeschauer: "Snow showers", gewitter: "Thunderstorm", loading: "Loading weather …", failed: "Weather unavailable" },
    tr: { klar: "Açık", heiter: "Çoğunlukla açık", wolkig: "Parçalı bulutlu", bedeckt: "Kapalı", nebel: "Sis", niesel: "Çisenti", regen: "Yağmur", starkregen: "Şiddetli yağmur", schauer: "Sağanak", schnee: "Kar", schneeschauer: "Kar sağanağı", gewitter: "Gök gürültülü fırtına", loading: "Hava durumu yükleniyor …", failed: "Hava durumu alınamadı" },
    es: { klar: "Despejado", heiter: "Mayormente despejado", wolkig: "Parcialmente nublado", bedeckt: "Cubierto", nebel: "Niebla", niesel: "Llovizna", regen: "Lluvia", starkregen: "Lluvia fuerte", schauer: "Chubascos", schnee: "Nieve", schneeschauer: "Chubascos de nieve", gewitter: "Tormenta", loading: "Cargando el tiempo …", failed: "Tiempo no disponible" },
    fr: { klar: "Dégagé", heiter: "Plutôt dégagé", wolkig: "Partiellement nuageux", bedeckt: "Couvert", nebel: "Brouillard", niesel: "Bruine", regen: "Pluie", starkregen: "Forte pluie", schauer: "Averses", schnee: "Neige", schneeschauer: "Averses de neige", gewitter: "Orage", loading: "Chargement de la météo …", failed: "Météo indisponible" },
  };
  const tx = (k) => (AW.text("weather", TXT[AW.lang]) || TXT.en)[k] || TXT.de[k] || k;

  // ------------------------------------------------------------------ Wetter
  // WMO-Wettercodes → eigene Wetterarten
  function fromCode(c) {
    if (c === 0) return { kind: "klar", label: "klar", clouds: 0.05 };
    if (c <= 2) return { kind: "wolkig", label: c === 1 ? "heiter" : "wolkig", clouds: 0.45 };
    if (c === 3) return { kind: "bedeckt", label: "bedeckt", clouds: 0.9 };
    if (c === 45 || c === 48) return { kind: "nebel", label: "nebel", clouds: 0.7 };
    if (c >= 51 && c <= 57) return { kind: "regen", label: "niesel", clouds: 0.85, rain: 0.4 };
    if (c >= 61 && c <= 67) return { kind: "regen", label: c >= 65 ? "starkregen" : "regen", clouds: 0.9, rain: c >= 65 ? 1.6 : 1 };
    if (c >= 71 && c <= 77) return { kind: "schnee", label: "schnee", clouds: 0.85, snow: c >= 75 ? 1.6 : 1 };
    if (c >= 80 && c <= 82) return { kind: "regen", label: "schauer", clouds: 0.75, rain: 1.2 };
    if (c === 85 || c === 86) return { kind: "schnee", label: "schneeschauer", clouds: 0.8, snow: 1.2 };
    if (c >= 95) return { kind: "gewitter", label: "gewitter", clouds: 0.95, rain: 1.5, thunder: 1 };
    return { kind: "wolkig", label: "wolkig", clouds: 0.5 };
  }
  const MANUAL = {
    klar: fromCode(0), wolkig: fromCode(2), bedeckt: fromCode(3), nebel: fromCode(45),
    regen: fromCode(63), schnee: fromCode(73), gewitter: fromCode(95),
  };

  async function findPlace(city) {
    const g = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=" + AW.lang + "&name=" + encodeURIComponent(city)).then((r) => r.json());
    const loc = g && g.results && g.results[0];
    if (!loc) throw new Error("Ort nicht gefunden: " + city);
    return loc;
  }
  const HERE = { de: "Mein Standort", en: "My location", tr: "Konumum", es: "Mi ubicación", fr: "Ma position" };
  /** where: Ortsname oder { lat, lon } (automatischer Standort der App) */
  async function fetchWeather(where) {
    const loc = typeof where === "object" ? { name: AW.text("here", HERE[AW.lang]) || HERE.en, latitude: where.lat, longitude: where.lon } : await findPlace(where);
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + loc.latitude + "&longitude=" + loc.longitude +
      "&current=weather_code,temperature_2m,wind_speed_10m,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1";
    const w = await fetch(url).then((r) => r.json());
    const toH = (iso) => { const d = new Date(iso); return d.getHours() + d.getMinutes() / 60; };
    return {
      place: loc.name, lat: loc.latitude, lon: loc.longitude,
      code: w.current.weather_code, temp: w.current.temperature_2m, wind: w.current.wind_speed_10m,
      rise: w.daily && w.daily.sunrise ? toH(w.daily.sunrise[0]) : null, set: w.daily && w.daily.sunset ? toH(w.daily.sunset[0]) : null,
      at: Date.now(),
    };
  }

  // ------------------------------------------------------------------ Farben
  const SKY = {
    night: ["#02030a", "#060a1a", "#0c1428", "#142036"],
    dawn: ["#1a2048", "#4a3a6e", "#d87a7a", "#ffc07a"],
    day: ["#3a80e8", "#5aa0f8", "#9ccbff", "#dcefff"],
    grey: ["#3a4048", "#5a6068", "#80868c", "#a0a6aa"],
    greyNight: ["#08090c", "#121418", "#1c1e24", "#262a30"],
  };
  function mixArr(a, b, f) {
    return a.map((c, i) => { const A = AW.hexToRgb(c), B = AW.hexToRgb(b[i]); return AW.rgbToHex(AW.lerp(A[0], B[0], f), AW.lerp(A[1], B[1], f), AW.lerp(A[2], B[2], f)); });
  }
  function mixHex(a, b, f) { return mixArr([a], [b], f)[0]; }

  window.AsciiLivescape = function (cfg) {
    let S = null;
    AW.run({
      props: Object.assign({ fontSize: 12, glow: 0.5, weather: cfg.weather || "klar", city: "Berlin", latitude: 51, longitude: 10, showInfo: true, demo: false }, cfg.props || {}),
      init(s) {
        const C = s.cols, R = s.rows, rnd = AW.rng(2024);
        const water = Math.round(R * 0.76);
        const trees = [];
        for (let x = 0; x < C; x++) if (rnd() < 0.18 && (x < C * 0.3 || x > C * 0.72)) trees.push({ x, h: 3 + ((rnd() * R * 0.1) | 0) });
        S = {
          rnd, water, trees, cache: new Map(), wx: null, wxErr: null, lastFetch: 0,
          far: AS.peaks(s, 77, R * 0.66, R * 0.12, R * 0.34, 6),
          hills: AS.ridge(s, 78, water, R * 0.1, 0.02),
          stars: AS.makeStars(s, rnd, 0.012, water),
          rain: new AS.Rain(s, rnd, 1), snow: new AS.Snow(s, rnd, 1.2),
          flash: 0, bolt: null, nextBolt: 5,
          house: { x: Math.round(C * 0.78), y: 0 },
        };
        S.house.y = Math.floor(S.hills[S.house.x]) - 3;
      },
      frame(s, t, dt) {
        const p = s.props, C = s.cols, R = s.rows, P = S;
        const now = new Date();
        let hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
        if (p.demo) hour = (t * 24 / 120 + 6) % 24; // ein Tag in 2 Minuten

        // Wetter holen (alle 15 Minuten)
        let wx = MANUAL[p.weather] || MANUAL.klar;
        if (p.weather === "auto") {
          if (!P.fetching && Date.now() - P.lastFetch > 15 * 60 * 1000) {
            P.fetching = true; P.lastFetch = Date.now();
            fetchWeather(p.autoPlace && AW.location ? AW.location : p.city || "Berlin").then((w) => { P.wx = w; P.wxErr = null; }).catch((e) => { P.wxErr = String(e.message || e); P.lastFetch = Date.now() - 13 * 60 * 1000; }).finally(() => { P.fetching = false; });
          }
          if (P.wx) wx = fromCode(P.wx.code);
        }
        const here = p.autoPlace ? AW.location : null;
        const lat = P.wx ? P.wx.lat : here ? here.lat : +p.latitude, lon = P.wx ? P.wx.lon : here ? here.lon : +p.longitude;
        const st = sunTimes(now, lat, lon);
        const rise = P.wx && P.wx.rise != null && !p.demo ? P.wx.rise : st.rise;
        const set = P.wx && P.wx.set != null && !p.demo ? P.wx.set : st.set;
        // Sonnenhöhe -1..1 (0 = Horizont)
        const dayFrac = (hour - rise) / (set - rise);
        const sunAlt = dayFrac >= 0 && dayFrac <= 1 ? Math.sin(dayFrac * Math.PI) : -Math.min(1, Math.min(Math.abs(hour - rise), Math.abs(hour - set - 24), Math.abs(hour - set), Math.abs(hour + 24 - rise)) / 3);
        const light = AW.clamp((sunAlt + 0.15) / 0.55, 0, 1);       // 0 Nacht … 1 Tag
        const twilight = Math.max(0, 1 - Math.abs(sunAlt) / 0.25);   // Morgen-/Abendrot
        const overcast = AW.clamp((wx.clouds - 0.4) / 0.5, 0, 1);

        // Paletten (gecacht nach gerundeten Werten)
        const key = Math.round(light * 20) + "|" + Math.round(twilight * 10) + "|" + Math.round(overcast * 6);
        let pal = P.cache.get(key);
        if (!pal) {
          let sky = mixArr(SKY.night, SKY.day, light);
          sky = mixArr(sky, SKY.dawn, twilight * (1 - overcast * 0.7) * 0.85);
          sky = mixArr(sky, mixArr(SKY.greyNight, SKY.grey, light), overcast * 0.85);
          const shade = (dayHex, nightHex) => mixHex(nightHex, dayHex, light * (1 - overcast * 0.35));
          pal = {
            sky: AS.pal(s, sky),
            cloud: AS.pal(s, [shade("#8090a0", "#141820"), shade("#d8e0ea", "#2a303c"), shade("#ffffff", "#40485a")]),
            far: AS.pal(s, [shade("#4a5a88", "#0c1020"), shade("#7a8ab8", "#1a2038"), shade("#e8eef8", "#3a4460")]),
            hills: AS.pal(s, [shade("#1e4a2a", "#060c0a"), shade("#3a7a3a", "#0c1a14"), shade("#7ab05a", "#16281e")]),
            tree: s.color(shade("#1a3a22", "#040806")),
            sun: AS.pal(s, [mixHex("#ffd070", "#ff6a3a", twilight), "#fff0b0", "#ffffff"]),
            moon: AS.pal(s, ["#5a5a6a", "#d8d8c8", "#fffbe8"]),
            star: s.color("#e6ecff"),
            wave: s.color(shade("#c8e0f0", "#3a4a6a")),
            rainC: s.color(shade("#9ab0c8", "#4a5a78")),
            flake: s.color(shade("#ffffff", "#c8d0e0")),
            mist: s.color(shade("#e8eef4", "#5a6070")),
            house: AS.pal(s, [shade("#5a3a26", "#140c08"), shade("#a07050", "#2a1c12")]),
            win: AS.pal(s, ["#5a3a10", "#ffb84a", "#fff0c0"]),
            text: s.color(shade("#ffffff", "#c8d0e0")),
            flash: s.color("#e8ecff"),
          };
          P.cache.set(key, pal);
          if (P.cache.size > 400) P.cache.clear();
        }

        s.clear();
        // Blitz
        if (wx.thunder) {
          P.nextBolt -= dt;
          if (P.nextBolt <= 0) { P.flash = 1; P.nextBolt = 4 + P.rnd() * 10; const bx = Math.round(C * (0.2 + P.rnd() * 0.6)); P.bolt = { pts: AS.bolt(P.rnd, bx, Math.round(R * 0.2), Math.round(P.water - 2), 2), life: 0.4 }; }
        }
        P.flash = Math.max(0, P.flash - dt * 2.5);

        AS.sky(s, { pal: pal.sky, density: 0.25 + light * 0.75, y1: P.water, clouds: wx.clouds, cloudPal: pal.cloud, t, wind: 0.03, chars: light > 0.5 ? "-=+:" : ".:-", alpha: 1 + light * 0.9 });
        if (P.flash > 0.4) for (let i = 0; i < C * P.water; i += 3) if (s.alpha[i] > 0) s.fg[i] = pal.flash;
        AS.drawStars(s, P.stars, t, pal.star, (1 - light) * (1 - wx.clouds * 0.9));

        const W = C * s.cw, Hp = P.water * s.ch;
        // Sonne auf ihrer Bahn
        if (sunAlt > -0.1 && wx.clouds < 0.85) {
          const f = AW.clamp(dayFrac, -0.05, 1.05);
          AS.disc(s, W * (0.08 + f * 0.84), Hp * (0.95 - Math.max(0, sunAlt) * 0.8), Math.min(W, R * s.ch) * 0.05, pal.sun, { flat: true, halo: 1 + twilight, chars: " .oO@@" });
        }
        // Mond mit echter Phase (nachts)
        if (light < 0.6 && wx.clouds < 0.85) {
          const ph = moonPhase(now);
          const nightFrac = ((hour - set + 24) % 24) / (24 - (set - rise));
          AS.disc(s, W * (0.1 + AW.clamp(nightFrac, 0, 1) * 0.8), Hp * (0.25 + Math.abs(nightFrac - 0.5) * 0.9), Math.min(W, R * s.ch) * 0.04, pal.moon,
            { craters: true, phase: ph < 0.5 ? -ph * 4 : (1 - ph) * 4, halo: 0.6 });
        }

        AS.fillRidge(s, P.far, { pal: pal.far, chars: ".:;=+%", yEnd: P.water, key: wx.kind, light: (x, y, d) => 0.6 - d / (R * 0.5) + ((P.far[x - 1] || 0) - (P.far[x + 1] || 0)) * 0.22 + (wx.kind === "schnee" && d < 3 ? 0.35 : 0) });
        AS.fillRidge(s, P.hills, { pal: pal.hills, chars: ".:;+x", yEnd: P.water, light: (x, y, d) => 0.55 - d * 0.03 });
        for (const tr of P.trees) AS.pine(s, tr.x, Math.floor(P.hills[tr.x]) - tr.h, tr.h, pal.tree, pal.tree, 1);
        // Haus mit Licht am Abend
        const hx = P.house.x, hy = P.house.y;
        s.text(hx, hy - 2, " /\\ ", pal.house[18], 1);
        s.text(hx, hy - 1, "/__\\", pal.house[18], 1);
        s.text(hx, hy, "|  |", pal.house[12], 1);
        const lit = light < 0.45 || overcast > 0.8;
        s.put(hx + 1, hy, "#", lit ? pal.win[18] : pal.house[6], lit ? 1 : 0.8);
        if (lit && s.get(hx + 4, hy) === 32) s.put(hx + 4, hy, ".", pal.win[10], 0.4);

        AS.reflect(s, { line: P.water, t, amp: 1 + (P.wx ? Math.min(3, P.wx.wind / 10) : 0), dim: 0.45, waveCol: pal.wave });

        if (wx.kind === "nebel") { AS.mist(s, Math.round(R * 0.45), P.water + 4, t, pal.mist, 1.3, 0.04); AS.mist(s, P.water - 2, R, t + 30, pal.mist, 1, 0.06); }
        if (wx.rain) P.rain.draw(s, dt, { col: pal.rainC, wind: 0.3, alpha: 0.4 + wx.rain * 0.2, speed: 30 + wx.rain * 10 });
        if (wx.snow) P.snow.draw(s, t, dt, { col: pal.flake, wind: 0.3, speed: wx.snow });
        if (P.bolt) { P.bolt.life -= dt; if (P.bolt.life > 0.15) for (const [x, y, c] of P.bolt.pts) s.put(x, y, c, pal.flash, 1); if (P.bolt.life <= 0) P.bolt = null; }

        // Info-Zeile
        if (p.showInfo !== false && !s.preview) {
          const hh = String(Math.floor(hour)).padStart(2, "0"), mm = String(Math.floor((hour % 1) * 60)).padStart(2, "0");
          let info = hh + ":" + mm;
          if (p.weather === "auto") info += P.wx ? "  ·  " + P.wx.place + "  ·  " + Math.round(P.wx.temp) + "°C  ·  " + tx(wx.label) : "  ·  " + tx(P.wxErr ? "failed" : "loading");
          else if (p.weather !== "klar") info += "  ·  " + tx(wx.label);
          s.text(2, R - 2, info, pal.text, 0.75);
        }
      },
    });
  };
})();
