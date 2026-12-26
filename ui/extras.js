/* AsciiLive – Galerie: Community, Clip-Aufnahme, Haustier und Bildschirmschoner. */
(function () {
  "use strict";
  const G = window.AsciiGallery, { state, t, send, byId } = G, $ = (id) => document.getElementById(id);
  const own = new URLSearchParams(location.search).get("community"); // nur zum Testen im Browser
  const BASE = (!G.inApp && own) || "https://samet04.github.io/AsciiLive/community/";
  const safe = (s) => typeof s === "string" && /^[a-z0-9][a-z0-9-]{0,50}$/.test(s), text = (v) => (v && typeof v === "object" ? v[state.lang] || v.en || "" : String(v || ""));

  // ------------------------------------------------------------------ Community
  let index = null, loading = false, wanted = null;
  async function load() {
    if (loading) return; loading = true; $("cmState").hidden = false; $("cmState").textContent = t("edLoading");
    try { const r = await fetch(BASE + "index.json", { cache: "no-store" }); if (!r.ok) throw new Error(r.status); index = await r.json(); $("cmState").hidden = true; } catch (e) { index = null; $("cmState").textContent = t("cmOffline"); }
    loading = false; render();
  }
  function card(o, action, label, busy) {
    const el = document.createElement("div"); el.className = "tile cm-tile"; const th = document.createElement("div"); th.className = "thumb";
    const img = document.createElement("img"); img.className = "still"; img.alt = ""; img.loading = "lazy"; img.addEventListener("error", () => img.removeAttribute("src")); if (/^[a-z0-9./-]+$/i.test(o.thumb || "")) img.src = new URL(o.thumb, BASE).href; th.appendChild(img);
    const name = document.createElement("div"); name.className = "name"; name.textContent = text(o.name); const sub = document.createElement("div"); sub.className = "sub"; sub.textContent = t("by", o.author || "?"); const desc = document.createElement("p"); desc.className = "cm-desc"; desc.textContent = text(o.description);
    const b = document.createElement("button"); b.className = "btn"; b.textContent = label; b.disabled = !!busy; b.addEventListener("click", action); el.append(th, name, sub, desc, b); return el;
  }
  function render() {
    const w = $("cmWallpapers"), l = $("cmLayouts"); w.textContent = l.textContent = ""; const ws = ((index && index.wallpapers) || []).filter((o) => safe(o.id)), ls = ((index && index.layouts) || []).filter((o) => safe(o.id));
    $("cmHeadW").hidden = !ws.length; $("cmHeadL").hidden = !ls.length;
    for (const o of ws) {
      const have = byId("community/" + o.id), newer = have && o.version && o.version !== have.manifest.version;
      w.appendChild(card(o, () => { if (have && !newer) { state.view = "library"; state.category = "all"; G.select(have.id); G.renderNav(); G.renderGrid(); G.renderView(); } else warn(o); }, have ? (newer ? t("cmUpdate") : t("cmShow")) : t("cmGet")));
    }
    for (const o of ls) l.appendChild(card(o, async () => {
      try { const r = await fetch(new URL("layouts/" + o.id + ".asciilive", BASE)); if (!r.ok) throw new Error(r.status); await window.AsciiEditor.openWith("builtin/kacheln", await r.text(), text(o.name)); } catch (e) { G.toast(t("cmOffline")); }
    }, t("cmOpen")));
  }
  /** Fremde Wallpaper sind Programmcode: vor jedem Laden deutlich darauf hinweisen und bestätigen lassen */
  function warn(o) { wanted = o; $("warnName").textContent = text(o.name) + " · " + t("by", o.author || "?"); $("warnOk").checked = false; $("warnGo").disabled = true; $("warnModal").hidden = false; $("warnCancel").focus(); }
  $("warnOk").addEventListener("change", () => { $("warnGo").disabled = !$("warnOk").checked; });
  $("warnCancel").addEventListener("click", () => { $("warnModal").hidden = true; wanted = null; });
  $("warnGo").addEventListener("click", () => { const o = wanted; $("warnModal").hidden = true; wanted = null; if (o) { state.view = "library"; G.renderNav(); G.renderView(); send("communityInstall", { id: o.id, name: text(o.name) }); } });
  $("cmShare").addEventListener("click", () => send("community"));
  function navItem(nav) {
    const li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("span"); s.textContent = t("community"); b.className = state.view === "community" ? "active" : ""; b.appendChild(s);
    b.addEventListener("click", () => { state.view = "community"; G.renderNav(); G.renderView(); if (index) render(); else load(); }); li.appendChild(b); nav.appendChild(li);
  }

  // ------------------------------------------------------------------ Bildschirmschoner
  function fillSettings() {
    const sel = $("saverWallpaper"); sel.textContent = ""; const opt = (p, v, n) => { const o = document.createElement("option"); o.value = v; o.textContent = n; p.appendChild(o); }; opt(sel, "", t("saverCurrent")); opt(sel, "random", t("saverRandom"));
    let last = null, group = null; for (const w of G.sorted()) { if (G.cat(w) !== last) { last = G.cat(w); group = document.createElement("optgroup"); group.label = I18N.category(last); sel.appendChild(group); } opt(group, w.id, G.wName(w)); }
    const m = $("saverMinutes"), cur = String(state.settings.saverMinutes || "10"), vals = ["1", "2", "3", "5", "10", "15", "20", "30", "60"]; if (!vals.includes(cur)) vals.push(cur); vals.sort((a, b) => a - b); m.textContent = ""; for (const v of vals) opt(m, v, t("saverMin", v));
  }
  const renderSettings = () => $("saverGroup").classList.toggle("off", !state.settings.saverOn);
  document.querySelector('[data-setting="saverOn"]').addEventListener("change", (e) => { state.settings.saverOn = e.target.checked; renderSettings(); });
  $("saverTest").addEventListener("click", () => send("saverTest"));

  // ------------------------------------------------------------------ Clip aufnehmen
  let clip = null; // { id, busy }
  const frame = $("clipFrame"), stage = $("clipStage");
  function clipUrl(w) {
    const q = new URLSearchParams({ clip: "1", lang: state.lang }), v = G.diffValues(w); for (const k in w.query || {}) q.set(k, w.query[k]); if (G.themeValue()) q.set("theme", G.themeValue()); if (state.loc && w.source !== "community") q.set("loc", state.loc); if (Object.keys(v).length) q.set("p", JSON.stringify(v)); if (state.settings.pet) q.set("pet", state.settings.pet); return w.url + "?" + q;
  }
  /** Das Wallpaper läuft in der Größe des fertigen Clips und wird nur für die Anzeige verkleinert */
  function clipLayout() {
    if (!clip) return; const [W, H] = $("clipSize").value.split("x").map(Number), r = window.devicePixelRatio || 1, w = W / r, h = H / r, k = Math.min(stage.clientWidth / w, stage.clientHeight / h); Object.assign(frame.style, { width: w + "px", height: h + "px", transform: "translate(-50%, -50%) scale(" + k + ")" });
  }
  function clipOpen() { const w = byId(state.selected); if (!w) return; clip = { id: w.id, busy: false, ready: false }; $("clipModal").hidden = false; $("clipRun").hidden = true; $("clipStart").disabled = true; for (const id of ["clipFormat", "clipSize", "clipLength"]) $(id).disabled = false; $("bigPreview").contentWindow.postMessage({ asciilive: "pause", paused: true }, "*"); clipLayout(); frame.src = clipUrl(w); clip.wait = setTimeout(() => { if (clip && !clip.ready) { $("clipRun").hidden = false; $("clipText").textContent = t("clipNo"); $("clipBar").style.width = "0"; } }, 9000); }
  function clipClose() { if (!clip) return; clearTimeout(clip.wait); if (clip.busy) frame.contentWindow.postMessage({ asciilive: "clipStop" }, "*"); clip = null; frame.src = "about:blank"; $("clipModal").hidden = true; $("bigPreview").contentWindow.postMessage({ asciilive: "pause", paused: false }, "*"); }
  $("btnClip").addEventListener("click", clipOpen); $("clipCancel").addEventListener("click", clipClose); $("clipSize").addEventListener("change", clipLayout); window.addEventListener("resize", clipLayout);
  $("clipStart").addEventListener("click", () => { if (!clip || clip.busy) return; clip.busy = true; $("clipStart").disabled = true; for (const id of ["clipFormat", "clipSize", "clipLength"]) $(id).disabled = true; $("clipRun").hidden = false; $("clipBar").style.width = "0"; $("clipText").textContent = t("clipRunning", 0); frame.contentWindow.postMessage({ asciilive: "clipStart", format: $("clipFormat").value, seconds: +$("clipLength").value }, "*"); });
  window.addEventListener("message", (e) => {
    const d = e.data; if (!clip || e.source !== frame.contentWindow || !d || d.asciilive !== "clip") return;
    if (d.state === "ready") { clip.ready = true; $("clipStart").disabled = false; $("clipRun").hidden = true; }
    else if (d.state === "progress") { const p = Math.round(d.p * 100); $("clipBar").style.width = p + "%"; $("clipText").textContent = t("clipRunning", p); }
    else if (d.state === "done") save(new Uint8Array(d.data), d.ext === "gif" ? "gif" : "mp4");
    else if (d.state === "error") { clip.busy = false; $("clipStart").disabled = false; for (const id of ["clipFormat", "clipSize", "clipLength"]) $(id).disabled = false; $("clipText").textContent = t($("clipFormat").value === "mp4" ? "clipNoMp4" : "clipNo"); }
  });
  function save(data, ext) {
    const name = G.wName(byId(clip.id)); clip.busy = false; clipClose(); if (data.length > 6e8) return;
    if (!G.inApp) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: ext === "gif" ? "image/gif" : "video/mp4" })); a.download = "AsciiLive " + name + "." + ext; a.click(); return; }
    send("clip", { op: "begin" }); const N = 786432; for (let i = 0; i < data.length; i += N) { let s = ""; const part = data.subarray(i, i + N); for (let j = 0; j < part.length; j += 8192) s += String.fromCharCode.apply(null, part.subarray(j, j + 8192)); send("clip", { op: "data", data: btoa(s) }); } send("clip", { op: "end", name, ext });
  }
  document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (!$("warnModal").hidden) $("warnCancel").click(); else if (!$("clipModal").hidden) clipClose(); else return; e.stopImmediatePropagation(); }, true);

  window.AsciiExtras = { navItem, fillSettings, renderSettings };
})();
