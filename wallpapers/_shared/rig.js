/* AsciiRig – leuchtende Wesen aus frei gesetzten Zeichen auf dunklem Grund.
 *
 * Anders als das Zeichenraster von ascii.js sitzt hier jedes Zeichen genau auf der Form: Es liegt auf einem Knochen, dreht sich mit
 * und wird vom Licht getroffen. Die Zeichen selbst rechnet die Grafikkarte, JavaScript bewegt nur die Knochen.
 *
 *   R = AsciiRig(s, { bg: "#040814", tint: "#2a5cff" });          // im init
 *   R.cam(eye, target, fov)                                        // optional: 3D-Knochen werden auf den Bildschirm projiziert
 *   R.begin(t);
 *   R.cap([x,y,z], [x,y,z], ra, rb, [r,g,b], { k: Glanz })          // Körperteil; Reihenfolge und Anzahl bleiben von Bild zu Bild gleich
 *   R.patch([x,y], [xx,xy], [yx,yy], tiefe, farbe, form)           // Fläche (Flügel, Flosse); form = Liste aus R.shape(...)
 *   R.free(x, y, größe, drehung, zeichen, r, g, b, a)               // loses Zeichen (Funken, Staub)
 *   R.line([[x,y], ...], opts)                                      // Zeichenkette entlang einer Linie, wächst und verblasst
 *   R.end();
 * Einheiten: Bildhöhe = 1000, Ursprung oben links.
 */
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, hypot, min, max, PI, abs, sqrt, floor, ceil, atan2 } = Math;
  const CH = " .:-=+*#%@&8$WMB0OQXHNKEAZSVTLCUJxoeanszcvilr/\\|()[]{}<>_~^'\"`,;!?1234567890jkhdbpqgmwtufyRPDGFIY";
  const HOT = "#%@&8$WMB0QXHNK", MID = "*+=xoeanszcvXZ8%#", THIN = ".:-=+~';,", idx = {}; [...CH].forEach((c, i) => (idx[c] = i));
  const COLS = 12, CELL = 64;

  const VS = `layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 g; layout(location=3) in vec4 c; layout(location=4) in vec4 l;
    uniform highp sampler2D uBones; uniform vec4 uView; uniform float uTime,uSolid,uScale,uMirror,uBias; uniform vec3 uSun,uWind,uLean; out vec2 vU; out vec4 vC; flat out float vCh;
    float h(float n){ return fract(sin(n*91.3458)*47453.5453); }
    void main(){ vec2 p, X=vec2(1.0,0.0); vec3 col=c.rgb; float al=c.a, dep=0.999, sz=g.y, sx=1.0, rot=g.z, ch=g.x, tw=h(g.w+floor(uTime*(1.5+3.0*h(g.w))+g.w*7.0)); if(g.w<0.0) tw=0.55; vec3 add=vec3(0.0);
      if(a.w>=0.0){ int b=int(a.w+0.5); vec4 A=texelFetch(uBones,ivec2(0,b),0), B=texelFetch(uBones,ivec2(1,b),0), K=texelFetch(uBones,ivec2(2,b),0); dep=B.z;
        if(K.w>=0.0){ vec2 d=A.zw-A.xy; float L=length(d); d=L>1e-3?d/L:vec2(1.0,0.0); vec2 n=vec2(-d.y,d.x); float r=mix(B.x,B.y,a.x), w=sqrt(max(0.0,1.0-a.z*a.z)); p=mix(A.xy,A.zw,a.x)+d*a.z*r+n*a.y*w*r; X=d;
          vec3 N=normalize(vec3(n*a.y*w+d*a.z,0.25+sqrt(max(0.0,1.0-a.y*a.y*w*w-a.z*a.z)))); float f=max(dot(N,uSun),0.0), s=pow(f,mix(5.0,16.0,K.w)), seam=smoothstep(0.0,0.16,a.x+max(0.0,-a.z))*smoothstep(1.0,0.86,a.x-max(0.0,a.z)); float rim=pow(abs(a.y),5.0)*0.55; col*=K.rgb*(0.16+1.25*f*f+rim)*(0.22+0.78*seam); add=(K.rgb*0.45+0.55)*s*seam*(0.5+2.1*K.w); al*=B.w; }
        else { X=A.zw; float len=length(X); p=A.xy+A.zw*a.x+B.xy*a.y; vec2 Yv=B.xy; sx=clamp(abs(X.x*Yv.y-X.y*Yv.x)/max(1.0,dot(Yv,Yv)),0.12,1.2); X=normalize(Yv*vec2(1.0,1.0)); X=vec2(X.y,-X.x); col*=K.rgb; al*=B.w; sz*=1.0; } }
      else { p=a.xy; if(a.z>0.0){ float w=a.z; p.x+=(sin(uTime*0.9+p.y*0.004+g.w*0.3)*0.6+sin(uTime*2.1+p.x*0.02+g.w))*w*uWind.x+uWind.y*w*3.0; p.y+=sin(uTime*1.3+p.x*0.013)*w*0.35*uWind.x; } dep=-a.w-1.0; if(dep<=0.0) dep=0.999; if(uSolid>0.5){ sz*=1.12; if(dep<0.99) dep=min(0.99,dep+uBias); } }
      if(l.y>0.0){ float age=uTime-l.x, gr=1.0-exp(-age*l.w); if(l.z>gr*1.03||age<0.0||age>l.y) al=0.0; else { al*=smoothstep(l.y,l.y*0.72,age); add+=(col*0.6+0.4)*exp(-age*1.4)*0.9; al*=0.70+0.75*exp(-age*0.45)+0.18*sin(age*4.0-l.z*18.0); } }
      if(uMirror>0.0){ p.y=uMirror+(uMirror-p.y)*0.46; float e=(p.y-uMirror); sz*=0.8; p.x+=sin(e*0.09-uTime*1.7+p.x*0.006)*(1.5+e*0.035)+sin(e*0.31+uTime*2.3)*1.2; al*=0.50*exp(-e*0.0042)*(0.55+0.45*sin(e*0.24-uTime*1.4+p.x*0.01)); if(e<1.0) al=0.0; dep=0.999; }
      if(tw>0.93&&a.w>=0.0) ch=floor(h(g.w+floor(uTime*4.0))*70.0)+3.0; vC=vec4((col+add)*al*(0.80+0.36*tw),al); vCh=ch; float cr=cos(rot), sr=sin(rot); vec2 o=q*sz*uScale*(uSolid>0.5?1.18:1.0); o=vec2(o.x*cr-o.y*sr,o.x*sr+o.y*cr); o.x*=sx; o=X*o.x+vec2(-X.y,X.x)*o.y; vU=q+0.5; if(al<=0.003) p=vec2(-9999.0);
      if(p.x>-9000.0) p-=uLean.xy*(a.w>=0.0?1.15-dep:uLean.z); vec2 P=(p+o)*uView.xy; gl_Position=vec4(P.x*2.0-1.0,1.0-P.y*2.0,dep*2.0-1.0,1.0); }`;
  const FS = `in vec2 vU; in vec4 vC; flat in float vCh; uniform sampler2D uAtlas; uniform float uSolid; uniform vec3 uBg; out vec4 o; void main(){ if(uSolid>0.5){ o=vec4(uBg*0.8+min(vC.rgb,1.0)*0.030,1.0); return; } vec2 c=vec2(mod(vCh,${COLS}.0),floor(vCh/${COLS}.0)); float m=texture(uAtlas,(c+clamp(vU,0.02,0.98))/vec2(${COLS}.0,${COLS}.0)).r; o=vec4(vC.rgb*m,1.0); }`;
  const QV = "layout(location=0) in vec2 v; out vec2 q; void main(){ q=v*0.5+0.5; gl_Position=vec4(v,0.0,1.0); }";
  const BGF = `in vec2 q; out vec4 o; uniform sampler2D uCode; uniform vec3 uBg,uTint; uniform vec4 uSpot[3],uTap[3]; uniform float uTime,uAsp,uCodeA,uBlack; float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec2 p=vec2(q.x*uAsp,1.0-q.y); if(uBlack>0.5){ float g=0.0; for(int i=0;i<3;i++){ vec2 d=p-uTap[i].xy; g+=exp(-dot(d,d)/(uTap[i].z*uTap[i].z))*uTap[i].w; } vec4 k=texture(uCode,vec2(q.x,1.0-q.y)); o=vec4(k.rgb*k.a*min(g,1.0)*0.85*step(0.01,uCodeA),1.0); return; } float v=1.0-0.55*length((q-0.5)*vec2(1.1,1.2)); vec3 c=uBg*v*0.7+uTint*0.016*vn(p*2.0+uTime*0.02); float lit=0.0, near=0.0; for(int i=0;i<3;i++){ vec2 d=p-uSpot[i].xy; float e=exp(-dot(d,d)/(uSpot[i].z*uSpot[i].z)); lit+=e*uSpot[i].w; near+=exp(-dot(d,d)/(uSpot[i].z*uSpot[i].z*4.0))*uSpot[i].w; } c+=uTint*0.030*near;
      if(uCodeA>0.0){ vec4 k=texture(uCode,vec2(q.x,1.0-q.y)); float block=smoothstep(0.35,0.75,vn(vec2(floor(p.x*2.6)*3.1,floor(p.y*5.0)*0.35)+uTime*0.05)); c+=mix(uTint*0.75+0.08,k.rgb,clamp(lit*1.2,0.0,1.0))*k.a*uCodeA*(0.04+0.15*block+0.40*lit); } o=vec4(c,1.0); }`;
  const DOWN = "in vec2 q; out vec4 o; uniform sampler2D uT; uniform vec2 uP; uniform float uCut; void main(){ vec3 c=texture(uT,q).rgb*4.0+texture(uT,q+uP*vec2(1,1)).rgb+texture(uT,q+uP*vec2(-1,1)).rgb+texture(uT,q+uP*vec2(1,-1)).rgb+texture(uT,q+uP*vec2(-1,-1)).rgb; c/=8.0; if(uCut>0.0) c*=smoothstep(uCut*0.4,uCut*1.6,max(c.r,max(c.g,c.b))); o=vec4(c,1.0); }";
  const UP = "in vec2 q; out vec4 o; uniform sampler2D uT; uniform vec2 uP; uniform float uK; void main(){ vec3 c=(texture(uT,q+uP*vec2(2,0)).rgb+texture(uT,q-uP*vec2(2,0)).rgb+texture(uT,q+uP*vec2(0,2)).rgb+texture(uT,q-uP*vec2(0,2)).rgb+2.0*(texture(uT,q+uP).rgb+texture(uT,q-uP).rgb+texture(uT,q+uP*vec2(1,-1)).rgb+texture(uT,q+uP*vec2(-1,1)).rgb))/12.0; o=vec4(c*uK,1.0); }";
  const FIN = "in vec2 q; out vec4 o; uniform sampler2D uT,uB; uniform float uGlow,uTime,uBlack; uniform vec4 uTheme; uniform vec3 uFxA,uFxB; float hx(float n){ return fract(sin(n*91.7)*43758.5); } vec3 at(vec2 p){ return texture(uT,p).rgb+texture(uB,p).rgb*uGlow; } void main(){ vec2 p=q, e=q*2.0-1.0; if(uFxA.y>0.0){ e*=1.0+uFxA.y*0.10*dot(e.yx,e.yx)+uFxA.y*0.02; p=e*0.5+0.5; } if(uFxB.z>0.0){ float tk=floor(uTime*9.0), ro=floor(p.y*38.0), on=step(1.0-uFxB.z*0.30,hx(tk*1.7))*step(0.72,hx(ro+tk*3.1)); p.x+=on*(hx(ro*2.3+tk)-0.5)*0.10*uFxB.z; } vec3 c=at(p); if(uFxA.z>0.0||uFxB.z>0.0){ float d=(uFxA.z*0.0045+uFxB.z*0.001)*(0.4+length(e)); c.r=at(p+vec2(d,0.0)).r; c.b=at(p-vec2(d,0.0)).b; } float m=max(c.r,max(c.g,c.b)), on1=uBlack>0.5?smoothstep(0.022,0.13,m):1.0; c*=on1; if(m>1.0) c=mix(c/m,vec3(1.0),min(1.0,(m-1.0)*0.42)); if(uTheme.w>0.5){ float l=pow(dot(c,vec3(0.35,0.5,0.15)),0.85); c=l<0.62?uTheme.rgb*pow(l/0.62,0.95):mix(uTheme.rgb,vec3(1.0),(l-0.62)/0.38*0.72); } if(uFxA.x>0.0) c*=1.0-uFxA.x*0.55*step(1.5,mod(gl_FragCoord.y,3.0)); if(uFxB.x>0.0) c*=1.0-uFxB.x*smoothstep(0.35,1.45,length(e)); if(uFxB.y>0.0) c+=(hx(dot(gl_FragCoord.xy,vec2(0.137,0.713))+fract(uTime)*7.0)-0.5)*uFxB.y*0.22*on1; if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) c=vec3(0.0); float d=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); o=vec4(c+(d-0.5)/255.0*step(0.001,on1),1.0); }";

  let ctx = null; // eine Fläche, auch wenn sich die Fenstergröße ändert
  function make() {
    if (ctx) return ctx; const canvas = document.createElement("canvas"); canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", preserveDrawingBuffer: /[?&](preview|clip)=1/.test(location.search) }); if (!gl) return null;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setTimeout(() => location.reload(), 2500); });
    const half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"); gl.getExtension("OES_texture_float_linear");
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, "#version 300 es\nprecision highp float; precision highp int;\n" + src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error("AsciiRig: " + gl.getShaderInfoLog(o)); return o; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error("AsciiRig: " + gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = [gl.getUniformLocation(p, a.name), a.type]; }
      return (vals) => { gl.useProgram(p); for (const k in vals) { const q = u[k]; if (!q) continue; const w = vals[k]; if (q[1] === gl.FLOAT) gl.uniform1f(q[0], w); else if (q[1] === gl.FLOAT_VEC2) gl.uniform2fv(q[0], w); else if (q[1] === gl.FLOAT_VEC3) gl.uniform3fv(q[0], w); else if (q[1] === gl.FLOAT_VEC4) gl.uniform4fv(q[0], w); else gl.uniform1i(q[0], w); } }; };
    const tex = (o) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, o || gl.LINEAR], [gl.TEXTURE_MAG_FILTER, o || gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    // Zeichenvorrat als Textur
    const c = document.createElement("canvas"); c.width = c.height = COLS * CELL; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold " + CELL * 0.86 + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace'; [...CH].forEach((z, i) => g.fillText(z, (i % COLS + 0.5) * CELL, (floor(i / COLS) + 0.53) * CELL));
    const soft = COLS * COLS - 1, sx = (COLS - 0.5) * CELL, gr = g.createRadialGradient(sx, sx, 0, sx, sx, CELL * 0.48); gr.addColorStop(0, "#777"); gr.addColorStop(0.35, "#2c2c2c"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect((COLS - 1) * CELL, (COLS - 1) * CELL, CELL, CELL); g.fillStyle = "#fff";
    const atlas = tex(), upload = () => { gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }; upload(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    let used = CH.length; const glyph = (z) => { if (idx[z] != null) return idx[z]; if (used >= soft) return idx["?"]; const i = used++; g.fillText(z, (i % COLS + 0.5) * CELL, (floor(i / COLS) + 0.53) * CELL); upload(); return (idx[z] = i); };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), gl.STATIC_DRAW);
    const full = gl.createVertexArray(); gl.bindVertexArray(full); const fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    const bones = tex(gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 3, 1024);
    return (ctx = { canvas, soft, glyph, gl, half, tex, atlas, quad, full, bones, code: tex(), P: { glyph: prog(VS, FS), bg: prog(QV, BGF), down: prog(QV, DOWN), up: prog(QV, UP), fin: prog(QV, FIN) }, W: 0, H: 0 });
  }

  /** Puffer für Zeichen: 16 Zahlen pro Stück (a, g, c, l) */
  function pool(gl, cap, quad) {
    const data = new Float32Array(cap * 16), vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i + 1, 1); } gl.bindVertexArray(null);
    const o = { n: 0, at: 0, cap, d0: 1e9, d1: -1, put(i, ...v) { data.set(v, i * 16); o.d0 = min(o.d0, i); o.d1 = max(o.d1, i); }, add(...v) { if (o.n < cap) o.put(o.n++, ...v); },
      /** schneller Weg für lose Zeichen mit Tiefe (ohne Knochen) */
      raw(x, y, dep, ch, size, rot, r, g, b, a) { if (o.n >= cap) return; const i = o.n++, k = i * 16; data[k] = x; data[k + 1] = y; data[k + 2] = 0; data[k + 3] = -1 - dep; data[k + 4] = ch; data[k + 5] = size; data[k + 6] = rot; data[k + 7] = -1; data[k + 8] = r; data[k + 9] = g; data[k + 10] = b; data[k + 11] = a; data[k + 12] = data[k + 13] = data[k + 14] = data[k + 15] = 0; if (i < o.d0) o.d0 = i; if (i > o.d1) o.d1 = i; }, ring(...v) { o.put(o.at, ...v); o.at = (o.at + 1) % cap; o.n = max(o.n, o.at || cap); },
      draw() { if (!o.n) return; gl.bindVertexArray(vao); if (o.d1 >= o.d0) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, o.d0 * 64, data.subarray(o.d0 * 16, (o.d1 + 1) * 16)); o.d0 = 1e9; o.d1 = -1; } gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, o.n); } };
    return o;
  }

  window.AsciiRig = function (s, opt) {
    opt = opt || {}; const C = make(); if (!C) return { ok: false }; const { gl } = C, hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255), rnd = AW.rng(opt.seed || 5);
    if (!C.canvas.parentNode) document.body.appendChild(C.canvas);
    const dpr = min(window.devicePixelRatio || 1, 1440 / innerHeight), W = max(16, Math.round(innerWidth * dpr)), H = max(16, Math.round(innerHeight * dpr)), WU = 1000 * innerWidth / innerHeight, small = (s.preview ? 1.35 : 1) * AW.clamp((+s.props.fontSize || 16) / 16, 0.7, 1.6); C.canvas.width = W; C.canvas.height = H;
    const bg = AW.black ? [0, 0, 0] : hex(opt.bg || "#03060f"), tint = hex(opt.tint || "#2a5cff");
    // Bild mit Tiefe, dazu fünf verkleinerte Stufen für das Leuchten
    for (const f of C.fbos || []) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); if (f.z) gl.deleteRenderbuffer(f.z); }
    const target = (w, h, z) => { const t = C.tex(); gl.texStorage2D(gl.TEXTURE_2D, 1, C.half ? gl.RGBA16F : gl.RGBA8, w, h); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let r = null; if (z) { r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } return { t, f, z: r, w, h }; };
    const scene = target(W, H, true), mips = []; for (let i = 1; i <= 6; i++) { const w = W >> i, h = H >> i; if (w < 4 || h < 4) break; mips.push(target(w, h)); } C.fbos = [scene, ...mips];
    for (const p of C.pools || []) p.n = 0; if (!C.pools) C.pools = [pool(gl, opt.body || 26000, C.quad), pool(gl, opt.freeMax || 2600, C.quad), pool(gl, opt.lineMax || 9000, C.quad), pool(gl, opt.still || 26000, C.quad), pool(gl, opt.backMax || 16, C.quad)];
    const [body, free, lines, still, back] = C.pools; lines.at = 0;
    const B = new Float32Array(1024 * 12); let nb = 0, built = 0, T = 0, view = null, taps = []; const pick = (set) => idx[set[(rnd() * set.length) | 0]];

    // Code im Hintergrund: der Quelltext dieses Wallpapers
    const codeLayer = (text) => {
      const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), u = H / 1000, fs = max(6, (opt.codeSize || 12.5) * u), lh = fs * 1.42, L = text.replace(/\t/g, "  ").split(/\n|(?<=[;{}]) /).map((q) => q.trim()).filter((q) => q.length > 3 && !q.startsWith("//")), KEY = /^(const|let|return|for|if|else|function|of|new|in|true|false|this)$/; g.font = fs + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace'; g.textBaseline = "top"; const cw = g.measureText("0").width; let k = (rnd() * L.length) | 0;
      for (let x = WU * 0.045 * u; x < W; x += cw * (46 + rnd() * 22)) { let y = rnd() * 260 * u; while (y < H) { const n = 6 + rnd() * 22; let ind = 0; for (let i = 0; i < n && y < H; i++, y += lh) { let q = L[k++ % L.length]; if (q.startsWith("}")) ind = max(0, ind - 1); q = q.slice(0, 44 - ind * 2); let X = x + ind * 2 * cw; for (const w of q.match(/[A-Za-z_$][\w$]*|[\d.]+|\s+|[^\w\s]+/g) || []) { g.fillStyle = KEY.test(w) ? "#ff8ad0" : /^[\d.]/.test(w) ? "#ffd27a" : /^[A-Z]/.test(w) ? "#8affd6" : /^\w/.test(w) ? "#cfe0ff" : "#7f93c8"; g.fillText(w, X, y); X += w.length * cw; } if (/[{(]$/.test(q)) ind = min(5, ind + 1); } y += lh * (2 + rnd() * 9); } }
      gl.bindTexture(gl.TEXTURE_2D, C.code); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); R.code = 1;
    };
    const R = { ok: true, W: WU, H: 1000, rnd, code: 0, soft: C.soft, glyph: C.glyph, small, spots: [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]], sun: [-0.42, -0.50, 0.76], wind: [1, 0, 0], idx, HOT, MID, THIN,
      /** Maus in Einheiten. s.mouse zählt Gerätepixel, innerHeight dagegen CSS-Pixel: bei Windows-Skalierung über 100 % ist das nicht dasselbe */
      mouse() { const k = 1000 / (innerHeight * (s.preview ? 1 : window.devicePixelRatio || 1)); return [s.mouse.px * k, s.mouse.py * k]; },
      cam(eye, target, fov, up) { if (AW.depth) { const d = target.map((v, i) => v - eye[i]), l = hypot(...d), m = hypot(d[0], d[2]) || 1, a = AW.tilt.x * l * 0.15; eye = [eye[0] - d[2] / m * a, eye[1] - AW.tilt.y * l * 0.07, eye[2] + d[0] / m * a]; } const n = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); }, x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], f = n(target.map((v, i) => v - eye[i])), r = n(x3(f, up || [0, 1, 0.0001])), u = x3(r, f); view = { eye, f, r, u, k: 500 / Math.tan(fov / 2) }; },
      /** 3D → [x, y, Maßstab, Tiefe] */
      proj(p) { const d = p.map((v, i) => v - view.eye[i]), z = d[0] * view.f[0] + d[1] * view.f[1] + d[2] * view.f[2], k = view.k / max(0.05, z); return [WU / 2 + (d[0] * view.r[0] + d[1] * view.r[1] + d[2] * view.r[2]) * k, 500 - (d[0] * view.u[0] + d[1] * view.u[1] + d[2] * view.u[2]) * k, k, z]; },
      /** Bildpunkt → Punkt auf der Ebene y = h */
      hit(x, y, h) { const a = (x - WU / 2) / view.k, b = (500 - y) / view.k, d = [0, 1, 2].map((i) => view.f[i] + view.r[i] * a + view.u[i] * b), k = ((h || 0) - view.eye[1]) / d[1]; return view.eye.map((v, i) => v + d[i] * k); },
      begin(t) { T = t; nb = 0; if (AW.black) { for (const _ of s.mouse.clicks) taps.push([...R.mouse(), t]); taps = taps.filter((q) => t - q[2] < 2.4 && t >= q[2]).slice(-3); } free.n = 0; back.n = 0; if (opt.loose) body.n = 0; },
      /** Zeichen mit Tiefe, verdeckt andere (nur mit opt.loose) */
      body: body.raw, glow: free.raw,
      cap(a, b, ra, rb, c, o) {
        o = o || {}; let z = o.z; if (a.length > 2) { const p = R.proj(a), q = R.proj(b); a = p; b = q; ra *= p[2]; rb *= q[2]; z = (p[3] + q[3]) / 2; z = 0.02 + 0.9 * min(1, z / 24) - (o.lift || 0); }
        const i = nb++, k = i * 12; B[k] = a[0]; B[k + 1] = a[1]; B[k + 2] = b[0]; B[k + 3] = b[1]; B[k + 4] = ra; B[k + 5] = rb; B[k + 6] = z == null ? 0.5 : z; B[k + 7] = o.a == null ? 1 : o.a; B[k + 8] = c[0]; B[k + 9] = c[1]; B[k + 10] = c[2]; B[k + 11] = o.k == null ? 0.6 : o.k;
        if (i < built) return; built = i + 1; // beim ersten Mal: Zeichen auf dem Körperteil verteilen
        const L = o.len || hypot(b[0] - a[0], b[1] - a[1]), st = (o.step || opt.step || 8.6) * small, sz = st * 1.42, rows = max(1, Math.round((L + ra + rb) / st));
        for (let j = 0; j < rows; j++) { const pos = (j + 0.5) / rows * (L + ra + rb) - ra, u = L > 0.01 ? min(1, max(0, pos / L)) : 0.5, e = pos < 0 ? pos / ra : pos > L ? (pos - L) / rb : 0, r = ra + (rb - ra) * u, w = sqrt(max(0, 1 - e * e)) * r, n = max(1, Math.round(2 * w / st)); for (let m = 0; m < n; m++) { const v = n === 1 ? 0 : ((m + 0.5) / n * 2 - 1), ed = abs(v) > 0.72; body.add(u, v, e, i, o.ch ? idx[o.ch] : ed ? pick(MID) : pick(HOT), sz * (0.88 + rnd() * 0.24), (rnd() - 0.5) * 0.25, rnd() * 97, 1, 1, 1, 0.78 + rnd() * 0.3, 0, 0, 0, 0); } }
      },
      /** Zeichen für eine Fläche: inside(u, v) liefert [r, g, b, drehung?, größe?] oder null */
      shape(inside, step) { const out = [], q = step; for (let y = -1.4; y <= 1.4; y += q) for (let x = 0; x <= 1.6; x += q) { const u = x + (rnd() - 0.5) * q * 0.35, v = y + (rnd() - 0.5) * q * 0.35, c = inside(u, v); if (c) out.push([u, v, c]); } return out; },
      patch(o, X, Y, z, c, form, a, key) {
        const i = nb++, k = i * 12; B[k] = o[0]; B[k + 1] = o[1]; B[k + 2] = X[0]; B[k + 3] = X[1]; B[k + 4] = Y[0]; B[k + 5] = Y[1]; B[k + 6] = z; B[k + 7] = a == null ? 1 : a; B[k + 8] = c[0]; B[k + 9] = c[1]; B[k + 10] = c[2]; B[k + 11] = -1;
        if (i < built) return; built = i + 1; const sz = (form.size || 11) * small; for (const [u, v, q] of form) body.add(u, v, 0, i, q[5] != null ? q[5] : max(q[0], q[1], q[2]) > 0.75 ? pick(HOT) : pick(MID), sz * (q[4] || 1) * (0.9 + rnd() * 0.2), q[3] || 0, rnd() * 97, q[0], q[1], q[2], 0.85 + rnd() * 0.3, 0, 0, 0, 0);
      },
      free(x, y, size, rot, ch, r, g, b, a) { free.raw(x, y, 0, typeof ch === "string" ? idx[ch] : ch, size * small, rot, r, g, b, a); },
      /** Loses Zeichen hinter den Körpern (opt.backMax = wie viele höchstens) */
      back(x, y, size, rot, ch, r, g, b, a) { back.raw(x, y, 0, typeof ch === "string" ? idx[ch] : ch, size * small, rot, r, g, b, a); },
      /** Festes Zeichen (Landschaft); weight = wie stark der Wind es bewegt */
      still(x, y, size, rot, ch, r, g, b, a, weight, depth) { still.add(x, y, weight || 0, -1 - (depth || 0), typeof ch === "string" ? idx[ch] : ch, size * small, rot, rnd() * 97, r, g, b, a, 0, 0, 0, 0); },
      stillCount: () => still.n,
      /** Zeichenkette entlang einer Linie. o: color, size, life, d0, d1 (Wachstum 0..1), speed, weight, keep */
      line(pts, o) { const st = (o.size || 11) * 0.62 * small; let L = 0; for (let i = 1; i < pts.length; i++) L += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); let run = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.round(l / st)), rot = atan2(b[1] - a[1], b[0] - a[0]); for (let j = 0; j < n; j++) { const f = (j + 0.5) / n, k = (run + l * f) / (L || 1), taper = 1 - (o.taper || 0) * k, c = o.color; lines.ring(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, o.weight || 0, -1, pick(o.set || "=-+~=#"), (o.size || 11) * taper * small, rot, rnd() * 97, c[0], c[1], c[2], (o.a || 1) * (0.8 + rnd() * 0.4), T, o.life || 0, (o.d0 || 0) + ((o.d1 == null ? 1 : o.d1) - (o.d0 || 0)) * k, o.speed || 7); } run += l; } },
      pick,
      end() {
        if (AW._skip) return; // Vorspulen: nur das letzte Bild wird gemalt
        const fx = (k) => AW.clamp(+s.props[k] || 0, 0, 1), glow = max(0, +s.props.glow || 0), base = { uView: [1 / WU, 1 / 1000, 0, 0], uTime: T, uScale: opt.scale || 1, uSun: R.sun, uWind: R.wind, uBones: 1, uAtlas: 0, uBg: bg, uMirror: 0, uBias: opt.bias || 0, uLean: [0, 0, 0] }, lx = view ? 0 : AW.tilt.x * 46, ly = view ? 0 : AW.tilt.y * 30, lean = (k) => [lx, ly, k], pass = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, C.bones); if (nb) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, nb, gl.RGBA, gl.FLOAT, B.subarray(0, nb * 12));
        // Echtes Schwarz: die letzten drei Klicks lassen den Code um sich herum kurz aufleuchten
        const tap = new Float32Array(12); taps.forEach((q, i) => { const a = T - q[2]; tap.set([q[0] / 1000, q[1] / 1000, 0.13 + 0.05 * min(1, a), min(1, max(0, a / 0.12)) * (1 - min(1, max(0, (a - 0.6) / 1.8)) ** 2)], i * 4); });
        pass(scene.f, W, H); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, C.code); C.P.bg({ uCode: 0, uBg: bg, uTint: tint, uTime: T, uAsp: WU / 1000, uCodeA: R.code * (opt.codeAlpha == null ? 1 : opt.codeAlpha), uBlack: AW.black ? 1 : 0, uTap: tap, uSpot: new Float32Array(R.spots.flatMap((q) => [q[0] / 1000, q[1] / 1000, q[2] / 1000, q[3]])) }); gl.bindVertexArray(C.full); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, C.atlas); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
        if (R.mirror) { C.P.glyph({ ...base, uSolid: 0, uMirror: R.mirror, uLean: lean(0.4) }); still.draw(); back.draw(); free.draw(); }
        C.P.glyph({ ...base, uSolid: 0, uLean: lean(0.25) }); back.draw(); if (lx || ly) C.P.glyph({ ...base, uSolid: 0, uLean: lean(0.45) }); lines.draw(); still.draw();
        if (body.n) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); C.P.glyph({ ...base, uSolid: 1, uLean: lean(0.65) }); body.draw(); gl.depthMask(false); gl.enable(gl.BLEND); C.P.glyph({ ...base, uSolid: 0, uLean: lean(0.65) }); body.draw(); gl.disable(gl.DEPTH_TEST); }
        C.P.glyph({ ...base, uSolid: 0, uLean: lean(opt.freeDepth || 0.95) }); free.draw(); gl.disable(gl.BLEND); gl.bindVertexArray(C.full);
        let src = scene; mips.forEach((m, i) => { pass(m.f, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.t); C.P.down({ uT: 0, uP: [1 / src.w, 1 / src.h], uCut: i ? 0 : 0.22 }); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; });
        gl.enable(gl.BLEND); for (let i = mips.length - 1; i > 0; i--) { const m = mips[i - 1]; pass(m.f, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, mips[i].t); C.P.up({ uT: 0, uP: [0.5 / mips[i].w, 0.5 / mips[i].h], uK: 0.82 }); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
        pass(null, W, H); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mips[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, scene.t); const th = AW.theme && (AW.themes[AW.theme] || AW.theme); C.P.fin({ uT: 0, uB: 1, uGlow: glow * 2.3, uTime: T % 1000, uBlack: AW.black ? 1 : 0, uFxA: [fx("fxScan"), fx("fxCurve"), fx("fxChroma")], uFxB: [fx("fxVignette"), fx("fxGrain"), fx("fxGlitch")], uTheme: th ? [...hex(th), 1] : [0, 0, 0, 0] }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
        const pet = !!AW.pet; if (pet !== C.pet) { C.pet = pet; C.canvas.style.mixBlendMode = pet ? "screen" : ""; }
      },
    };
    AW._shot = C.canvas;
    if (opt.code !== false && !(s.props.code === false)) { if (C.src) codeLayer(C.src); else fetch("main.js").then((r) => r.text()).then((q) => codeLayer((C.src = q))).catch(() => { /* ohne Code geht es auch */ }); }
    return R;
  };
  /** Weiche geschlossene Form aus Stützpunkten: in(x,y), d(x,y) = Abstand zum Rand */
  AsciiRig.poly = function (P, n) {
    const Q = [], N = P.length; n = n || 6; for (let i = 0; i < N; i++) { const a = P[(i + N - 1) % N], b = P[i], c = P[(i + 1) % N], d = P[(i + 2) % N]; for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; Q.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); } }
    return { pts: Q, in(x, y) { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > y) !== (Q[j][1] > y) && x < (Q[j][0] - Q[i][0]) * (y - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; }, d(x, y) { let m = 1e9; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) m = min(m, AsciiRig.seg(x, y, Q[j], Q[i])); return m; } };
  };
  AsciiRig.seg = function (x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
})();
