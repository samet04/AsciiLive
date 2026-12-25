// Kaleidoskop – Gespiegelte Muster aus buntem Glas falten sich endlos ineinander und ändern ständig Form und Farbe.
AsciiShader({ still: 15, fragment: `
uniform float mirrors, zoom, hue;
vec3 pal(float t){ return 0.52+0.48*cos(6.283*(t+hue+vec3(0.0,0.33,0.67))); }
vec3 scene(vec2 p){
  float r=length(p), a=atan(p.y,p.x)+uTime*0.04, s=6.28318/mirrors; a=abs(mod(a,s)-s*0.5); vec2 q=vec2(cos(a),sin(a))*r*1.7/zoom; q+=vec2(sin(uTime*0.13),cos(uTime*0.11))*0.45; vec3 c=vec3(0.0); float lead=1.0;
  for(int i=0;i<4;i++){ float f=float(i); q=abs(q*rot(uTime*0.035*(1.0+f*0.4)+f))-0.42-0.08*sin(uTime*0.17+f); q*=1.32; float d=min(abs(q.x),abs(q.y)), g=length(q)-0.62-0.12*sin(uTime*0.3+f*2.0); vec2 k=floor(q*1.6); vec3 h=pal(h2(k+f*5.0)*0.55+f*0.17+r*0.22-uTime*0.025); float cell=smoothstep(0.02,0.1,abs(g))*smoothstep(0.0,0.06,d); c+=h*(0.2+0.42*step(g,0.0)+0.28*vn(q*3.0+f))*cell*(0.62-f*0.09); lead*=0.5+0.5*cell; c+=pal(f*0.21+uTime*0.03)*smoothstep(0.035,0.0,abs(g))*0.4; }
  c*=lead; c*=0.62+0.6*smoothstep(1.9,0.0,r); c+=pal(uTime*0.05)*exp(-r*7.0)*0.6; return pow(c,vec3(0.92));
}` });
