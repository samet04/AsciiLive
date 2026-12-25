// Tinte im Wasser – Farbwolken quellen langsam durch klares Wasser, verwirbeln und vermischen sich.
AsciiShader({ still: 21, fragment: `
uniform vec3 inkA, inkB, inkC; uniform float density;
vec2 curl(vec2 p, float t){ float e=0.06; float a=fbm(p+vec2(0.0,e)+t)-fbm(p-vec2(0.0,e)+t), b=fbm(p+vec2(e,0.0)+t)-fbm(p-vec2(e,0.0)+t); return vec2(a,-b)/(2.0*e); }
float plume(vec2 p, vec2 o, float s, float t){ vec2 q=p-o; q.y+=0.22*sin(q.x*2.0+t+s); float n=fbm(q*2.1+vec2(s,t*0.35)), m=fbm(q*5.2+vec2(n*3.4,s-t*0.2)); float d=length(q*vec2(1.0,0.82))-0.42-0.24*sin(t*0.45+s); float b=smoothstep(0.62,-0.3,d+(0.5-n)*1.5); return b*smoothstep(0.26,0.62,m*0.55+n*0.55)*(0.55+0.9*pow(1.0-abs(m*2.0-0.95),3.0)); }
vec3 scene(vec2 p){
  float t=uTime*0.16; vec2 q=p; for(int i=0;i<3;i++) q+=0.115*curl(q*(1.05+float(i)*0.75)+float(i)*4.0,t*0.45);
  vec3 c=mix(vec3(0.012,0.02,0.045),vec3(0.035,0.075,0.12),p.y*0.5+0.5); c+=vec3(0.03,0.06,0.09)*smoothstep(0.45,0.75,fbm(vec2(p.x*1.6+p.y*0.7,uTime*0.05)))*smoothstep(-1.0,1.0,p.y);
  float a=plume(q,vec2(-uAspect*0.45+0.22*sin(t*0.8),0.16+0.2*cos(t*0.6)),1.0,t), b=plume(q,vec2(uAspect*0.42+0.22*cos(t*0.7),-0.12+0.22*sin(t*0.5)),7.0,t+2.0), d=plume(q,vec2(0.3*sin(t*0.5),0.05+0.26*sin(t*0.9+2.0)),13.0,t+5.0);
  vec3 k=1.0-exp(-(inkA*a+inkB*b+inkC*d)*1.45*density); c=mix(c,k,clamp((a+b+d)*density*1.2,0.0,1.0)); c+=vec3(1.0)*pow(clamp(a*b*2.2+b*d*2.2+a*d*2.2,0.0,1.0),1.6)*0.35;
  return c;
}` });
