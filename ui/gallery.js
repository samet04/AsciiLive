/*
 * AsciiLive – Galerie. Läuft in einer WebView2 in der Windows-App (window.chrome.webview)
 * oder im Browser über tools/devserver.py (Vorschau-Modus).
 */
(function () {
  "use strict";

  const host = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  const $ = (id) => document.getElementById(id);
  const t = (...a) => I18N.t(...a);

  const CATEGORY_ORDER = ["Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Live & Interaktiv", "Maus-Interaktiv", "Animationen", "Eigene Fotos", "Eigene"];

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
  };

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
      const langChanged = msg.lang && msg.lang !== state.lang;
      state.lang = msg.lang || state.lang;
      I18N.set(state.lang);
      for (const w of state.wallpapers) state.values[w.id] = Object.assign({}, w.values || {});
      if (state.target !== "all" && !state.monitors.some((m) => m.id === state.target)) state.target = "all";
      if (state.category !== "all" && !state.wallpapers.some((w) => cat(w) === state.category)) state.category = "all";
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
    const sep = document.createElement("li"); sep.className = "sep"; nav.appendChild(sep);
    for (const c of cats) item(c, I18N.category(c), counts.get(c));
    moveIndicator(ind);
    $("pageTitle").textContent = state.category === "all" ? t("all") : I18N.category(state.category);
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
    const list = sorted().filter((w) => (state.category === "all" || cat(w) === state.category) && matches(w, q));
    $("empty").hidden = list.length > 0;
    grid.textContent = "";
    list.forEach((w, i) => { const el = makeTile(w); el.style.setProperty("--i", Math.min(i, 16)); grid.appendChild(el); });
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
    if (state.category === "all" || w.source === "user") {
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
    $("dMeta").textContent = [m.author && t("by", m.author), I18N.category(cat(w)), m.mouse && t("mouseHint")].filter(Boolean).join(" · ");
    $("dDesc").textContent = wDesc(w);
    $("btnDelete").hidden = w.source !== "user";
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
  window.AsciiGallery = { state, t, send, apply, byId, previewUrl, setFill, fmt, wName, renderView, renderDetail };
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
  $("search").addEventListener("input", renderGrid);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.view === "settings") { state.view = "library"; renderNav(); renderView(); } });
  document.querySelectorAll("[data-setting]").forEach((el) => {
    el.addEventListener("change", () => {
      const v = el.type === "checkbox" ? el.checked : el.value;
      state.settings[el.dataset.setting] = v;
      if (el.dataset.setting === "theme") applyTheme();
      send("setting", { key: el.dataset.setting, value: v });
    });
  });

  // ------------------------------------------------------------------ Browser-Modus (ohne Windows-App)
  const dev = {
    lang: (new URLSearchParams(location.search).get("lang")) || "de",
    settings: { checkUpdates: true, language: "auto", theme: (new URLSearchParams(location.search).get("theme")) || "system", pauseOnFullscreen: true, pauseWhenCovered: true, pauseOnBattery: true, performance: "ausgewogen", embedMode: "auto" },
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
          onMessage({ type: "state", wallpapers: list, monitors: dev.monitors, paused: false, version: "dev", lang: dev.lang, settings: dev.settings });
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
        if (msg.key === "language") { dev.lang = msg.value === "auto" ? (navigator.language || "de").slice(0, 2) : msg.value; dev.settings.language = msg.value; devHandle({ cmd: "init" }); }
        break;
      case "values": case "titlebar": break;
      default: toast(t("browserOnly"));
    }
  }

  I18N.set("de");
  send("init");
})();
