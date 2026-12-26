/*
 * AsciiLive – Editor für Wallpaper mit "editor": true (z. B. "Mein Desktop").
 *
 * Die Vorschau läuft in Originalgröße des Monitors und wird verkleinert angezeigt. Das Wallpaper
 * (?edit=1) schickt sein Schema (welche Kacheln es gibt, welche Optionen) und die Umrisse der Kacheln;
 * der Editor schickt das geänderte Layout live zurück. Gespeichert wird das Layout als JSON in der
 * Eigenschaft "layout" des Wallpapers.
 */
(function () {
  "use strict";
  const G = window.AsciiGallery;
  const $ = (id) => document.getElementById(id);
  const ed = { id: null, layout: null, schema: null, sel: null, boxes: [], base: { w: 1920, h: 1080 }, drag: null, pending: false };

  const tr = (o) => (o == null ? "" : typeof o === "string" ? o : o[G.state.lang] || o.en || o.de || "");
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const frame = () => $("edFrame");
  const post = (msg) => { const f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage(msg, "*"); };

  // ------------------------------------------------------------------ Öffnen / Schließen
  function open(id) {
    const w = G.byId(id);
    if (!w) return;
    ed.id = id; ed.settings = {}; ed.sel = null; ed.boxes = []; ed.schema = null;
    const raw = (G.state.values[id] || {}).layout;
    ed.layout = null;
    try { const o = typeof raw === "string" && raw ? JSON.parse(raw) : null; if (o && Array.isArray(o.tiles)) ed.layout = o; } catch (e) { /* Standard nehmen */ }
    $("edTitle").textContent = G.wName(w);
    // Größe des Zielmonitors (logische Pixel) für eine maßstabsgetreue Vorschau
    const m = G.state.monitors.find((x) => x.id === G.state.target) || G.state.monitors.find((x) => x.primary) || G.state.monitors[0];
    const dpr = window.devicePixelRatio || 1;
    ed.base = m && m.w > 0 ? { w: Math.round(m.w / dpr), h: Math.round(m.h / dpr) } : { w: 1920, h: 1080 };
    const url = new URL(G.previewUrl(w), location.href);
    url.searchParams.delete("preview"); url.searchParams.delete("still");
    url.searchParams.set("edit", "1"); url.searchParams.set("fpsMax", "20");
    // Layout nicht über die Adresse, sondern per Nachricht (sonst wird die Adresse sehr lang)
    try { const p = JSON.parse(url.searchParams.get("p") || "{}"); delete p.layout; url.searchParams.set("p", JSON.stringify(p)); } catch (e) { /* ohne p */ }
    G.state.view = "editor";
    G.renderView();
    $("bigPreview").src = "about:blank"; // spart Rechenzeit, solange der Editor offen ist
    frame().src = url.toString();
    layoutStage();
    renderAll();
  }

  function close(save) {
    if (save && ed.layout) {
      const vals = G.state.values[ed.id] || (G.state.values[ed.id] = {});
      vals.layout = JSON.stringify(ed.layout);
      Object.assign(vals, ed.settings || {});
      G.apply(ed.id);
    }
    frame().src = "about:blank";
    G.state.view = "library";
    G.renderView();
    G.renderDetail();
  }

  // ------------------------------------------------------------------ Nachrichten aus der Vorschau
  window.addEventListener("message", (e) => {
    if (G.state.view !== "editor" || e.source !== frame().contentWindow) return;
    const d = e.data || {};
    if (d.asciilive === "schema") {
      ed.schema = d.schema;
      if (!ed.layout) ed.layout = clone(d.schema.defaultLayout);
      push(); renderAll();
    } else if (d.asciilive === "boxes") {
      ed.boxes = d.boxes || [];
      renderBoxes();
    }
  });

  /** Layout an die Vorschau schicken (höchstens einmal pro Bild) */
  function push() {
    if (ed.pending) return;
    ed.pending = true;
    requestAnimationFrame(() => { ed.pending = false; post({ asciilive: "layout", layout: ed.layout }); });
  }

  // ------------------------------------------------------------------ Bühne
  function layoutStage() {
    const wrap = $("edStageWrap"), stage = $("edStage"), f = frame();
    if (!wrap || G.state.view !== "editor") return;
    const availW = wrap.clientWidth - 48, availH = wrap.clientHeight - 70;
    const k = Math.max(0.05, Math.min(availW / ed.base.w, availH / ed.base.h));
    stage.style.width = Math.round(ed.base.w * k) + "px";
    stage.style.height = Math.round(ed.base.h * k) + "px";
    f.style.width = ed.base.w + "px";
    f.style.height = ed.base.h + "px";
    f.style.transform = "scale(" + k + ")";
  }
  window.addEventListener("resize", layoutStage);

  function renderBoxes() {
    const ov = $("edOverlay");
    const keep = new Set();
    for (const b of ed.boxes) {
      keep.add(b.id);
      let el = ov.querySelector('.ed-box[data-id="' + CSS.escape(b.id) + '"]');
      if (!el) {
        el = document.createElement("div");
        el.className = "ed-box"; el.dataset.id = b.id;
        const h = document.createElement("div"); h.className = "ed-handle"; el.appendChild(h);
        ov.appendChild(el);
      }
      el.style.left = (b.x0 * 100) + "%"; el.style.top = (b.y0 * 100) + "%";
      el.style.width = ((b.x1 - b.x0) * 100) + "%"; el.style.height = ((b.y1 - b.y0) * 100) + "%";
      el.classList.toggle("sel", b.id === ed.sel);
    }
    ov.querySelectorAll(".ed-box").forEach((el) => { if (!keep.has(el.dataset.id)) el.remove(); });
  }

  const tileById = (id) => ed.layout && ed.layout.tiles.find((x) => x.id === id);

  // Ziehen und Skalieren
  $("edOverlay").addEventListener("pointerdown", (e) => {
    const box = e.target.closest(".ed-box");
    if (!box) { select(null); return; }
    const tile = tileById(box.dataset.id);
    if (!tile) return;
    select(tile.id);
    const r = $("edStage").getBoundingClientRect();
    const handle = e.target.classList.contains("ed-handle");
    const cx = r.left + tile.x * r.width, cy = r.top + tile.y * r.height;
    ed.drag = { handle, tile, r, sx: e.clientX, sy: e.clientY, x: tile.x, y: tile.y, size: +tile.size || 1, dist: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)), cx, cy };
    $("edOverlay").setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  $("edOverlay").addEventListener("pointermove", (e) => {
    const d = ed.drag;
    if (!d) return;
    if (d.handle) {
      const f = ed.schema && ed.schema.types[d.tile.type].fields.find((x) => x.key === "size");
      const min = f ? f.min : 0.5, max = f ? f.max : 4;
      d.tile.size = Math.round(AsciiClamp(d.size * Math.hypot(e.clientX - d.cx, e.clientY - d.cy) / d.dist, min, max) * 10) / 10;
    } else {
      let x = AsciiClamp(d.x + (e.clientX - d.sx) / d.r.width, 0, 1), y = AsciiClamp(d.y + (e.clientY - d.sy) / d.r.height, 0, 1);
      // an der Mitte einrasten (mit Hilfslinie)
      const snapX = Math.abs(x - 0.5) < 0.012, snapY = Math.abs(y - 0.5) < 0.02;
      if (snapX) x = 0.5;
      if (snapY) y = 0.5;
      $("edGuideV").hidden = !snapX; $("edGuideH").hidden = !snapY;
      d.tile.x = Math.round(x * 1000) / 1000; d.tile.y = Math.round(y * 1000) / 1000;
    }
    push();
  });
  const endDrag = () => { if (!ed.drag) return; ed.drag = null; $("edGuideV").hidden = $("edGuideH").hidden = true; renderProps(); };
  $("edOverlay").addEventListener("pointerup", endDrag);
  $("edOverlay").addEventListener("pointercancel", endDrag);
  const AsciiClamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Tastatur: Entf löscht, Pfeile verschieben
  document.addEventListener("keydown", (e) => {
    if (G.state.view !== "editor" || !ed.sel) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName)) return;
    const tile = tileById(ed.sel);
    if (!tile) return;
    const step = e.shiftKey ? 0.02 : 0.004;
    if (e.key === "Delete" || e.key === "Backspace") { remove(tile.id); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { tile.x = AsciiClamp(tile.x - step, 0, 1); push(); e.preventDefault(); }
    else if (e.key === "ArrowRight") { tile.x = AsciiClamp(tile.x + step, 0, 1); push(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { tile.y = AsciiClamp(tile.y - step, 0, 1); push(); e.preventDefault(); }
    else if (e.key === "ArrowDown") { tile.y = AsciiClamp(tile.y + step, 0, 1); push(); e.preventDefault(); }
  });

  // ------------------------------------------------------------------ Kacheln
  function select(id) { ed.sel = id; renderBoxes(); renderLayers(); renderProps(); }

  function add(type) {
    const def = ed.schema.types[type];
    // neue Kacheln leicht versetzt, damit sie nicht genau übereinander liegen
    const n = ed.layout.tiles.length;
    const tile = Object.assign({ id: "t" + Date.now().toString(36), type, x: 0.5 + ((n % 5) - 2) * 0.04, y: 0.5 + ((n % 3) - 1) * 0.06, frame: "none" }, clone(def.defaults));
    ed.layout.tiles.push(tile);
    push(); select(tile.id);
  }

  function remove(id) {
    ed.layout.tiles = ed.layout.tiles.filter((x) => x.id !== id);
    if (ed.sel === id) ed.sel = null;
    push(); renderAll();
  }

  function renderAll() {
    renderAdd(); renderLayers(); renderProps(); renderBg();
  }

  function renderAdd() {
    const box = $("edAdd");
    box.textContent = "";
    if (!ed.schema) { box.textContent = G.t("edLoading"); return; }
    for (const type of Object.keys(ed.schema.types)) {
      const b = document.createElement("button");
      b.className = "ed-add-btn"; b.type = "button";
      b.textContent = tr(ed.schema.types[type].name);
      b.addEventListener("click", () => add(type));
      box.appendChild(b);
    }
  }

  function tileLabel(tile) {
    const t = ed.schema && ed.schema.types[tile.type];
    const name = t ? tr(t.name) : tile.type;
    const extra = tile.type === "text" && tile.text ? tile.text : tile.type === "weather" ? tile.place : tile.type === "countdown" ? tile.label || tile.target : tile.type === "clock" ? tile.mode : "";
    return { name, extra: extra ? String(extra).slice(0, 24) : "" };
  }

  function renderLayers() {
    const ul = $("edLayers");
    ul.textContent = "";
    if (!ed.layout) return;
    ed.layout.tiles.forEach((tile) => {
      const li = document.createElement("li");
      li.className = tile.id === ed.sel ? "sel" : "";
      const b = document.createElement("button");
      b.type = "button"; b.className = "ed-layer";
      const { name, extra } = tileLabel(tile);
      b.innerHTML = "<span></span><small></small>";
      b.firstChild.textContent = name; b.lastChild.textContent = extra;
      b.addEventListener("click", () => select(tile.id));
      const del = document.createElement("button");
      del.type = "button"; del.className = "ed-del"; del.title = G.t("edDelete"); del.textContent = "×";
      del.addEventListener("click", () => remove(tile.id));
      li.append(b, del);
      ul.appendChild(li);
    });
    $("edEmpty").hidden = ed.layout.tiles.length > 0;
  }

  /** Bedienelemente aus dem Schema bauen (gleiches Aussehen wie in der Detailansicht) */
  function buildFields(form, fields, obj, onChange) {
    form.textContent = "";
    for (const f of fields) {
      if (f.when && Object.keys(f.when).some((k) => (typeof f.when[k] === "boolean" ? !!obj[k] : obj[k]) !== f.when[k])) continue;
      const row = document.createElement("div");
      row.className = "prop";
      const label = document.createElement("label");
      const name = document.createElement("span");
      name.textContent = tr(f.label);
      label.appendChild(name);
      const cur = obj[f.key];
      const set = (v, rebuild) => { obj[f.key] = v; onChange(); if (rebuild) buildFields(form, fields, obj, onChange); };
      let input;
      if (f.type === "slider") {
        const val = document.createElement("span");
        val.className = "val"; val.textContent = G.fmt(cur == null ? f.min : cur, f.step);
        label.appendChild(val);
        input = document.createElement("input");
        input.type = "range"; input.min = f.min; input.max = f.max; input.step = f.step || 1; input.value = cur == null ? f.min : cur;
        G.setFill(input);
        input.addEventListener("input", () => { val.textContent = G.fmt(input.value, f.step); G.setFill(input); set(parseFloat(input.value)); });
        row.append(label, input);
      } else if (f.type === "color") {
        row.classList.add("inline");
        input = document.createElement("input");
        input.type = "color"; input.value = cur || "#ffffff";
        input.addEventListener("input", () => set(input.value));
        row.append(label, input);
      } else if (f.type === "bool") {
        row.classList.add("inline");
        input = document.createElement("input");
        input.type = "checkbox"; input.className = "switch"; input.checked = !!cur;
        input.addEventListener("change", () => set(input.checked, true));
        row.append(label, input);
      } else if (f.type === "select") {
        input = document.createElement("select");
        for (const o of f.options) { const op = document.createElement("option"); op.value = o.value; op.textContent = tr(o.label); input.appendChild(op); }
        input.value = cur == null ? f.options[0].value : cur;
        input.addEventListener("change", () => set(input.value, true));
        row.append(label, input);
      } else if (f.type === "lines") {
        input = document.createElement("textarea");
        input.rows = 8; input.spellcheck = false; input.placeholder = "[ ] …\n[x] …"; input.value = cur == null ? "" : cur;
        input.addEventListener("input", () => set(input.value));
        row.append(label, input);
      } else {
        input = document.createElement("input");
        input.type = "text"; input.value = cur == null ? "" : cur;
        input.addEventListener("input", () => set(input.value));
        row.append(label, input);
      }
      form.appendChild(row);
    }
  }

  function renderProps() {
    const tile = tileById(ed.sel);
    $("edNoSel").hidden = !!tile;
    $("edPropHead").hidden = !tile;
    $("edDeleteTile").hidden = !tile;
    $("edTileHint").hidden = true;
    const form = $("edProps");
    if (!tile || !ed.schema) { form.textContent = ""; return; }
    $("edPropTitle").textContent = tileLabel(tile).name;
    buildFields(form, ed.schema.types[tile.type].fields, tile, () => { push(); renderLayers(); });
    // der Pomodoro-Timer läuft über Tastenkürzel oder Tray, das steht sonst nirgends
    const hint = $("edTileHint");
    hint.hidden = tile.type !== "pomodoro";
    if (!hint.hidden) hint.textContent = G.t("edPomoHint", G.comboParts(G.state.hotkeys.pomodoro || "Ctrl+Alt+T").join("+"));
  }

  function renderBg() {
    const form = $("edBg");
    if (!ed.schema || !ed.layout) { form.textContent = ""; return; }
    ed.layout.bg = ed.layout.bg || {};
    buildFields(form, ed.schema.bg, ed.layout.bg, push);
  }

  // ------------------------------------------------------------------ Knöpfe
  $("edSave").addEventListener("click", () => close(true));
  $("edCancel").addEventListener("click", () => close(false));
  $("edDeleteTile").addEventListener("click", () => { if (ed.sel) remove(ed.sel); });
  $("edResetLayout").addEventListener("click", () => { if (ed.schema) { ed.layout = clone(ed.schema.defaultLayout); ed.sel = null; push(); renderAll(); } });

  // ------------------------------------------------------------------ Teilen: Layout als .asciilive-Datei
  const FORMAT = "asciilive-layout";

  /** Datei-Inhalt zum Teilen; Notizen und Wetter-Orte bleiben privat */
  function exportData(name) {
    const layout = clone(ed.layout);
    for (const tile of layout.tiles) {
      if (tile.type === "notes") delete tile.items;
      if (tile.type === "weather") { delete tile.place; delete tile.autoPlace; }
    }
    const vals = G.state.values[ed.id] || {}, w = G.byId(ed.id), defs = (w.manifest && w.manifest.properties) || {};
    const pick = (k) => (k in vals ? vals[k] : defs[k] && defs[k].default);
    return { format: FORMAT, version: 1, name, app: G.state.version || "", settings: { fontSize: pick("fontSize"), glow: pick("glow") }, layout };
  }

  /** Nur Bekanntes übernehmen: Kacheltypen, Felder und Wertebereiche aus dem Schema */
  function cleanFields(fields, src, out) {
    for (const f of fields) {
      const v = src[f.key];
      if (v === undefined) continue;
      if (f.type === "slider") { const n = Number(v); if (isFinite(n)) out[f.key] = AsciiClamp(n, f.min, f.max); }
      else if (f.type === "bool") out[f.key] = !!v;
      else if (f.type === "color") { if (/^#[0-9a-f]{6}$/i.test(v)) out[f.key] = v; }
      else if (f.type === "select") { if (f.options.some((o) => o.value === v)) out[f.key] = v; }
      else out[f.key] = String(v).slice(0, 4000);
    }
    return out;
  }
  function importData(text, fallbackName) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return null; }
    const src = o && o.layout && Array.isArray(o.layout.tiles) ? o.layout : o && Array.isArray(o.tiles) ? o : null;
    if (!src || !ed.schema) return null;
    const tiles = [];
    for (const x of src.tiles.slice(0, 60)) {
      const def = x && Object.prototype.hasOwnProperty.call(ed.schema.types, x.type) ? ed.schema.types[x.type] : null;
      if (!def) continue;
      const n = (v, d) => (isFinite(Number(v)) ? AsciiClamp(Number(v), 0, 1) : d);
      tiles.push(cleanFields(def.fields, x, Object.assign({ id: "t" + Date.now().toString(36) + tiles.length, type: x.type, x: n(x.x, 0.5), y: n(x.y, 0.5), frame: "none" }, clone(def.defaults))));
    }
    const layout = { v: 1, bg: cleanFields(ed.schema.bg, src.bg || {}, clone(ed.schema.defaultLayout.bg)), tiles };
    return { name: String((o && o.name) || fallbackName || "").slice(0, 60), layout, settings: (o && o.settings) || {} };
  }
  async function importFile(file) {
    if (!file || file.size > 500000) { if (file) G.toast(G.t("edImportBad")); return; }
    const r = importData(await file.text(), file.name.replace(/\.[^.]+$/, ""));
    if (!r || !r.layout.tiles.length) { G.toast(G.t("edImportBad")); return; }
    ed.layout = r.layout; ed.sel = null;
    // Zeichengröße und Leuchten gehören zum Aussehen; übernommen wird erst mit "Speichern & anwenden"
    ed.settings = {};
    const defs = G.byId(ed.id).manifest.properties;
    for (const k of ["fontSize", "glow"]) { const v = Number(r.settings[k]); if (defs[k] && r.settings[k] != null && isFinite(v)) ed.settings[k] = AsciiClamp(v, defs[k].min, defs[k].max); }
    push(); renderAll();
    G.toast(G.t("edImported", r.name));
  }
  $("edExport").addEventListener("click", () => {
    if (!ed.layout) return;
    const name = $("edTitle").textContent || "Layout";
    G.send("exportLayout", { name, json: JSON.stringify(exportData(name), null, 2) });
  });
  $("edImport").addEventListener("click", () => $("edFile").click());
  $("edFile").addEventListener("change", () => { importFile($("edFile").files[0]); $("edFile").value = ""; });
  $("edCommunity").addEventListener("click", () => G.send("community"));
  // Datei einfach in den Editor ziehen
  $("editorView").addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  $("editorView").addEventListener("drop", (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); importFile(e.dataTransfer.files[0]); } });

  /** Layout aus der Community: Editor öffnen und einsetzen, sobald das Wallpaper sein Schema gemeldet hat */
  async function openWith(id, text, name) {
    open(id); for (let i = 0; i < 60 && (ed.id !== id || !ed.schema); i++) await new Promise((r) => setTimeout(r, 100));
    await importFile(new File([text], (name || "Layout") + ".asciilive"));
  }
  window.AsciiEditor = { open, openWith, relayout: layoutStage };
})();
