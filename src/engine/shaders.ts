// The camera always sits at the world origin, so world position == view ray.
const LV = `#include <common>
#include <logdepthbuf_pars_vertex>
`, LF = `#include <common>
#include <logdepthbuf_pars_fragment>
`
export const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`
export const planetVert = LV + `
uniform vec3 uScale; uniform float uLump; varying vec3 vP,vN,vO; varying vec2 vUv;
void main(){ vO=position; vUv=uv; vec3 p=position,q=p/(uScale*uScale);
 if(uLump>0.){ vec3 g=vec3(0.); float h=0.,a=.16; mat3 m=mat3(.5,1.7,-.9, -1.6,.7,1.1, 1.2,.9,1.6); vec3 k=vec3(1.3,2.1,.7); for(int i=0;i<4;i++){ float t=dot(k,p)+float(i)*2.3; h+=a*sin(t); g+=a*cos(t)*k; k=m*k; a*=.42; } p*=1.+uLump*h; q=normalize(q)-uLump*(g-position*dot(g,position)); } // a small body is not round yet
 #ifdef SHAPE
 q=normal;
 #endif
 vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*q);
 gl_Position=projectionMatrix*viewMatrix*w;
 #include <logdepthbuf_vertex>
}`
/** Relief near the camera: rings around the point below it (uPc, with uPe1 and uPe2 across), raised by the real heights.
 *  ROUND (bodies that are true spheres): everything is measured from the camera, not from the middle of the body. Graphics cards keep seven digits: counted from the middle of the Moon that is a tenth of a metre, and the ground under a ship about to land would tremble. For the same reason heights are blended here between the four nearest points of the map: the card's own blending only has 256 steps. uCell: the camera's place on the map, whole and broken part; uAlt: its height over the reference sphere, km. */
export const terrainVert = LV + `
uniform vec3 uPc,uPe1,uPe2,uScale; uniform float uRho,uLift,uR; uniform sampler2D uDem; varying vec3 vP,vN,vO,vQ; varying vec2 vUv;
#ifdef ROUND
uniform vec4 uCell; uniform float uAlt;
/** The angle whose tangent is y/x. The card's own function may be wrong by a ten-thousandth, which on the Moon is 170 metres. */
float ang(float y,float x){ float z=y/max(x,1e-6),s=z*z; return x>0.&&s<.3?z*(1.-s*(1./3.-s*(.2-s*(1./7.-s*(1./9.-s/11.))))):atan(y,x); }
void main(){ float a=position.x*uRho,f=position.y,sa=sin(a),ca=cos(a),q=2.*sin(a*.5)*sin(a*.5); vec3 c=uPc,t=cos(f)*uPe1+sin(f)*uPe2,d=ca*c+sa*t; ivec2 n=textureSize(uDem,0);
 float o=ang(sa*(c.z*t.x-c.x*t.z),c.x*d.x+c.z*d.z),dy=sa*t.y-q*c.y,k0=length(c.xz),k1=length(d.xz),n1=clamp(dy*k0+dy*(d.y+c.y)/(k1+k0)*c.y,-1.,1.),l=ang(n1,sqrt(1.-n1*n1)); // steps in longitude and latitude, without taking large numbers from one another
 vec2 g=vec2(o/6.2831853*float(n.x),-l/3.1415927*float(n.y))+uCell.zw,b=floor(g); g-=b; ivec2 i=ivec2(uCell.xy)+ivec2(b);
 #define DEMAT(u,v) texelFetch(uDem,ivec2((((i.x+u)%n.x)+n.x)%n.x,clamp(i.y+v,0,n.y-1)),0).r
 float h=mix(mix(DEMAT(0,0),DEMAT(1,0),g.x),mix(DEMAT(0,1),DEMAT(1,1),g.x),g.y)*uLift;
 vO=d; vUv=vec2((uCell.x+uCell.z+.5)/float(n.x)+o/6.2831853,1.-(uCell.y+uCell.w+.5)/float(n.y)+l/3.1415927); vQ=d*(1.+h/uR);
 vec4 w=vec4(mat3(modelMatrix)*(c*(h*ca-uR*q-uAlt)+t*((uR+h)*sa))/uR,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*d);
 gl_Position=projectionMatrix*viewMatrix*w;
 #include <logdepthbuf_vertex>
}
#else
void main(){ float a=position.x*uRho,f=position.y; vec3 d=normalize(cos(a)*uPc+sin(a)*(cos(f)*uPe1+sin(f)*uPe2));
 vec2 uv=vec2(atan(-d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.1415927+.5); float uc=atan(-uPc.z,uPc.x)/6.2831853+.5; uv.x=uc+(uv.x-uc-floor(uv.x-uc+.5)); // continuous across longitude 180: the maps repeat sideways
 float h=textureLod(uDem,vec2(uv.x,1.-uv.y),0.).r;
 vO=d; vUv=uv; vQ=d*(1.+uLift*h/uR); vec4 w=modelMatrix*vec4(vQ,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*(d/(uScale*uScale)));
 gl_Position=projectionMatrix*viewMatrix*w;
 #include <logdepthbuf_vertex>
}
#endif`
/** What hides the outside from a window of the Station: the sharp layer, drawn first. Where it covers everything the Earth is not worked out at all. uMask: from pixels to that picture (xy), on (z), pixels more to keep at the edges (w). */
export const MASK = { tMask: { value: null as unknown }, uMask: { value: [0, 0, 0, 0] } }
const HIDDEN = `if(uMask.z>.5){ vec2 q=gl_FragCoord.xy,e=vec2(1.,-1.)*(1.5+uMask.w); if(min(min(texture2D(tMask,(q+e.xx)*uMask.xy).a,texture2D(tMask,(q+e.yy)*uMask.xy).a),min(texture2D(tMask,(q+e.xy)*uMask.xy).a,texture2D(tMask,(q+e.yx)*uMask.xy).a))>.99)discard; }`
export const planetFrag = LF + NOISE + `
#ifdef EARTH
uniform sampler2D tMask; uniform vec4 uMask;
#endif

#ifdef NTEX
// The same noise, read from a table of random numbers (64 cells a side, repeating) instead of computed: far cheaper per pixel
uniform highp sampler3D uNz;
float vnT(vec3 p){ vec3 i=floor(p),f=p-i; return texture(uNz,(mod(i,64.)+f*f*(3.-2.*f)+.5)/64.).r; }
float fbmT(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vnT(p);p=p*2.03+7.1;a*=.5;}return s;}
#define vn vnT
#define fbm fbmT
#endif
uniform sampler2D uMap,uNight,uClouds,uNormal,uSpec,uRing; uniform vec3 uSun,uSunCol,uNorth,uCenter,uColor,uSunO; uniform vec4 uOcc[4];
uniform float uOff,uBump,uRocky,uGain,uSunAng,uTime,uR,uHasMap; uniform vec2 uRingR; uniform vec3 uSky; uniform float uSat,uSeed,uIce; uniform vec4 uEra,uBirth; uniform float uClock,uRingK;
varying vec3 vP,vN,vO; varying vec2 vUv;
#ifdef DEM
uniform sampler2D uDem; uniform vec2 uDemSize; uniform float uDemK; uniform vec4 uFog; uniform vec2 uFogH;
#endif
#if defined(TERRAIN) && defined(EARTH)
uniform vec3 uCamO; varying vec3 vQ;
// Cloud layer as a sphere in the body's unit space: entry or exit distance along a ray, negative when missed
float cloudHit(vec3 o,vec3 d,float r,bool far){ float b=dot(o,d),h=b*b-dot(o,o)+r*r; if(h<0.)return -1.; h=sqrt(h); return far?-b+h:-b-h; }
#endif
float lum(vec3 c){return dot(c,vec3(.3,.6,.1));}
uniform sampler2D uMapO; uniform float uMapK;
// The map, dissolving from the coarser one it replaces
vec3 ground(vec2 p){ vec3 c=texture2D(uMap,p).rgb; if(uMapK<1.)c=mix(texture2D(uMapO,p).rgb,c,smoothstep(0.,1.,uMapK)); return c; }
#ifdef HD
uniform sampler2D uHdA,uHdB; uniform vec4 uWinA,uWinB; uniform float uValA[16],uValB[16];
#ifdef HD3
uniform sampler2D uHdC; uniform vec4 uWinC; uniform float uValC[16];
#endif
// Weight of a tile window at this point: inside it, tile loaded, and only where a pixel is not larger than the map's own detail
#define HDW(win,val,w) { vec2 p=vec2(fract(uv.x),1.-uv.y)*win.zw,r=vec2(mod(p.x-win.x,win.z),p.y-win.y),c=mod(floor(p),4.),d=win.zw*512.; float t=max(length(dx*d),length(dy*d)); vec2 e=min(r,4.-r); if(win.y<.5)e.y=4.-r.y; if(win.y>win.w-4.5)e.y=r.y; w=val[int(c.y*4.+c.x)]*smoothstep(0.,.2,min(e.x,e.y))*(1.-smoothstep(1.4,2.6,t)); }
#endif
// Slope of a random crater field: bowl, raised rim, soft apron
vec3 craters(vec3 p){ vec3 b=floor(p-.5),s=vec3(0.); for(int i=0;i<8;i++){ vec3 c=b+vec3(i&1,(i>>1)&1,(i>>2)&1); 
 #ifdef NTEX
 vec4 z=texelFetch(uNz,ivec3(mod(c,64.)),0); if(z.r<.45)continue; vec3 d=p-(c+.5+.3*(z.gba-.5)); float r=.12+.3*fract(z.r*57.),
 #else
 float h=h31(c+3.7); if(h<.45)continue;
 vec3 d=p-(c+.5+.3*(vec3(h31(c+11.),h31(c+23.),h31(c+41.))-.5)); float r=.12+.3*fract(h*57.),
 #endif
 l=length(d),t=l/r; if(t>1.6)continue;
 float m=t<1.?1.5*t*smoothstep(1.02,.86,t):-1.3*smoothstep(.98,1.06,t)*pow(1.6-t,2.)*2.2; s+=d/max(l,1e-4)*m; } return s; }
void main(){
 #include <logdepthbuf_fragment>
 vec2 tdx=dFdx(vUv),tdy=dFdy(vUv);
 #ifdef EARTH
 ${HIDDEN}
 #endif
 vec3 N=normalize(vN),V=-normalize(vP),L=uSun; vec2 uv=vUv+vec2(uOff,0.);
 vec3 E=normalize(cross(uNorth,N)+1e-6),B=cross(N,E); float coast=max(.02,length(N-uNorth*dot(N,uNorth)));
 #ifdef DEM
 if(uDemK>0.){ vec2 q=vec2(uv.x,1.-uv.y),t=max(1./uDemSize,max(abs(tdx),abs(tdy))*.7),gx=vec2(t.x,0.),gy=vec2(0.,t.y); // slope of the real terrain, measured over at least one pixel
  float h0=texture2D(uDem,q).r,hx=texture2D(uDem,q+gx).r-h0,hy=texture2D(uDem,q-gy).r-h0;
  N=normalize(N-uDemK*(E*hx/(t.x*6.2831853*uR*coast)+B*hy/(t.y*3.1415927*uR))); }
 #endif
 vec3 alb=uColor; float ocean=0.,ice=0.,hw=0.,wat=0.,det=1.;
 #ifdef SHAPE
 vec3 o=vO;
 #else
 vec3 o=normalize(vO);
 #endif
 vec3 os=o+uSeed,glow=vec3(0.);
 #ifdef PROC_ICE
 { float sub=dot(o,uSunO), n=fbm(os*3.1+4.), n2=fbm(os*9.+n*2.); float t=sub+(n-.5)*.55;
   float land=smoothstep(.5,.54,fbm(os*2.3+11.)+(n2-.5)*.18);
   vec3 sea=mix(vec3(.015,.05,.075),vec3(.03,.09,.11),n2), rock=mix(vec3(.2,.14,.1),vec3(.34,.25,.18),n2);
   ice=smoothstep(.36,.24,t); ocean=(1.-land)*(1.-ice);
   alb=mix(mix(sea,rock,land),mix(vec3(.62,.68,.74),vec3(.85,.88,.92),n2),ice); }
 #elif defined(PROC_ROCK)
 { float n=fbm(os*4.+fbm(os*7.)*1.5),m=fbm(os*21.); alb=mix(vec3(.16,.12,.1),vec3(.48,.36,.28),n*.8+m*.25); }
 #elif defined(PROC_GAS)
 { float n=fbm(vec3(os.x*2.6,os.y*9.,os.z*2.6)),la=o.y+(n-.5)*.09; float t=fbm(vec3(uSeed,la*8.,3.)),u=fbm(vec3(os.x*5.+n*2.,la*34.,os.z*5.)); alb=uColor*(.5+1.05*smoothstep(.25,.75,t)+.35*(u-.5)); alb=mix(alb,alb.bgr*vec3(1.1,.95,.8),.25*smoothstep(.5,.8,fbm(vec3(la*5.,uSeed,1.)))); }
 #elif defined(PROC_LAVA)
 { float n=fbm(os*4.),m=fbm(os*13.+n*3.); alb=vec3(.09,.075,.07)*(.6+m); float k=1.-abs(n-.5)*9.; glow=vec3(3.,.75,.12)*(pow(max(0.,k),3.)+.9*smoothstep(.5,.75,dot(o,uSunO)*.55+(m-.5)*.9)); }
 #elif defined(PROC_HAZE)
 { alb=uColor*(.94+.06*sin(o.y*9.+vn(o*3.)))*mix(1.,.86,smoothstep(.1,.9,o.y)); }
 #else
 alb=mix(uColor*.6,ground(uv),uHasMap);
 #ifdef HD
 { vec2 dx=tdx,dy=tdy; float a,b; HDW(uWinA,uValA,a) HDW(uWinB,uValB,b) vec2 q=vec2(uv.x,1.-uv.y); if(a>0.){ vec4 h=texture2D(uHdA,q*uWinA.zw*.25); alb=mix(alb,h.rgb,a); hw=a; wat=(1.-h.a)*1.275; } if(b>0.){ vec4 h=texture2D(uHdB,q*uWinB.zw*.25); alb=mix(alb,h.rgb,b); wat=mix(wat,(1.-h.a)*1.275,hw>0.?b:1.); hw=max(hw,b); } det=1.+a*(1.-b)+3.*b;
 #ifdef HD3
 HDW(uWinC,uValC,a) if(a>0.){ vec4 h=texture2D(uHdC,q*uWinC.zw*.25); alb=mix(alb,h.rgb,a); wat=mix(wat,(1.-h.a)*1.275,hw>0.?a:1.); hw=max(hw,a); det=mix(det,8.,a); }
 #endif
 }
 #endif
 alb*=uGain; alb=mix(vec3(lum(alb)),alb,uSat);
 #endif
 #ifdef EARTH
 float sea=mix(texture2D(uSpec,uv).r,wat,hw); ocean=sea*uEra.y*(1.-uIce);
 { float la=lum(alb); if(uEra.z<1.){ vec3 bare=vec3(.4,.29,.2)*(.45+1.1*la)*(.8+.5*fbm(o*9.)); alb=mix(alb,bare,(1.-sea)*(1.-uEra.z)*(1.-smoothstep(.55,.75,la))); } if(uEra.y<1.)alb=mix(alb,vec3(.36,.3,.24)*(.55+.8*fbm(o*6.)),sea*(1.-uEra.y)); if(uIce>0.)alb=mix(alb,vec3(.8,.86,.92)*(.8+.35*fbm(o*14.)),uIce*(.93-.12*(1.-sea)));
  if(uEra.x>0.){ float n=fbm(o*3.4+2.),m=fbm(o*11.+n*3.),k=pow(max(0.,1.-abs(n-.5)*7.),2.)+.8*smoothstep(.45,.7,m); alb=mix(alb,vec3(.08,.06,.055)*(.5+m),uEra.x); glow=vec3(2.6,.62,.1)*k*uEra.x; } }
 vec3 nt=texture2D(uNormal,uv).xyz*2.-1.; float nk=2.2;
 #ifdef DEM
 nk*=1.-.6*uDemK; // the real heights already give the large slopes
 #endif
 N=normalize(N+(E*nt.x-(-B)*nt.y)*nk*(1.-ocean));
 { vec3 lo=texture2D(uMap,uv,4.).rgb; float k=clamp((lum(alb)+.02)/(lum(lo)*uGain+.02),.62,1.6); // clarity: land stands out against its own surroundings, at any distance
  vec3 land=pow(max(alb,0.),vec3(1.2))*1.08*mix(1.,pow(k,.75),uHasMap*uEra.z*(1.-uIce)); land*=1.-.34*smoothstep(.22,.6,lum(land)); alb=mix(land,alb*vec3(.45,.42,.4),ocean); }
 #endif
 #ifdef BUMP
 if(uBump>0.&&uHasMap>.5){ vec2 px=max(vec2(1./2048.),fwidth(vUv)*vec2(.7)); px=min(px,vec2(.01));
  float h0=lum(ground(uv)),hx=lum(ground(uv+vec2(px.x,0.))),hy=lum(ground(uv+vec2(0.,px.y)));
  N=normalize(N-uBump*.004*(E*(hx-h0)/(px.x*6.283*coast)+B*(hy-h0)/(px.y*3.1416))); }
 #endif
 if(uBirth.x+uBirth.w+uBirth.z>0.){ float n=fbm(o*3.4+uSeed+2.),m=fbm(o*11.+n*3.); // young surface: bare rock, magma, impacts
  alb=mix(alb,vec3(.3,.25,.21)*(.45+1.1*m),uBirth.w); ocean*=1.-uBirth.w; alb=mix(alb,vec3(.08,.06,.055)*(.5+m),uBirth.x);
  float k=pow(max(0.,1.-abs(n-.5)*7.),2.)+.7*smoothstep(.66-.16*uBirth.x,.86-.1*uBirth.x,m); glow=max(glow*(1.-.35*uBirth.x),vec3(2.,.46,.07)*k*uBirth.x);
  if(uBirth.z>0.) for(int i=0;i<4;i++){ float f=float(i),c=uClock*.28+f*.25,t=fract(c),s=floor(c)+f*17.; vec3 a=normalize(vec3(h31(vec3(s,1.,2.)),h31(vec3(s,5.,3.)),h31(vec3(s,9.,7.)))-.5); float d=length(o-a)/(.05+.13*h31(vec3(s,4.,4.))); glow+=uBirth.z*smoothstep(0.,.14,t)*(vec3(2.6,1.4,.6)*exp(-d*d*(1.5+t*3.))*exp(-t*4.)+vec3(1.8,.4,.06)*smoothstep(.35,0.,abs(d-.4-t*2.))*exp(-t*4.)); } }
 // Procedural fine relief appears only where the maps run out of resolution; never on measured shapes, where it would pass for real craters
 #ifndef SHAPE
 if(uRocky>0.&&uBirth.x<.6){ float fw=length(fwidth(o)),f=420.,a=1.,s=0.; vec3 g=vec3(0.),Eo=normalize(cross(vec3(0.,1.,0.),o)+1e-6),Bo=cross(o,Eo);
  for(int i=0;i<7;i++){ float w=1.-smoothstep(.2,.55,f*fw); if(w<=0.)break; w*=smoothstep(.45*det,.95*det,f/420.); vec3 p=o*f; float e=.35,c=vn(p);
   g+=w*a*vec3(vn(p+Eo*e)-c,vn(p+Bo*e)-c,0.); s+=w*a*(c-.5); f*=2.07; a*=.72; }
  #if defined(AIRLESS) && !defined(YOUNG)
  #ifdef DEM
  float cf=150.,ca=.38,cw=.4; // with real heights: fewer, fainter, worn craters with warped outlines, only where the photos run out
  #else
  float cf=150.,ca=.5,cw=0.;
  #endif
  for(int i=0;i<5;i++){ float w=1.-smoothstep(.12,.4,cf*fw); if(w<=0.)break; w*=smoothstep(.45*det,.95*det,cf/150.); vec3 p=o*cf; if(cw>0.) p+=cw*(vn(p*.8)-.5)*vec3(1.,-.8,.6); vec3 q=craters(p); g+=w*ca*vec3(dot(q,Eo),dot(q,Bo),0.); cf*=2.63; }
  #endif
  float k=uRocky*(1.-ocean)*(1.-.6*ice)*(1.-smoothstep(.3,.6,uBirth.x)); alb*=1.+.28*k*s; N=normalize(N-k*.55*(E*g.x+B*g.y)); }
 #endif
 vec3 G=normalize(vN); float g0=dot(G,L),nl=max(0.,dot(N,L))*smoothstep(-.06,.06,g0),nv=max(.02,dot(G,V));
 float shade=1.;
 for(int i=0;i<4;i++){ if(uOcc[i].w<=0.)continue; vec3 c=uOcc[i].xyz-(vP-uCenter); float t=dot(c,L); if(t<=0.)continue;
  float d=length(c-L*t),pn=t*uSunAng,r=uOcc[i].w; shade*=1.-smoothstep(r+pn,max(0.,r-pn),d)*min(1.,r*r/(pn*pn)); }
 #ifdef RING
 { vec3 q=vP-uCenter; float dn=dot(L,uNorth),t=-dot(q,uNorth)/dn; if(t>0.){ float r=(length(q+L*t)-uRingR.x)/(uRingR.y-uRingR.x);
   if(r>0.&&r<1.) shade*=1.-.88*uRingK*texture2D(uRing,vec2(r,.5)).a; } }
 #endif
 #ifdef AIRLESS
 float dif=mix(nl,1.6*nl/(nl+nv),.55); // Lunar-like scattering keeps the full disc flat
 #else
 float dif=nl;
 #endif
 vec3 sunC=uSunCol*shade, col=alb*dif*sunC*1.5;
 vec3 Hh=normalize(L+V); float glint=0.;
 if(ocean>0.){ float nh=max(0.,dot(G,Hh)),a2=.03,d=nh*nh*(a2-1.)+1.; glint=.45*a2/(3.14*d*d)*(.02+.98*pow(1.-max(0.,dot(Hh,V)),5.)); }
 #ifdef EARTH
 vec2 drift=vec2(uTime,0.); vec2 par=vec2(dot(V,E)/coast/6.283,dot(V,B)/3.1416)*(9./6371.)/max(nv,.2);
 vec2 sh=vec2(dot(L,E)/coast/6.283,dot(L,B)/3.1416)*(11./6371.)/max(g0,.15); vec3 co=o;
 #ifdef TERRAIN
 // close up the clouds are a layer 7 km up: met on the way down to the ground when seen from above, and casting their shadow along the sunlight
 float rc=1.+7./uR,tc=cloudHit(uCamO,normalize(vQ-uCamO),rc,false),ts=cloudHit(vQ,uSunO,rc,true); float cl=0.; co=normalize(uCamO+normalize(vQ-uCamO)*tc);
 vec2 cu=vec2(atan(-co.z,co.x)/6.2831853+.5+uOff,asin(clamp(co.y,-1.,1.))/3.1415927+.5); cu.x=uv.x+(cu.x-uv.x-floor(cu.x-uv.x+.5));
 if(length(uCamO)>rc&&tc>0.&&tc<length(vQ-uCamO)) cl=texture2D(uClouds,cu+drift).r;
 vec3 so=normalize(vQ+uSunO*max(ts,0.)); vec2 su=vec2(atan(-so.z,so.x)/6.2831853+.5+uOff,asin(clamp(so.y,-1.,1.))/3.1415927+.5); su.x=uv.x+(su.x-uv.x-floor(su.x-uv.x+.5));
 float cs=texture2D(uClouds,su+drift).r;
 #else
 float cl=texture2D(uClouds,uv+drift-par).r; float cs=texture2D(uClouds,uv+drift+sh).r;
 #endif
 { float fw=length(fwidth(co)),w=1.-smoothstep(.2,.7,700.*fw); if(w>0.){ float a=-uTime*6.28318,ca=cos(a),sa=sin(a); vec3 q=vec3(co.x*ca-co.z*sa,co.y,co.x*sa+co.z*ca)*700.; float n=fbm(q)-.5; cl=clamp(cl+w*.75*n*smoothstep(0.,.3,cl)*(1.-.6*smoothstep(.45,.9,cl)),0.,1.); } } // torn edges where the cloud map runs out of detail, moving with the clouds
 float sky=1.-smoothstep(0.,.5,uBirth.x); cl=smoothstep(.06,.95,cl)*(.12+.88*max(uEra.y,uEra.x*.5))*sky; // none of today's clouds over an ocean of magma
 col*=1.-.6*sky*smoothstep(.1,.95,cs); col+=sunC*glint*nl*(1.-cl)*1.6;
 float day=smoothstep(-.1,.35,g0); vec3 cc=mix(vec3(1.,.62,.4),vec3(1.),smoothstep(0.,.3,g0))*max(0.,g0*.9+.06*day);
 col=mix(col,cc*sunC*1.35,cl*.94);
 vec3 nt2=texture2D(uNight,uv).rgb; { float fw=length(fwidth(o)),w=smoothstep(2e-4,4e-5,fw),m=smoothstep(8e-4,1.5e-4,fw); if(m>0.&&g0<.08){ float c=vn(o*1.7e3)*.55+vn(o*5.3e3)*.45; nt2*=mix(1.,.5*smoothstep(.02,.35,nt2.r)*(.12+2.2*c*c),m); } /* from a few hundred kilometres the map is too coarse: towns and dark gaps between them (illustrative) */ if(w>0.&&g0<.08){ float n=vn(o*2e4)*.5+vn(o*7e4)*.5*smoothstep(4e-5,1e-5,fw); nt2*=mix(1.,.3*(.3+1.4*n),w); } } // close up a city is a dimmer, uneven carpet of lights (illustrative)
 col+=max(vec3(0.),nt2-vec3(.012,.013,.03))*vec3(1.5,1.1,.65)*2.4*smoothstep(.08,-.12,g0)*(1.-cl*.8)*uEra.w;
 #elif defined(PROC_ICE)
 float cl=smoothstep(.5,.78,fbm(os*4.+vec3(uTime*6.)+fbm(os*11.)*.9)+.12*dot(o,uSunO)); col+=sunC*glint*nl*(1.-cl);
 col=mix(col,sunC*max(0.,g0)*1.25,cl*.85);
 #endif
 col+=glow; col+=alb*uSky*(.5+.5*dot(G,V)); // faint starlight so night sides are not pure black
 #if defined(TERRAIN) && defined(DEM)
 if(uFog.a>0.){ float hp=texture2D(uDem,vec2(uv.x-uOff,1.-uv.y)).r,H=uFogH.y,dh=hp-uFogH.x,ea=exp(-uFogH.x/H),eb=exp(-hp/H),avg=abs(dh)<.05?ea:H*(ea-eb)/dh; // mean density along the line of sight, exponential with height
  float f=1.-exp(-uFog.a*length(vP)*avg); col=mix(col,uFog.rgb*uSunCol*smoothstep(-.15,.35,g0)*(.32+1.4*pow(max(0.,dot(normalize(vP),L)),6.)),f); } // dust scatters mostly forwards: bright towards the Sun, dim away from it // the air between eye and ground: thin from high up, thick in the valleys
 #endif
 gl_FragColor=vec4(col,1.);
}`
export const atmoVert = LV + `
uniform float uTop; varying vec3 vO; void main(){ vO=position*uTop*1.003; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 #include <logdepthbuf_vertex>
}`
/** Single scattering, marched in the body's own unit-sphere space. */
export const STEPS_NOW = { value: 99 }
export const atmoFrag = LF + `uniform float uSteps; 
uniform vec3 uCam,uSunO,uRay,uMie,uSunCol; uniform float uTop,uH,uG,uPow,uFade,uDust,uIn,uFloor; uniform vec3 uAmb; varying vec3 vO;
#ifdef CLOUDS
uniform sampler2D tMask; uniform vec4 uMask; uniform sampler2D uClouds; uniform float uTime,uOff,uCloudR;
#endif
vec2 hit(vec3 o,vec3 d,float r){float b=dot(o,d);vec3 q=o-d*b;float h=r*r-dot(q,q);if(h<0.)return vec2(1.,-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
float opt(vec3 p,vec3 l){ float e=hit(p,l,uTop).y,s=0.,dt=e/5.; for(int j=0;j<5;j++){ s+=exp(-max(0.,length(p+l*dt*(float(j)+.5))-1.)/uH); } return s*dt; }
void main(){
 #include <logdepthbuf_fragment>
 #ifdef CLOUDS
 ${HIDDEN}
 #endif
 vec3 d=normalize(vO-uCam); vec2 a=hit(vO,d,uTop); if(a.y<a.x)discard; a.x=max(a.x,-length(vO-uCam)); // inside the air the ray starts at the camera
 vec2 s=hit(vO,d,min(1.,length(uCam)*.99999)); bool gr=s.y>s.x&&s.x>a.x; if(gr)a.y=min(a.y,s.x); if(a.y<=a.x)discard;
 if(length(uCam)<uTop){ vec2 f=hit(vO,d,uFloor); if(f.y>f.x&&f.x>a.x)discard; } // from inside, a ray that reaches below the lowest ground ends on the terrain, which hides the shell: skip the march // a camera in a valley below the reference sphere still sees the horizon
 vec3 mie=uMie*uDust; // seen from the ground the dust is thicker than the limb from orbit suggests
 float dt=(a.y-a.x)/min(float(STEPS),uSteps),od=0.; vec3 R=vec3(0.),M=vec3(0.),ext=uRay+mix(mie,vec3(dot(mie,vec3(.3333))),uIn)*1.1; // from the ground, grey dust dimming: no blue band on the horizon
 float j=.5+.35*(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5);
 for(int i=0;i<STEPS;i++){ if(float(i)>=uSteps)break; vec3 p=vO+d*(a.x+dt*(float(i)+j)); float h=max(0.,length(p)-1.),q=exp(-h/uH)*dt;  od+=q;
  float b=dot(p,uSunO),m=length(p-uSunO*b); float lit=b>0.?1.:smoothstep(1.-uH*1.5,1.+uH*2.,m); if(lit<=0.)continue;
  vec3 T=exp(-ext*(od+opt(p,uSunO)))*lit*q; R+=T; M+=T; }
 float mu=dot(d,uSunO),g=uG; float pr=.0597*(1.+mu*mu),pm=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
 vec3 c=(R*uRay*pr+M*mie*(pm+.25*uIn))*uPow*uSunCol; vec3 T=exp(-ext*od); // inside the dust, light scattered many times brightens the whole sky
 c+=uAmb*uIn*(1.-T)*uPow*uSunCol*smoothstep(-.12,.25,dot(normalize(uCam),uSunO)); // light scattered more than once: a whiter horizon and a brighter day sky
 float al=max(1.-dot(T,vec3(.333)),uIn*smoothstep(0.,.1,dot(c,vec3(.333)))); // and a bright day sky hides the stars, as it does to the eye
 #ifdef CLOUDS
 if(length(uCam)<uCloudR){ vec2 k=hit(uCam,d,uCloudR); float t=k.y; if(t>0.&&!(s.y>s.x&&s.x>0.&&s.x<t)){ vec3 p=normalize(uCam+d*t),cp=normalize(uCam); // clouds overhead, seen from below
   float u0=atan(-cp.z,cp.x)/6.2831853+.5,u=atan(-p.z,p.x)/6.2831853+.5; u=u0+(u-u0-floor(u-u0+.5));
   float n=texture2D(uClouds,vec2(u+uOff+uTime,asin(clamp(p.y,-1.,1.))/3.1415927+.5)).r,cl=smoothstep(.06,.95,n),sun=dot(p,uSunO),day=smoothstep(-.12,.2,sun);
   vec3 base=mix(vec3(1.,.62,.42),vec3(1.),smoothstep(0.,.3,sun))*(.38+.5*(1.-cl))*max(.02,day)*uPow*.13*uSunCol; float far=exp(-t*6371./160.); // thick clouds have dark bases; far ones melt into the haze
   cl*=far; c=mix(c,base,cl); al=max(al,cl); } }
 #endif
 gl_FragColor=vec4(c,al)*uFade;
}`
export const ringVert = planetVert
export const ringFrag = LF + NOISE + `
uniform sampler2D uRing; uniform vec3 uSun,uCenter,uNorth,uFlat; uniform vec2 uRingR; uniform float uR,uRingK; varying vec3 vP,vO;
void main(){
 #include <logdepthbuf_fragment>
 vec3 q=vP-uCenter; float d=length(q),r=(d-uRingR.x)/(uRingR.y-uRingR.x); if(r<0.||r>1.)discard;
 vec4 t=texture2D(uRing,vec2(r,.5)); float fw=fwidth(r); float w=1.-smoothstep(.2,.7,1800.*fw); if(w>0.){ float n=vn(vec3(r*1800.,3.,1.))*.6+vn(vec3(r*6100.,9.,4.))*.4; t.a*=1.+w*(n-.5)*.7; t.rgb*=1.+w*(n-.5)*.3; }
 vec3 V=-normalize(vP); float ls=dot(uSun,uNorth),vs=dot(V,uNorth); bool same=ls*vs>0.;
 float mu=dot(-V,uSun),fwd=pow(max(0.,mu),6.)*1.2;
 float li=same?(.75+.35*sqrt(abs(ls))):(.2+.5*(1.-t.a)); li+=fwd*(1.-t.a*.6);
 float b=dot(q,uSun); if(b<0.){ float m=length(q-uSun*b); li*=mix(.012,1.,smoothstep(uR*.965,uR*.99,m)); }
 gl_FragColor=vec4(t.rgb*li*1.15,clamp(t.a,0.,1.)*uRingK);
}`
export const sunFrag = LF + NOISE + `
uniform sampler2D uMap; uniform vec3 uTint; uniform float uT,uHasMap; varying vec3 vP,vN,vO; varying vec2 vUv;
void main(){
 #include <logdepthbuf_fragment>
 float mu=max(0.,dot(normalize(vN),-normalize(vP))); vec3 o=normalize(vO);
 float l=mix(.6,texture2D(uMap,vUv).g*1.5,uHasMap); float fw=length(fwidth(o)),w=1.-smoothstep(.2,.6,300.*fw),n=0.,a=.5,g=38.; vec3 q=o*38.+vec3(0.,uT*.05,uT*.03); for(int i=0;i<6;i++){ float k=1.-smoothstep(.5,1.,g*fw); n+=a*(k>0.?mix(.5,vn(q),k):.5); q=q*2.03+7.1; g*=2.03; a*=.5; } // grains smaller than a point would only shimmer

 l*=.72+.56*n; if(w>0.)l*=1.+w*.5*(vn(o*300.+uT*.2)-.5); l=mix(.8,l,.8);
 float limb=.28+.72*pow(mu,.55); vec3 c=mix(uTint*uTint,uTint,clamp(l*limb,0.,1.));
 gl_FragColor=vec4(c*(.35+.75*l)*limb*1.5,1.);
}`
export const coronaVert = LV + `uniform float uSize; varying vec2 vQ; void main(){ vQ=position.xy*2.; vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uSize; gl_Position=projectionMatrix*c;
 #include <logdepthbuf_vertex>
}`
export const coronaFrag = LF + NOISE + `uniform vec3 uTint; uniform float uT,uK; varying vec2 vQ; void main(){
 #include <logdepthbuf_fragment>
 float r=length(vQ)*uK; if(r<.97||length(vQ)>1.)discard; vec2 a=vQ/length(vQ); vec3 p=vec3(a*3.,r*.35-uT*.02),q=vec3(a*9.,r*.2+uT*.01); float n=.35*vn(p)+.25*vn(q)+.097,k=1.-smoothstep(1.8,2.8,r),m=.25; if(k>0.)m=mix(m,.175*vn(p*2.03+7.1)+.0875*vn(p*4.12+21.5)+.125*vn(q*2.03+7.1)+.056,k); n+=m; // far out only the broad rays show
 float f=exp(-(r-1.)*5.)*.5+.07*n/(r*r); f*=smoothstep(1.,.55,length(vQ)); gl_FragColor=vec4(uTint*f,1.); }`
const SPRITE = `varying vec3 vC; varying float vI,vS;`
export const starVert = SPRITE + `attribute vec3 color,vel; attribute float mag; uniform vec3 uCam,uBeta; uniform float uPr,uLim,uStretch,uYears,uForm;
void main(){ vec3 d=position+vel*uYears-uCam; float r=length(d); d/=r; float m=mag+5.*log(r/10.)/2.302585; float be=length(uBeta); vC=color;
 if(be>1e-4){ vec3 b=uBeta/be; float mu=dot(d,b),g=1./sqrt(1.-be*be),D=g*(1.+be*mu); float mm=(mu+be)/(1.+be*mu); vec3 p=d-b*mu; float pl=length(p);
  d=normalize(b*mm+(pl>1e-5?p/pl:vec3(0.))*sqrt(max(0.,1.-mm*mm))); m-=2.5*log(D)/2.302585*1.1; float k=clamp(log(D),-1.6,1.6);
  vC=k>0.?mix(vC,vec3(.5,.68,1.),k*.55):mix(vC,vec3(1.,.3,.1),-k*.6); }
 gl_Position=projectionMatrix*viewMatrix*vec4(d,1.); gl_Position.z=0.;
 float f=pow(10.,-.4*(m-uLim)); float s=1.5+1.15*pow(f,.23); s=min(s,13.); vS=s; vI=min(6.,.10*pow(f,.62)); if(f<.35)vI*=f/.35*.8; vI*=uForm; if(dot(position,position)>8e9&&dot(uCam,uCam)>2500.)vI=0.;
 gl_PointSize=s*uPr+1.; if(vI<.004)gl_Position=vec4(9.,9.,9.,1.); }`
export const starFrag = SPRITE + `void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; float k=exp(-r*(vS>5.?9.:3.5))+.06*(1.-r)*step(5.,vS); gl_FragColor=vec4(mix(vC,vec3(1.),min(.6,vI*.12)*exp(-r*8.))*k*vI,1.); }`
/** Solar-system bodies and nearby suns drawn as points when too small to resolve. */
export const dotVert = LV + `attribute vec3 color; attribute float mag,fade; uniform float uPr,uLim; varying vec3 vC; varying float vI,vS,vG; void main(){
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); float f=pow(10.,-.4*(mag-uLim)); float s=2.+1.2*pow(f,.2); vG=0.; if(s>14.){vG=1.;s=min(14.+pow(f,.14)*3.2,260.);} vS=s; vC=color; vI=min(7.,.16*pow(f,.6))*fade; gl_PointSize=s*uPr; if(vI<.004)gl_Position=vec4(9.,9.,9.,1.);
 #include <logdepthbuf_vertex>
}`
export const dotFrag = LF + `varying vec3 vC; varying float vI,vS,vG; void main(){
 #include <logdepthbuf_fragment>
 vec2 p=gl_PointCoord*2.-1.; float r=length(p); if(r>1.)discard; float k;
 if(vG>.5){ float px=r*vS*.5; k=exp(-px*px*.07)+.10*exp(-r*7.)+.018*(1.-r)*(1.-r); k+=.05*exp(-r*5.)*(exp(-abs(p.x)*vS*.35)+exp(-abs(p.y)*vS*.35)); } else k=exp(-r*r*4.);
 gl_FragColor=vec4(mix(vC,vec3(1.),k*.5)*k*vI,1.); }`
export const skyVert = `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=0.; }`
/** The map is in galactic coordinates with latitude increasing downwards (checked against the Magellanic Clouds). */
export const skyFrag = `uniform sampler2D uMap; uniform mat3 uGal; uniform float uK; uniform vec3 uBeta,uGlow; varying vec3 vD; void main(){ vec3 d=normalize(vD); float be=length(uBeta),D=1.;
 if(be>1e-4){ vec3 b=uBeta/be; float m=dot(d,b),q=(m-be)/(1.-be*m); vec3 p=d-b*m; float l=length(p); d=normalize(b*q+(l>1e-5?p/l:vec3(0.))*sqrt(max(0.,1.-q*q))); D=(1.+be*q)/sqrt(1.-be*be); }
 vec3 g=uGal*d; vec2 uv=vec2(.5-atan(g.y,g.x)/6.2831853,.5-asin(clamp(g.z,-1.,1.))/3.1415927); vec3 c=texture2D(uMap,uv).rgb; float y=dot(c,vec3(.3,.5,.2));
 gl_FragColor=vec4(mix(c,y*vec3(1.05,1.,.95),.45)*uK*min(D*D*D,9.)+uGlow,1.); }`
export const plumeVert = LV + `varying vec3 vO,vN2,vV; void main(){ vO=position; vec4 v=modelViewMatrix*vec4(position,1.); vV=-v.xyz; vN2=normalMatrix*normal; gl_Position=projectionMatrix*v;
 #include <logdepthbuf_vertex>
}`
export const plumeFrag = LF + NOISE + `uniform vec3 uCol; uniform float uT,uPower; varying vec3 vO,vN2,vV; void main(){
 #include <logdepthbuf_fragment>
 float z=clamp(-vO.y,0.,1.),e=abs(dot(normalize(vN2),normalize(vV))); float n=fbm(vec3(vO.xz*4.,vO.y*3.+uT*9.)); float k=pow(1.-z,2.2)*pow(e,1.6)*(.65+.7*n)*uPower; gl_FragColor=vec4(mix(uCol,vec3(1.),pow(1.-z,9.)*.8)*k*1.7,1.); }`
export const bubbleFrag = LF + NOISE + `uniform float uT,uPower; varying vec3 vO,vN2,vV; void main(){
 #include <logdepthbuf_fragment>
 float f=pow(1.-abs(dot(normalize(vN2),normalize(vV))),3.); vec3 o=normalize(vO); float n=fbm(vec3(o.x*3.,o.y*3.+uT*1.4,o.z*3.)); gl_FragColor=vec4(mix(vec3(.25,.45,1.),vec3(1.,.72,.4),smoothstep(-.6,.7,-o.z))*f*(.25+n)*uPower,1.); }`
export const streakVert = LV + `attribute float tip; uniform float uOff,uLen,uSpan; varying float vA; void main(){ vec3 p=position; p.z=mod(p.z+uOff,uSpan)-uSpan*.5; float e=1.-abs(p.z)/(uSpan*.5); p.z+=tip*uLen; vA=(1.-tip)*smoothstep(0.,.35,e); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 #include <logdepthbuf_vertex>
}`
export const streakFrag = LF + `uniform float uPower; varying float vA; void main(){
 #include <logdepthbuf_fragment>
 gl_FragColor=vec4(vec3(.6,.78,1.)*vA*uPower,1.); }`

const DREAM = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,per),b=mod(i.x+1.,per);return mix(mix(h1(vec2(a,i.y)),h1(vec2(b,i.y)),f.x),mix(h1(vec2(a,i.y+1.)),h1(vec2(b,i.y+1.)),f.x),f.y);}`
/** Inside of the wormhole: an imagined tunnel around the ship, seen from inside a long ellipsoid. */
export const tunnelFrag = LF + DREAM + `uniform float uT,uPower; varying vec3 vO; void main(){
 #include <logdepthbuf_fragment>
 vec3 d=normalize(vO*vec3(1.,1.,4.)); float r=length(d.xy)+1e-4,a=atan(d.y,d.x)/6.2831853+.5,z=d.z/r; float tw=a+z*.018; vec2 p=vec2(tw*24.,z*1.1+uT*5.);
 float n=vn(p,24.)*.55+vn(p*vec2(2.,2.)+7.,48.)*.3+vn(p*vec2(4.,3.)+3.,96.)*.15; float line=pow(vn(vec2(tw*160.,z*.35+uT*3.),160.),7.)*1.6; float k=smoothstep(.32,.85,n);
 vec3 c=mix(vec3(.015,.03,.12),vec3(.16,.34,.95),k); c=mix(c,vec3(1.1,.62,.28),smoothstep(.62,.9,n)*.7); c+=vec3(.6,.8,1.2)*line; float end=exp(-r*9.); c=c*(1.-end)*smoothstep(0.,.35,r)+vec3(1.,.93,.82)*end*1.5; gl_FragColor=vec4(c*.8,uPower); }`
/** Mouth of the wormhole: a sphere through which another sky shows. */
export const mouthFrag = LF + DREAM + `uniform float uT,uPower; varying vec3 vO,vN2,vV; void main(){
 #include <logdepthbuf_fragment>
 vec3 n=normalize(vN2),v=normalize(vV); float m=clamp(dot(n,v),0.,1.); vec3 q=refract(-v,n,.55); q=reflect(q,n); vec2 p=q.xy/(1.35+q.z)+4.;
 float g=vn(p*5.+vec2(0.,uT*.1),512.)*.6+vn(mat2(.8,.6,-.6,.8)*p*13.,512.)*.4; float s=0.; for(int i=0;i<2;i++){ vec2 w=p*(i==0?34.:71.)+float(i)*17.,k=floor(w); float h=h1(k); vec2 o=fract(w)-.5-(vec2(h1(k+3.1),h1(k+7.7))-.5)*.7; s+=step(.6,h)*exp(-dot(o,o)*(260.+400.*h))*2.2*h; } vec3 c=mix(vec3(.01,.015,.05),vec3(.35,.25,.6),smoothstep(.45,.9,g))+vec3(1.,.75,.45)*smoothstep(.68,.95,g)*.6+s;
 float rim=pow(1.-m,3.); c+=mix(vec3(.4,.65,1.4),vec3(1.4,.95,.55),.5+.5*sin(uT*1.3+p.x*12.))*rim*1.5; gl_FragColor=vec4(c,uPower*smoothstep(0.,.12,m)); }`
/** Light pushing the sail: a faint beam from behind. */
export const beamFrag = LF + `uniform float uT,uPower; varying vec3 vO,vN2,vV; void main(){
 #include <logdepthbuf_fragment>
 float e=abs(dot(normalize(vN2),normalize(vV))); gl_FragColor=vec4(vec3(1.,.28,.16)*pow(e,2.5)*uPower*(.2+.025*sin(uT*31.+vO.y*9.))*smoothstep(1.,.1,-vO.y),1.); }`
