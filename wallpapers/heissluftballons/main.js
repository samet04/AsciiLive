// Heißluftballons – Bunte Ballons steigen im ersten Morgenlicht über ein nebliges Tal, ihre Brenner glühen auf.
AsciiShader({ still: 14, fragment: `
uniform float balloons, mist;
float ridge(float x, float s, float f){ return fbm(vec2(x*f+s, s*3.1)); }
vec4 balloon(vec2 p, vec2 c, float r, float id){
  vec2 d=(p-c)/r; d.x+=0.05*sin(uTime*0.5+id*9.0)*(1.0-d.y);
  float w = d.y>0.0 ? sqrt(max(0.0,1.0-d.y*d.y)) : mix(0.2,1.0,pow(clamp((d.y+1.35)/1.35,0.0,1.0),0.62));
  vec3 a=0.55+0.45*cos(6.283*(id*0.71+vec3(0.0,0.33,0.62))), b=mix(vec3(1.0,0.93,0.78),a.brg,step(0.5,h1(id*3.7)));
  if(abs(d.x)<w && d.y<1.0 && d.y>-1.35){
    float u=d.x/w, lon=asin(clamp(u,-1.0,1.0))/3.1416*8.0+uTime*0.12*(h1(id)-0.5);
    vec3 k = mix(a,b,smoothstep(0.42,0.58,abs(fract(lon*0.5+0.25)*2.0-1.0)));
    if(h1(id+4.0)>0.5) k=mix(k,b,smoothstep(0.03,0.0,abs(d.y-0.05)-0.16));
    float l=0.42+0.62*clamp(dot(normalize(vec3(u,d.y*0.8,sqrt(max(0.0,1.0-u*u)))),normalize(vec3(0.7,0.15,0.6))),0.0,1.0);
    float fire=pow(max(0.0,sin(uTime*0.7+id*21.0)),12.0);
    return vec4(k*l*(1.0-0.25*smoothstep(0.75,1.0,abs(u)))+vec3(1.0,0.55,0.15)*fire*smoothstep(0.4,-1.3,d.y)*0.9,1.0);
  }
  if(abs(d.x)<0.17 && d.y<-1.62 && d.y>-1.92) return vec4(0.5,0.3,0.14,1.0);
  if(d.y<=-1.35 && d.y>-1.65 && abs(abs(d.x)-0.15)<0.025) return vec4(0.4,0.32,0.25,1.0);
  return vec4(0.0);
}
vec3 scene(vec2 p){
  float h=p.y*0.5+0.5; vec2 sun=vec2(uAspect*0.42,-0.16);
  vec3 c=mix(vec3(1.0,0.62,0.36),vec3(0.42,0.36,0.62),smoothstep(0.35,0.75,h)); c=mix(c,vec3(0.11,0.15,0.36),smoothstep(0.68,1.05,h));
  float ds=length(p-sun); c+=vec3(1.0,0.55,0.2)*exp(-ds*2.4)*0.75; c=mix(c,vec3(1.0,0.95,0.75),smoothstep(0.125,0.1,ds));
  float cl=fbm(vec2(p.x*1.3+uTime*0.012,p.y*6.0)); c=mix(c,vec3(1.0,0.72,0.6),smoothstep(0.5,0.72,cl)*smoothstep(0.1,0.5,p.y)*0.55);
  for(int i=0;i<5;i++){
    float f=float(i), y=-0.16-f*0.17+(ridge(p.x,f*7.3+1.0,1.5+f*0.35)-0.45)*(0.62-f*0.06);
    if(p.y<y){ vec3 r=mix(vec3(0.55,0.36,0.5),vec3(0.045,0.085,0.10),f/4.0);
      float t=vn(p*vec2(22.0,34.0)+f*9.0); r*=0.72+0.55*t; r+=vec3(1.0,0.5,0.25)*0.35*smoothstep(0.05,0.0,y-p.y)*(1.0-f*0.18);
      float m=fbm(vec2(p.x*1.6-uTime*0.02*(1.0+f*0.4),p.y*4.0+f*5.0)); r=mix(r,vec3(0.95,0.68,0.6)*(1.0-f*0.13),mist*smoothstep(0.02,0.3,y-p.y)*smoothstep(0.25,0.62,m)*0.75); c=r; }
  }
  for(int i=0;i<14;i++){ if(float(i)>=balloons) break; float id=float(i)*1.37+0.4, z=float(i)/max(balloons-1.0,1.0), r=mix(0.055,0.25,z*z), sp=mix(0.006,0.022,z);
    float x=mod(fract(float(i)*0.618+0.13)*2.0*(uAspect+0.4)+uTime*sp,2.0*(uAspect+0.4))-uAspect-0.4;
    vec4 b=balloon(p,vec2(x,0.08+0.72*fract(float(i)*0.381+0.22)*(1.0-0.25*z)+0.045*sin(uTime*0.21+id*5.0)),r,id); c=mix(c,mix(b.rgb,vec3(0.95,0.62,0.5),(1.0-z)*0.35),b.a); }
  return c;
}` });
