/* ascii//live – Szenen, die am Scrollen hängen (nur Startseite).
 *
 *  1. Der Bildschirm-Hintergrund schrumpft zum Desktop auf einem Monitor (hochkant: zum Handy).
 *  2. Ein einzelnes Zeichen wird beim Zurückgehen zum Planeten – die echten Zeichen des Wallpapers „Blauer Planet“.
 *  3. Wallpaper-Reihen gleiten gegeneinander, ein Satz leuchtet Wort für Wort auf, das Handy dreht sich ein,
 *     die Linux-Bildschirme richten sich auf.
 *
 * Alles rechnet aus einer einzigen Zahl, der Scroll-Position, und ruht, sobald man nicht scrollt. */
(function () {
  "use strict";
  const root = document.documentElement, $ = (id) => document.getElementById(id);
  if (!root.classList.contains("motion")) return;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const box = (el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; }; // nur Elemente ohne eigene Bewegung messen

  let W = 0, H = 0;
  const scenes = [];
  /** el: gemessenes Element; range(b): Scroll-Bereich [von, bis]; draw(p, y) */
  const scene = (el, range, draw) => { if (el) scenes.push({ el, range, draw, from: 0, to: 1, last: -1 }); };
  const pinned = (b) => [b.top, b.top + b.h - H];
  const passing = (a, z) => (b) => [b.top - H * a, b.top - H * z]; // oberer Rand läuft von a·H nach z·H

  // ---------------------------------------------------------------- 1. Monitor
  const screen = $("screen"), stand = $("stand"), after = $("heroAfter"), inner = $("heroInner"), shade = $("heroShade"), caption = $("heroCaption");
  const icons = [...document.querySelectorAll(".desk-icons > div")], bar = document.querySelector(".desk-bar"), pocket = document.querySelector(".desk-phone");
  scene($("top"), pinned, (p) => {
    const ph = root.classList.contains("portrait"), k = ease(span(p, 0.03, 0.62)), s = mix(1, ph ? 0.6 : 0.55, k), mid = ph ? 0.645 : 0.63;
    screen.style.transform = `translate3d(0,${(mid - 0.5) * H * k}px,0) scale(${s})`;
    screen.style.borderRadius = k * (ph ? 40 : 14) / s + "px";
    screen.style.boxShadow = k > 0 ? `0 0 0 ${k * (ph ? 8 : 11) / s}px #232327, 0 0 0 ${k * (ph ? 9 : 12) / s}px #45454b, 0 ${60 * k}px 140px rgba(0,0,0,.6)` : "none";
    stand.style.transform = `translate3d(0,${mid * H + 0.275 * H + 12}px,0)`;
    stand.style.opacity = span(p, 0.5, 0.64);
    const out = span(p, 0, 0.24);
    inner.style.opacity = 1 - out; inner.style.transform = `translate3d(0,${-70 * out}px,0)`; inner.style.visibility = out < 1 ? "" : "hidden";
    caption.style.opacity = 1 - span(p, 0, 0.1);
    shade.style.opacity = 1 - span(p, 0.04, 0.34);
    icons.forEach((el, i) => { const t = ease(span(p, 0.5 + i * 0.03, 0.62 + i * 0.03)); el.style.opacity = t; el.style.transform = `translate3d(0,${(1 - t) * 26}px,0)`; });
    const b = ease(span(p, 0.5, 0.66)); bar.style.opacity = b; bar.style.transform = `translate3d(0,${(1 - b) * 74}px,0)`; pocket.style.opacity = b;
    const t = ease(span(p, 0.58, 0.76)); after.style.opacity = t; after.style.transform = `translate3d(0,${(1 - t) * 40}px,0)`;
  });

  // ---------------------------------------------------------------- 2. Vom Zeichen zum Planeten
  const GLYPHS = "\"'*,-.:;@QSTVXY[]^_`ij{|}~", COLS = 384, ROWS = 99, ASPECT = 5 / 11, START = [191.5, 41.5], PLANET = [171, 51], PLANET_H = 74;
  const zoom = $("text"), cv = $("zoomCanvas"), caps = [...document.querySelectorAll(".zoom-cap")], counter = $("zoomCount");
  const nf = new Intl.NumberFormat(root.lang);
  let gl = null, U = {}, sums = null, zp = 0;

  function drawZoom(p) {
    zp = p;
    if (!gl) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.75);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); gl.viewport(0, 0, cv.width, cv.height); }
    const tall = w <= 860 || w / h < 0.8;
    // Zellhöhe in Pixeln: am Anfang füllt ein Zeichen das Bild, am Ende passt der Planet hinein
    const s0 = Math.min(h * 0.72, w * 1.3), s1 = tall ? Math.min(w * 1.02, h * 0.56) / PLANET_H : Math.max(h * 0.77 / PLANET_H, 1);
    const t = ease(span(p, 0.1, 0.8)), s = s0 * Math.pow(s1 / s0, t);
    // Mitte so verschieben, dass sie auf dem Bildschirm gleichmäßig wandert. Quer steht der Planet rechts vom Text, hochkant darüber.
    const off = tall ? [0, h * 0.13 / s1] : [-w * 0.2 / (s1 * ASPECT), -h * 0.03 / s1], u = (1 / s - 1 / s0) / (1 / s1 - 1 / s0), so = tall ? [0, h * 0.13 / s0] : [-w * 0.16 / (s0 * ASPECT), 0];
    const cx = mix(START[0] + so[0], PLANET[0] + off[0], u) , cy = mix(START[1] + so[1], PLANET[1] + off[1], u);
    gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uC, cx, cy); gl.uniform1f(U.uS, s * dpr);
    gl.uniform1f(U.uSolo, 1 - ease(span(p, 0.1, 0.24))); gl.uniform1f(U.uGlow, ease(span(p, 0.5, 0.8)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const show = [1 - span(p, 0.14, 0.2), span(p, 0.27, 0.33) * (1 - span(p, 0.52, 0.58)), span(p, 0.76, 0.84)];
    caps.forEach((el, i) => { const v = ease(show[i]); el.style.opacity = v; el.style.transform = `translate3d(0,${(i === 0 || (i === 1 && p > 0.45) ? -1 : 1) * (1 - v) * 28}px,0)`; });
    let n = 1;
    if (p > 0.1) {
      const cl = (v, m) => clamp(Math.round(v), 0, m), x0 = cl(cx - w / 2 / (s * ASPECT), COLS), x1 = cl(cx + w / 2 / (s * ASPECT), COLS), y0 = cl(cy - h / 2 / s, ROWS), y1 = cl(cy + h / 2 / s, ROWS), q = COLS + 1;
      n = Math.max(1, sums[y1 * q + x1] - sums[y0 * q + x1] - sums[y1 * q + x0] + sums[y0 * q + x0]);
    }
    counter.textContent = nf.format(n);
  }
  scene(zoom, pinned, drawZoom);

  const VS = "#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }";
  const FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uCells, uSoft, uAtlas; uniform vec2 uRes, uC; uniform float uS, uSolo, uGlow; out vec4 o;
const vec2 GRID = vec2(${COLS}.0, ${ROWS}.0); const vec3 BG = vec3(15.0, 15.0, 16.0) / 255.0;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uRes * 0.5;
  vec2 at = uC + px / (uS * vec2(${ASPECT.toFixed(6)}, 1.0)), id = floor(at), f = at - id;
  if (id.x < 0.0 || id.y < 0.0 || id.x >= GRID.x || id.y >= GRID.y) { o = vec4(BG, 1.0); return; }
  vec3 col = texelFetch(uCells, ivec2(id), 0).rgb;
  float g = floor(texelFetch(uCells, ivec2(id) + ivec2(0, ${ROWS}), 0).r * 255.0 / 8.0 + 0.5);
  float a = textureLod(uAtlas, (vec2(mod(g, 8.0), floor(g / 8.0)) + f) / vec2(8.0, 4.0), max(0.0, log2(256.0 / uS))).r;
  float big = clamp(uS / 256.0 - 1.0, 0.0, 1.0);                    // vergrößerte Zeichen bekommen scharfe Kanten
  a = mix(a, smoothstep(0.5 - 0.22, 0.5 + 0.22, a), big);
  float solo = all(equal(id, vec2(${Math.floor(START[0])}.0, ${Math.floor(START[1])}.0))) ? 1.0 : 1.0 - uSolo;
  vec2 e = min(at, GRID - at) / vec2(46.0, 13.0); float edge = mix(1.0, smoothstep(0.0, 1.0, e.x) * smoothstep(0.0, 1.0, e.y), uGlow); // weicher Rand
  vec3 soft = texture(uSoft, at / GRID).rgb;
  vec3 c = col * a * (1.0 + 0.45 * uGlow) + soft * 0.42 * uGlow;
  o = vec4(BG + c * solo * edge * (1.0 - BG), 1.0);
}`;

  async function initZoom() {
    const img = new Image();
    img.src = window.SITE.root + "planet.webp";
    await img.decode();
    const c = document.createElement("canvas"); c.width = COLS; c.height = ROWS * 2;
    const g2 = c.getContext("2d", { willReadFrequently: true, colorSpace: "srgb" }); g2.drawImage(img, 0, 0);
    const data = g2.getImageData(0, 0, COLS, ROWS * 2).data;
    sums = new Int32Array((COLS + 1) * (ROWS + 1)); // Summentabelle: Zeichen in jedem Ausschnitt sofort zählen
    for (let y = 0; y < ROWS; y++) for (let x = 0, run = 0; x < COLS; x++) { if (data[((y + ROWS) * COLS + x) * 4] > 3) run++; sums[(y + 1) * (COLS + 1) + x + 1] = sums[y * (COLS + 1) + x + 1] + run; }

    // Zeichensatz: 8 × 4 Felder à 128 × 256
    const at = document.createElement("canvas"); at.width = 1024; at.height = 1024;
    const a = at.getContext("2d"); a.fillStyle = "#000"; a.fillRect(0, 0, 1024, 1024); a.fillStyle = "#fff"; a.textAlign = "center"; a.textBaseline = "middle";
    a.font = '210px "Cascadia Mono", "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';
    [...GLYPHS].forEach((ch, i) => { const n = i + 1, x = n % 8, y = n >> 3; a.save(); a.beginPath(); a.rect(x * 128 + 1, y * 256 + 1, 126, 254); a.clip(); a.translate(x * 128 + 64, y * 256 + 130); a.scale(0.98, 1); a.fillText(ch, 0, 0); a.restore(); });

    const g = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!g) return;
    const prog = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const sh = g.createShader(type); g.shaderSource(sh, src); g.compileShader(sh); if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) { console.warn(g.getShaderInfoLog(sh)); return; } g.attachShader(prog, sh); }
    g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) return;
    g.useProgram(prog); g.bindVertexArray(g.createVertexArray());
    const tex = (unit, name, filter, src, w, h) => {
      g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, g.createTexture());
      if (src instanceof HTMLCanvasElement) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); g.generateMipmap(g.TEXTURE_2D); }
      else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, src);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, filter); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, filter === g.NEAREST ? g.NEAREST : g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.uniform1i(g.getUniformLocation(prog, name), unit);
    };
    tex(0, "uCells", g.NEAREST, new Uint8Array(data.buffer), COLS, ROWS * 2);
    tex(1, "uSoft", g.LINEAR, new Uint8Array(data.buffer, 0, COLS * ROWS * 4), COLS, ROWS);
    tex(2, "uAtlas", g.LINEAR_MIPMAP_LINEAR, at);
    for (const n of ["uRes", "uC", "uS", "uSolo", "uGlow"]) U[n] = g.getUniformLocation(prog, n);
    gl = g; zoom.classList.add("gl");
    drawZoom(zp);
  }
  // Kommt der Grafikkontext abhanden (Handy im Hintergrund), zeigt die Seite wieder das Standbild
  cv.addEventListener("webglcontextlost", () => { gl = null; zoom.classList.remove("gl"); });
  // Ohne WebGL: ruhiges Standbild in normaler Höhe
  new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); initZoom().catch(() => { /* Standbild bleibt */ }).then(() => { if (!gl) { zoom.classList.add("nogl"); measure(); } }); } }, { rootMargin: "150% 0px" }).observe(zoom);

  // ---------------------------------------------------------------- 3. Reihen, Satz, Handy, Bildschirme
  const grid = $("grid"), rows = grid ? [...grid.querySelectorAll(".drift-row")] : [];
  if (rows.length) scene(grid, (b) => [b.top - H, b.top + b.h], (p) => rows.forEach((row, i) => {
    const room = Math.max(0, row.scrollWidth - W), go = Math.min(room, (H + grid.offsetHeight) * 0.62), t = i % 2 ? 1 - p : p; // nie schneller als etwa die halbe Scrollstrecke
    row.style.transform = `translate3d(${-(room - go) / 2 - go * t}px,0,0)`;
  }));

  const say = $("say");
  if (say) {
    const words = say.textContent.trim().split(/\s+/);
    say.textContent = "";
    const parts = words.map((w, i) => { const s = document.createElement("span"); s.textContent = w; if (i) say.append(" "); say.append(s); return s; });
    scene(say, (b) => [b.top - H * 0.82, b.top + b.h - H * 0.5], (p) => parts.forEach((s, i) => { s.style.opacity = 0.16 + 0.84 * span(p * (parts.length + 3), i, i + 3); }));
  }

  const android = $("android"), phone = $("phone"), ticks = android ? [...android.querySelectorAll(".ticks li")] : [];
  const turn = (t) => { const k = 1 - ease(t); phone.style.transform = k > 0.001 ? `translate3d(0,${k * 130}px,0) rotateY(${-34 * k}deg) rotateX(${10 * k}deg) scale(${1 - 0.14 * k})` : "none"; };
  if (android && phone) {
    const isPinned = () => getComputedStyle(document.querySelector(".android-pin")).position === "sticky";
    let steps = false;
    scene(android, (b) => { steps = isPinned(); return steps ? [b.top - H * 0.85, b.top + b.h - H] : [b.top - H * 0.6, b.top + b.h - H]; }, (p) => {
      if (!steps) { turn(span(p, 0, 0.7)); return; }
      turn(span(p, 0.02, 0.34));
      const now = Math.floor(span(p, 0.36, 0.96) * ticks.length * 0.999);
      ticks.forEach((li, i) => li.classList.toggle("on", p > 0.3 && i <= now));
      // Der Finger wandert mit und tippt beim ersten Punkt: Dann sticht der Skorpion zu
      if (window.phoneFinger && p > 0.3 && p < 1) { const a = p * 11; window.phoneFinger(0.5 + 0.3 * Math.sin(a), 0.5 + 0.2 * Math.cos(a * 0.8), p > 0.4 && p < 0.44); }
    });
  }

  document.querySelectorAll("[data-tilt]").forEach((el) => scene(el, passing(1, 0.3), (p) => {
    const k = 1 - ease(p); el.firstElementChild.style.transform = k > 0.001 ? `rotateX(${38 * k}deg) scale(${1 - 0.1 * k})` : "none";
  }));
  document.querySelectorAll("[data-grow]").forEach((el) => scene(el.parentElement, passing(0.75, 0.02), (p) => { el.style.transform = p < 1 ? `scale(${mix(0.8, 1, ease(p))})` : "none"; }));

  // Karten nacheinander, Zahlen zählen hoch
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; seen.unobserve(e.target); e.target.classList.add("in"); if (e.target.id === "stats") count(e.target); }), { threshold: 0.2 });
  document.querySelectorAll("[data-stagger]").forEach((el) => seen.observe(el));
  function count(box) {
    const list = [...box.querySelectorAll(".v")].map((el) => ({ node: el.firstChild, m: /^(\D*)([\d.]+)$/.exec(el.firstChild.nodeValue) })).filter((x) => x.m && +x.m[2] > 0), t0 = performance.now();
    const digits = (x) => (x.m[2].split(".")[1] || "").length;
    (function step(now) { const t = clamp((now - t0) / 1100), k = 1 - Math.pow(1 - t, 4); for (const x of list) x.node.nodeValue = x.m[1] + (t < 1 ? (+x.m[2] * k).toFixed(digits(x)) : x.m[2]); if (t < 1) requestAnimationFrame(step); })(t0);
  }

  // ---------------------------------------------------------------- Takt
  let y = scrollY, busy = false;
  const soft = matchMedia("(pointer: fine)").matches; // Mausrad springt in Stufen: weich nachziehen. Am Touchscreen direkt folgen.
  function measure() {
    W = root.clientWidth; H = document.querySelector(".hero-pin").offsetHeight;
    root.classList.toggle("portrait", W / H < 0.8);
    for (const s of scenes) { const [a, b] = s.range(box(s.el)); s.from = a; s.to = Math.max(b, a + 1); s.last = -1; }
    kick();
  }
  function frame() {
    const d = scrollY - y;
    y = !soft || Math.abs(d) < 0.4 || Math.abs(d) > H * 2.5 ? scrollY : y + d * 0.2;
    for (const s of scenes) { const p = clamp((y - s.from) / (s.to - s.from)); if (p !== s.last) { s.last = p; s.draw(p); } }
    if (y !== scrollY) requestAnimationFrame(frame); else busy = false;
  }
  function kick() { if (!busy) { busy = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", kick, { passive: true });
  new ResizeObserver(measure).observe(document.body);
  addEventListener("resize", measure);
  measure();
})();
