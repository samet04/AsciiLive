/* ascii//live – Projektseite: Texte (EN/DE), Galerie mit echten Wallpapern, Vollbild-Ansicht. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const REPO = "samet04/AsciiLive";

  const CATS = {
    "Landschaften": ["Landscapes", "Landschaften"], "Gemütlich": ["Cozy", "Gemütlich"], "Japan": ["Japan", "Japan"],
    "Stadt & Sci-Fi": ["City & sci-fi", "Stadt & Sci-Fi"], "Natur": ["Nature", "Natur"], "Live & Interaktiv": ["Live & interactive", "Live & Interaktiv"],
    "Maus-Interaktiv": ["Mouse-interactive", "Maus-Interaktiv"], "Animationen": ["Animations", "Animationen"],
  };
  const ORDER = Object.keys(CATS);

  const T = {
    en: {
      navWallpapers: "Wallpapers", navFeatures: "Features", navEditor: "Editor", navFaq: "FAQ", navDownload: "Download",
      heroTitle: "Live wallpapers made of ASCII.",
      heroLead: "52 animated scenes for your Windows desktop – landscapes, cozy rooms, space, rain – drawn entirely with characters. Light on your PC, behind your icons.",
      dlSetup: "Download for Windows", seeWallpapers: "See all wallpapers", heroFine: "· free · no account · no admin rights",
      heroNow: "running now:",
      vdKicker: "Video", vdTitle: "AsciiLive in 55 seconds.", vdPlay: "Play video",
      wpKicker: "Wallpapers", wpTitle: "Every scene is just text.", wpSub: "Hover to play, click for fullscreen. What you see here is the real thing – the same wallpapers run on your desktop.",
      all: "All", mouse: "mouse", live: "live", editor: "editor",
      ftKicker: "Features", ftTitle: "Small app, lots of detail.",
      edKicker: "My desktop", edTitle: "Build your own wallpaper.", edSub: "Drag tiles onto your desktop, resize them, pick a style. Pure ASCII by default, Unicode blocks if you like.", edFrame: "my desktop – live preview",
      dlKicker: "Download", dlTitle: "Ready in a minute.", dlSub: "The installer sets everything up just for you – no admin rights, Start menu entry, clean uninstall. Prefer portable? Take the ZIP.",
      dlZip: "Portable ZIP", dlFine: "· Windows 10 / 11 (64-bit) · needs the Microsoft Edge WebView2 Runtime (built into Windows 11)", dlAll: "All releases and changelogs",
      faqTitle: "Questions & answers",
      footLicense: "CC BY-NC-SA 4.0 · made with characters", footCustom: "Make your own wallpaper", footIssues: "Report a problem",
      viewerMouse: "Move the mouse – this one reacts.", viewerAudio: "Reacts to music on your desktop (simulated here).", viewerNet: "Uses live data on your desktop.",
    },
    de: {
      navWallpapers: "Wallpaper", navFeatures: "Funktionen", navEditor: "Editor", navFaq: "FAQ", navDownload: "Download",
      heroTitle: "Live-Wallpaper aus ASCII-Zeichen.",
      heroLead: "52 animierte Szenen für deinen Windows-Desktop – Landschaften, gemütliche Räume, Weltall, Regen – komplett aus Zeichen. Sparsam und hinter deinen Symbolen.",
      dlSetup: "Für Windows herunterladen", seeWallpapers: "Alle Wallpaper ansehen", heroFine: "· kostenlos · ohne Konto · ohne Adminrechte",
      heroNow: "läuft gerade:",
      vdKicker: "Video", vdTitle: "AsciiLive in 55 Sekunden.", vdPlay: "Video abspielen",
      wpKicker: "Wallpaper", wpTitle: "Jede Szene ist nur Text.", wpSub: "Darüberfahren zum Abspielen, klicken für Vollbild. Was du hier siehst, ist echt – dieselben Wallpaper laufen auf deinem Desktop.",
      all: "Alle", mouse: "Maus", live: "live", editor: "Editor",
      ftKicker: "Funktionen", ftTitle: "Kleine App, viele Details.",
      edKicker: "Mein Desktop", edTitle: "Bau dir dein eigenes Wallpaper.", edSub: "Kacheln auf den Desktop ziehen, Größe ändern, Stil wählen. Standardmäßig reines ASCII, auf Wunsch mit Unicode-Blöcken.", edFrame: "Mein Desktop – Live-Vorschau",
      dlKicker: "Download", dlTitle: "In einer Minute startklar.", dlSub: "Der Installer richtet alles nur für dich ein – ohne Adminrechte, mit Startmenü-Eintrag und sauberer Deinstallation. Lieber portabel? Nimm die ZIP.",
      dlZip: "Portable ZIP", dlFine: "· Windows 10 / 11 (64 Bit) · benötigt die Microsoft Edge WebView2 Runtime (in Windows 11 enthalten)", dlAll: "Alle Versionen und Änderungen",
      faqTitle: "Fragen & Antworten",
      footLicense: "CC BY-NC-SA 4.0 · gemacht aus Zeichen", footCustom: "Eigenes Wallpaper bauen", footIssues: "Problem melden",
      viewerMouse: "Beweg die Maus – dieses Wallpaper reagiert.", viewerAudio: "Reagiert auf Musik auf deinem Desktop (hier simuliert).", viewerNet: "Nutzt auf dem Desktop Live-Daten.",
    },
  };

  const FEATURES = [
    ["[ ]\n[ ]", "Tile editor", "Kachel-Editor", "Clock, date, calendar, weather, countdown, system monitor, music spectrum – arranged freely.", "Uhr, Datum, Kalender, Wetter, Countdown, Systemmonitor, Musik-Spektrum – frei angeordnet."],
    [">>|", "Playlist", "Playlist", "Changes the wallpaper every few minutes, hourly, daily or at every start – in order or shuffled.", "Wechselt das Wallpaper alle paar Minuten, stündlich, täglich oder bei jedem Start – der Reihe nach oder zufällig."],
    ["^ +", "Mouse interaction", "Maus-Interaktion", "Ripples, fireflies following your pointer, a flashlight in a cave, fireworks on click.", "Wellen, Glühwürmchen, die dem Zeiger folgen, eine Taschenlampe in der Höhle, Feuerwerk per Klick."],
    ["[=][=]", "Every monitor", "Jeder Monitor", "A different wallpaper on each screen – or the playlist spreads itself across them.", "Auf jedem Bildschirm ein anderes Wallpaper – oder die Playlist verteilt sich darauf."],
    ["ctrl+alt", "Shortcuts", "Tastenkürzel", "Next, previous, pause, gallery, lock screen – global and freely assignable.", "Nächstes, vorheriges, Pause, Galerie, Sperrbildschirm – global und frei belegbar."],
    ["[#]", "Lock screen", "Sperrbildschirm", "A still image of your current wallpaper as the Windows lock screen, automatically if you like.", "Ein Standbild deines Wallpapers als Windows-Sperrbildschirm, auf Wunsch automatisch."],
    ["~1.5ms", "Light on resources", "Sparsam", "Drawn on the GPU, pauses in fullscreen or when covered, FPS limit, live usage in the settings.", "Auf der GPU gezeichnet, pausiert bei Vollbild oder verdeckt, FPS-Limit, Live-Auslastung in den Einstellungen."],
    ["a//", "Your own photos", "Eigene Fotos", "Turn any picture into an animated ASCII wallpaper – or write your own in HTML and JavaScript.", "Verwandle jedes Bild in ein animiertes ASCII-Wallpaper – oder schreib dein eigenes in HTML und JavaScript."],
  ];

  const ED_TILES = [["Clock – digital or analog", "Uhr – digital oder analog"], ["Date & calendar", "Datum & Kalender"], ["Weather & forecast", "Wetter & Vorhersage"], ["Countdown", "Countdown"],
    ["Day / year progress", "Tages- / Jahresfortschritt"], ["System monitor", "Systemmonitor"], ["Music spectrum", "Musik-Spektrum"], ["Your own text", "Eigener Text"]];

  const STATS = [["52", "wallpapers", "Wallpaper"], ["5", "languages", "Sprachen"], ["0<em>€</em>", "free, forever", "kostenlos"], ["~1.5<em>ms</em>", "per frame on the GPU", "pro Bild auf der GPU"]];

  const FAQ = [
    ["Windows says “Windows protected your PC”. Is that safe?", "Windows meldet „Der Computer wurde durch Windows geschützt“. Ist das sicher?",
      "The installer isn't digitally signed (a certificate costs money), so SmartScreen doesn't know it yet. Click <b>More info → Run anyway</b>. The whole source code is on GitHub, and the release files are built there automatically.",
      "Der Installer ist nicht digital signiert (ein Zertifikat kostet Geld), deshalb kennt SmartScreen ihn noch nicht. Klick auf <b>Weitere Informationen → Trotzdem ausführen</b>. Der komplette Quellcode liegt auf GitHub, die Release-Dateien werden dort automatisch gebaut."],
    ["Does it slow down my PC or games?", "Bremst das meinen PC oder Spiele aus?",
      "Hardly. The character grid is drawn on the GPU in one go, the frame rate is capped, and each monitor pauses as soon as a game, video or maximized window covers it. The settings show the live CPU and memory usage.",
      "Kaum. Das Zeichenraster wird auf der GPU in einem Rutsch gezeichnet, die Bildrate ist begrenzt, und jeder Monitor pausiert, sobald ein Spiel, Video oder maximiertes Fenster ihn verdeckt. Die Einstellungen zeigen CPU und Arbeitsspeicher live."],
    ["Do my desktop icons still work?", "Funktionieren meine Desktop-Symbole weiter?",
      "Yes. AsciiLive sits behind the icons, like a normal wallpaper – including the new desktop of Windows 11 24H2. Mouse-interactive wallpapers react while your icons stay clickable.",
      "Ja. AsciiLive liegt hinter den Symbolen wie ein normales Hintergrundbild – auch beim neuen Desktop von Windows 11 24H2. Maus-Wallpaper reagieren, die Symbole bleiben klickbar."],
    ["What is the WebView2 Runtime?", "Was ist die WebView2 Runtime?",
      "A component from Microsoft that renders the wallpapers. It's built into Windows 11 and up-to-date Windows 10. If it's missing, the installer tells you and links to the download.",
      "Ein Baustein von Microsoft, der die Wallpaper darstellt. In Windows 11 und aktuellem Windows 10 ist er schon drin. Fehlt er, sagt dir der Installer Bescheid und verlinkt den Download."],
    ["Does it collect any data?", "Sammelt die App Daten?",
      "No. The only network requests are the update check (one request to GitHub for the latest version, can be turned off) and weather data from Open-Meteo for the weather wallpapers.",
      "Nein. Die einzigen Netzwerkanfragen sind die Update-Prüfung (eine Anfrage an GitHub nach der neuesten Version, abschaltbar) und Wetterdaten von Open-Meteo für die Wetter-Wallpaper."],
    ["How do I uninstall it?", "Wie deinstalliere ich es?",
      "<b>Settings → Apps → AsciiLive → Uninstall</b>. Your normal wallpaper comes back right away. You can choose to keep or delete your settings.",
      "<b>Einstellungen → Apps → AsciiLive → Deinstallieren</b>. Dein normales Hintergrundbild ist sofort zurück. Einstellungen kannst du behalten oder löschen."],
    ["Can I make my own wallpaper?", "Kann ich eigene Wallpaper machen?",
      "Yes – import a photo in the app, or write one in HTML and JavaScript with the small ASCII engine. The <a class=\"link\" href=\"https://github.com/samet04/AsciiLive/blob/main/docs/CUSTOM-WALLPAPERS.md\">guide</a> explains it with a template.",
      "Ja – importier ein Foto in der App oder schreib eins in HTML und JavaScript mit der kleinen ASCII-Engine. Die <a class=\"link\" href=\"https://github.com/samet04/AsciiLive/blob/main/docs/CUSTOM-WALLPAPERS.md\">Anleitung</a> erklärt es mit einer Vorlage."],
  ];

  // Beispiel-Layout für die Editor-Demo
  const DEMO_LAYOUT = {
    v: 1,
    bg: { style: "wellen", color1: "#0b1020", color2: "#2c3d6e", dim: 0.55, charset: "ascii" },
    tiles: [
      { id: "a", type: "clock", x: 0.3, y: 0.3, mode: "digital", font: "modern", size: 2.4, h24: true, seconds: false, blink: true, color: "#ececee", accent: "#e9be43", frame: "none" },
      { id: "b", type: "date", x: 0.3, y: 0.5, format: "long", style: "spaced", size: 1, color: "#a9b4d6", frame: "none" },
      { id: "c", type: "progress", x: 0.3, y: 0.74, day: true, week: false, month: true, year: true, bar: "blocks", size: 1, color: "#c8c8d0", accent: "#e9be43", frame: "line" },
      { id: "d", type: "calendar", x: 0.76, y: 0.34, weekStart: "mo", size: 1.6, color: "#c8c8d0", accent: "#e9be43", frame: "round" },
      { id: "e", type: "spectrum", x: 0.76, y: 0.76, style: "bars", bars: 24, height: 9, size: 1, color: "#e9be43", accent: "#ff7a59", frame: "none" },
    ],
  };
  const demoUrl = () => wpUrl("kacheln", false, { p: JSON.stringify({ layout: JSON.stringify(DEMO_LAYOUT) }) });

  const HERO = ["kirschbluete", "torii", "synthwave", "polarlicht", "leuchtturm", "regennacht", "bergsee", "lagerfeuer"];

  // ------------------------------------------------------------------ Sprache
  let lang = "en";
  try { lang = localStorage.getItem("al-lang") || ((navigator.language || "").toLowerCase().startsWith("de") ? "de" : "en"); } catch (e) { lang = (navigator.language || "").toLowerCase().startsWith("de") ? "de" : "en"; }
  const L = (en, de) => (lang === "de" ? de : en);
  const t = (k) => T[lang][k] || T.en[k] || k;

  let wallpapers = [], category = "all", version = "";

  function applyTexts() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll("[data-ver]").forEach((el) => { el.textContent = version ? "v" + version : ""; });
    $("promoPlay").setAttribute("aria-label", t("vdPlay"));
    $("lang").textContent = lang === "de" ? "EN" : "DE";
    $("heroKicker").textContent = "Windows 10 / 11 · " + L("free", "kostenlos");

    $("features-list").innerHTML = FEATURES.map((f) => `<div class="feature"><div class="glyph">${esc(f[0])}</div><h3>${L(f[1], f[2])}</h3><p>${L(f[3], f[4])}</p></div>`).join("");
    $("edList").innerHTML = ED_TILES.map((x) => `<li>${L(x[0], x[1])}</li>`).join("");
    $("stats").innerHTML = STATS.map((s) => `<div class="stat reveal"><div class="v">${s[0]}</div><div class="l">${L(s[1], s[2])}</div></div>`).join("");
    $("faqList").innerHTML = FAQ.map((q) => `<details class="reveal"><summary>${L(q[0], q[1])}</summary><div class="a">${L(q[2], q[3])}</div></details>`).join("");
    renderChips(); renderGrid(); renderHeroCaption();
    observe();
  }
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

  $("lang").addEventListener("click", () => {
    lang = lang === "de" ? "en" : "de";
    try { localStorage.setItem("al-lang", lang); } catch (e) { /* egal */ }
    applyTexts();
    loadHeroFrame(true);
    $("edDemo").src = demoUrl();
  });

  // ------------------------------------------------------------------ Wallpaper
  // Kacheln: Vorschau-Modus (kleiner, 12 FPS, Standbild); groß: volle Qualität wie auf dem Desktop
  const wpUrl = (id, still, extra) => {
    const q = new URLSearchParams({ lang });
    if (still) { q.set("preview", "1"); q.set("still", "1"); }
    if (extra) for (const k in extra) q.set(k, extra[k]);
    return "wallpapers/" + id + "/index.html?" + q.toString();
  };
  const catName = (c) => (CATS[c] ? CATS[c][lang === "de" ? 1 : 0] : c);
  const sorted = () => wallpapers.slice().sort((a, b) => {
    const ra = ORDER.indexOf(a.category), rb = ORDER.indexOf(b.category);
    return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.name[lang].localeCompare(b.name[lang], lang);
  });

  function renderChips() {
    const counts = new Map();
    for (const w of wallpapers) counts.set(w.category, (counts.get(w.category) || 0) + 1);
    const cats = ORDER.filter((c) => counts.has(c));
    const chip = (key, label, n) => `<button class="chip${category === key ? " on" : ""}" data-cat="${key}">${esc(label)}<span class="n">${n}</span></button>`;
    $("chips").innerHTML = chip("all", t("all"), wallpapers.length) + cats.map((c) => chip(c, catName(c), counts.get(c))).join("");
    $("chips").querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => { category = b.dataset.cat; renderChips(); renderGrid(); }));
  }

  let shown = [];
  function renderGrid() {
    shown = sorted().filter((w) => category === "all" || w.category === category);
    const grid = $("grid");
    grid.textContent = "";
    shown.forEach((w, i) => {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.style.animationDelay = Math.min(i, 16) * 25 + "ms";
      const thumb = document.createElement("div");
      thumb.className = "thumb";
      // Standbild als fertiges Bild; das echte Wallpaper lädt erst unter der Maus
      const img = document.createElement("img");
      img.loading = "lazy"; img.decoding = "async"; img.width = 640; img.height = 360; img.alt = w.name[lang];
      img.addEventListener("error", () => { if (!f) start(true); }, { once: true });
      img.src = "thumbs/" + w.id + ".webp";
      thumb.appendChild(img);
      const badge = w.mouse ? t("mouse") : w.editor ? t("editor") : w.network || w.audio ? t("live") : "";
      if (badge) { const b = document.createElement("span"); b.className = "badge"; b.textContent = badge; thumb.appendChild(b); }
      const name = document.createElement("div"); name.className = "name"; name.textContent = w.name[lang];
      const cat = document.createElement("div"); cat.className = "cat"; cat.textContent = catName(w.category);
      tile.append(thumb, name, cat);
      let f = null, stopTimer = 0;
      function start(still) {
        clearTimeout(stopTimer);
        if (f) { f.classList.add("on"); return; }
        f = document.createElement("iframe");
        f.tabIndex = -1; f.title = w.name[lang];
        const me = f;
        f.addEventListener("load", () => setTimeout(() => me.classList.add("on"), 120), { once: true });
        f.src = wpUrl(w.id, still, still ? null : { preview: "1" });
        img.after(f);
      }
      function stop() {
        if (!f) return;
        f.classList.remove("on");
        stopTimer = setTimeout(() => { if (f) { f.remove(); f = null; } }, 350);
      }
      let hoverTimer = 0;
      tile.addEventListener("pointerenter", (e) => { if (e.pointerType === "touch") return; clearTimeout(hoverTimer); hoverTimer = setTimeout(() => start(false), 90); });
      tile.addEventListener("pointerleave", (e) => { if (e.pointerType === "touch") return; clearTimeout(hoverTimer); stop(); });
      thumb.addEventListener("pointermove", (e) => {
        const r = thumb.getBoundingClientRect();
        if (f && f.contentWindow) f.contentWindow.postMessage({ asciilive: "mouse", inside: true, down: false, fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height }, "*");
      });
      tile.addEventListener("click", () => openViewer(shown.indexOf(w)));
      grid.appendChild(tile);
    });
  }

  // ------------------------------------------------------------------ Vollbild
  let vIndex = 0, idleTimer = 0;
  function openViewer(i) {
    vIndex = (i + shown.length) % shown.length;
    const w = shown[vIndex];
    $("viewerFrame").src = wpUrl(w.id, false);
    $("viewerName").textContent = w.name[lang];
    $("viewerMeta").textContent = [catName(w.category), w.mouse ? t("viewerMouse") : w.audio ? t("viewerAudio") : w.network ? t("viewerNet") : w.desc[lang]].filter(Boolean).join(" · ");
    $("viewer").hidden = false;
    document.body.style.overflow = "hidden";
    wake();
  }
  function closeViewer() {
    $("viewer").hidden = true;
    $("viewerFrame").src = "about:blank";
    document.body.style.overflow = "";
  }
  function wake() {
    $("viewer").classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => $("viewer").classList.add("idle"), 2600);
  }
  $("viewerClose").addEventListener("click", closeViewer);
  $("viewerPrev").addEventListener("click", () => openViewer(vIndex - 1));
  $("viewerNext").addEventListener("click", () => openViewer(vIndex + 1));
  $("viewer").addEventListener("pointermove", wake);
  document.addEventListener("keydown", (e) => {
    if ($("viewer").hidden) return;
    if (e.key === "Escape") closeViewer();
    else if (e.key === "ArrowRight") openViewer(vIndex + 1);
    else if (e.key === "ArrowLeft") openViewer(vIndex - 1);
  });

  // ------------------------------------------------------------------ Hero
  let heroId = HERO[Math.floor(Math.random() * HERO.length)];
  function loadHeroFrame(reload) {
    const f = $("heroBg"), poster = $("heroPoster");
    poster.onload = () => poster.classList.add("on");
    poster.src = "thumbs/hero-" + heroId + ".webp";
    if (!reload) f.addEventListener("load", () => setTimeout(() => f.classList.add("on"), 150), { once: true });
    f.src = wpUrl(heroId, false, { fpsMax: 30 });
  }
  function renderHeroCaption() {
    const w = wallpapers.find((x) => x.id === heroId);
    $("heroCaption").innerHTML = w ? `${esc(t("heroNow"))} <b>${esc(w.name[lang])}</b>` : "";
  }

  // ------------------------------------------------------------------ Diverses
  const nav = $("nav");
  const onScroll = () => nav.classList.toggle("solid", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const reveals = new IntersectionObserver((entries) => {
    entries.forEach((e, i) => { if (e.isIntersecting) { setTimeout(() => e.target.classList.add("in"), i * 50); reveals.unobserve(e.target); } });
  }, { threshold: 0.12 });
  // Editor-Demo in Desktop-Auflösung rendern und verkleinert zeigen (sonst wirkt das Layout gedrängt)
  function fitDemo() {
    const view = document.querySelector(".frame-view"), f = $("edDemo");
    const k = view.clientWidth / 1280;
    f.style.width = "1280px"; f.style.height = "720px";
    f.style.transform = "scale(" + k + ")";
  }
  window.addEventListener("resize", fitDemo);
  function observe() { document.querySelectorAll(".reveal:not(.in)").forEach((el) => reveals.observe(el)); }

  // Hero-Wallpaper pausieren, wenn es nicht zu sehen ist (spart Akku)
  new IntersectionObserver(([e]) => {
    const f = $("heroBg");
    if (f.contentWindow) f.contentWindow.postMessage({ asciilive: "pause", paused: !e.isIntersecting }, "*");
  }).observe(document.querySelector(".hero"));

  async function loadVersion() {
    try {
      const r = await fetch("https://api.github.com/repos/" + REPO + "/releases/latest");
      if (!r.ok) return;
      const j = await r.json();
      version = String(j.tag_name || "").replace(/^v/, "");
      document.querySelectorAll("[data-ver]").forEach((el) => { el.textContent = version ? "v" + version : ""; });
    } catch (e) { /* offline oder Limit erreicht */ }
  }

  // Promo-Video: lädt erst beim Klick
  const promo = $("promo");
  $("promoPlay").addEventListener("click", () => { promo.controls = true; $("player").classList.add("playing"); promo.play(); });
  promo.addEventListener("ended", () => { promo.controls = false; $("player").classList.remove("playing"); promo.load(); });

  async function init() {
    if (window.WALLPAPERS) wallpapers = window.WALLPAPERS;
    else try { wallpapers = await (await fetch("wallpapers.json")).json(); } catch (e) { wallpapers = []; }
    applyTexts();
    loadHeroFrame(false);
    $("edDemo").src = demoUrl();
    fitDemo();
    loadVersion();
  }
  init();
})();
