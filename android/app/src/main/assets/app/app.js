/* AsciiLive für Android – Galerie. Spricht mit MainActivity.kt über window.Native. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fill = (box, ...nodes) => { box.textContent = ""; box.append(...nodes); }; // replaceChildren fehlt in älteren WebViews
  // Ohne App (Browser, zum Entwickeln): dieselben Aufrufe mit Browser-Speicher
  const Native = window.Native || {
    load: () => JSON.stringify({ current: localStorage.cur || "skorpion", active: !!localStorage.cur, data: JSON.parse(localStorage.data || "{}"), lang: new URLSearchParams(location.search).get("lang") || "de", version: "dev", webview: "" }),
    save: (d) => { localStorage.data = d; }, apply: (i) => { localStorage.cur = i; return "ok"; }, picker: () => "none", open: (u) => window.open(u), portrait() {},
    ready() { setTimeout(() => App.enter(), 60); }, canBack() {}, tilt() {}, checkUpdate(m) { if (m) setTimeout(() => App.update({ state: "new", version: "2.0.0", page: "" }), 400); }, installUpdate() {}, under() { setTimeout(() => App.under(true), 100); }, skipUpdate() {}, copy: (x) => navigator.clipboard && navigator.clipboard.writeText(x), share: (x) => console.log(x),
    url: (i) => { const d = JSON.parse(localStorage.data || "{}"); return "/wallpapers/" + i + "/index.html?mobile=1&dpr=2&fpsMax=30&lang=" + app.lang + "&depth=" + set("depth") + (set("black") ? "&bk=1" : "") + (set("season") ? "&rs=1" : "") + (set("wx") ? "&wx=1" : "") + (set("city") ? "&city=" + encodeURIComponent(set("city")) : "") + "&p=" + encodeURIComponent(JSON.stringify((d.values || {})[i] || {})); },
  };

  const app = { lang: "en", list: [], byId: {}, cat: "all", current: "", active: false, version: "", open: null };
  let data = { values: {}, favs: [], settings: {} };
  const SET = { quality: "balanced", touch: true, saverStop: true, auto: "off", autoFrom: "all", lang: "auto", theme: "", depth: 0.9, black: false, season: false, wx: false, city: "", updates: true, work: 25, rest: 5, focus: null };
  const set = (k) => (k in data.settings ? data.settings[k] : SET[k]);
  const save = () => Native.save(JSON.stringify(data));

  const t = (k, ...a) => (APP_LANG[app.lang] && APP_LANG[app.lang][k]) || I18N.t(k, ...a);
  const ORDER = ["Neon", "Pixel-Art", "Aufwendig (3D)", "Spiele", "Zeichnungen", "Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Terminal", "Festlich", "Live & Interaktiv"];
  const TOUCH = "Maus-Interaktiv";
  const catName = (c) => (c === TOUCH ? t("touch") : I18N.category(c));

  // ------------------------------------------------------------------ Bewegung: kurz, ruhig, überall dieselben Kurven
  const EASE = "cubic-bezier(.2, 0, 0, 1)", SOFT = "cubic-bezier(.05, .7, .1, 1)", OUT = "cubic-bezier(.3, 0, .8, .15)";
  const calm = matchMedia("(prefers-reduced-motion: reduce)"); // „Animationen entfernen“ in den Bedienungshilfen
  function move(e, frames, ms, ease = EASE, delay = 0) {
    if (calm.matches || !e) return Promise.resolve();
    return new Promise((ok) => { const a = e.animate(frames, { duration: ms, easing: ease, delay, fill: "both" }); a.onfinish = () => { a.cancel(); ok(); }; a.oncancel = () => ok(); });
  }
  /** Jede Ansicht zählt mit, damit ein altes Schließen kein neues Öffnen überschreibt */
  const turn = (e) => (e._turn = (e._turn || 0) + 1);
  /** Auf- und Zuklappen einer Zeile */
  function reveal(e, show) {
    if (show === !e.hidden) return;
    const n = turn(e), size = () => e.getBoundingClientRect().height + "px";
    if (show) { e.hidden = false; e.style.overflow = "hidden"; move(e, [{ height: "0px", opacity: 0 }, { height: size(), opacity: 1 }], 280).then(() => { e.style.overflow = ""; }); }
    else { const h = size(); e.style.overflow = "hidden"; move(e, [{ height: h, opacity: 1 }, { height: "0px", opacity: 0 }], 220).then(() => { if (e._turn === n) { e.hidden = true; e.style.overflow = ""; } }); }
  }
  const pop = (e) => move(e, [{ transform: "scale(.7)" }, { transform: "scale(1.18)", offset: 0.45 }, { transform: "none" }], 340, "ease-out");

  // ------------------------------------------------------------------ Wallpaper und ihre Regler
  const EFFECTS = ["fxScan", "fxCurve", "fxChroma", "fxVignette", "fxGrain", "fxGlitch"];
  const LOOKS = ["original", "ascii", "dicht", "zahlen", "binaer", "buchstaben", "bloecke", "punkte", "mosaik", "raster", "linien", "schraffur", "rauten", "kreuz"], NO_LOOK = ["uhr", "kacheln", "zitate", "schriftzug"];
  const tr = (m) => (app.lang !== "de" && m.i18n && (m.i18n[app.lang] || m.i18n.en)) || {};
  const nameOf = (w) => tr(w.m).name || w.m.name;
  const defOf = (w, k) => (w.m.mobile && k in w.m.mobile ? w.m.mobile[k] : (w.m.properties[k] || {}).default);
  const valOf = (w, k) => { const v = data.values[w.id]; return v && k in v ? v[k] : defOf(w, k); };

  function setVal(w, k, v) {
    const o = data.values[w.id] || (data.values[w.id] = {});
    if (JSON.stringify(v) === JSON.stringify(defOf(w, k))) delete o[k]; else o[k] = v;
    if (!Object.keys(o).length) delete data.values[w.id];
    clearTimeout(setVal.t); setVal.t = setTimeout(() => { save(); reloadStage(); }, 260);
  }

  // ------------------------------------------------------------------ Bibliothek
  const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/></svg>';
  let cats = [];
  function chips() {
    const have = new Set(app.list.map((w) => w.m.category));
    cats = ["all", "favs", TOUCH, ...ORDER.filter((c) => have.has(c)), ...[...have].filter((c) => c !== TOUCH && !ORDER.includes(c))];
    if (!cats.includes(app.cat)) app.cat = "all";
    fill($("chips"), el("i", "pill"), ...cats.map((c) => {
      const b = el("button"); b.append(el("span", "", c === "all" ? t("all") : c === "favs" ? t("favs") : catName(c)));
      b.onclick = () => category(c);
      return b;
    }));
    mark(false);
  }
  /** Die helle Fläche gleitet zur gewählten Kategorie */
  function mark(glide) {
    const box = $("chips"), pill = box.firstChild, on = box.children[cats.indexOf(app.cat) + 1];
    box.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === on));
    pill.style.transition = glide ? "" : "none";
    pill.style.transform = "translateX(" + on.offsetLeft + "px)"; pill.style.width = on.offsetWidth + "px";
    const x = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
    if (glide && !calm.matches) box.scrollTo({ left: x, behavior: "smooth" }); else box.scrollLeft = x;
  }
  function category(c) {
    if (c === app.cat && !$("q").value) { $("library").scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); return; }
    const dir = Math.sign(cats.indexOf(c) - cats.indexOf(app.cat)) || 1;
    app.cat = c; $("q").value = ""; mark(true); sync();
    // Das alte Raster weicht zur einen Seite, das neue kommt von der anderen
    const g = $("grid"), n = turn(g);
    move(g, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-22 * dir}px)` }], 100, OUT).then(() => {
      if (g._turn !== n) return;
      grid(); $("library").scrollTop = 0; arrive(dir * 34, 0);
    });
  }
  /** Sichtbare Kacheln kommen kurz nacheinander herein */
  function arrive(x, y, delay = 0) {
    const bottom = innerHeight; let k = 0;
    for (const b of $("grid").children) { if (b.getBoundingClientRect().top > bottom) break; move(b, [{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: "none" }], 360, SOFT, delay + k++ * 26); }
    if (!$("empty").hidden) move($("empty"), [{ opacity: 0 }, { opacity: 1 }], 260, "ease-out", delay);
  }

  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function shown() {
    const q = norm($("q").value.trim());
    if (q) return app.list.filter((w) => q.split(/\s+/).every((x) => w.find.includes(x))).sort((a, b) => norm(nameOf(b)).includes(q) - norm(nameOf(a)).includes(q)); // Treffer im Namen zuerst
    if (app.cat === "favs") return data.favs.map((i) => app.byId[i]).filter(Boolean);
    if (app.cat === "all") return app.list;
    return app.list.filter((w) => w.m.category === app.cat || (app.cat === TOUCH && w.m.mouse));
  }

  /** Kacheln werden wiederverwendet: kein Neuladen der Bilder, kein Flackern */
  const tiles = {};
  function tile(w) {
    let b = tiles[w.id];
    if (!b) {
      b = tiles[w.id] = el("button", "tile"); const pic = el("span", "pic"), img = el("img");
      img.loading = "lazy"; img.decoding = "async"; img.alt = ""; img.onload = () => img.classList.add("in"); img.src = "/thumbs/" + w.id + ".webp";
      pic.append(img, el("span", "on"), el("span", "heart")); pic.lastChild.innerHTML = HEART;
      b.append(pic, el("span", "label")); b.onclick = () => openView(w);
    }
    const [, on, heart] = b.firstChild.children;
    on.textContent = t("active"); on.hidden = !(app.active && w.id === app.current);
    heart.hidden = !data.favs.includes(w.id);
    b.lastChild.textContent = nameOf(w);
    return b;
  }
  /** glide: Kacheln, die bleiben, rutschen an ihren neuen Platz (Suche, Favoriten) */
  function grid(glide) {
    const list = shown(), g = $("grid"), old = new Map(), h = innerHeight;
    if (glide && !calm.matches) for (const b of g.children) { const r = b.getBoundingClientRect(); if (r.bottom > 0 && r.top < h) old.set(b, r); }
    const top = $("library").scrollTop;
    fill(g, ...list.map(tile));
    if (glide !== "top") $("library").scrollTop = top; else $("library").scrollTop = 0;
    $("empty").hidden = list.length > 0;
    $("empty").textContent = $("q").value.trim() || app.cat !== "favs" ? t("noResults") : t("favEmpty");
    if (!glide || calm.matches) return;
    for (const b of g.children) {
      const r = b.getBoundingClientRect(), o = old.get(b); if (r.top > h) break;
      if (!o) move(b, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], 240, SOFT);
      else if (o.left !== r.left || o.top !== r.top) move(b, [{ transform: `translate(${o.left - r.left}px, ${o.top - r.top}px)` }, { transform: "none" }], 320);
    }
    if (!$("empty").hidden) move($("empty"), [{ opacity: 0 }, { opacity: 1 }], 240, "ease-out");
  }

  // ------------------------------------------------------------------ Vollbild-Ansicht: das Wallpaper läuft und lässt sich berühren
  let frame = null, stageT = 0;
  function stage() {
    clearTimeout(stageT);
    if (frame) frame.remove();
    Native.tilt(!!app.open); if (!app.open) { frame = null; return; }
    const f = (frame = el("iframe"));
    f.onload = () => setTimeout(() => f.classList.add("on"), 350);
    f.src = Native.url(app.open.id);
    $("stage").append(f);
  }
  /** Neue Werte: das neue Bild lädt hinter dem alten, damit nichts schwarz blitzt */
  function reloadStage() {
    if (!app.open || !frame) return;
    const old = frame, f = (frame = el("iframe"));
    $("stage").querySelectorAll("iframe").forEach((x) => { if (x !== old) x.remove(); });
    f.onload = () => setTimeout(() => { if (f !== frame) return; f.classList.add("on"); setTimeout(() => old.remove(), 420); }, 250);
    f.src = Native.url(app.open.id);
    $("stage").append(f);
  }
  const tell = (msg) => { try { frame && frame.contentWindow.postMessage(msg, "*"); } catch (e) { /* lädt noch */ } };

  /** Lage der Karte, wenn sie genau auf der Kachel liegt: gleichmäßig verkleinert und auf den Ausschnitt beschnitten */
  function onTile(w) {
    const pic = tiles[w.id] && tiles[w.id].isConnected && tiles[w.id].firstChild, W = innerWidth, H = innerHeight;
    if (!pic) return null;
    const r = pic.getBoundingClientRect(); if (r.bottom < 60 || r.top > H - 20) return null;
    const full = Math.max(W / 360, H / 640), k = Math.max(r.width / 360, r.height / 640) / full; // Vorschaubilder haben 360 x 640
    return { pic, frame: { transform: `translate(${r.left + r.width / 2 - W / 2}px, ${r.top + r.height / 2 - H / 2}px) scale(${k})`, clipPath: `inset(${(H - r.height / k) / 2}px ${(W - r.width / k) / 2}px round ${12 / k}px)` } };
  }
  const FULL = { transform: "none", clipPath: "inset(0px 0px round 0px)" };
  const ui = () => [...$("card").querySelectorAll(".ui")];

  function openView(w) {
    const n = turn($("view")), from = onTile(w);
    app.open = w;
    const img = $("still"), full = Math.max(innerWidth / 360, innerHeight / 640);
    img.src = "/thumbs/" + w.id + ".webp"; img.style.width = 360 * full + "px"; img.style.height = 640 * full + "px";
    $("view").className = ""; $("sheet").hidden = true; $("view").hidden = false; release();
    $("name").textContent = nameOf(w);
    $("desc").textContent = tr(w.m).description || w.m.description || "";
    $("hint").textContent = w.m.mouse || w.m.game ? t("touchHint") : "";
    viewState(); Native.portrait(true); sync();
    if (from) from.pic.style.visibility = "hidden";
    move($("shade"), [{ opacity: 0 }, { opacity: 1 }], 260, "linear");
    const [top, info] = ui();
    move(top, [{ opacity: 0 }, { opacity: 1 }], 220, "ease-out", 200);
    move(info, [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }], 340, SOFT, 190);
    // Das Wallpaper startet erst nach der Bewegung, sonst ruckelt sie
    move($("card"), from ? [from.frame, FULL] : [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], from ? 420 : 260).then(() => {
      if (from) from.pic.style.visibility = "";
      if ($("view")._turn === n) stage();
    });
  }
  function closeView() {
    const w = app.open, n = turn($("view")), start = { transform: $("card").style.transform || "none", clipPath: $("card").style.clipPath || FULL.clipPath };
    tell({ asciilive: "pause", paused: true });
    app.open = null; Native.portrait(false); sync();
    if (app.cat !== "favs") grid();
    const to = onTile(w); if (to) to.pic.style.visibility = "hidden";
    $("view").classList.add("closing");
    if (frame) move(frame, [{ opacity: 1 }, { opacity: 0 }], 200, "linear", 40);
    for (const e of ui()) move(e, [{ opacity: 1 }, { opacity: 0 }], 90, "linear");
    move($("shade"), [{ opacity: $("shade").style.opacity || 1 }, { opacity: 0 }], 260, "linear");
    move($("card"), to ? [start, to.frame] : [Object.assign({ opacity: 1 }, start), { opacity: 0, transform: "scale(.92)", clipPath: "inset(0px 0px round 28px)" }], to ? 340 : 200).then(() => {
      if (to) to.pic.style.visibility = "";
      if ($("view")._turn !== n) return;
      stage(); $("view").hidden = true; $("view").classList.remove("closing"); release();
      if (app.cat === "favs") grid(true);
    });
  }
  function viewState() {
    const w = app.open; if (!w) return;
    const on = app.active && app.current === w.id;
    const a = $("apply"), text = on ? t("active") : t("apply");
    if (viewState.id === w.id && a.textContent !== text) { a.textContent = text; move(a, [{ transform: "scale(.97)" }, { transform: "none" }], 260, SOFT); } else a.textContent = text;
    viewState.id = w.id; a.classList.toggle("done", on);
    $("fav").classList.toggle("on", data.favs.includes(w.id));
  }
  function sheet(open) {
    const e = $("sheet"), n = turn(e), at = e.style.transform || "none";
    $("view").classList.toggle("adjusting", open);
    if (open) { e.hidden = false; e.style.transform = ""; $("sheetTitle").textContent = nameOf(app.open); props(); $("props").scrollTop = 0; move(e, [{ transform: "translateY(100%)" }, { transform: "none" }], 380); }
    else move(e, [{ transform: at }, { transform: "translateY(100%)" }], 240, "cubic-bezier(.3, 0, .6, 1)").then(() => { if (e._turn === n) { e.hidden = true; e.style.transform = ""; } });
  }

  // ------------------------------------------------------------------ Regler
  function row(label, flat) { const r = el("div", "row" + (flat ? " flat" : "")), c = el("div", "cap"); c.append(el("span", "", label)); r.append(c); return [r, c]; }
  function slider(label, def, value, on) {
    const [r, c] = row(label), out = el("output"), i = el("input"); i.type = "range"; i.min = def.min; i.max = def.max; i.step = def.step || 1; i.value = value; i.setAttribute("aria-label", label);
    const dec = (String(def.step || 1).split(".")[1] || "").length;
    const show = () => { out.textContent = (+i.value).toFixed(dec); i.style.setProperty("--f", ((i.value - i.min) / (i.max - i.min)) * 100 + "%"); };
    i.oninput = () => { show(); on(+i.value); }; i.show = show; show(); c.append(out); r.append(i); return r;
  }
  function toggle(label, value, on, sub) {
    const [r, c] = row(label, true), b = el("button", "switch"); if (sub) c.append(el("small", "", sub));
    b.setAttribute("role", "switch"); b.setAttribute("aria-label", label); b.setAttribute("aria-checked", !!value);
    r.onclick = () => { const v = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", v); on(v); };
    r.append(b); return r;
  }
  function options(label, list, value, on) {
    const [r] = row(label), box = el("div", "opts");
    for (const [v, text, dot] of list) {
      const b = el("button", v === value ? "on" : ""); if (dot) { const d = el("i", "dot"); d.style.background = dot; b.append(d); } b.append(text);
      b.onclick = () => { box.querySelectorAll(".on").forEach((x) => x.classList.remove("on")); b.classList.add("on"); on(v); };
      box.append(b);
    }
    r.append(box); return r;
  }
  function textField(label, value, on) { const [r] = row(label), i = el("input"); i.type = "text"; i.value = value || ""; i.maxLength = 400; i.setAttribute("aria-label", label); i.oninput = () => on(i.value); r.append(i); return r; }

  function props() {
    const w = app.open, P = w.m.properties || {}, L = tr(w.m), box = $("props"), out = [];
    // Pixel-Art mit anderem Zeichen-Look: Nur die kleinsten Zeichen lassen das Gemälde gut erkennen. Ein Look stellt sie ein, wer sie vergrößert, liest einen Hinweis.
    const styled = () => (valOf(w, "look") || "original") !== "original", big = () => styled() && valOf(w, "cell") > P.cell.min, note = el("small", "", t("cellHint")), hint = () => reveal(note, big()); let size = null;
    const setLook = (x) => {
      const was = styled(); setVal(w, "look", x === "original" ? undefined : x); if (!P.cell || was === styled()) { if (P.cell) hint(); return; }
      setVal(w, "cell", styled() ? P.cell.min : defOf(w, "cell")); const i = size && size.querySelector("input"); if (i) { i.value = valOf(w, "cell"); i.show(); } hint();
    };
    for (const k in P) {
      const d = P[k], label = (L.labels && L.labels[k]) || d.label || k, v = valOf(w, k);
      if (d.when && Object.keys(d.when).some((q) => { const x = valOf(w, q), want = d.when[q]; return typeof want === "string" && want[0] === "!" ? x === want.slice(1) : x !== want; })) continue;
      if (d.type === "slider") { const r = slider(label, d, v, (x) => { setVal(w, k, x); if (k === "cell") hint(); }); out.push(r); if (k === "cell") { size = r; note.hidden = !big(); r.append(note); } }
      else if (d.type === "bool") out.push(toggle(label, v, (x) => setVal(w, k, x)));
      else if (d.type === "text") out.push(textField(label, v, (x) => setVal(w, k, x)));
      else if (d.type === "color") { const [r] = row(label, true), i = el("input"); i.type = "color"; i.value = v; i.setAttribute("aria-label", label); i.oninput = () => setVal(w, k, i.value); r.append(i); out.push(r); }
      else if (d.type === "select") out.push(options(label, d.options.map((o) => [o.value, k === "season" && set("season") && ["wandel", "cycle"].includes(o.value) ? t("seasonAll") : (L.options && L.options[k] && L.options[k][o.value]) || o.label || o.value]), v, (x) => { setVal(w, k, x); if (Object.values(P).some((q) => q.when && k in q.when)) props(); }));
      else if (d.type === "layout") out.push(...layoutRows(w, k));
    }
    const fx = el("div"), more = el("button", "more", t("fxTitle"));
    const used = EFFECTS.some((k) => +valOf(w, k) > 0) || (valOf(w, "look") || "original") !== "original";
    fx.hidden = !(props.fx || used); more.onclick = () => { props.fx = fx.hidden; reveal(fx, fx.hidden); if (props.fx) setTimeout(() => show(more), 60); };
    if (!P.charset && !P.look && !w.m.free && !NO_LOOK.includes(w.id)) fx.append(options(t("look"), LOOKS.map((v) => [v, t("lk" + v)]), valOf(w, "look") || "original", setLook));
    for (const k of EFFECTS) if (!P[k]) fx.append(slider(t(k), { min: 0, max: 1, step: 0.05 }, valOf(w, k) || 0, (x) => setVal(w, k, x || undefined)));
    const show = (e) => box.scrollTo({ top: e.offsetTop - box.offsetTop, behavior: calm.matches ? "auto" : "smooth" }); // nicht scrollIntoView: das verschiebt auch die Karte dahinter
    const mixed = MIX.some((k) => valOf(w, k)), blend = el("div"), open2 = el("button", "more", t("mixTitle")); blend.hidden = !(props.mix || mixed);
    open2.onclick = () => { props.mix = blend.hidden; reveal(blend, blend.hidden); if (props.mix) setTimeout(() => show(open2), 60); };
    blend.append(...mixRows(w)); fill(box, ...out, open2, blend, more, fx);
  }

  // ------------------------------------------------------------------ Mischen: Effekt darüber und eine zweite Szene
  const MIX = ["layer", "mix"], GOOD = ["neonqualle", "neonkoi", "quallen", "matrix", "feuerwerk", "neonwal", "phoenix", "neongalaxie", "schmetterlinge", "neonkolibri", "pusteblume", "gluehwuermchen", "sternbilder", "neonaxolotl", "neonkrake", "schwarm", "polarlicht", "tinte"];
  function mixRows(w) {
    const auto = set("wx"), can = auto || set("city"), kinds = AsciiConnect.LAYERS.filter((k) => k !== "live" || (can && !auto)), now = valOf(w, "layer") || "", mix = valOf(w, "mix") || "";
    const list = auto ? [["", t("lylive")], ["none", t("lynone")]] : [["", t("lynone")]], rows = [];
    const power = slider(t("layerA"), { min: 0.2, max: 1.5, step: 0.05 }, valOf(w, "layerA") == null ? 1 : valOf(w, "layerA"), (x) => setVal(w, "layerA", x === 1 ? undefined : x)); power.hidden = !(now || auto) || now === "none";
    rows.push(options(t("layer"), [...list, ...kinds.map((k) => [k, t("ly" + k)])], now, (x) => { setVal(w, "layer", x || undefined); reveal(power, !!(x || auto) && x !== "none"); }), power);
    const clear = slider(t("mixA"), { min: 0.1, max: 1, step: 0.05 }, valOf(w, "mixA") == null ? 0.8 : valOf(w, "mixA"), (x) => setVal(w, "mixA", x === 0.8 ? undefined : x)); clear.hidden = !mix;
    const [r] = row(t("mix")), strip = el("div", "strip"), rank = (i) => { const k = GOOD.indexOf(i); return k < 0 ? 99 : k; }, all = app.list.filter((x) => x.id !== w.id && !x.m.game && !["kacheln", "zitate", "taschenrechner"].includes(x.id)).sort((a, b) => rank(a.id) - rank(b.id));
    for (const x of [null, ...all]) {
      const id = x ? x.id : "", b = el("button", id === mix ? "on" : ""), pic = el("span", "pic"); if (x) { const im = el("img"); im.loading = "lazy"; im.decoding = "async"; im.alt = ""; im.src = "/thumbs/" + id + ".webp"; pic.append(im); } else pic.classList.add("no");
      b.append(pic, el("span", "", x ? nameOf(x) : t("mixnone"))); b.onclick = () => { strip.querySelectorAll(".on").forEach((q) => q.classList.remove("on")); b.classList.add("on"); setVal(w, "mix", id || undefined); reveal(clear, !!id); }; strip.append(b);
    }
    r.append(el("small", "", t("mixSub")), strip); rows.push(r, clear); return rows;
  }

  /** „Mein Desktop“: fertige Anordnungen fürs Hochformat, dazu der Ort fürs Wetter */
  function layoutRows(w, k) {
    let cur = valOf(w, k); if (typeof cur === "string") { try { cur = JSON.parse(cur); } catch (e) { cur = null; } }
    const types = (l) => l.tiles.map((x) => x.type).join(), now = cur && LAYOUTS.find((l) => types(l.layout) === types(cur));
    const rows = [options(t("layout"), LAYOUTS.map((l) => [l.id, t("lay_" + l.id)]), now && now.id, (id) => { setVal(w, k, LAYOUTS.find((l) => l.id === id).layout); props(); })];
    const wt = cur && cur.tiles.find((x) => x.type === "weather");
    if (wt) rows.push(textField(t("place"), wt.place, (x) => { const c = JSON.parse(JSON.stringify(cur)); c.tiles.find((q) => q.type === "weather").place = x; setVal(w, k, c); }));
    return rows;
  }

  // ------------------------------------------------------------------ Einstellungen
  const COLORS = [["", "ctOriginal", null], ["#ffb020", "ctAmber"], ["#37ff6b", "ctGreen"], ["#6cc8ff", "ctIce"], ["#ff6fa8", "ctRose"], ["#a988ff", "ctViolet"], ["#dcdce2", "ctMono"]];
  const LANGS = [["de", "Deutsch"], ["en", "English"], ["tr", "Türkçe"], ["es", "Español"], ["fr", "Français"], ["it", "Italiano"], ["pt", "Português"], ["nl", "Nederlands"], ["pl", "Polski"], ["ru", "Русский"], ["ja", "日本語"], ["ko", "한국어"], ["zh", "中文"]];
  const put = (k) => (v) => { data.settings[k] = v; save(); };
  function settings() {
    const box = $("setBody"), sec = (...c) => { const s = el("section"); s.append(...c); return s; }, sub = (r, text) => { r.querySelector(".cap").after(el("small", "", text)); return r; };
    const go = (label, note, fn) => { const b = el("button", "go"), s = el("span", "", label); if (note) { const m = el("small", "", note); m.style.cssText = "display:block;color:var(--muted);font-size:13px"; s.append(m); } b.append(s); b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'); b.onclick = fn; return b; };
    const from = options(t("from"), [["all", t("all")], ["favs", t("favs")]], set("autoFrom"), put("autoFrom")); from.hidden = set("auto") === "off";
    const city = textField(t("wxPlace"), set("city"), later(put("city"), 700)); city.querySelector("input").placeholder = t("wxPlaceHint"); city.querySelector("input").maxLength = 80; city.hidden = !set("wx");
    fill(box,
      sec(sub(options(t("performance"), [["saver", t("qSaver")], ["balanced", t("qBalanced")], ["high", t("qHigh")]], set("quality"), put("quality")), t("qualitySub")),
        toggle(t("saverStop"), set("saverStop"), put("saverStop"), t("saverStopSub"))),
      sec(toggle(t("touchOn"), set("touch"), put("touch"), t("touchOnSub"))),
      sec(sub(options(t("auto"), [["off", t("off").replace(/^./, (c) => c.toLocaleUpperCase(app.lang))], ["unlock", t("acUnlock")], ["hour", t("plHour")], ["day", t("plDay")]], set("auto"), (v) => { put("auto")(v); reveal(from, v !== "off"); }), t("autoSub")), from),
      sec(sub(options(t("colors"), COLORS.map(([v, k, d]) => [v, t(k), d === null ? "conic-gradient(#ff5a5a, #ffd24a, #5ae08a, #5ab8ff, #b07aff, #ff5a5a)" : v]), set("theme"), put("theme")), t("colorsSub"))),
      sec(sub(options(t("depth"), [[0, t("dpOff")], [0.5, t("dpSoft")], [0.9, t("dpNormal")], [1.4, t("dpStrong")]], set("depth"), put("depth")), t("depthSubPhone"))),
      sec(toggle(t("black"), set("black"), put("black"), t("blackSub"))),
      sec(toggle(t("seasonAll"), set("season"), put("season"), t("seasonAllSub"))),
      sec(toggle(t("wxAll"), set("wx"), (v) => { put("wx")(v); reveal(city, v); if (v && !set("city")) setTimeout(() => city.querySelector("input").focus(), 300); }, t("wxAllSub")), city),
      sec(go(t("focus"), t("focusSub"), focusDialog), go(t("link"), t("linkSub"), linkDialog)),
      sec(options(t("language"), [["auto", t("langAuto")], ...LANGS], set("lang"), (v) => { put("lang")(v); start(); settings(); })),
      sec(toggle(t("upAuto"), set("updates"), put("updates"), t("upAutoSub")), go(t("upCheck"), null, () => Native.checkUpdate(true))),
      sec(go(t("under"), t("underSub"), underDialog), go(t("picker"), t("pickerSub"), () => { if (Native.picker() === "none") toast(t("noPicker")); }), go(t("project"), null, () => Native.open("https://github.com/samet04/AsciiLive")), el("div", "about", t("about", app.version) + (app.webview ? " · WebView " + app.webview : ""))),
    );
    $("setTitle").textContent = t("settings");
    if (!$("settings").hidden) return; // nur die Sprache hat gewechselt
    turn($("settings")); $("settings").hidden = false; $("settings").scrollTop = 0; release(); sync();
    move($("settings"), [{ transform: "translateX(100%)" }, { transform: "none" }], 420);
    move($("library"), [{ opacity: 1, transform: "none" }, { opacity: 0.4, transform: "translateX(-22%)" }], 420);
    [...box.children].forEach((c, k) => move(c, [{ opacity: 0, transform: "translateX(26px)" }, { opacity: 1, transform: "none" }], 380, SOFT, 50 + k * 28));
  }
  function closeSettings() {
    const e = $("settings"), n = turn(e), at = e.style.transform || "none"; e.classList.add("closing"); sync(true);
    move($("library"), [{ opacity: 0.4, transform: "translateX(-22%)" }, { opacity: 1, transform: "none" }], 320);
    move(e, [{ transform: at }, { transform: "translateX(100%)" }], 320, "cubic-bezier(.3, 0, .3, 1)").then(() => { if (e._turn === n) e.hidden = true; e.classList.remove("closing"); release(); });
  }

  const later = (fn, ms) => { let h = 0; return (v) => { clearTimeout(h); h = setTimeout(() => fn(v), ms); }; };

  // ------------------------------------------------------------------ Dialog von unten: Fokus, Verbinden, Update
  function dialog(title, ...body) {
    const d = $("dialog"), panel = $("panel"), fresh = d.hidden || d.classList.contains("closing"); turn(d); d.classList.remove("closing"); d.hidden = false; panel.style.transform = "";
    fill(panel, el("h2", "", title), ...body); panel.scrollTop = 0; sync();
    if (fresh) { move($("veil"), [{ opacity: 0 }, { opacity: 1 }], 240, "linear"); move(panel, [{ transform: "translateY(100%)" }, { transform: "none" }], 380); } else move(panel, [{ opacity: 0.4 }, { opacity: 1 }], 200, "ease-out");
  }
  function closeDialog() {
    const d = $("dialog"), n = turn(d), at = $("panel").style.transform || "none"; if (d.hidden) return; d.classList.add("closing"); clearInterval(focusDialog.t); sync();
    move($("veil"), [{ opacity: 1 }, { opacity: 0 }], 220, "linear"); move($("panel"), [{ transform: at }, { transform: "translateY(100%)" }], 240, "cubic-bezier(.3, 0, .6, 1)").then(() => { if (d._turn === n) { d.hidden = true; d.classList.remove("closing"); $("panel").style.transform = ""; sync(); } });
  }
  const button = (cls, text, fn) => { const b = el("button", cls, text); b.onclick = fn; return b; }, note = (text) => el("p", "note", text);
  const line = (...b) => { const r = el("div", "actions"); r.append(...b); return r; };

  // Fokus-Modus: gespeichert wird nur der Startzeitpunkt, alles andere rechnen App und Wallpaper daraus
  function phase() {
    const f = set("focus"); if (!f) return null; const w = f.work * 60, r = f.rest * 60, e = Math.max(0, (f.held || Date.now() - f.start) / 1000), at = e % (w + r), work = at < w;
    const left = Math.ceil(work ? w - at : w + r - at); return { work, held: !!f.held, round: Math.floor(e / (w + r)) + 1, done: work ? at / w : (at - w) / r, text: String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0") };
  }
  function focusDialog() {
    clearInterval(focusDialog.t); const p = phase(), paint = () => { chipFocus(); const q = phase(); if (!q || !big.isConnected) { clearInterval(focusDialog.t); return; } big.textContent = q.text; state.textContent = t(q.work ? "focusWork" : "focusRest") + " · " + t("focusRound", q.round); bar.style.transform = "scaleX(" + q.done + ")"; big.classList.toggle("held", q.held); };
    const big = el("div", "big"), state = el("div", "state"), track = el("div", "track"), bar = el("i"); track.append(bar);
    if (p) {
      const f = set("focus"); dialog(t("focus"), state, big, track, line(button("primary", t(p.held ? "focusGo" : "focusHold"), () => { put("focus")(f.held ? { start: Date.now() - f.held, work: f.work, rest: f.rest } : { start: f.start, work: f.work, rest: f.rest, held: Date.now() - f.start }); focusDialog(); }), button("second", t("focusStop"), () => { put("focus")(null); chipFocus(); focusDialog(); })));
      paint(); if (!p.held) focusDialog.t = setInterval(paint, 500);
    } else {
      const mins = (list, k) => list.map((m) => [m, t("minutes", m)]); const need = app.active ? [] : [note(t("focusNeed"))];
      dialog(t("focus"), note(t("focusSub")), options(t("focusWork"), mins([15, 25, 45, 60, 90]), set("work"), put("work")), options(t("focusRest"), mins([3, 5, 10, 15, 20]), set("rest"), put("rest")), ...need, line(button("primary", t("focusStart"), () => { put("focus")({ start: Date.now(), work: set("work"), rest: set("rest") }); focusDialog(); })));
    }
  }
  /** Standbild der aktuellen Szene für die App-Übersicht: kurz bildschirmfüllend zeigen, die App macht davon ein Bild */
  function underDialog() {
    dialog(t("under"), note(t("underAsk")), ...(app.sdk >= 34 ? [note(t("underNew"))] : []), line(button("second", t("edCancel"), closeDialog), button("primary", t("underGo"), () => {
      closeDialog(); Native.portrait(true);
      const f = el("iframe", "shot"); f.src = Native.url(app.current); document.body.append(f); toast(t("underBusy"));
      const t0 = Date.now(), up = () => { try { return f.contentWindow.AsciiLive._ready; } catch (e) { return false; } };
      const look = setInterval(() => { // erst aufnehmen, wenn die Szene wirklich zu sehen ist
        const over = Date.now() - t0 > 20000; if (!up() && !over) return;
        clearInterval(look); if (!up()) { shotDone(false); return; }
        setTimeout(() => Native.under(), Math.max(3000, 5200 - (Date.now() - t0))); setTimeout(shotDone, 14000); // der Hinweis ist dann weg und die Szene voll da
      }, 200);
    })));
  }
  function shotDone(ok) { const f = document.querySelector(".shot"); if (!f) return; f.remove(); Native.portrait(false); if (!ok) toast(t("underBad")); }
  /** Kleine Uhr oben neben dem Zahnrad, solange der Fokus-Modus läuft */
  function chipFocus() { const p = phase(), c = $("focusTime"); c.textContent = p ? p.text : ""; c.hidden = !p; clearInterval(chipFocus.t); if (p && !p.held) chipFocus.t = setInterval(() => { const q = phase(); if (q) c.textContent = q.text; else chipFocus(); }, 1000); }

  // Handy und PC verbinden
  const manifest = (i) => (Object.prototype.hasOwnProperty.call(app.byId, i) ? app.byId[i].m : null);
  async function linkDialog() {
    const mine = { favs: data.favs, current: app.current, values: AsciiConnect.own(data.values, manifest), settings: { theme: set("theme"), depth: set("depth"), wx: set("wx"), work: set("work"), rest: set("rest") } };
    const { url, cut } = await AsciiConnect.pack(mine, 1300), pic = el("canvas", "qr"), [r] = row(t("linkPaste")), i = el("input"), bad = el("p", "note bad"); AsciiConnect.draw(pic, url, 900); pic.setAttribute("role", "img"); pic.setAttribute("aria-label", "QR");
    i.type = "text"; i.setAttribute("aria-label", t("linkPaste")); i.placeholder = "https://…"; r.append(i); bad.hidden = true;
    const look = async () => { const d = await AsciiConnect.unpack(i.value); if (d) take(d); else { bad.textContent = t("linkBad"); bad.hidden = false; } };
    i.onkeydown = (e) => { if (e.key === "Enter") look(); }; i.oninput = () => { bad.hidden = true; };
    dialog(t("link"), note(t("linkSub")), pic, ...(cut ? [note(t("linkCut", cut))] : []), note(t("linkSend")), line(button("primary", t("linkShare"), () => Native.share(url)), button("second", t("linkCopy"), () => { Native.copy(url); toast(t("linkCopied")); })), r, bad, line(button("second wide", t("linkOpen"), look)));
  }
  /** Erst zeigen, was ankommt, dann fragen: Der Link kann von überall kommen */
  function take(raw) {
    const d = AsciiConnect.check(raw, manifest), fresh = d.favs.filter((i) => !data.favs.includes(i)), vals = Object.keys(d.values).length, list = el("ul", "list"), add = (x) => list.append(el("li", "", x)), sets = Object.keys(d.settings).length;
    if (!fresh.length && !vals && !sets && !d.current) { toast(t("linkBad")); return; }
    if (d.current && app.active) add(t("linkCur", nameOf(app.byId[d.current]))); if (fresh.length) add(t("linkFavs", fresh.length)); if (vals) add(t("linkVals", vals)); if (sets) add(t("linkSets"));
    dialog(t("linkAsk"), list, line(button("primary", t("linkTake"), () => {
      data.favs.push(...fresh); Object.assign(data.values, d.values); Object.assign(data.settings, d.settings); save(); if (d.current && app.active) { Native.apply(d.current); app.current = d.current; }
      closeDialog(); grid(true); if (!$("settings").hidden) settings(); if (app.open) reloadStage(); toast(t("linkDone"));
    }), button("second", t("edCancel"), closeDialog)));
  }

  // Updates
  function update(m) {
    if (m.state === "new") dialog(t("upNew", m.version), note(t("upSub", app.version)), line(button("primary", t("upGet"), () => { busyBar(0); Native.installUpdate(); })), line(button("second wide", t("upNotes"), () => Native.open(m.page))), line(button("second wide", t("upLater"), closeDialog)), line(button("link", t("upSkip"), () => { Native.skipUpdate(); closeDialog(); })));
    else if (m.state === "busy") busyBar(m.percent);
    else { if ($("panel").querySelector(".track.up")) closeDialog(); toast(t({ none: "upNone", fail: "upFail", broken: "upBroken", allow: "upAllow", ask: "upAsk" }[m.state] || "upFail")); }
  }
  function busyBar(p) {
    let b = $("panel").querySelector(".track.up i"); if (!b || $("dialog").hidden) { const tr2 = el("div", "track up"); b = el("i"); tr2.append(b); dialog(t("upGet"), note(t("upBusy", p)), tr2); }
    b.style.transform = "scaleX(" + p / 100 + ")"; $("panel").querySelector(".note").textContent = t("upBusy", p);
  }

  // ------------------------------------------------------------------ Zurück-Geste: die offene Ansicht folgt dem Finger
  const layer = () => (!$("dialog").hidden && !$("dialog").classList.contains("closing") ? "dialog" : !$("settings").hidden && !$("settings").classList.contains("closing") ? "settings" : app.open ? ($("view").classList.contains("adjusting") ? "sheet" : $("view").classList.contains("bare") ? "bare" : "view") : "");
  /** Nur wenn hier etwas zu schließen ist, fängt die App "Zurück" ab. Sonst zeigt Android seine eigene Animation zum Startbildschirm. */
  function sync() { Native.canBack(!!(layer() || $("q").value || app.cat !== "all")); }
  function release() { for (const id of ["settings", "card", "sheet", "panel"]) { $(id).style.transform = ""; $(id).style.clipPath = ""; } $("shade").style.opacity = $("library").style.transform = $("library").style.opacity = ""; }
  function dragBack(p) {
    const l = layer(); if (calm.matches) return;
    if (l === "dialog") $("panel").style.transform = `translateY(${p * 22}%)`;
    else if (l === "settings") { $("settings").style.transform = `translateX(${p * 14}%)`; $("library").style.transform = "translateX(-22%)"; $("library").style.opacity = 0.4; }
    else if (l === "sheet") $("sheet").style.transform = `translateY(${p * 22}%)`;
    else if (l === "view") { $("card").style.transform = `scale(${1 - p * 0.12})`; $("card").style.clipPath = `inset(0px 0px round ${p * 30}px)`; $("shade").style.opacity = 1 - p * 0.45; }
  }

  // ------------------------------------------------------------------ Ablauf
  let toastT = 0;
  function toast(s) { $("toast").textContent = s; $("toast").classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => $("toast").classList.remove("on"), 2600); }

  function read() {
    const s = JSON.parse(Native.load());
    app.current = s.current; app.active = s.active; app.lang = s.lang; app.version = s.version; app.sdk = s.sdk || 0; app.webview = s.webview;
    data = Object.assign({ values: {}, favs: [], settings: {} }, s.data);
    I18N.set(app.lang);
  }
  function start() {
    read();
    for (const w of app.list) w.find = norm([nameOf(w), w.m.name, (w.m.i18n.en || {}).name, tr(w.m).description, (w.m.tags || []).join(" "), catName(w.m.category)].join(" "));
    app.list.sort((a, b) => nameOf(a).localeCompare(nameOf(b), app.lang));
    // Auf der ersten Seite stehen die Neon-Szenen vorn, direkt danach die Pixel-Art
    const first = (w) => (w.m.category === "Neon" ? 0 : w.m.category === "Pixel-Art" ? 1 : 2);
    app.list.sort((a, b) => first(a) - first(b));
    $("q").placeholder = t("search"); $("q").setAttribute("aria-label", t("search"));
    $("openSettings").setAttribute("aria-label", t("settings")); $("openFocus").setAttribute("aria-label", t("focus")); chipFocus(); $("adjust").textContent = t("veAdjust"); $("reset").textContent = t("reset");
    for (const id of ["back", "setBack", "sheetClose"]) $(id).setAttribute("aria-label", t("back"));
    $("hide").setAttribute("aria-label", t("hide")); $("fav").setAttribute("aria-label", t("favs"));
    chips(); grid(); viewState(); sync();
  }

  /** Erst wenn Android die Startanimation wegnimmt, kommt die Galerie herein */
  let entered = false;
  function enter() {
    if (entered) return; entered = true;
    document.body.classList.remove("wait");
    [...document.querySelector("header").children].forEach((c, k) => move(c, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 420, SOFT, k * 40));
    arrive(0, 34, 90);
  }

  window.App = {
    insets(top, bottom) { const r = document.documentElement.style; r.setProperty("--top", top + "px"); r.setProperty("--bottom", bottom + "px"); },
    enter, dragBack, update, under: shotDone,
    tilt(x, y) { tell({ asciilive: "tilt", x, y }); },
    async connect(code) { const d = await AsciiConnect.unpack(code); if (d) take(d); else toast(t("linkBad")); },
    dropBack() { // Geste abgebrochen: zurückfedern
      for (const id of ["settings", "card", "sheet", "panel"]) { const e = $(id), f = {}, z = {}; if (!e.style.transform) continue; f.transform = e.style.transform; z.transform = "none"; if (e.style.clipPath) { f.clipPath = e.style.clipPath; z.clipPath = FULL.clipPath; } move(e, [f, z], 220); }
      release();
    },
    /** Zurück-Taste: true = hier erledigt */
    back() {
      const l = layer();
      if (l === "dialog") closeDialog();
      else if (l === "settings") closeSettings();
      else if (l === "sheet") sheet(false);
      else if (l === "bare") $("view").classList.remove("bare");
      else if (l === "view") closeView();
      else if ($("q").value) { $("q").value = ""; $("q").blur(); grid("top"); sync(); }
      else if (app.cat !== "all") category("all");
      else return false;
      return true;
    },
    pause() { Native.tilt(false); tell({ asciilive: "pause", paused: true }); },
    resume() {
      const before = app.current + app.active; read(); viewState(); chipFocus(); tell({ asciilive: "pause", paused: false }); Native.tilt(!!app.open);
      if (before !== app.current + app.active) grid();
    },
  };

  $("q").oninput = () => { grid("top"); sync(); };
  $("q").onkeydown = (e) => { if (e.key === "Enter") $("q").blur(); };
  $("openSettings").onclick = settings; $("openFocus").onclick = focusDialog; $("veil").onclick = closeDialog;
  $("setBack").onclick = $("back").onclick = () => App.back();
  $("hide").onclick = () => $("view").classList.toggle("bare");
  $("fav").onclick = () => { const i = app.open.id, k = data.favs.indexOf(i); if (k < 0) data.favs.push(i); else data.favs.splice(k, 1); save(); viewState(); if (k < 0) pop($("fav").firstChild); };
  $("adjust").onclick = () => sheet(true);
  $("sheetClose").onclick = () => sheet(false);
  $("reset").onclick = () => { delete data.values[app.open.id]; save(); props(); reloadStage(); };
  $("apply").onclick = () => {
    const r = Native.apply(app.open.id);
    if (r === "ok") { app.current = app.open.id; app.active = true; viewState(); toast(t("done")); }
    else if (r === "none") toast(t("noPicker"));
  };

  fetch("wallpapers.json").then((r) => r.json()).then((l) => {
    app.list = l.map((w) => ({ id: w.id, m: w.manifest })); for (const w of app.list) app.byId[w.id] = w;
    start();
    // bereit, sobald die ersten Vorschaubilder da sind (höchstens 500 ms warten)
    const first = [...$("grid").querySelectorAll("img")].slice(0, 6).map((i) => new Promise((ok) => { if (i.complete) ok(); else { i.addEventListener("load", ok); i.addEventListener("error", ok); } }));
    Promise.race([Promise.all(first), new Promise((ok) => setTimeout(ok, 500))]).then(() => { Native.ready(); if (set("updates")) setTimeout(() => Native.checkUpdate(false), 2500); });
  });
})();
