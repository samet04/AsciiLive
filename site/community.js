/* Community-Seite: Vorschau läuft live, sobald die Maus über einer Kachel ist. */
(function () {
  "use strict";
  document.querySelectorAll("[data-live]").forEach((thumb) => {
    let f = null, timer = 0;
    const start = () => {
      if (f) return;
      f = document.createElement("iframe");
      f.tabIndex = -1; f.title = "";
      const me = f;
      f.addEventListener("load", () => setTimeout(() => me.classList.add("on"), 150), { once: true });
      f.src = thumb.dataset.live;
      thumb.appendChild(f);
      fit();
    };
    // in 1280 x 720 rendern und verkleinern, damit das Layout wie auf dem Desktop wirkt
    const fit = () => { if (f) { f.style.width = "1280px"; f.style.height = "720px"; f.style.transformOrigin = "0 0"; f.style.transform = "scale(" + thumb.clientWidth / 1280 + ")"; } };
    const stop = () => { clearTimeout(timer); const x = f; f = null; if (x) { x.classList.remove("on"); setTimeout(() => x.remove(), 350); } };
    const tile = thumb.closest(".tile");
    tile.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") timer = setTimeout(start, 120); });
    tile.addEventListener("pointerleave", stop);
    thumb.addEventListener("click", () => (f ? stop() : start()));
    window.addEventListener("resize", fit);
  });
  const lang = document.getElementById("lang");
  if (lang) lang.addEventListener("click", () => { try { localStorage.setItem("al-lang", lang.dataset.to); } catch (e) { /* egal */ } });
})();
