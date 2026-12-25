// Sonnenfinsternis – Der Mond schiebt sich vor die Sonne: Es wird dunkel, die Korona flammt auf, dann kehrt das Licht zurück.
AsciiShader({ still: 41, values: (p, t) => {
  // Ein Umlauf dauert 80 s; in der Mitte steht der Mond für einige Zeit genau vor der Sonne
  let k = ((t % 80) / 80) * 2 - 1; k = p.always ? 0 : Math.sign(k) * Math.pow(Math.max(0, Math.abs(k) - 0.18) / 0.82, 1.15) * 2.35;
  return { uMoon: [k * 0.34, k * 0.13], uDark: Math.max(0, 1 - Math.max(0, Math.abs(k) - 0.06) / 0.5) };
}, fragment: `
uniform vec2 uMoon; uniform float uDark; uniform vec3 corona;
vec3 scene(vec2 p){
  vec2 s=p-vec2(0.0,0.24); float R=0.33, r=length(s), a=atan(s.y,s.x), dm=length(s-uMoon), h=p.y*0.5+0.5;
  vec3 day=mix(vec3(0.95,0.72,0.5),vec3(0.22,0.4,0.72),smoothstep(0.1,0.8,h)), dark=mix(vec3(0.62,0.26,0.13),vec3(0.015,0.025,0.075),smoothstep(0.12,0.5,h)), c=mix(day,dark,pow(uDark,1.6));
  vec2 g=floor(p*64.0), f=fract(p*64.0)-0.5; float st=h2(g); c+=vec3(0.9,0.95,1.0)*step(0.985,st)*smoothstep(0.5,0.1,length(f))*(0.55+0.45*sin(uTime*1.7+st*700.0))*uDark*smoothstep(0.35,0.6,h);
  vec2 dir=vec2(cos(a),sin(a)); float x=max(r-R,0.0), ray=fbm(dir*3.1+vec2(uTime*0.03,-uTime*0.02)), fine=fbm(dir*9.0+vec2(4.0-uTime*0.05,x*0.7)), eq=0.55+0.45*pow(abs(cos(a-0.35)),2.0);
  float cor=exp(-x*(7.5-4.6*ray*eq*1.5))*(0.35+0.85*fine)+exp(-x*24.0)*0.8; c+=corona*cor*uDark*1.05;
  float flare=0.0; for(int i=0;i<4;i++){ float an=h1(float(i)+3.0)*6.283+0.3*sin(uTime*0.02), d=abs(mod(a-an+3.1416,6.2832)-3.1416); flare+=smoothstep(0.13,0.0,d)*smoothstep(0.055*(0.6+0.4*sin(uTime*0.5+float(i)*2.0)),0.0,x); } c+=vec3(1.0,0.25,0.32)*flare*uDark*0.9;
  if(r<R){ float li=1.0-0.35*pow(r/R,3.0); c=vec3(1.0,0.9,0.62)*li*(0.9+0.2*fbm(s*16.0+uTime*0.05)); }
  if(dm<R*1.022){ float cr=fbm((s-uMoon)*8.0+3.0); c=mix(mix(day*0.8,vec3(0.008,0.01,0.018),smoothstep(0.0,0.35,uDark)),vec3(0.05,0.05,0.065),cr*0.55*uDark); }
  c+=vec3(1.0,0.8,0.5)*exp(-r*2.6)*(1.0-uDark)*0.7;
  float edge=clamp((0.09-abs(length(uMoon)-0.055))/0.05,0.0,1.0)*step(0.01,length(uMoon)); vec2 dp=s+normalize(uMoon+1e-5)*R; float dl=length(dp); c+=vec3(1.0,0.97,0.88)*edge*(exp(-dl*16.0)*1.5+0.35*exp(-abs(dp.y)*50.0-abs(dp.x)*4.0)+0.35*exp(-abs(dp.x)*50.0-abs(dp.y)*4.0));
  for(int i=0;i<3;i++){ float k=float(i), y=-0.5-k*0.15+(fbm(vec2(p.x*(1.1+k*0.5)+k*9.0,2.0))-0.45)*(0.55-k*0.12); if(p.y<y){ vec3 m=mix(mix(vec3(0.4,0.42,0.5),vec3(0.13,0.24,0.17),k/2.0),mix(vec3(0.15,0.075,0.09),vec3(0.018,0.026,0.036),k/2.0),uDark); c=m*(0.6+0.8*fbm(p*vec2(9.0,15.0)+k*5.0)); c+=mix(vec3(1.0,0.8,0.55),vec3(0.8,0.4,0.22),uDark)*smoothstep(0.022,0.0,y-p.y)*0.32; } }
  if(p.y<-0.78){ float d=-0.78-p.y, w=fbm(vec2(p.x*7.0,d*60.0-uTime*0.7)); c=mix(mix(vec3(0.3,0.45,0.6),vec3(0.03,0.035,0.07),uDark),mix(vec3(1.0,0.85,0.6),corona,uDark),exp(-abs(p.x)*mix(2.0,4.0,uDark))*smoothstep(0.38,0.62,w)*0.95); }
  return c;
}` });
