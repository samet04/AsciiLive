/* Video-Editor: große Vorschau mit Vorher/Nachher-Schieber, Zeitleiste zum Kürzen, Stile und alle Regler.
 * Die Vorschau ist das echte Wallpaper; es bekommt Änderungen per Nachricht und muss dafür nicht neu laden. */
(function () {
  "use strict";
  const G = window.AsciiGallery, $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ve = { id: null, before: null, base: { w: 1920, h: 1080 }, split: 0.5, dur: 0, time: 0, playing: true, scrub: false };
  const HIDE = ["start", "end"]; // dafür gibt es die Zeitleiste
  const LOOK = ["charset", "customChars", "fontSize", "colorMode", "tint", "brightness", "contrast", "gamma", "saturation", "cut", "edges", "smooth", "glow", "autoLevels", "invert", "palette", "dither", "under", "shimmer", "fxScan", "fxCurve", "fxChroma", "fxVignette", "fxGrain", "fxGlitch"];
  const STYLES = [
    ["stNatural", {}], ["stTiny", { fontSize: 6, edges: 0.55, glow: 0.4 }], ["stPop", { saturation: 2.1, contrast: 1.4, glow: 0.65, edges: 0.6 }], ["stNoir", { colorMode: "grau", contrast: 1.5, cut: 0.1, gamma: 1.1 }],
    ["stMatrix", { colorMode: "einfarbig", tint: "#37ff6b", charset: "fein", contrast: 1.35, cut: 0.08, gamma: 1, glow: 0.65 }], ["stAmber", { colorMode: "einfarbig", tint: "#ffb020", charset: "klassisch", fontSize: 10, glow: 0.6, contrast: 1.25 }],
    ["stBlocks", { charset: "bloecke", fontSize: 11, edges: 0, glow: 0.2 }], ["stSketch", { colorMode: "grau", edges: 1, cut: 0.32, contrast: 1.7, gamma: 0.7, glow: 0.1 }],
    ["stGhost", { charset: "gemischt", fontSize: 11, under: 0.55, cut: 0.22, glow: 0.35, shimmer: 0.35 }], ["stBraille", { charset: "braille", fontSize: 11, edges: 0.6, glow: 0.35 }],
    ["stTube", { fontSize: 10, glow: 0.7, saturation: 1.5, fxScan: 0.6, fxCurve: 0.55, fxChroma: 0.35, fxVignette: 0.45 }], ["stFilm", { colorMode: "grau", contrast: 1.45, gamma: 1.1, glow: 0.3, fxGrain: 0.6, fxVignette: 0.7 }],
    ["stSynth", { palette: "synthwave", charset: "mosaik", dither: 0.8, fontSize: 9, glow: 0.5, fxScan: 0.35, fxChroma: 0.5 }], ["stHandheld", { palette: "handheld", charset: "mosaik", fontSize: 8, dither: 1, glow: 0, edges: 0.3 }],
    ["stHome", { palette: "heimcomputer", charset: "mosaik", fontSize: 8, dither: 0.8, glow: 0.15, fxScan: 0.25 }], ["stHeat", { palette: "waerme", charset: "mosaik", fontSize: 8, dither: 0.7, glow: 0.4 }],
    ["stPrint", { palette: "risodruck", charset: "raster", fontSize: 9, dither: 0.7, glow: 0, edges: 0.2, fxGrain: 0.25 }], ["stGlitch", { charset: "schraffur", fontSize: 10, glow: 0.55, saturation: 1.8, fxGlitch: 0.7, fxChroma: 0.6, fxScan: 0.3 }],
  ];
  const frame = () => $("veFrame"), post = (m) => { const w = frame().contentWindow; if (w) w.postMessage(m, "*"); };
  const wall = () => G.byId(ve.id), vals = () => G.state.values[ve.id] || (G.state.values[ve.id] = {}), all = () => Object.assign(G.defaults(wall()), vals());

  function open(id) {
    const w = G.byId(id); if (!w) return;
    ve.id = id; ve.before = JSON.stringify(vals()); ve.dur = 0; ve.time = 0; ve.playing = true; ve.split = 0.5;
    $("veTitle").textContent = G.wName(w); $("veWait").textContent = G.t("veLoading"); $("veCompareOn").checked = true;
    const m = G.state.monitors.find((x) => x.id === G.state.target) || G.state.monitors.find((x) => x.primary) || G.state.monitors[0], dpr = window.devicePixelRatio || 1;
    ve.base = m && m.w > 0 ? { w: Math.round(m.w / dpr), h: Math.round(m.h / dpr) } : { w: 1920, h: 1080 };
    const url = new URL(G.previewUrl(w), location.href);
    url.searchParams.delete("preview"); url.searchParams.delete("still"); url.searchParams.set("edit", "1"); url.searchParams.set("fpsMax", "30");
    G.state.view = "video"; G.renderView(); $("bigPreview").src = "about:blank";
    frame().src = url.toString();
    layout(); renderStyles(); renderProps(); renderSplit(); renderTime();
  }

  function close(save) {
    if (save) G.apply(ve.id); else G.state.values[ve.id] = JSON.parse(ve.before);
    frame().src = "about:blank"; ve.id = null;
    G.state.view = "library"; G.renderView(); G.renderDetail();
  }

  let queued = null;
  function push(o) { // höchstens eine Nachricht pro Bild
    const first = !queued; queued = Object.assign(queued || {}, o);
    if (first) requestAnimationFrame(() => { post({ asciilive: "props", values: queued }); queued = null; });
  }
  function set(o) { Object.assign(vals(), o); push(o); }

  function renderProps() { G.renderProps(wall(), { form: $("veProps"), skip: HIDE, onSet: (k, v) => { push({ [k]: v }); renderStyles(); } }); }
  function look(style) { const d = G.defaults(wall()), o = {}; for (const k of LOOK) if (k !== "customChars") o[k] = k in style ? style[k] : d[k]; return o; }
  function renderStyles() {
    const box = $("veStyles"), cur = all(); box.textContent = "";
    for (const [key, st] of STYLES) {
      const o = look(st), b = document.createElement("button");
      b.type = "button"; b.className = "ed-add-btn"; b.textContent = G.t(key);
      const on = Object.keys(o).every((k) => o[k] === cur[k] || (k === "tint" && o.colorMode !== "einfarbig")); b.setAttribute("aria-pressed", on); b.classList.toggle("active", on);
      b.addEventListener("click", () => { set(o); renderProps(); renderStyles(); });
      box.appendChild(b);
    }
  }

  // ------------------------------------------------------------------ Look-Code: nur Abweichungen vom Standard, als kurzer Text
  function lookCode() {
    const d = G.defaults(wall()), cur = all(), o = {};
    for (const k of LOOK) if (cur[k] !== d[k] && !(k === "tint" && cur.colorMode !== "einfarbig")) o[k] = cur[k];
    return "ascii-live:" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  /** Fremden Code streng prüfen: nur bekannte Eigenschaften im erlaubten Bereich */
  function readCode(text) {
    const m = /ascii-live:([\w-]+)/.exec(text || ""); if (!m) return null;
    let o; try { o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))); } catch (e) { return null; }
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    const defs = wall().manifest.properties, out = look({});
    for (const k of LOOK) {
      const def = defs[k], v = o[k]; if (!def || !Object.prototype.hasOwnProperty.call(o, k)) continue;
      if (def.type === "slider" && typeof v === "number" && isFinite(v)) out[k] = clamp(v, def.min, def.max);
      else if (def.type === "bool" && typeof v === "boolean") out[k] = v;
      else if (def.type === "color" && /^#[0-9a-f]{6}$/i.test(v)) out[k] = v;
      else if (def.type === "select" && def.options.some((x) => x.value === v)) out[k] = v;
      else if (def.type === "text" && typeof v === "string") out[k] = v.slice(0, 200);
    }
    return out;
  }
  $("veCopy").addEventListener("click", async () => {
    const code = lookCode(), field = $("veCode"); let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { field.value = code; field.select(); try { ok = document.execCommand("copy"); } catch (x) { /* bleibt markiert stehen */ } }
    if (ok) { field.value = ""; G.toast(G.t("veCopied")); }
  });
  $("veCode").addEventListener("input", (e) => {
    const text = e.target.value.trim(); if (!text) return;
    const o = readCode(text); if (!o) { if (text.length > 14) G.toast(G.t("veCodeBad")); return; }
    set(o); renderProps(); renderStyles(); e.target.value = ""; e.target.blur(); G.toast(G.t("veCodeOk"));
  });

  // ------------------------------------------------------------------ Bühne und Vergleich
  function layout() {
    const wrap = $("veWrap"), st = $("veStage"), f = frame(); if (G.state.view !== "video") return;
    const k = Math.max(0.05, Math.min((wrap.clientWidth - 48) / ve.base.w, (wrap.clientHeight - 124) / ve.base.h));
    st.style.width = Math.round(ve.base.w * k) + "px"; st.style.height = Math.round(ve.base.h * k) + "px";
    f.style.width = ve.base.w + "px"; f.style.height = ve.base.h + "px"; f.style.transform = "scale(" + k + ")"; post({ asciilive: "view", scale: k });
  }
  window.addEventListener("resize", layout);
  const comparing = () => $("veCompareOn").checked;
  function renderSplit() {
    const on = comparing(), s = $("veSplit");
    s.hidden = !on; s.style.display = on ? "" : "none"; s.style.left = ve.split * 100 + "%"; s.setAttribute("aria-valuenow", Math.round(ve.split * 100)); s.setAttribute("aria-label", G.t("veDrag"));
    $("veTagL").style.opacity = on && ve.split > 0.14 ? 1 : 0; $("veTagR").style.opacity = on && ve.split < 0.88 ? 1 : 0;
    post({ asciilive: "video", compare: on ? ve.split : null });
  }
  function dragging(el, move, done) {
    el.addEventListener("pointerdown", (e) => {
      if (e.button) return; e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); if (el.tabIndex >= 0) el.focus({ preventScroll: true });
      const st = { x: e.clientX, y: e.clientY, v: all() }; move(e, st, true);
      const mv = (ev) => move(ev, st), up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); if (done) done(); };
      el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    });
  }
  const keys = (el, fn) => el.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); fn(d * (e.shiftKey ? 5 : 1)); } });
  const share = (el, e) => { const r = el.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  dragging($("veSplit"), (e, st, first) => { if (!first) { ve.split = share($("veStage"), e); renderSplit(); } });
  keys($("veSplit"), (d) => { ve.split = clamp(ve.split + d * 0.02, 0, 1); renderSplit(); });
  $("veCompareOn").addEventListener("change", renderSplit);

  // Ausschnitt verschieben und zoomen
  dragging($("vePan"), (e, st, first) => {
    if (first || !ve.vw) return;
    const r = $("veStage").getBoundingClientRect(), v = st.v, ia = ve.vw / ve.vh, sa = r.width / r.height, z = v.zoom;
    const h = (v.fit === "contain" ? Math.min(sa / ia, 1) : v.fit === "stretch" ? 1 : Math.max(sa / ia, 1)) * z, w = v.fit === "stretch" ? z : h * ia / sa;
    const o = {}, dx = (e.clientX - st.x) / r.width, dy = (e.clientY - st.y) / r.height;
    if (Math.abs(1 - w) > 0.004) o.posX = clamp(+(v.posX + dx / (1 - w)).toFixed(3), 0, 1);
    if (Math.abs(1 - h) > 0.004) o.posY = clamp(+(v.posY + dy / (1 - h)).toFixed(3), 0, 1);
    set(o);
  }, renderProps);
  let wheelT = 0;
  $("veStage").addEventListener("wheel", (e) => { e.preventDefault(); set({ zoom: clamp(+(all().zoom * Math.exp(-e.deltaY * 0.0012)).toFixed(2), 0.5, 4) }); clearTimeout(wheelT); wheelT = setTimeout(renderProps, 250); }, { passive: false });

  // ------------------------------------------------------------------ Zeitleiste
  const clock = (s) => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ":" + String((s % 60).toFixed(1)).padStart(4, "0"); };
  function renderTime() {
    const v = all(), a = v.start, b = Math.max(v.end, a);
    $("veA").style.left = a * 100 + "%"; $("veB").style.left = b * 100 + "%"; $("veRange").style.left = a * 100 + "%"; $("veRange").style.width = (b - a) * 100 + "%";
    $("veHead").style.left = (ve.dur ? clamp(ve.time / ve.dur, 0, 1) * 100 : 0) + "%";
    $("veClock").textContent = ve.dur ? clock(ve.time - a * ve.dur) + " / " + clock((b - a) * ve.dur) : "";
    $("vePlay").classList.toggle("paused", !ve.playing); $("vePlay").title = G.t(ve.playing ? "pause" : "resume");
    for (const [el, x, k] of [[$("veA"), a, "veStart"], [$("veB"), b, "veEnd"]]) { el.setAttribute("aria-valuenow", Math.round(x * 100)); el.setAttribute("aria-valuetext", clock(x * ve.dur)); el.setAttribute("aria-label", G.t(k)); }
  }
  const gap = () => Math.min(0.5, 0.3 / (ve.dur || 1));
  function trim(k, x) {
    const v = all(); x = k === "start" ? clamp(x, 0, v.end - gap()) : clamp(x, v.start + gap(), 1); x = +x.toFixed(4);
    set({ [k]: x }); ve.time = x * ve.dur; post({ asciilive: "video", seek: Math.max(0, ve.time - (k === "end" ? 0.05 : 0)) }); renderTime();
  }
  const pause = (p) => { ve.playing = !p; post({ asciilive: "pause", paused: p }); renderTime(); };
  for (const [id, k] of [["veA", "start"], ["veB", "end"]]) {
    let was = true;
    dragging($(id), (e, st, first) => { if (first) { was = ve.playing; ve.scrub = true; pause(true); return; } trim(k, share($("veTrack"), e)); }, () => { ve.scrub = false; if (was) { if (k === "end") post({ asciilive: "video", seek: Math.max(all().start * ve.dur, all().end * ve.dur - 1.2) }); pause(false); } });
    keys($(id), (d) => trim(k, all()[k] + d * 0.1 / (ve.dur || 10)));
  }
  let played = true;
  dragging($("veTrack"), (e, st, first) => { if (first) { played = ve.playing; ve.scrub = true; pause(true); } const v = all(); ve.time = clamp(share($("veTrack"), e), v.start, v.end) * ve.dur; post({ asciilive: "video", seek: ve.time }); renderTime(); }, () => { ve.scrub = false; if (played) pause(false); });
  $("vePlay").addEventListener("click", () => pause(ve.playing));

  window.addEventListener("message", (e) => {
    if (G.state.view !== "video" || e.source !== frame().contentWindow) return;
    const d = e.data || {}; if (d.asciilive !== "video") return;
    if (d.error) $("veWait").textContent = G.t("veError");
    if (d.ready) { layout(); ve.dur = d.duration; ve.vw = d.w; ve.vh = d.h; $("veWait").textContent = ""; renderSplit(); renderTime(); }
    if ("time" in d && !ve.scrub) { ve.time = d.time; renderTime(); }
  });

  $("veSave").addEventListener("click", () => close(true));
  $("veCancel").addEventListener("click", () => close(false));
  $("veReset").addEventListener("click", () => { const d = G.defaults(wall()); G.state.values[ve.id] = Object.assign({}, d); push(d); renderProps(); renderStyles(); renderTime(); });
  document.addEventListener("keydown", (e) => {
    if (G.state.view !== "video") return;
    if (e.key === "Escape") close(false);
    else if (e.key === " " && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(document.activeElement.tagName)) { e.preventDefault(); pause(ve.playing); }
  });

  window.AsciiVideoEditor = { open, relayout: layout };
})();
