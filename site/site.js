/* ascii//live – Projektseite: Galerie mit echten Wallpapern, Vollbild-Ansicht. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const REPO = "samet04/AsciiLive";

  // Texte und Kategorien schreibt tools/build_site.py in die Seite (tools/site_texts.py)
  const SITE = window.SITE, lang = SITE.lang, ROOT = SITE.root, CATS = SITE.cats, ORDER = Object.keys(CATS);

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

  const t = (k) => SITE.t[k] || k;
  let wallpapers = [], category = "all", version = "";
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ------------------------------------------------------------------ Wallpaper
  // Kacheln: Vorschau-Modus (kleiner, 12 FPS, Standbild); groß: volle Qualität wie auf dem Desktop
  const wpUrl = (id, still, extra) => {
    const q = new URLSearchParams({ lang });
    if (still) { q.set("preview", "1"); q.set("still", "1"); }
    if (extra) for (const k in extra) q.set(k, extra[k]);
    return ROOT + "wallpapers/" + id + "/index.html?" + q.toString();
  };
  const catName = (c) => (CATS[c] || c);
  const sorted = () => wallpapers.slice().sort((a, b) => {
    const ra = ORDER.indexOf(a.category), rb = ORDER.indexOf(b.category);
    return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.name.localeCompare(b.name, lang);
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
      img.loading = "lazy"; img.decoding = "async"; img.width = 640; img.height = 360; img.alt = w.name;
      img.addEventListener("error", () => { if (!f) start(true); }, { once: true });
      img.src = ROOT + "thumbs/" + w.id + ".webp";
      thumb.appendChild(img);
      const badge = w.mouse ? t("mouse") : w.editor ? t("editor") : w.network || w.audio ? t("live") : "";
      if (badge) { const b = document.createElement("span"); b.className = "badge"; b.textContent = badge; thumb.appendChild(b); }
      const name = document.createElement("div"); name.className = "name"; name.textContent = w.name;
      const cat = document.createElement("div"); cat.className = "cat"; cat.textContent = catName(w.category);
      tile.append(thumb, name, cat);
      let f = null, stopTimer = 0;
      function start(still) {
        clearTimeout(stopTimer);
        if (f) { f.classList.add("on"); return; }
        f = document.createElement("iframe");
        f.tabIndex = -1; f.title = w.name;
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
    $("viewerName").textContent = w.name;
    $("viewerMeta").textContent = [catName(w.category), w.mouse ? t("viewerMouse") : w.audio ? t("viewerAudio") : w.network ? t("viewerNet") : w.desc].filter(Boolean).join(" · ");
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
  function loadHeroFrame() {
    const f = $("heroBg"), poster = $("heroPoster");
    poster.onload = () => poster.classList.add("on");
    poster.src = ROOT + "thumbs/hero-" + heroId + ".webp";
    f.addEventListener("load", () => setTimeout(() => f.classList.add("on"), 150), { once: true });
    f.src = wpUrl(heroId, false, { fpsMax: 30 });
  }
  function renderHeroCaption() {
    const w = wallpapers.find((x) => x.id === heroId);
    $("heroCaption").innerHTML = w ? `${esc(t("heroNow"))} <b>${esc(w.name)}</b>` : "";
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

  // Sprachwahl merken (die englische Startseite leitet deutsche Browser sonst weiter)
  $("lang").addEventListener("click", () => { try { localStorage.setItem("al-lang", $("lang").dataset.to); } catch (e) { /* egal */ } $("lang").hash = location.hash; });

  // Promo-Video: lädt erst beim Klick
  const promo = $("promo");
  $("promoPlay").addEventListener("click", () => { promo.controls = true; $("player").classList.add("playing"); promo.play(); });
  promo.addEventListener("ended", () => { promo.controls = false; $("player").classList.remove("playing"); promo.load(); });

  function init() {
    wallpapers = SITE.wallpapers;
    renderChips(); renderGrid(); renderHeroCaption(); observe();
    loadHeroFrame();
    $("edDemo").src = demoUrl();
    fitDemo();
    loadVersion();
  }
  init();
})();
