/* AsciiShader – ganzes Wallpaper als ein Fragment-Shader, gezeichnet mit deep.js (2 x 4 Bildpunkte pro Zeichen).
 * Lizenz: CC BY-NC-SA 4.0
 *
 *   AsciiShader({ props: {...}, still: 12, values(p, t, s) { return { ... }; }, fragment: `vec3 scene(vec2 p) { ... }` });
 *
 * p läuft senkrecht von -1 bis 1, waagerecht von -uAspect bis uAspect. Bereit stehen uTime, uAspect, uMouse,
 * h1, h2, vn, fbm, rot(a) und jede Eigenschaft als Uniform (Farbe = vec3, Zahl/Schalter = float), sofern der Shader sie deklariert.
 */
(function () {
  "use strict";
  window.AsciiShader = function (cfg) {
    let D = null, prog = null;
    const still = /[?&]still=1/.test(location.search);
    AsciiLive.run({
      colorMode: "rgb", stillAt: cfg.still || 10,
      props: Object.assign({ fontSize: 9, glow: 0.4, speed: 1, fps: 30 }, cfg.props || {}),
      init(s) {
        D = AsciiDeep(s, cfg.deep || {});
        if (!D.program) return;
        prog = D.program(AsciiDeep.BG_VS, "in vec2 q; out vec4 o; uniform float uTime, uAspect;\n" + AsciiDeep.NOISE +
          "\nmat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }\n" + cfg.fragment + "\nvoid main(){ o = vec4(clamp(scene(vec2(q.x*uAspect, q.y)), 0.0, 1.0), 1.0); }");
      },
      frame(s, t) {
        if (!D.ok || !prog) { if (!D.program) D.begin(); return; }
        const p = s.props, v = { uTime: still ? t : t + 20, uAspect: D.aspect };
        for (const k in p) { const x = p[k]; if (typeof x === "number") v[k] = x; else if (typeof x === "boolean") v[k] = x ? 1 : 0; else if (/^#[0-9a-f]{6}$/i.test(x)) v[k] = AsciiDeep.rgb(x); }
        if (cfg.values) Object.assign(v, cfg.values(p, v.uTime, D.aspect));
        if (!D.begin()) return;
        prog.use().set(v); D.fullscreen(); D.end();
      },
    });
  };
})();
