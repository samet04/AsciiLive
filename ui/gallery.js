/*
 * AsciiLive – Galerie. Läuft in einer WebView2 in der Windows-App (window.chrome.webview)
 * oder im Browser über tools/devserver.py (Vorschau-Modus).
 */
(function () {
  "use strict";

  const host = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const $ = (id) => document.getElementById(id);
  const t = (...a) => I18N.t(...a);

  const CATEGORY_ORDER = ["Aufwendig (3D)", "Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Festlich", "Live & Interaktiv", "Maus-Interaktiv", "Animationen", "Eigene Fotos", "Eigene"];

  const state = {
    wallpapers: [],
    monitors: [],        // [{ id, label, primary, x, y, w, h, wallpaper }]
    paused: false,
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

  function onMessage(msg) {
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "state") {
      state.wallpapers = msg.wallpapers || [];
      state.monitors = msg.monitors || [];
      state.paused = !!msg.paused;
      state.settings = msg.settings || {};
      state.version = msg.version || "";
      if (msg.playlist) state.playlist = Object.assign(state.playlist, msg.playlist);
      if (msg.hotkeys) state.hotkeys = msg.hotkeys;
      state.hotkeyStatus = msg.hotkeyStatus || {};
      if (msg.dayNight) state.dayNight = msg.dayNight;
      if (msg.accent) state.accent = msg.accent;
      state.loc = msg.loc || null;
      const langChanged = msg.lang && msg.lang !== state.lang;
      state.lang = msg.lang || state.lang;
      I18N.set(state.lang);
      for (const w of state.wallpapers) state.values[w.id] = Object.assign({}, w.values || {});
      if (state.target !== "all" && !state.monitors.some((m) => m.id === state.target)) state.target = "all";
      if (state.category !== "all" && state.category !== PLAYLIST && !state.wallpapers.some((w) => cat(w) === state.category)) state.category = "all";
      if (msg.select && byId(msg.select)) state.selected = msg.select;
      if (!state.selected || !byId(state.selected)) state.selected = firstActive() || (sorted()[0] && sorted()[0].id);
      applyTheme();
      renderAll(langChanged);
      if (msg.select) scrollToTile(msg.select);
    } else if (msg.type === "status") {
      state.monitors = msg.monitors || state.monitors;
      state.paused = !!msg.paused;
      renderMonitors(); renderNow(); renderTileStates(); renderDetailState();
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
  const cat = (w) => (w.manifest && w.manifest.category) || "Eigene";
  const loc = (w) => (w.manifest.i18n && w.manifest.i18n[state.lang]) || {};
  const wName = (w) => loc(w).name || w.manifest.name;
  const wDesc = (w) => loc(w).description || w.manifest.description || "";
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
    if (state.target !== "all") return (state.monitors.find((m) => m.id === state.target) || {}).wallpaper || null;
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
    if (themeValue()) q.set("theme", themeValue());
    if (state.loc) q.set("loc", state.loc);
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
    renderDetail();
    renderNow();
    renderSettings();
    renderView();
  }

  let lastView = null;
  function renderView() {
    if (lastView && lastView !== state.view) {
      // beim Wechsel die neue Seite weich hereingleiten lassen
      replay(state.view === "settings" ? $("settingsView") : state.view === "editor" ? $("editorView") : $("libraryView"), "page-enter");
      if (state.view === "library") replay($("detail"), "fade-enter");
    }
    lastView = state.view;
    $("libraryView").hidden = state.view !== "library";
    $("settingsView").hidden = state.view !== "settings";
    $("editorView").hidden = state.view !== "editor";
    if (state.view !== "editor" && $("edFrame") && $("edFrame").getAttribute("src") && $("edFrame").getAttribute("src") !== "about:blank") { $("edFrame").src = "about:blank"; renderDetail(); }
    if (state.view === "editor" && window.AsciiEditor) requestAnimationFrame(window.AsciiEditor.relayout);
    $("detail").hidden = state.view !== "library";
    document.querySelector(".app").style.gridTemplateColumns = state.view === "library" ? "" : "232px 1fr";
    $("btnSettings").classList.toggle("active", state.view === "settings");
    watchPerf(state.view === "settings");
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
      const b = document.createElement("button");
      b.className = state.view === "library" && state.category === key ? "active" : "";
      const s1 = document.createElement("span"); s1.textContent = label;
      const s2 = document.createElement("span"); s2.className = "count"; s2.textContent = count;
      b.append(s1, s2);
      b.addEventListener("click", () => {
        const changed = state.category !== key || state.view !== "library";
        state.category = key; state.view = "library";
        renderNav(); renderGrid(changed); renderView(); $("scroll").scrollTop = 0;
        if (changed) replay($("pageTitle"), "fade-enter");
      });
      li.appendChild(b);
      nav.appendChild(li);
    };
    item("all", t("all"), state.wallpapers.length);
    item(PLAYLIST, t("playlist"), playlistIds().length);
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
    const grid = $("grid");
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
    grid.textContent = "";
    list.forEach((w, i) => {
      const el = makeTile(w);
      el.style.setProperty("--i", Math.min(i, 16));
      if (inPl) {
        const n = document.createElement("span"); n.className = "pl-num"; n.textContent = i + 1;
        el.querySelector(".thumb").appendChild(n);
        if (!q) makeDraggable(el);
      }
      grid.appendChild(el);
    });
    if (animate) replay(grid, "enter");
    else grid.classList.remove("enter");
    renderTileStates();
  }

  /**
   * Maus an eine Vorschau weiterreichen (Anteil 0..1), damit Wallpaper mit Maus-Interaktion
   * schon in der Galerie reagieren. Die Iframes selbst bleiben ohne Mausereignisse, damit Klicks die Kachel auswählen.
   */
  function forwardMouse(el, getFrame) {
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
  }

  function makeTile(w) {
    const tile = document.createElement("button");
    tile.className = "tile";
    tile.dataset.id = w.id;
    const thumb = document.createElement("div");
    thumb.className = "thumb";
    const frame = document.createElement("iframe");
    frame.loading = "lazy"; frame.tabIndex = -1; frame.title = "";
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    frame.src = previewUrl(w, true);
    thumb.appendChild(frame);
    forwardMouse(thumb, () => frame);
    playOnHover(tile, () => frame);
    const name = document.createElement("div");
    name.className = "name";
    const dot = document.createElement("span"); dot.className = "live-dot"; dot.hidden = true;
    const nm = document.createElement("span"); nm.textContent = wName(w);
    name.append(dot, nm);
    tile.append(thumb, name);
    if (state.category === "all" || state.category === PLAYLIST || w.source === "user") {
      const sub = document.createElement("div");
      sub.className = "sub";
      sub.textContent = w.source === "user" ? t("custom") : I18N.category(cat(w));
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
    const onTarget = state.target === "all" ? (state.monitors.length > 0 && ms.length === state.monitors.length) : activeOnTarget() === id;
    const m = state.monitors.find((x) => x.id === state.target);
    $("btnApply").textContent = onTarget ? t("reloadActive") : state.target === "all" ? (multi() ? t("applyAll") : t("apply")) : t("applyOn", monName(m));
  }

  function renderDetail() {
    const w = byId(state.selected);
    $("btnApply").disabled = !w;
    if (!w) { $("dName").textContent = ""; $("props").textContent = ""; return; }
    const m = w.manifest;
    $("dName").textContent = wName(w);
    $("dMeta").textContent = [m.author && t("by", m.author), I18N.category(cat(w)), m.mouse && t("mouseHint"), m.heavy && t("heavyHint")].filter(Boolean).join(" · ");
    $("dDesc").textContent = wDesc(w);
    $("btnDelete").hidden = w.source !== "user";
    $("btnPlaylist").textContent = inPlaylist(w.id) ? t("plRemove") : t("plAdd");
    $("bigPreview").src = previewUrl(w);
    renderProps(w);
    renderDetailState();
  }

  const refreshPreview = debounce(() => {
    const w = byId(state.selected);
    if (!w) return;
    $("bigPreview").src = previewUrl(w);
    const f = document.querySelector('.tile[data-id="' + CSS.escape(w.id) + '"] iframe');
    if (f) f.src = previewUrl(w, true);
  }, 300);
  const pushValues = debounce(() => { const w = byId(state.selected); if (w) send("values", { id: w.id, values: state.values[w.id] }); }, 500);

  function fmt(v, step) {
    const dec = String(step || 1).includes(".") ? String(step).split(".")[1].length : 0;
    return Number(v).toLocaleString(state.lang, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function setFill(input) {
    const p = (input.value - input.min) / ((input.max - input.min) || 1) * 100;
    input.style.setProperty("--fill", p + "%");
  }

  function renderProps(w) {
    const form = $("props");
    form.textContent = "";
    const defs = (w.manifest && w.manifest.properties) || {};
    const labels = loc(w).labels || {}, opts = loc(w).options || {};
    const vals = state.values[w.id] || (state.values[w.id] = {});
    const d = defaults(w);
    // Wallpaper mit eigenem Editor: Knopf statt der Layout-Eigenschaft
    if (w.manifest && w.manifest.editor && window.AsciiEditor) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn ed-open"; b.textContent = t("edOpen");
      b.addEventListener("click", () => window.AsciiEditor.open(w.id));
      form.appendChild(b);
    }
    for (const key of Object.keys(defs)) {
      const def = defs[key];
      if (def.type === "layout") continue;
      const cur = key in vals ? vals[key] : d[key];
      const row = document.createElement("div");
      row.className = "prop";
      const id = "prop_" + key;
      const label = document.createElement("label");
      label.htmlFor = id;
      const name = document.createElement("span");
      name.textContent = labels[key] || def.label || key;
      label.appendChild(name);
      let input;
      const set = (v) => { vals[key] = v; refreshPreview(); pushValues(); };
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
          opt.value = o.value; opt.textContent = (opts[key] && opts[key][o.value]) || o.label || o.value;
          input.appendChild(opt);
        }
        input.value = cur;
        input.addEventListener("change", () => set(input.value));
        row.append(label, input);
      } else {
        input = document.createElement("input");
        input.type = "text"; input.value = cur == null ? "" : cur;
        input.addEventListener("change", () => set(input.value));
        row.append(label, input);
      }
      input.id = id;
      form.appendChild(row);
    }
  }

  function renderSettings() {
    document.querySelectorAll("[data-setting]").forEach((el) => {
      const k = el.dataset.setting;
      if (el.type === "checkbox") el.checked = !!state.settings[k];
      else if (state.settings[k] != null) el.value = state.settings[k];
    });
    $("about").textContent = t("about", state.version || "");
    renderHotkeys();
    renderDayNight();
    renderColorThemes();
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
    if (state.category === PLAYLIST) renderGrid(false);
    renderDetail();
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
      renderGrid(false);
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
  function select(id) { state.selected = id; renderTileStates(); renderDetail(); }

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
  window.AsciiGallery = { state, t, send, apply, byId, previewUrl, setFill, fmt, wName, renderView, renderDetail, toast, comboParts, inApp: !!host };
  forwardMouse($("bigPreview").parentElement, () => $("bigPreview"));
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
  $("btnPause").addEventListener("click", () => send("pause", { value: !state.paused }));
  $("btnStop").addEventListener("click", () => send("stop", { monitor: state.target }));
  $("btnSettings").addEventListener("click", () => { state.view = state.view === "settings" ? "library" : "settings"; renderNav(); renderView(); });
  $("btnUserFolder").addEventListener("click", () => send("openFolder", { target: "user" }));
  $("btnRescan").addEventListener("click", () => send("rescan"));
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
  $("search").addEventListener("input", renderGrid);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.view === "settings") { state.view = "library"; renderNav(); renderView(); } });
  document.querySelectorAll("[data-setting]").forEach((el) => {
    el.addEventListener("change", () => {
      const v = el.type === "checkbox" ? el.checked : el.value;
      state.settings[el.dataset.setting] = v;
      if (el.dataset.setting === "theme") applyTheme();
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
    settings: { hotkeysEnabled: true, lockScreenAuto: false, checkUpdates: true, language: "auto", theme: (new URLSearchParams(location.search).get("theme")) || "system", pauseOnFullscreen: true, pauseWhenCovered: true, pauseOnBattery: true, performance: "ausgewogen", embedMode: "auto", colorTheme: (new URLSearchParams(location.search).get("colors")) || "" },
    monitors: [
      { id: "\\\\.\\DISPLAY1", label: "Monitor 1", primary: true, x: 0, y: 0, w: 2560, h: 1440, wallpaper: null },
      { id: "\\\\.\\DISPLAY2", label: "Monitor 2", primary: false, x: 2560, y: 200, w: 1920, h: 1080, wallpaper: null },
    ],
  };
  const devStatus = () => onMessage({ type: "status", monitors: dev.monitors, paused: state.paused });
  async function devHandle(msg) {
    switch (msg.cmd) {
      case "init": case "rescan":
        try {
          const list = await (await fetch("/api/wallpapers", { cache: "no-store" })).json();
          onMessage({ type: "state", wallpapers: list, monitors: dev.monitors, paused: false, version: "dev", lang: dev.lang, settings: dev.settings, playlist: dev.playlist, dayNight: dev.dayNight, accent: "#0078d4", hotkeys: dev.hotkeys, hotkeyStatus: { next: true, prev: true, pause: true, gallery: false } });
        } catch (e) { toast(t("devServer")); }
        break;
      case "apply":
        for (const m of dev.monitors) if (msg.monitor === "all" || msg.monitor === m.id) m.wallpaper = msg.id;
        devStatus(); toast(t("browserApply")); break;
      case "checkUpdates": toast("Update-Prüfung läuft nur in der Windows-App."); break;
      case "stop":
        for (const m of dev.monitors) if (msg.monitor === "all" || msg.monitor === m.id) m.wallpaper = null;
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
