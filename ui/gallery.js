/*
 * AsciiLive – Galerie. Läuft in einer WebView2 in der Windows-App (window.chrome.webview)
 * oder im Browser über tools/devserver.py (Vorschau-Modus).
 */
(function () {
  "use strict";

  const host = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const $ = (id) => document.getElementById(id);
  const t = (...a) => I18N.t(...a), M = window.AsciiMotion;

  const CATEGORY_ORDER = ["Neon", "Pixel-Art", "Aufwendig (3D)", "Spiele", "Zeichnungen", "Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Terminal", "Festlich", "Live & Interaktiv", "Maus-Interaktiv", "Animationen", "Community", "Eigene Videos", "Eigene Fotos", "Eigene"];

  const state = {
    wallpapers: [],
    monitors: [],        // [{ id, label, primary, x, y, w, h, wallpaper }]
    paused: false,
    span: false,         // ein Bild über alle Monitore
    settings: {},
    lang: "de",
    selected: null,
    target: "all",       // "all" oder Monitor-Id
    category: "all",     // "all" oder Kategorie (deutscher Schlüssel)
    view: "library",
    values: {},
    version: "",
    playlist: { enabled: false, items: [], interval: 30, shuffle: false, perMonitor: false },
    hotkeys: {},
    hotkeyStatus: {},
    dayNight: { enabled: false, day: "builtin/bergsee", night: "builtin/polarlicht", bySun: false, dayStart: "07:00", nightStart: "19:00" },
    accent: "#0078d4",   // Akzentfarbe von Windows
    loc: null,           // "Breite,Länge", wenn der automatische Standort an ist
  };
  const PLAYLIST = "__playlist"; // Pseudo-Kategorie in der Seitenleiste

  // ------------------------------------------------------------------ Kommunikation
  function send(cmd, data) {
    const msg = Object.assign({ cmd }, data || {});
    if (host) host.postMessage(msg); else devHandle(msg);
  }

  const EFFECTS = ["fxScan", "fxCurve", "fxChroma", "fxVignette", "fxGrain", "fxGlitch"];
  const LOOKS = ["original", "ascii", "dicht", "zahlen", "binaer", "buchstaben", "bloecke", "punkte", "mosaik", "raster", "linien", "schraffur", "rauten", "kreuz"], NO_LOOK = ["uhr", "kacheln", "zitate", "schriftzug"];
  let fxOpen = false, mixOpen = false, entered = false;
  /** „Mischen“: ein Effekt oder das echte Wetter über der Szene, bei mitgelieferten Wallpapern auch eine zweite Szene */
  const GOOD = ["neonqualle", "neonkoi", "quallen", "matrix", "feuerwerk", "neonwal", "phoenix", "neongalaxie", "schmetterlinge", "neonkolibri", "pusteblume", "gluehwuermchen", "sternbilder", "neonaxolotl", "neonkrake", "schwarm", "polarlicht", "tinte"];
  function mixProps(w, p) {
    const auto = !!state.settings.weatherAll, builtin = w.source === "builtin", live = auto || state.settings.weatherCity || state.loc, names = (list) => list.map((v) => ({ value: v, key: "ly" + v }));
    p.layer = { type: "select", default: "", grp: "mix", options: [...(auto ? [{ value: "", key: "lylive" }, { value: "none", key: "lynone" }] : [{ value: "", key: "lynone" }]), ...names(AsciiConnect.LAYERS.filter((v) => v !== "live" || (live && !auto)))] };
    p.layerA = { type: "slider", min: 0.2, max: 1.5, step: 0.05, default: 1, grp: "mix", when: auto ? { layer: "!none" } : { layer: "!" } };
    if (!builtin || w.manifest.game) return;
    const rank = (x) => { const i = GOOD.indexOf(x.id.slice(8)); return i < 0 ? 99 : i; }, all = state.wallpapers.filter((x) => x.source === "builtin" && x.id !== w.id && x.manifest && !x.manifest.game && !["kacheln", "zitate", "taschenrechner"].includes(x.id.slice(8)));
    p.mix = { type: "select", default: "", grp: "mix", options: [{ value: "", key: "mixnone" }, ...all.sort((a, b) => rank(a) - rank(b) || wName(a).localeCompare(wName(b), state.lang)).map((x) => ({ value: x.id.slice(8), label: wName(x) }))], note: "mixSub" };
    p.mixA = { type: "slider", min: 0.1, max: 1, step: 0.05, default: 0.8, grp: "mix", when: { mix: "!" } };
  }
  /** Was es unter Linux nicht gibt, steht dort auch nicht in den Einstellungen */
  function onLinux(can) {
    I18N.variant = "Linux"; state.canSpan = !!can.span;
    for (const e of document.querySelectorAll("[data-windows]")) e.hidden = true;
    for (const e of document.querySelectorAll("[data-needs-hotkeys]")) e.hidden = !can.hotkeys;
  }
  function onMessage(msg) {
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "state") {
      state.wallpapers = msg.wallpapers || [];
      state.monitors = msg.monitors || [];
      state.paused = !!msg.paused;
      const wasSpan = state.span; state.span = !!msg.span;
      state.settings = msg.settings || {};
      state.version = msg.version || "";
      if (msg.playlist) state.playlist = Object.assign(state.playlist, msg.playlist);
      if (msg.hotkeys) state.hotkeys = msg.hotkeys;
      state.hotkeyStatus = msg.hotkeyStatus || {};
      if (msg.dayNight) state.dayNight = msg.dayNight;
      if (msg.accent) state.accent = msg.accent;
      if (msg.store) $("rowUpdates").hidden = $("saverSection").hidden = true; // Version aus dem Microsoft Store: Updates kommen von dort
      if (msg.platform === "linux") onLinux(msg.linux || {});
      state.loc = msg.loc || null;
      const langChanged = msg.lang && msg.lang !== state.lang;
      state.lang = msg.lang || state.lang;
      I18N.set(state.lang);
      for (const w of state.wallpapers) if (w.manifest) { // Bildeffekte der Engine: Regler für jedes Wallpaper
        const p = w.manifest.properties || (w.manifest.properties = {});
        // Zeichen-Look; Videos, Fotos und Szenen aus frei gesetzten Zeichen ("free") haben einen eigenen Zeichensatz, Uhr, Kacheln und Zitate müssen lesbar bleiben
        if (!p.charset && !p.look && !w.manifest.free && !NO_LOOK.includes(w.id.split("/").pop())) p.look = { type: "select", default: "original", options: LOOKS.map((v) => ({ value: v })), fx: true, tr: "lk" };
        mixProps(w, p);
        for (const k of EFFECTS) if (!p[k]) p[k] = { type: "slider", min: 0, max: 1, step: 0.05, default: 0, fx: true };
      }
      for (const w of state.wallpapers) state.values[w.id] = Object.assign({}, w.values || {});
      if (state.span && !wasSpan) state.target = "span";
      if (state.target !== "all" && !(state.target === "span" && multi()) && !state.monitors.some((m) => m.id === state.target)) state.target = "all";
      if (state.category !== "all" && state.category !== PLAYLIST && !state.wallpapers.some((w) => cat(w) === state.category)) state.category = "all";
      if (msg.select && byId(msg.select)) state.selected = msg.select;
      if (!state.selected || !byId(state.selected)) state.selected = (byId(firstActive()) || {}).id || (sorted()[0] && sorted()[0].id);
      applyTheme();
      renderAll(langChanged);
      if (!entered) { entered = true; M.enter(); }
      if (msg.select) scrollToTile(msg.select);
    } else if (msg.type === "status") {
      state.monitors = msg.monitors || state.monitors;
      state.paused = !!msg.paused; if ("span" in msg) state.span = !!msg.span;
      renderMonitors(); renderNow(); renderTileStates(); renderDetailState();
    } else if (msg.type === "release") { // wird gleich gelöscht: alle Vorschauen davon schließen, damit die Datei frei ist
      if (state.selected === msg.id) $("bigPreview").src = "about:blank";
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].id === msg.id) queue.splice(i, 1);
      document.querySelectorAll("iframe.shot").forEach((f) => { if (f.dataset.id === msg.id) f.src = "about:blank"; });
      $("nowFrame").src = "about:blank"; delete $("nowFrame").dataset.src;
      const el = tileOf(msg.id); if (el) { el.classList.add("leaving"); el.querySelectorAll("iframe").forEach((f) => f.remove()); }
    } else if (msg.type === "openEditor") {
      openEditor(msg.id);
    } else if (msg.type === "import") {
      const box = $("importBox"); box.hidden = !!msg.done;
      if (!msg.done) { $("importName").textContent = msg.name || ""; const p = Math.max(0, Math.min(100, msg.percent || 0)); $("importBar").style.width = p + "%"; $("importText").textContent = t(p > 0 ? "importWorking" : "importReading", Math.round(p)); }
    } else if (msg.type === "toast") {
      toast(msg.text);
    } else if (msg.type === "hotkeys") {
      state.hotkeys = msg.hotkeys || state.hotkeys;
      state.hotkeyStatus = msg.hotkeyStatus || {};
      if ("hotkeysEnabled" in msg) state.settings.hotkeysEnabled = msg.hotkeysEnabled;
      renderSettings();
    } else if (msg.type === "perf") {
      renderPerf(msg);
    } else if (msg.type === "location") {
      state.loc = msg.loc || null;
      refreshPreview();
    }
  }
  if (host) host.addEventListener("message", (e) => onMessage(e.data));

  // ------------------------------------------------------------------ Hilfen
  const byId = (id) => state.wallpapers.find((w) => w.id === id);
  const cat = (w) => (w.source === "community" ? "Community" : (w.manifest && w.manifest.category) || "Eigene");
  const loc = (w) => (state.lang !== "de" && w.manifest.i18n && (w.manifest.i18n[state.lang] || w.manifest.i18n.en)) || {}; // ältere eigene Dateien kennen nur fünf Sprachen
  const wName = (w) => loc(w).name || w.manifest.name;
  const wDesc = (w) => loc(w).description || w.manifest.description || "";
  const removable = (w) => w.source === "user" || w.source === "community";
  const multi = () => state.monitors.length > 1;
  const monitorsWith = (id) => state.monitors.filter((m) => m.wallpaper === id);
  const firstActive = () => (state.monitors.find((m) => m.wallpaper) || {}).wallpaper;
  const monNum = (m) => String(state.monitors.indexOf(m) + 1);
  const monName = (m) => t("monitor", monNum(m));

  function sorted() {
    const rank = (c) => { const i = CATEGORY_ORDER.indexOf(c); return i < 0 ? 100 : i; };
    return state.wallpapers.slice().sort((a, b) => rank(cat(a)) - rank(cat(b)) || cat(a).localeCompare(cat(b)) || wName(a).localeCompare(wName(b), state.lang));
  }

  function activeOnTarget() {
    if (state.target === "span" ? !state.span : state.span) return null;
    if (state.target !== "all" && state.target !== "span") return (state.monitors.find((m) => m.id === state.target) || {}).wallpaper || null;
    const ids = [...new Set(state.monitors.map((m) => m.wallpaper || null))];
    return ids.length === 1 ? ids[0] : null;
  }

  function defaults(w) {
    const out = {}, props = (w.manifest && w.manifest.properties) || {};
    for (const k in props) if ("default" in props[k]) out[k] = props[k].default;
    return out;
  }
  function diffValues(w) {
    const d = defaults(w), v = state.values[w.id] || {}, out = {};
    for (const k in v) if (JSON.stringify(v[k]) !== JSON.stringify(d[k])) out[k] = v[k];
    return out;
  }
  /** still: als Standbild laden, abgespielt wird erst beim Darüberfahren (spart CPU). */
  function previewUrl(w, still) {
    const q = new URLSearchParams({ preview: "1", lang: state.lang });
    if (still) q.set("still", "1");
    for (const k in w.query || {}) q.set(k, w.query[k]);
    if (themeValue()) q.set("theme", themeValue());
    if (state.loc && w.source !== "community") q.set("loc", state.loc); // wie auf dem Desktop: Fremde erfahren den Standort nicht
    if (!still) { // nur wo es läuft: Haustier, räumliche Tiefe, Wetter
      if (state.settings.pet) q.set("pet", state.settings.pet);
      if (state.settings.depth > 0) q.set("depth", state.settings.depth);
      if (w.source === "builtin" && state.settings.seasonAll) q.set("rs", "1");
      if (w.source === "builtin" && state.settings.trueBlack) q.set("bk", "1");
      if (w.source === "builtin") { if (state.settings.weatherAll) q.set("wx", "1"); if (state.settings.weatherCity && !state.settings.weatherAuto) q.set("city", state.settings.weatherCity); }
    }
    const vals = diffValues(w);
    if (Object.keys(vals).length) q.set("p", JSON.stringify(vals));
    return w.url + "?" + q.toString();
  }

  let toastTimer = 0;
  function toast(text) {
    const el = $("toast");
    el.textContent = text; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2800);
  }
  function debounce(fn, ms) { let h = 0; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; }
  function scrollToTile(id) {
    const el = document.querySelector('.tile[data-id="' + CSS.escape(id) + '"]');
    if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  // ------------------------------------------------------------------ Darstellung (Hell/Dunkel)
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  function applyTheme() {
    const pref = state.settings.theme || "system";
    const dark = pref === "dark" || (pref === "system" && media.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (host) send("titlebar", { dark });
  }
  media.addEventListener("change", applyTheme);

  // ------------------------------------------------------------------ Farbthemen (färben alle Wallpaper um)
  const COLOR_THEMES = [["", "ctOriginal", null], ["accent", "ctAccent", null], ["amber", "ctAmber", "#ffb020"], ["green", "ctGreen", "#37ff6b"], ["ice", "ctIce", "#6cc8ff"],
    ["rose", "ctRose", "#ff6fa8"], ["violet", "ctViolet", "#a988ff"], ["mono", "ctMono", "#dcdce2"]];
  const themeValue = () => (state.settings.colorTheme === "accent" ? state.accent : state.settings.colorTheme || "");
  const RAINBOW = "conic-gradient(#ff5a5a, #ffd24a, #5ae08a, #5ab8ff, #b07aff, #ff5a5a)";
  function dotStyle(key) {
    const c = COLOR_THEMES.find((x) => x[0] === key);
    return key === "accent" ? state.accent : c ? c[2] || RAINBOW : key;
  }
  const pushTheme = debounce(() => send("setting", { key: "colorTheme", value: state.settings.colorTheme }), 250);
  function setColorTheme(v) {
    state.settings.colorTheme = v;
    renderColorThemes();
    pushTheme();
    // laufende Vorschauen sofort umfärben, ohne neu zu laden
    document.querySelectorAll("iframe").forEach((f) => {
      try { f.contentWindow.postMessage({ asciilive: "theme", theme: themeValue() }, "*"); } catch (e) { /* noch leer */ }
      if (f.dataset.src) f.dataset.src = "";
    });
    updateThumbs();
  }
  function renderColorThemes() {
    const cur = state.settings.colorTheme || "";
    $("ctDot").style.background = dotStyle(cur);
    const pop = $("ctPop");
    pop.textContent = "";
    const head = document.createElement("p"); head.className = "ct-head"; head.textContent = t("colorsSub"); pop.appendChild(head);
    const item = (key, label) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ct-item" + (cur === key ? " active" : "");
      const d = document.createElement("span"); d.className = "ct-dot"; d.style.background = dotStyle(key);
      const n = document.createElement("span"); n.textContent = label;
      b.append(d, n);
      b.addEventListener("click", (e) => { e.stopPropagation(); setColorTheme(key); });
      pop.appendChild(b);
    };
    for (const [key, label] of COLOR_THEMES) item(key, t(label));
    const custom = document.createElement("label");
    const isCustom = cur.startsWith("#");
    custom.className = "ct-item" + (isCustom ? " active" : "");
    const inp = document.createElement("input"); inp.type = "color"; inp.value = isCustom ? cur : "#e9be43";
    inp.addEventListener("input", () => {
      // beim Ziehen im Farbwähler nicht neu aufbauen, sonst schließt er sich
      state.settings.colorTheme = inp.value;
      $("ctDot").style.background = inp.value;
      pushTheme();
      document.querySelectorAll("iframe").forEach((f) => { try { f.contentWindow.postMessage({ asciilive: "theme", theme: inp.value }, "*"); } catch (e) { /* leer */ } });
    });
    inp.addEventListener("change", () => setColorTheme(inp.value));
    const cn = document.createElement("span"); cn.textContent = t("ctCustom");
    custom.append(inp, cn);
    pop.appendChild(custom);
  }
  function toggleColors(open) {
    $("ctPop").hidden = !open;
    $("ctBtn").setAttribute("aria-expanded", String(open));
  }

  // ------------------------------------------------------------------ Tag & Nacht
  function renderDayNight() {
    const dn = state.dayNight;
    for (const [id, key] of [["dnDay", "day"], ["dnNight", "night"]]) {
      const sel = $(id);
      sel.textContent = "";
      let group = null, last = null;
      for (const w of sorted()) {
        if (cat(w) !== last) { last = cat(w); group = document.createElement("optgroup"); group.label = I18N.category(last); sel.appendChild(group); }
        const o = document.createElement("option"); o.value = w.id; o.textContent = wName(w); group.appendChild(o);
      }
      sel.value = dn[key];
    }
    $("dnOn").checked = !!dn.enabled;
    $("dnBySun").checked = !!dn.bySun;
    $("dnDayStart").value = dn.dayStart; $("dnNightStart").value = dn.nightStart;
    $("dnGroup").classList.toggle("off", !dn.enabled);
    document.querySelectorAll(".dn-time").forEach((el) => { el.hidden = !!dn.bySun; });
  }
  function sendDayNight() {
    state.dayNight = { enabled: $("dnOn").checked, day: $("dnDay").value, night: $("dnNight").value, bySun: $("dnBySun").checked, dayStart: $("dnDayStart").value || "07:00", nightStart: $("dnNightStart").value || "19:00" };
    renderDayNight();
    send("dayNight", { dayNight: state.dayNight });
  }

  // ------------------------------------------------------------------ Rendering
  function renderAll(full) {
    I18N.apply();
    $("search").placeholder = t("search");
    renderNav();
    renderMonitors();
    renderGrid();
    renderDetail(false, true);
    renderNow();
    renderSettings();
    renderView();
  }

  let lastView = null;
  function renderView() {
    const from = lastView, deep = (v) => (v === "library" ? 0 : v === "community" ? 1 : 2);
    lastView = state.view;
    $("libraryView").hidden = state.view !== "library";
    $("settingsView").hidden = state.view !== "settings";
    $("editorView").hidden = state.view !== "editor";
    $("videoView").hidden = state.view !== "video";
    $("communityView").hidden = state.view !== "community";
    if (state.view !== "editor" && $("edFrame") && $("edFrame").getAttribute("src") && $("edFrame").getAttribute("src") !== "about:blank") { $("edFrame").src = "about:blank"; renderDetail(); }
    if (state.view === "video" && window.AsciiVideoEditor) requestAnimationFrame(window.AsciiVideoEditor.relayout);
    if (state.view === "editor" && window.AsciiEditor) requestAnimationFrame(window.AsciiEditor.relayout);
    $("detail").hidden = state.view !== "library";
    document.querySelector(".app").dataset.view = state.view;
    $("btnSettings").classList.toggle("active", state.view === "settings");
    watchPerf(state.view === "settings");
    if (from && from !== state.view) { // tiefer hinein von rechts, zurück von links
      const dir = Math.sign(deep(state.view) - deep(from)) || 1; M.page($(state.view + "View"), dir);
      if (state.view === "library") M.move($("detail"), [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }], 420, M.SOFT);
    }
  }

  /** Animation neu starten (Klasse entfernen, Layout erzwingen, wieder setzen). */
  function replay(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /** Markierung in der Seitenleiste zur aktiven Kategorie gleiten lassen. */
  function moveIndicator(ind) {
    const active = $("nav").querySelector("button.active");
    if (!active) { ind.style.opacity = "0"; return; }
    const first = !ind.dataset.ready;
    if (first) ind.style.transition = "none";
    ind.style.transform = "translateY(" + active.offsetTop + "px)";
    ind.style.height = active.offsetHeight + "px";
    ind.style.opacity = "1";
    if (first) { void ind.offsetWidth; ind.style.transition = ""; ind.dataset.ready = "1"; }
  }

  /** Das alte Raster weicht zur einen Seite, das neue kommt von der anderen (Richtung wie in der Seitenleiste) */
  function openCategory(key) {
    if (state.category === key && state.view === "library") { $("scroll").scrollTo({ top: 0, behavior: M.calm ? "auto" : "smooth" }); return; }
    const here = state.view === "library", at = (k) => [...$("nav").querySelectorAll("button")].findIndex((b) => b.dataset.key === k), dir = Math.sign(at(key) - at(state.category)) || 1, g = $("grid");
    state.category = key; state.view = "library"; const n = M.turn(g);
    if (!here) { renderNav(); renderGrid(); renderView(); $("scroll").scrollTop = 0; return; }
    renderNav(); M.move($("pageTitle"), [{ opacity: 0, transform: `translateY(${10 * dir}px)` }, { opacity: 1, transform: "none" }], 320, M.SOFT);
    M.move(g, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${-16 * dir}px)` }], 110, M.OUT).then(() => { if (g._turn !== n) return; renderGrid(); $("scroll").scrollTop = 0; M.arrive(g, 0, 26 * dir); });
  }

  function renderNav() {
    const nav = $("nav");
    let ind = nav.querySelector(".nav-indicator");
    if (!ind) { ind = document.createElement("li"); ind.className = "nav-indicator"; ind.setAttribute("aria-hidden", "true"); nav.appendChild(ind); }
    nav.querySelectorAll("li:not(.nav-indicator)").forEach((el) => el.remove());
    const counts = new Map();
    for (const w of state.wallpapers) counts.set(cat(w), (counts.get(cat(w)) || 0) + 1);
    const cats = [...counts.keys()].sort((a, b) => {
      const ra = CATEGORY_ORDER.indexOf(a), rb = CATEGORY_ORDER.indexOf(b);
      return (ra < 0 ? 100 : ra) - (rb < 0 ? 100 : rb) || a.localeCompare(b);
    });
    const item = (key, label, count) => {
      const li = document.createElement("li");
      const b = document.createElement("button"); b.dataset.key = key;
      b.className = state.view === "library" && state.category === key ? "active" : "";
      const s1 = document.createElement("span"); s1.textContent = label;
      const s2 = document.createElement("span"); s2.className = "count"; s2.textContent = count;
      b.append(s1, s2);
      b.addEventListener("click", () => {
        openCategory(key);
      });
      li.appendChild(b);
      nav.appendChild(li);
    };
    item("all", t("all"), state.wallpapers.length);
    item(PLAYLIST, t("playlist"), playlistIds().length);
    if (window.AsciiExtras) window.AsciiExtras.navItem(nav);
    const sep = document.createElement("li"); sep.className = "sep"; nav.appendChild(sep);
    for (const c of cats) item(c, I18N.category(c), counts.get(c));
    moveIndicator(ind);
    $("pageTitle").textContent = state.category === "all" ? t("all") : state.category === PLAYLIST ? t("playlist") : I18N.category(state.category);
  }

  function renderMonitors() {
    const box = $("monitors");
    box.hidden = !multi();
    box.textContent = "";
    if (!multi()) { state.target = "all"; return; }
    const btn = (id, label, title, on) => {
      const b = document.createElement("button");
      b.className = state.target === id ? "active" : "";
      b.title = title;
      if (on !== undefined) { const d = document.createElement("span"); d.className = "dot" + (on ? " on" : ""); b.appendChild(d); }
      b.appendChild(document.createTextNode(label));
      b.addEventListener("click", () => setTarget(id));
      box.appendChild(b);
    };
    btn("all", t("allMonitors"), t("applyAll"));
    if (state.canSpan !== false) btn("span", t("spanShort"), t("spanSub"));
    for (const m of state.monitors) {
      const w = byId(m.wallpaper);
      btn(m.id, monNum(m), monName(m) + " · " + m.w + "×" + m.h + (m.primary ? " · " + t("primary") : "") + " — " + (w ? wName(w) : t("off")), !!w);
    }
  }

  function matches(w, q) {
    if (!q) return true;
    const m = w.manifest, l = loc(w);
    return [wName(w), wDesc(w), m.name, m.author, (m.tags || []).join(" "), I18N.category(cat(w))].join(" ").toLowerCase().includes(q);
  }

  document.addEventListener("submit", (e) => e.preventDefault()); // Eingabetaste in einem Feld

  // ------------------------------------------------------------------ Vorschaubilder
  // Kacheln zeigen fertige Bilder (ui/thumbs). Eine eigene Seite pro Kachel wären bei 80 Hintergründen über 20 WebGL-Flächen;
  // der Browser erlaubt etwa 16 und lässt dann Vorschauen verschwinden. Live läuft nur die Kachel unter der Maus.
  // Weicht ein Hintergrund vom Bild ab (Farbthema, eigene Einstellungen, eigene Dateien, Uhrzeit), wird es neu aufgenommen:
  // nacheinander in zwei unsichtbaren Fenstern und nur für Kacheln, die zu sehen sind.
  const TIMELY = ["uhr", "kacheln", "zitate", "tageszeit", "live-wetter", "jahreszeiten"]; // zeigen Uhrzeit, Wetter oder eigene Texte
  const shots = new Map(), queue = []; let shooting = 0;
  const short = (w) => w.id.split("/").pop();
  const stockImage = (w) => (w.source === "builtin" ? "thumbs/" + short(w) + ".webp" : "");
  const needsShot = (w) => w.source !== "builtin" || !!themeValue() || TIMELY.includes(short(w)) || Object.keys(diffValues(w)).length > 0;
  const seen = new IntersectionObserver((list) => { for (const e of list) { e.target.inView = e.isIntersecting; if (e.isIntersecting) updateThumb(e.target); } }, { root: null, rootMargin: "250px" });

  function updateThumb(tile) {
    const w = byId(tile.dataset.id); if (!w) return;
    const img = tile.querySelector("img.still"), show = (src) => { if (src && img.getAttribute("src") !== src) img.src = src; };
    if (!needsShot(w)) return show(stockImage(w));
    const url = previewUrl(w, true), hit = shots.get(url);
    if (hit) show(hit.image); else if (!img.getAttribute("src")) show(stockImage(w));
    if (hit && !(TIMELY.includes(short(w)) && Date.now() - hit.at > 300000)) return;
    if (tile.inView && !queue.some((q) => q.url === url)) { queue.push({ url, id: w.id, late: w.source !== "builtin" || short(w) === "live-wetter" }); nextShot(); }
  }
  const updateThumbs = () => document.querySelectorAll(".tile").forEach(updateThumb);
  const tileOf = (id) => document.querySelector('.tile[data-id="' + CSS.escape(id) + '"]');

  function nextShot() {
    while (shooting < 2 && queue.length) {
      const job = queue[0], tile = tileOf(job.id), w = byId(job.id);
      // inzwischen weggescrollt oder überholt (anderes Farbthema, andere Werte)
      if (!tile || !tile.inView || previewUrl(w, true) !== job.url) { queue.shift(); continue; }
      queue.shift(); shooting++; shoot(job);
    }
  }
  /** Das Bild kommt aus dem Wallpaper, also vielleicht von Fremden: nur eingebettete Bilddaten, nie eine Adresse. */
  const isShot = (s) => typeof s === "string" && s.length < 8e6 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
  function shoot(job) {
    const f = document.createElement("iframe"); let timer = 0, tries = 0, got = false;
    f.className = "shot"; f.dataset.id = job.id; f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); f.setAttribute("sandbox", "allow-scripts allow-same-origin");
    const ask = () => { tries++; try { f.contentWindow.postMessage({ asciilive: "shot" }, "*"); } catch (e) { /* noch leer */ } timer = setTimeout(() => (tries < (job.late ? 6 : 8) ? ask() : done()), job.late ? 700 : 400); };
    const answer = (e) => {
      if (e.source !== f.contentWindow || !e.data || e.data.asciilive !== "shot" || !isShot(e.data.image)) return;
      got = true; shots.set(job.url, { image: e.data.image, at: Date.now() });
      if (shots.size > 300) shots.delete(shots.keys().next().value);
      const tile = tileOf(job.id); if (tile) updateThumb(tile);
      if (!job.late || tries >= 4) done(); // Fotos, Videos und Wetter laden nach: ein paar Mal nachfassen
    };
    let over = false;
    function done() {
      if (over) return; over = true;
      clearTimeout(timer); clearTimeout(limit); window.removeEventListener("message", answer); f.remove(); shooting--;
      if (!got) { shots.set(job.url, { image: "", at: Date.now() }); const tile = tileOf(job.id), w = byId(job.id); 
        if (tile && w && w.source !== "builtin" && !tile.querySelector("iframe")) { // eigenes Wallpaper ohne unsere Engine: Seite direkt zeigen
          const own = document.createElement("iframe"); own.className = "on"; own.tabIndex = -1; own.title = ""; own.setAttribute("sandbox", "allow-scripts allow-same-origin"); own.src = job.url;
          tile.querySelector(".thumb").appendChild(own);
        }
      }
      nextShot();
    }
    const limit = setTimeout(done, 9000);
    window.addEventListener("message", answer);
    f.addEventListener("load", () => { clearTimeout(timer); timer = setTimeout(ask, 60); });
    f.src = job.url; document.body.appendChild(f);
  }

  /** Live-Vorschau in einer Kachel, solange die Maus darauf steht */
  function liveOnHover(tile, thumb, w) {
    let f = null, wait = 0;
    const start = () => {
      if (f) return;
      const me = (f = document.createElement("iframe")); me.tabIndex = -1; me.title = ""; me.setAttribute("sandbox", "allow-scripts allow-same-origin");
      me.addEventListener("load", () => setTimeout(() => me.classList.add("on"), 140), { once: true });
      me.src = previewUrl(w); thumb.querySelector("img.still").after(me);
    };
    const stop = () => { clearTimeout(wait); const old = f; f = null; if (old) { old.classList.remove("on"); setTimeout(() => old.remove(), 220); } };
    tile.addEventListener("pointerenter", () => { clearTimeout(wait); wait = setTimeout(start, 130); });
    tile.addEventListener("pointerleave", stop);
    return () => f;
  }

  /**
   * Vorschauen sind Standbilder und laufen nur, solange die Maus darüber ist.
   * el: Bereich, der auf die Maus reagiert; getFrame: das Iframe darin.
   */
  function playOnHover(el, getFrame) {
    const set = (paused) => { const f = getFrame(); if (f && f.contentWindow) f.contentWindow.postMessage({ asciilive: "pause", paused }, "*"); };
    el.addEventListener("pointerenter", () => set(false));
    el.addEventListener("pointerleave", () => set(true));
    // falls die Maus schon darüber ist, während die Vorschau lädt
    const f = getFrame();
    if (f) f.addEventListener("load", () => { if (el.matches(":hover")) set(false); });
  }

  function renderGrid(animate) {
    const grid = $("grid"), old = animate === "glide" ? M.remember(grid) : null;
    const q = $("search").value.trim().toLowerCase();
    const inPl = state.category === PLAYLIST;
    const list = inPl
      ? playlistIds().map(byId).filter((w) => matches(w, q))
      : sorted().filter((w) => (state.category === "all" || cat(w) === state.category) && matches(w, q));
    $("empty").hidden = list.length > 0;
    $("empty").textContent = inPl && !q ? t("plEmpty") : t("noResults");
    $("plBar").hidden = !inPl;
    if (inPl) renderPlaylistBar();
    grid.classList.toggle("reorder", inPl && !q);
    seen.disconnect();
    grid.textContent = "";
    let group = null;
    list.forEach((w, i) => {
      if (state.category === "all" && cat(w) !== group) { // unter "Alle": eine Überschrift je Kategorie
        group = cat(w); const key = group;
        const h = document.createElement("h2"), b = document.createElement("button"), n = document.createElement("span");
        h.className = "group-head"; b.type = "button"; b.textContent = I18N.category(key); n.textContent = list.filter((x) => cat(x) === key).length;
        b.append(n); b.addEventListener("click", () => openCategory(key));
        h.appendChild(b); grid.appendChild(h);
      }
      const el = makeTile(w);
      el.style.setProperty("--i", Math.min(i, 16));
      if (inPl) {
        const n = document.createElement("span"); n.className = "pl-num"; n.textContent = i + 1;
        el.querySelector(".thumb").appendChild(n);
        if (!q) makeDraggable(el);
      }
      grid.appendChild(el);
      updateThumb(el); seen.observe(el);
    });
    if (old) M.glide(grid, old); else if (animate === true) M.arrive(grid, 0, 24);
    renderTileStates();
  }

  /**
   * Maus an eine Vorschau weiterreichen (Anteil 0..1), damit Wallpaper mit Maus-Interaktion
   * schon in der Galerie reagieren. Die Iframes selbst bleiben ohne Mausereignisse, damit Klicks die Kachel auswählen.
   */
  function forwardMouse(el, getFrame, wheel) {
    let down = false, pending = null;
    const send = (inside, e) => {
      const r = el.getBoundingClientRect();
      pending = { asciilive: "mouse", inside, down: inside && down, fx: e ? (e.clientX - r.left) / r.width : 0.5, fy: e ? (e.clientY - r.top) / r.height : 0.5 };
      if (pending && !send.raf) send.raf = requestAnimationFrame(() => {
        send.raf = 0;
        const f = getFrame();
        if (f && f.contentWindow && pending) f.contentWindow.postMessage(pending, "*");
      });
    };
    el.addEventListener("pointermove", (e) => send(true, e));
    el.addEventListener("pointerdown", (e) => { down = true; send(true, e); });
    el.addEventListener("pointerup", (e) => { down = false; send(true, e); });
    el.addEventListener("pointerleave", () => { down = false; send(false, null); });
    // Mausrad nur an Wallpaper, die es wollen; sonst scrollt wie gewohnt die Seite
    if (wheel) el.addEventListener("wheel", (e) => { const f = getFrame(); if (!wheel() || !f || !f.contentWindow) return; e.preventDefault(); const r = el.getBoundingClientRect(); f.contentWindow.postMessage({ asciilive: "mouse", inside: true, down, fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height, wheel: -e.deltaY * (e.deltaMode ? 40 : 1.2) }, "*"); }, { passive: false });
  }

  function makeTile(w) {
    const tile = document.createElement("button");
    tile.className = "tile";
    tile.dataset.id = w.id;
    const thumb = document.createElement("div");
    thumb.className = "thumb";
    const img = document.createElement("img");
    img.className = "still"; img.alt = ""; img.decoding = "async"; img.draggable = false;
    img.addEventListener("error", () => { img.removeAttribute("src"); });
    thumb.appendChild(img);
    forwardMouse(thumb, liveOnHover(tile, thumb, w));
    const name = document.createElement("div");
    name.className = "name";
    const dot = document.createElement("span"); dot.className = "live-dot"; dot.hidden = true;
    const nm = document.createElement("span"); nm.textContent = wName(w);
    name.append(dot, nm);
    tile.append(thumb, name);
    if (removable(w)) { // eigene Videos, Fotos und Ordner: Papierkorb direkt auf der Kachel
      const del = document.createElement("span");
      del.className = "tile-del"; del.title = t("delete"); del.setAttribute("role", "button"); del.setAttribute("aria-label", t("delete") + ": " + wName(w));
      del.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.8 4.3h10.4M6.2 4.3V2.8h3.6v1.5M4.2 4.3l.6 8.9h6.4l.6-8.9M6.7 6.8v4M9.3 6.8v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      for (const n of ["pointerdown", "dblclick"]) del.addEventListener(n, (e) => e.stopPropagation());
      del.addEventListener("click", (e) => { e.stopPropagation(); send("delete", { id: w.id }); });
      thumb.appendChild(del);
    }
    if (state.category === PLAYLIST || removable(w)) {
      const sub = document.createElement("div");
      sub.className = "sub";
      sub.textContent = w.source === "community" ? t("by", w.manifest.author || "?") : w.source === "user" ? t("custom") : I18N.category(cat(w));
      tile.appendChild(sub);
    }
    tile.addEventListener("click", () => select(w.id));
    tile.addEventListener("dblclick", () => apply(w.id));
    return tile;
  }

  function renderTileStates() {
    document.querySelectorAll(".tile").forEach((el) => {
      el.classList.toggle("selected", el.dataset.id === state.selected);
      const dot = el.querySelector(".live-dot");
      if (dot) dot.hidden = monitorsWith(el.dataset.id).length === 0;
    });
  }

  function renderNow() {
    const id = activeOnTarget() || firstActive();
    const w = byId(id);
    $("now").hidden = !w;
    if (!w) return;
    $("nowName").textContent = wName(w);
    const label = document.querySelector("#now .now-label");
    label.textContent = state.paused ? t("pausedLabel") : t("nowPlaying");
    const url = previewUrl(w, true);
    if ($("nowFrame").dataset.src !== url) { $("nowFrame").src = url; $("nowFrame").dataset.src = url; }
    $("btnPause").classList.toggle("paused", state.paused);
    $("btnPause").title = state.paused ? t("resume") : t("pause");
  }

  function renderDetailState() {
    const id = state.selected, w = byId(id);
    if (!w) return;
    const ms = monitorsWith(id);
    const pill = $("dActive");
    pill.hidden = ms.length === 0;
    pill.textContent = !multi() || ms.length === state.monitors.length ? t("active") : t("activeOn", ms.map(monNum).join(", "));
    const every = state.monitors.length > 0 && ms.length === state.monitors.length, onTarget = state.target === "all" ? every && !state.span : state.target === "span" ? every && state.span : activeOnTarget() === id;
    const m = state.monitors.find((x) => x.id === state.target);
    const before = $("btnApply").textContent, was = renderDetailState.id === id; renderDetailState.id = id;
    $("btnApply").textContent = onTarget ? t("reloadActive") : state.target === "span" ? t("applySpan") : state.target === "all" ? (multi() ? t("applyAll") : t("apply")) : t("applyOn", monName(m));
    if (was && before !== $("btnApply").textContent) { M.pop($("btnApply")); if (!pill.hidden) M.move(pill, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], 300, M.SOFT); }
  }

  /** hold: Die Vorschau kommt später weich nach; fresh: neu laden, auch wenn sich nichts geändert hat */
  function renderDetail(hold, fresh) {
    const w = byId(state.selected);
    $("btnApply").disabled = !w;
    if (!w) { $("dName").textContent = ""; $("props").textContent = ""; return; }
    const m = w.manifest;
    $("dName").textContent = wName(w);
    $("dMeta").textContent = [m.author && t("by", m.author), I18N.category(cat(w)), m.mouse && t("mouseHint"), m.heavy && t("heavyHint")].filter(Boolean).join(" · ");
    $("dDesc").textContent = wDesc(w);
    $("btnDelete").hidden = !removable(w);
    $("btnPlaylist").textContent = inPlaylist(w.id) ? t("plRemove") : t("plAdd");
    const url = previewUrl(w); if (!hold && (fresh || $("bigPreview").getAttribute("src") !== url)) $("bigPreview").src = url; // gleiche Adresse: weiterlaufen lassen, sonst blitzt es schwarz
    renderProps(w);
    renderDetailState();
  }

  const refreshPreview = debounce(() => {
    const w = byId(state.selected);
    if (!w) return;
    $("bigPreview").src = previewUrl(w);
    const tile = tileOf(w.id);
    if (tile) updateThumb(tile);
  }, 300);
  const pushValues = debounce(() => { const w = byId(state.selected); if (w) send("values", { id: w.id, values: state.values[w.id] }); }, 500);

  function openEditor(id) {
    const w = byId(id); if (!w || !w.manifest || !w.manifest.editor) return;
    if (w.manifest.editorType === "video") window.AsciiVideoEditor.open(id); else window.AsciiEditor.open(id);
  }

  function fmt(v, step) {
    const dec = String(step || 1).includes(".") ? String(step).split(".")[1].length : 0;
    return Number(v).toLocaleString(state.lang, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function setFill(input) {
    const p = (input.value - input.min) / ((input.max - input.min) || 1) * 100;
    input.style.setProperty("--fill", p + "%");
  }

  /**
   * Pixel-Art mit anderem Zeichen-Look: Nur mit den kleinsten Zeichen bleibt das Gemälde gut zu erkennen.
   * Ein Look stellt die Zeichengröße deshalb auf das Minimum; wer sie selbst erhöht, liest darunter einen Hinweis.
   */
  const styled = (v) => !!v.look && v.look !== "original";
  function cellHint(w) {
    const def = w.manifest.properties.cell, n = $("cellHint"), v = state.values[w.id] || {}; if (!def || !n) return;
    n.classList.toggle("on", styled(v) && ("cell" in v ? v.cell : def.default) > def.min);
  }
  function lookChanged(w, was) {
    const def = w.manifest.properties.cell, vals = state.values[w.id], input = $("prop_cell"); if (!def || was === styled(vals)) return;
    vals.cell = styled(vals) ? def.min : def.default;
    if (input) { input.value = vals.cell; setFill(input); input.parentElement.querySelector(".val").textContent = fmt(vals.cell, def.step); }
  }

  /** o: { form, skip: [Schlüssel], onSet(key, wert) } – der Video-Editor nutzt dieselben Regler */
  function renderProps(w, o) {
    o = o || {};
    const form = o.form || $("props");
    form.textContent = "";
    const defs = (w.manifest && w.manifest.properties) || {};
    const labels = loc(w).labels || {}, opts = loc(w).options || {};
    const vals = state.values[w.id] || (state.values[w.id] = {});
    const d = defaults(w);
    // Wallpaper mit eigenem Editor: Knopf statt der Layout-Eigenschaft
    if (!o.form && w.manifest && w.manifest.editor && window.AsciiEditor) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn ed-open"; b.textContent = t("edOpen");
      if (w.manifest.editorType === "video") b.textContent = t("veOpen");
      b.addEventListener("click", () => openEditor(w.id));
      form.appendChild(b);
    }
    let box = null, mix = null;
    for (const key of Object.keys(defs)) {
      const def = defs[key];
      if (def.grp && !mix) {
        mix = document.createElement("details"); mix.className = "fx-group"; mix.open = mixOpen || !!(vals.layer || vals.mix);
        const sum = document.createElement("summary"); sum.textContent = t("mixTitle"); mix.appendChild(sum); sum.addEventListener("click", () => { mixOpen = !mix.open || mix.classList.contains("folding"); });
        form.appendChild(mix);
      }
      if (def.fx && !box) {
        box = document.createElement("details"); box.className = "fx-group";
        box.open = fxOpen || EFFECTS.some((k) => +(k in vals ? vals[k] : 0) > 0) || (vals.look && vals.look !== "original");
        const sum = document.createElement("summary"); sum.textContent = t("fxTitle"); box.appendChild(sum);
        sum.addEventListener("click", () => { fxOpen = !box.open || box.classList.contains("folding"); });
        form.appendChild(box);
      }
      if (def.type === "layout" || (o.skip && o.skip.includes(key))) continue;
      if (def.when && Object.keys(def.when).some((k) => { const v = k in vals ? vals[k] : d[k], want = def.when[k]; return typeof want === "string" && want[0] === "!" ? v === want.slice(1) : v !== want; })) continue;
      const cur = key in vals ? vals[key] : d[key];
      const row = document.createElement("div");
      row.className = "prop";
      const id = (o.form ? "ve_" : "prop_") + key;
      const label = document.createElement("label");
      label.htmlFor = id;
      const name = document.createElement("span");
      name.textContent = def.fx || def.grp ? t(key) : labels[key] || def.label || key;
      label.appendChild(name);
      let input;
      const set = (v) => {
        const was = styled(vals); vals[key] = v;
        if (!o.form && defs.cell) { if (key === "look") lookChanged(w, was); if (key === "look" || key === "cell") cellHint(w); }
        if (o.onSet) o.onSet(key, v); else { refreshPreview(); pushValues(); }
        if (def.type === "select" && Object.values(defs).some((x) => x.when && key in x.when)) { renderProps(w, o); const again = document.getElementById(id); if (again) again.focus(); }
      };
      if (def.type === "slider") {
        const val = document.createElement("span");
        val.className = "val"; val.textContent = fmt(cur, def.step);
        label.appendChild(val);
        input = document.createElement("input");
        input.type = "range"; input.min = def.min; input.max = def.max; input.step = def.step || 1; input.value = cur;
        setFill(input);
        input.addEventListener("input", () => { val.textContent = fmt(input.value, def.step); setFill(input); set(parseFloat(input.value)); });
        row.append(label, input);
      } else if (def.type === "color") {
        row.classList.add("inline");
        input = document.createElement("input");
        input.type = "color"; input.value = cur || "#ffffff";
        input.addEventListener("input", () => set(input.value));
        row.append(label, input);
      } else if (def.type === "bool") {
        row.classList.add("inline");
        input = document.createElement("input");
        input.type = "checkbox"; input.className = "switch"; input.checked = !!cur;
        input.addEventListener("change", () => set(input.checked));
        row.append(label, input);
      } else if (def.type === "select") {
        input = document.createElement("select");
        for (const o of def.options || []) {
          const opt = document.createElement("option");
          opt.value = o.value; opt.textContent = (key === "season" && state.settings.seasonAll && ["wandel", "cycle"].includes(o.value) ? t("seasonAll") : o.key ? t(o.key) : def.tr ? t(def.tr + o.value) : opts[key] && opts[key][o.value]) || o.label || o.value;
          input.appendChild(opt);
        }
        input.value = cur;
        input.addEventListener("change", () => set(input.value));
        row.append(label, input);
      } else {
        input = document.createElement("input");
        input.type = "text"; input.value = cur == null ? "" : cur;
        const later = debounce(() => set(input.value), 350); input.maxLength = 500; input.addEventListener("input", later);
        row.append(label, input);
      }
      input.id = id;
      if (key === "cell" && !o.form) { const h = document.createElement("div"), p = document.createElement("p"); h.id = "cellHint"; h.className = "fold-hint"; h.setAttribute("role", "status"); p.textContent = t("cellHint"); h.appendChild(p); row.appendChild(h); }
      (def.grp ? mix : def.fx ? box : form).appendChild(row);
      if (key === "cell" && !o.form) cellHint(w);
      if (def.note) { const n = document.createElement("p"); n.className = "prop-note"; n.textContent = t(def.note); mix.appendChild(n); }
    }
  }

  function renderSettings() {
    if (window.AsciiExtras) window.AsciiExtras.fillSettings();
    document.querySelectorAll("[data-setting]").forEach((el) => {
      const k = el.dataset.setting;
      if (el.type === "checkbox") el.checked = !!state.settings[k];
      else if (state.settings[k] != null) el.value = state.settings[k];
    });
    $("about").textContent = t("about", state.version || "");
    renderHotkeys();
    renderDayNight();
    if (window.AsciiExtras) window.AsciiExtras.renderSettings();
    renderColorThemes();
    const wx = !!state.settings.weatherAll; $("rowCity").hidden = !wx || !!state.settings.weatherAuto; $("rowWxAuto").hidden = !wx || I18N.variant === "Linux"; $("city").placeholder = t("wxPlaceHint");
    if (window.AsciiTogether) window.AsciiTogether.render();
  }

  // ------------------------------------------------------------------ Playlist
  function playlistIds() { return state.playlist.items.filter((id) => byId(id)); }
  function inPlaylist(id) { return state.playlist.items.includes(id); }
  function sendPlaylist() { send("playlist", { playlist: state.playlist }); }

  const INTERVALS = [0, 5, 15, 30, 60, 180, 720, 1440];
  function intervalLabel(m) {
    if (m === 0) return t("plStart");
    if (m === 1440) return t("plDay");
    if (m === 60) return t("plHour");
    if (m > 60) return t("plHours", m / 60);
    return t("plMin", m);
  }
  function renderPlaylistBar() {
    const pl = state.playlist, sel = $("plInterval");
    sel.textContent = "";
    const vals = INTERVALS.includes(pl.interval) ? INTERVALS : INTERVALS.concat(pl.interval).sort((a, b) => a - b);
    for (const m of vals) { const o = document.createElement("option"); o.value = m; o.textContent = intervalLabel(m); sel.appendChild(o); }
    sel.value = String(pl.interval);
    $("plOn").checked = !!pl.enabled;
    $("plShuffle").checked = !!pl.shuffle;
    $("plPerMonitor").checked = !!pl.perMonitor;
    $("plPerMonitorWrap").hidden = !multi();
    const n = playlistIds().length;
    $("plPrev").disabled = $("plNext").disabled = n < 2;
    $("plNote").textContent = pl.enabled && n < 2 && pl.interval > 0 ? t("plNeedTwo") : n > 1 ? t("plHint") : "";
  }
  function togglePlaylist(id) {
    const items = state.playlist.items;
    const i = items.indexOf(id);
    if (i >= 0) items.splice(i, 1); else { items.push(id); toast(t("plAdded")); }
    sendPlaylist();
    renderNav();
    if (state.category === PLAYLIST) renderGrid("glide");
    M.pop($("btnPlaylist")); renderDetail();
  }

  /** Reihenfolge der Playlist per Ziehen ändern */
  let dragId = null;
  function makeDraggable(el) {
    el.draggable = true;
    el.addEventListener("dragstart", (e) => { dragId = el.dataset.id; el.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); });
    el.addEventListener("dragend", () => { dragId = null; document.querySelectorAll(".tile").forEach((x) => x.classList.remove("dragging", "drop-before", "drop-after")); });
    el.addEventListener("dragover", (e) => {
      if (!dragId || dragId === el.dataset.id) return;
      e.preventDefault();
      const r = el.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
      el.classList.toggle("drop-after", after); el.classList.toggle("drop-before", !after);
    });
    el.addEventListener("dragleave", () => el.classList.remove("drop-before", "drop-after"));
    el.addEventListener("drop", (e) => {
      e.preventDefault();
      if (!dragId || dragId === el.dataset.id) return;
      const after = el.classList.contains("drop-after");
      const items = state.playlist.items.filter((x) => x !== dragId);
      let at = items.indexOf(el.dataset.id);
      if (after) at++;
      items.splice(at, 0, dragId);
      state.playlist.items = items;
      dragId = null;
      sendPlaylist();
      renderGrid("glide");
    });
  }

  // ------------------------------------------------------------------ Tastenkürzel
  const HK_ACTIONS = [["next", "hkNext"], ["prev", "hkPrev"], ["pause", "hkPause"], ["gallery", "hkGallery"], ["lockscreen", "hkLock"], ["pomodoro", "hkPomodoro"]];
  const KEY_NAMES = { Right: "\u2192", Left: "\u2190", Up: "\u2191", Down: "\u2193", Oemplus: "+", OemMinus: "-", Oemcomma: ",", OemPeriod: "." };
  let recording = null; // Aktion, für die gerade eine Kombination aufgenommen wird

  function comboParts(combo) {
    const de = state.lang === "de";
    return combo.split("+").filter(Boolean).map((p) => {
      if (p === "Ctrl") return de ? "Strg" : "Ctrl";
      if (p === "Shift") return de ? "Umschalt" : "Shift";
      if (/^D\d$/.test(p)) return p.slice(1);
      if (/^NumPad\d$/.test(p)) return "Num " + p.slice(6);
      return KEY_NAMES[p] || p;
    });
  }
  /** KeyboardEvent → "Ctrl+Alt+Right" (Tastennamen wie im .NET-Enum Keys); null, wenn ungültig */
  function comboFromEvent(e) {
    const c = e.code;
    let key = null;
    if (/^Key[A-Z]$/.test(c)) key = c.slice(3);
    else if (/^Digit\d$/.test(c)) key = "D" + c.slice(5);
    else if (/^Numpad\d$/.test(c)) key = "NumPad" + c.slice(6);
    else if (/^F\d{1,2}$/.test(c)) key = c;
    else key = ({ ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down", PageUp: "PageUp", PageDown: "PageDown", Home: "Home", End: "End",
      Insert: "Insert", Delete: "Delete", Space: "Space", Pause: "Pause", NumpadAdd: "Add", NumpadSubtract: "Subtract", NumpadMultiply: "Multiply",
      NumpadDivide: "Divide", Minus: "OemMinus", Equal: "Oemplus", Comma: "Oemcomma", Period: "OemPeriod" })[c] || null;
    if (!key) return null;
    const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Win"].filter(Boolean);
    return mods.length ? mods.concat(key).join("+") : null;
  }
  function stopRecording(save, combo) {
    if (!recording) return;
    const action = recording;
    recording = null;
    send("hotkeyRecord", { on: false });
    if (save) { state.hotkeys[action] = combo; send("hotkey", { action, combo }); }
    renderHotkeys();
  }
  document.addEventListener("keydown", (e) => {
    if (!recording) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === "Escape") { stopRecording(false); return; }
    if (["Control", "Alt", "Shift", "Meta", "AltGraph"].includes(e.key)) return;
    const combo = comboFromEvent(e);
    if (combo) stopRecording(true, combo);
  }, true);

  function renderHotkeys() {
    const group = $("hkGroup");
    group.classList.toggle("off", !state.settings.hotkeysEnabled);
    group.querySelectorAll(".hk-row").forEach((r) => r.remove());
    for (const [action, label] of HK_ACTIONS) {
      if (action === "lockscreen" && I18N.variant === "Linux") continue;
      const combo = state.hotkeys[action] || "";
      const row = document.createElement("div"); row.className = "row hk-row";
      const left = document.createElement("div");
      const title = document.createElement("div"); title.className = "row-title"; title.textContent = t(label);
      left.appendChild(title);
      if (combo && state.settings.hotkeysEnabled && state.hotkeyStatus[action] === false) {
        const sub = document.createElement("div"); sub.className = "row-sub hk-taken"; sub.textContent = t("hkTaken") + " – " + t("hkTakenSub");
        left.appendChild(sub);
      }
      const right = document.createElement("div"); right.className = "row-actions";
      if (combo && recording !== action) {
        const clr = document.createElement("button"); clr.className = "link"; clr.textContent = t("hkClear");
        clr.addEventListener("click", () => { state.hotkeys[action] = ""; send("hotkey", { action, combo: "" }); renderHotkeys(); });
        right.appendChild(clr);
      }
      const b = document.createElement("button");
      b.className = "hk-key" + (recording === action ? " recording" : combo ? "" : " none");
      if (recording === action) b.textContent = t("hkPress");
      else if (combo) comboParts(combo).forEach((p, i) => { if (i) b.appendChild(document.createTextNode("+")); const k = document.createElement("kbd"); k.textContent = p; b.appendChild(k); });
      else b.textContent = t("hkNone");
      b.addEventListener("click", () => {
        if (recording === action) { stopRecording(false); return; }
        if (recording) stopRecording(false);
        recording = action;
        send("hotkeyRecord", { on: true }); // Kürzel kurz abmelden, damit sie hier ankommen
        renderHotkeys();
      });
      right.appendChild(b);
      row.append(left, right);
      group.appendChild(row);
    }
  }

  // ------------------------------------------------------------------ Leistungsanzeige
  let perfOn = false;
  const perfHist = [];
  function watchPerf(on) {
    if (on === perfOn) return;
    perfOn = on;
    if (on) { perfHist.length = 0; $("perfSub").textContent = t("perfWait"); }
    send("perf", { on });
  }
  function renderPerf(p) {
    const nf = (v, d) => Number(v).toLocaleString(state.lang, { minimumFractionDigits: d, maximumFractionDigits: d });
    $("perfCpu").textContent = nf(p.cpu, 1) + " %";
    $("perfRam").textContent = p.ram >= 1024 ? nf(p.ram / 1024, 2) + " GB" : nf(p.ram, 0) + " MB";
    $("perfSub").textContent = t("perfRunning", p.running, p.total) + " · " + t("perfNowSub", p.procs);
    $("perfCpu").parentElement.title = t("perfApp") + ": " + nf(p.appCpu, 1) + " % · " + t("perfWeb") + ": " + nf(p.webCpu, 1) + " %";
    $("perfRam").parentElement.title = t("perfApp") + ": " + nf(p.appRam, 0) + " MB · " + t("perfWeb") + ": " + nf(p.webRam, 0) + " MB";
    perfHist.push(p.cpu);
    if (perfHist.length > 60) perfHist.shift();
    const max = Math.max(5, ...perfHist) * 1.15, W = 120, H = 36, step = W / 59;
    const x0 = W - (perfHist.length - 1) * step;
    const pts = perfHist.map((v, i) => [x0 + i * step, H - 1 - (v / max) * (H - 2)]);
    const line = pts.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" ");
    const svg = $("perfSpark");
    svg.querySelector(".line").setAttribute("d", line);
    svg.querySelector(".area").setAttribute("d", pts.length ? line + " L" + W + " " + H + " L" + x0.toFixed(1) + " " + H + " Z" : "");
  }

  // ------------------------------------------------------------------ Aktionen
  function select(id) {
    const changed = state.selected !== id, tile = tileOf(id); state.selected = id; renderTileStates();
    const soft = changed && tile && state.view === "library"; renderDetail(soft);
    if (soft) M.hero(tile.querySelector("img.still"), $("bigPreview").parentElement, $("bigPreview"), () => { const w = byId(id); if (w && state.selected === id) $("bigPreview").src = previewUrl(w); });
    if (!changed) return;
    [document.querySelector(".detail-head"), $("dMeta"), $("dDesc"), $("props")].forEach((e, i) => M.move(e, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 300, M.EASE, i * 25));
  }

  function setTarget(id) {
    state.target = id;
    const a = activeOnTarget();
    if (a && byId(a)) state.selected = a;
    renderMonitors(); renderNow(); renderTileStates(); renderDetail();
    if (a) scrollToTile(a);
  }

  function apply(id) {
    if (!byId(id)) return;
    state.selected = id;
    send("apply", { id, values: state.values[id] || {}, monitor: state.target });
    renderTileStates(); renderDetail();
  }

  $("btnApply").addEventListener("click", () => apply(state.selected));
  // Schnittstelle für den Editor (editor.js)
  window.AsciiGallery = { PLAYLIST, cat, sorted, diffValues, themeValue, renderNav, renderGrid, select, state, t, send, apply, defaults, renderProps, pushNow: (id) => send("values", { id, values: state.values[id] }), byId, previewUrl, setFill, fmt, wName, renderView, renderDetail, renderAll, toast, comboParts, inApp: !!host };
  forwardMouse($("bigPreview").parentElement, () => $("bigPreview"), () => { const w = byId(state.selected); return !!w && w.manifest.mouse === true && w.manifest.wheel === true; });
  playOnHover(document.querySelector(".now"), () => $("nowFrame"));
  $("btnReset").addEventListener("click", () => {
    const w = byId(state.selected);
    if (!w) return;
    state.values[w.id] = defaults(w);
    renderProps(w); refreshPreview(); pushValues();
  });
  $("btnFolder").addEventListener("click", () => send("openFolder", { target: state.selected }));
  $("btnDelete").addEventListener("click", () => send("delete", { id: state.selected }));
  $("btnImport").addEventListener("click", () => send("importPhoto"));
  $("btnImportVideo").addEventListener("click", () => send("importVideo"));
  $("importCancel").addEventListener("click", () => send("importCancel"));
  // Bilder und Videos lassen sich auch einfach auf das Fenster ziehen
  let drag = 0;
  const isFile = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files") && state.view !== "editor";
  document.addEventListener("dragenter", (e) => { if (isFile(e)) { drag++; $("dropHint").hidden = false; } });
  document.addEventListener("dragleave", (e) => { if (isFile(e) && --drag <= 0) { drag = 0; $("dropHint").hidden = true; } });
  document.addEventListener("dragover", (e) => { if (isFile(e)) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    if (!isFile(e)) return;
    e.preventDefault(); drag = 0; $("dropHint").hidden = true;
    const files = [...e.dataTransfer.files];
    if (!files.length) return;
    if (host && host.postMessageWithAdditionalObjects) host.postMessageWithAdditionalObjects({ cmd: "importFiles" }, files);
    else devVideo(files.find((f) => /^video|gif|webp/.test(f.type)));
  });
  $("btnPause").addEventListener("click", () => send("pause", { value: !state.paused }));
  $("btnStop").addEventListener("click", () => send("stop", { monitor: state.target }));
  $("btnSettings").addEventListener("click", () => { state.view = state.view === "settings" ? "library" : "settings"; renderNav(); renderView(); });
  $("btnUserFolder").addEventListener("click", () => send("openFolder", { target: "user" }));
  $("btnRescan").addEventListener("click", () => send("rescan"));
  $("btnLogs").addEventListener("click", () => send("openLogs"));
  $("btnSupport").addEventListener("click", () => send("supportFile"));
  $("btnCheckNow").addEventListener("click", () => send("checkUpdates"));
  $("btnPlaylist").addEventListener("click", () => { if (state.selected) togglePlaylist(state.selected); });
  $("plOn").addEventListener("change", () => { state.playlist.enabled = $("plOn").checked; sendPlaylist(); renderPlaylistBar(); });
  $("plShuffle").addEventListener("change", () => { state.playlist.shuffle = $("plShuffle").checked; sendPlaylist(); });
  $("plPerMonitor").addEventListener("change", () => { state.playlist.perMonitor = $("plPerMonitor").checked; sendPlaylist(); });
  $("plInterval").addEventListener("change", () => { state.playlist.interval = parseInt($("plInterval").value, 10) || 0; sendPlaylist(); renderPlaylistBar(); });
  $("plPrev").addEventListener("click", () => send("playlistStep", { dir: -1 }));
  $("plNext").addEventListener("click", () => send("playlistStep", { dir: 1 }));
  $("ctBtn").addEventListener("click", (e) => { e.stopPropagation(); toggleColors($("ctPop").hidden); });
  $("ctPop").addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", () => toggleColors(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleColors(false); });
  for (const id of ["dnOn", "dnDay", "dnNight", "dnBySun", "dnDayStart", "dnNightStart"]) $(id).addEventListener("change", sendDayNight);
  $("hkReset").addEventListener("click", () => send("hotkeysReset"));
  $("btnLockNow").addEventListener("click", () => send("lockscreen"));
  document.addEventListener("keydown", (e) => { // Entf löscht das ausgewählte eigene Wallpaper (die App fragt nach)
    if (e.key !== "Delete" || e.repeat || recording || state.view !== "library" || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const w = byId(state.selected); if (w && removable(w)) send("delete", { id: w.id });
  });
  $("search").addEventListener("input", () => renderGrid("glide"));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (state.view === "settings" || state.view === "community")) { state.view = "library"; renderNav(); renderView(); } });
  document.querySelectorAll("[data-setting]").forEach((el) => {
    el.addEventListener("change", () => {
      const v = el.type === "checkbox" ? el.checked : el.value;
      state.settings[el.dataset.setting] = v;
      if (el.dataset.setting === "theme") applyTheme();
      if (el.dataset.setting === "seasonAll" && state.selected && state.view === "library") renderDetail();
      if (["pet", "depth", "trueBlack", "seasonAll", "weatherAll", "weatherCity", "weatherAuto"].includes(el.dataset.setting)) refreshPreview();
      if (/^weather/.test(el.dataset.setting)) { for (const w of state.wallpapers) if (w.manifest && w.manifest.properties) mixProps(w, w.manifest.properties); renderSettings(); if (state.selected && state.view === "library") renderDetail(); }
      if (el.dataset.setting === "hotkeysEnabled") renderHotkeys();
      send("setting", { key: el.dataset.setting, value: v });
    });
  });

  // ------------------------------------------------------------------ Browser-Modus (ohne Windows-App)
  const dev = {
    lang: (new URLSearchParams(location.search).get("lang")) || "de",
    playlist: { enabled: false, items: ["builtin/kirschbluete", "builtin/kacheln"], interval: 30, shuffle: false, perMonitor: false },
    hotkeys: { next: "Ctrl+Alt+Right", prev: "Ctrl+Alt+Left", pause: "Ctrl+Alt+P", gallery: "Ctrl+Alt+G", lockscreen: "", pomodoro: "Ctrl+Alt+T" },
    dayNight: { enabled: false, day: "builtin/bergsee", night: "builtin/polarlicht", bySun: false, dayStart: "07:00", nightStart: "19:00" },
    perfTimer: 0, perfCpu: 3,
    settings: { depth: "0", trueBlack: false, seasonAll: false, weatherAll: false, weatherCity: "", weatherAuto: false, focus: null, focusWork: 25, focusRest: 5, hotkeysEnabled: true, lockScreenAuto: false, checkUpdates: true, language: "auto", theme: (new URLSearchParams(location.search).get("theme")) || "system", pauseOnFullscreen: true, pauseWhenCovered: true, pauseOnBattery: true, performance: "ausgewogen", embedMode: "auto", colorTheme: (new URLSearchParams(location.search).get("colors")) || "", pet: "", saverOn: false, saverMinutes: "10", saverWallpaper: "" },
    monitors: [
      { id: "\\\\.\\DISPLAY1", label: "Monitor 1", primary: true, x: 0, y: 0, w: 2560, h: 1440, wallpaper: null },
      { id: "\\\\.\\DISPLAY2", label: "Monitor 2", primary: false, x: 2560, y: 200, w: 1920, h: 1080, wallpaper: null },
    ],
  };
  const devVideos = [];
  /** Browser-Modus: Datei bleibt lokal im Browser (blob:), nichts wird hochgeladen */
  async function devVideo(file) {
    if (!file) return;
    const m = await (await fetch("../wallpapers/_shared/video-template.json")).json(), img = /gif|webp/.test(file.type);
    const w = { id: "user/video-" + (devVideos.length + 1), source: "user", url: new URL("../wallpapers/_video/index.html", location.href).href, manifest: Object.assign(m, { name: file.name.replace(/\.[^.]+$/, "") }), values: {}, query: Object.assign({ src: URL.createObjectURL(file) }, img ? { kind: "image" } : {}) };
    devVideos.push(w); await devHandle({ cmd: "init", select: w.id }); openEditor(w.id);
  }
  $("devVideo").addEventListener("change", (e) => { devVideo(e.target.files[0]); e.target.value = ""; });
  const devStatus = () => onMessage({ type: "status", monitors: dev.monitors, span: dev.span, paused: state.paused });
  async function devHandle(msg) {
    switch (msg.cmd) {
      case "init": case "rescan":
        try {
          const list = await (await fetch("/api/wallpapers", { cache: "no-store" })).json();
          onMessage({ type: "state", select: msg.select, wallpapers: list.concat(devVideos), monitors: dev.monitors, span: dev.span, paused: false, version: "dev", lang: dev.lang, settings: dev.settings, playlist: dev.playlist, dayNight: dev.dayNight, accent: "#0078d4", hotkeys: dev.hotkeys, hotkeyStatus: { next: true, prev: true, pause: true, gallery: false } });
        } catch (e) { toast(t("devServer")); }
        break;
      case "apply":
        dev.span = msg.monitor === "span"; for (const m of dev.monitors) if (msg.monitor === "all" || dev.span || msg.monitor === m.id) m.wallpaper = msg.id;
        devStatus(); toast(t("browserApply")); break;
      case "checkUpdates": toast("Update-Prüfung läuft nur in der Windows-App."); break;
      case "stop":
        for (const m of dev.monitors) if (msg.monitor === "all" || msg.monitor === "span" || msg.monitor === m.id) m.wallpaper = null;
        devStatus(); break;
      case "pause": state.paused = msg.value; devStatus(); break;
      case "setting":
        dev.settings[msg.key] = msg.value;
        if (msg.key === "language") { dev.lang = msg.value === "auto" ? (navigator.language || "de").slice(0, 2) : msg.value; dev.settings.language = msg.value; devHandle({ cmd: "init" }); }
        break;
      case "dayNight": dev.dayNight = msg.dayNight; break;
      case "community": window.open("https://samet04.github.io/AsciiLive/community/"); break;
      case "exportLayout": {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([msg.json], { type: "application/json" }));
        a.download = (msg.name || "layout") + ".asciilive"; a.click(); toast(t("edExported")); break;
      }
      case "importVideo": $("devVideo").click(); break;
      case "delete": {
        const i = devVideos.findIndex((v) => v.id === msg.id); if (i < 0) { toast(t("browserOnly")); break; }
        onMessage({ type: "release", id: msg.id }); devVideos.splice(i, 1); for (const m of dev.monitors) if (m.wallpaper === msg.id) m.wallpaper = null; setTimeout(() => devHandle({ cmd: "init" }), 200); break;
      }
      case "values": case "titlebar": case "hotkeyRecord": break;
      case "playlist": dev.playlist = Object.assign({}, msg.playlist, { items: msg.playlist.items.slice() }); break;
      case "playlistStep": {
        const ids = dev.playlist.items; if (!ids.length) break;
        const cur = ids.indexOf(dev.monitors[0].wallpaper);
        const next = ids[((cur < 0 ? 0 : cur + msg.dir) % ids.length + ids.length) % ids.length];
        for (const m of dev.monitors) m.wallpaper = next;
        devStatus(); break;
      }
      case "hotkey": dev.hotkeys[msg.action] = msg.combo; onMessage({ type: "hotkeys", hotkeys: dev.hotkeys, hotkeyStatus: {} }); break;
      case "hotkeysReset": dev.hotkeys = { next: "Ctrl+Alt+Right", prev: "Ctrl+Alt+Left", pause: "Ctrl+Alt+P", gallery: "Ctrl+Alt+G", lockscreen: "", pomodoro: "Ctrl+Alt+T" }; onMessage({ type: "hotkeys", hotkeys: Object.assign({}, dev.hotkeys), hotkeyStatus: {} }); break;
      case "perf":
        clearInterval(dev.perfTimer);
        if (msg.on) dev.perfTimer = setInterval(() => {
          dev.perfCpu = Math.max(0.4, Math.min(12, dev.perfCpu + (Math.random() - 0.5) * 1.6));
          onMessage({ type: "perf", cpu: dev.perfCpu, appCpu: 0.3, webCpu: dev.perfCpu - 0.3, ram: 412 + Math.random() * 8, appRam: 96, webRam: 318, procs: 7, running: 2, total: 2, fps: 24 });
        }, 1000);
        break;
      default: toast(t("browserOnly"));
    }
  }

  I18N.set("de");
  send("init");
})();
