// Flüssiges Metall – Chromtropfen verschmelzen, reißen auseinander und spiegeln ein Studio voller Farblicht. Echtes 3D.
AsciiShader({ still: 12, fragment: `
uniform float drops; uniform vec3 lightA, lightB; vec4 B[9];
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.0)/k; return min(a,b)-h*h*k*0.25; }
float map(vec3 p){ float d=1e5; for(int i=0;i<9;i++){ if(float(i)>=drops) break; d=smin(d,length(p-B[i].xyz)-B[i].w,0.75); } return d+0.018*sin(p.x*5.0+uTime)*sin(p.y*6.0-uTime*0.8)*sin(p.z*5.0); }
vec3 env(vec3 d){
  float y=d.y*0.5+0.5; vec3 c=mix(vec3(0.012,0.012,0.03),vec3(0.1,0.11,0.17),y*y); float a=atan(d.x,d.z);
  c+=lightA*smoothstep(0.35,0.95,dot(d,normalize(vec3(-0.9,0.25,0.35))))*0.95; c+=lightB*smoothstep(0.35,0.95,dot(d,normalize(vec3(0.9,-0.05,0.4))))*0.95; c+=vec3(1.0,0.97,0.92)*smoothstep(0.045,0.0,abs(d.y-0.62)-0.12)*smoothstep(0.7,0.3,abs(sin(a*1.5)))*1.05;
  c+=vec3(0.85,0.9,1.0)*smoothstep(0.02,0.0,abs(fract(a*1.91)-0.5)-0.035)*smoothstep(0.35,-0.1,d.y)*smoothstep(-0.55,-0.15,d.y)*0.7; if(d.y<-0.12){ vec2 g=abs(fract(d.xz/-d.y*0.9+vec2(0.0,uTime*0.12))-0.5); c+=mix(lightB,lightA,smoothstep(-1.0,1.0,d.x))*smoothstep(0.45,0.5,max(g.x,g.y))*exp(d.y*0.6)*0.5*smoothstep(-0.12,-0.4,d.y); }
  return c;
}
vec3 scene(vec2 p){
  for(int i=0;i<9;i++){ float k=float(i), a=uTime*(0.2+0.13*h1(k))+k*2.4; B[i]=vec4(1.75*sin(a+k)*cos(a*0.31+k),0.86*sin(a*1.27+k*1.7),0.8*cos(a*0.83+k*2.6),0.34+0.3*h1(k+3.0)); }
  vec3 ro=vec3(0.45*sin(uTime*0.13),0.2*sin(uTime*0.17),4.6), rd=normalize(vec3(p*0.44-ro.xy*0.09,-1.0)), c=env(rd)*0.24; float t=1.6; bool hit=false;
  for(int i=0;i<64;i++){ float d=map(ro+rd*t); if(d<0.004){ hit=true; break; } t+=d*0.9; if(t>8.0) break; }
  if(hit){ vec3 q=ro+rd*t; vec2 e=vec2(0.012,0.0); vec3 n=normalize(vec3(map(q+e.xyy)-map(q-e.xyy),map(q+e.yxy)-map(q-e.yxy),map(q+e.yyx)-map(q-e.yyx))), r=reflect(rd,n); float f=pow(1.0-max(dot(-rd,n),0.0),4.0), t2=0.12, oc=1.0; for(int i=0;i<18;i++){ float d=map(q+r*t2); if(d<0.01){ oc=0.35; break; } t2+=max(d,0.03); if(t2>3.0) break; }
    c=env(r)*vec3(0.95,0.97,1.0)*oc*(0.85+0.6*f)+vec3(0.018,0.02,0.03); c+=vec3(1.0)*pow(max(dot(r,normalize(vec3(-0.35,0.75,0.55))),0.0),60.0)*0.9*oc; }
  return c;
}` });
