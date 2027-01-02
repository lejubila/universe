import { NOISE } from './shaders'
const LV = `#include <common>
#include <logdepthbuf_pars_vertex>
`, LF = `#include <common>
#include <logdepthbuf_pars_fragment>
`, LD = `
 #include <logdepthbuf_vertex>
`, LG = `
 #include <logdepthbuf_fragment>
`
export const gasVert = `varying vec3 vO; void main(){ vO=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=0.; }`
export const hazeVert = `varying vec2 vQ; void main(){ vQ=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`
export const hazeFrag = `uniform sampler2D tGas; uniform vec2 uPx; varying vec2 vQ; void main(){ gl_FragColor=.25*(texture2D(tGas,vQ+uPx)+texture2D(tGas,vQ-uPx)+texture2D(tGas,vQ+vec2(uPx.x,-uPx.y))+texture2D(tGas,vQ+vec2(-uPx.x,uPx.y))); }`
/** A ball of gas or dust. uType: 0 star-forming cloud, 1 shell shed by a dying star, 2 supernova remnant, 3 dust around a growing world. The body inside stops the ray: for type 3 its true outline, flattened (uB takes the cloud's space to the body's unit sphere) and lumpy as in planetVert. */
export const gasFrag = `uniform highp sampler3D uNoise; uniform vec3 uCam,uSun,uTint,uUp; uniform float uK,uT,uBody,uSeed,uLump; uniform mat3 uB; uniform int uType,uN; varying vec3 vO;
float lumps(vec3 p){ float h=0.,a=.16; mat3 m=mat3(.5,1.7,-.9, -1.6,.7,1.1, 1.2,.9,1.6); vec3 k=vec3(1.3,2.1,.7); for(int i=0;i<4;i++){ h+=a*sin(dot(k,p)+float(i)*2.3); k=m*k; a*=.42; } return h; }
// Distance along the ray to the body, negative when missed
float body(vec3 o,vec3 d){ float R=1.+.27*uLump,a=dot(d,d),b=dot(o,d)/a; vec3 q=o-d*b; float h=(R*R-dot(q,q))/a; if(h<0.)return -1.; h=sqrt(h); float t=-b-h; if(t<0.||uLump<=0.)return t; float s=2.*h/32.;
 for(int i=0;i<32;i++){ t+=s; vec3 p=o+d*t; float r=length(p); if(r<1.+uLump*lumps(p/r)){ float l=t-s; for(int j=0;j<5;j++){ float m=.5*(l+t); p=o+d*m; r=length(p); if(r<1.+uLump*lumps(p/r))t=m; else l=m; } return t; } } return -1.; }
vec2 hit(vec3 o,vec3 d,float r){float b=dot(o,d);vec3 q=o-d*b;float h=r*r-dot(q,q);if(h<0.)return vec2(1.,-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
float ns(vec3 p){ return texture(uNoise,p).r; }
void main(){ vec3 d=normalize(vO-uCam); vec2 a=hit(uCam,d,1.); if(a.y<max(a.x,0.))discard; a.x=max(a.x,0.); if(uType==3){ float s=body(uB*uCam,uB*d); if(s>0.)a.y=min(a.y,s);  float hc=dot(uCam,uUp),hd=dot(d,uUp),k=1./(abs(hd)<1e-4?1e-4:hd),t0=(-.24-hc)*k,t1=(.24-hc)*k; a.x=max(a.x,min(t0,t1)); a.y=min(a.y,max(t0,t1)); if(a.y<=a.x)discard; } // all samples inside the thin dust layer
 float st=(a.y-a.x)/float(uN),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.,tw=1.-exp(-uT/35.); vec3 c=vec3(0.); // twisting stops after a while, or the gas would wind up into rings
 for(int i=0;i<uN;i++){ vec3 p=uCam+d*(a.x+st*(float(i)+j)); float r=length(p),h=dot(p,uUp),dn=0.; vec3 e=vec3(0.);
  if(uType==0){ float w=uT*.04+1.3*tw/(r+.3),cs=cos(w),sn=sin(w); vec3 q=vec3(p.x*cs-p.z*sn,p.y,p.x*sn+p.z*cs); float n=ns(q*.55+uSeed)+.5*(ns(q*1.7+uSeed*2.)-.5); dn=max(0.,n-.38-.35*smoothstep(.5,1.,r))*(1.-r)*9.*(.35+.65/(1.+6.*h*h/(r*r+.01))); dn+=.6*exp(-r*r*26.); e=vec3(.10,.085,.11)*(.5+n)+uTint*.028/(r*r+.012)*exp(-r*1.5); }
  else if(uType==1){ float n=ns(p*.7+uSeed),m=ns(p*2.1+uSeed*3.),R=.58+.22*abs(h)/(r+.01)+.12*(n-.5); float sh=exp(-pow((r-R)/.085,2.)); dn=(sh*(.35+1.3*m)+.10*smoothstep(R,0.,r))*(1.-smoothstep(.86,1.,r))*.75; e=mix(vec3(.25,1.,.95),vec3(1.2,.28,.18),smoothstep(R-.08,R+.09,r))*.85; }
  else if(uType==2){ float n=ns(p*1.1+uSeed),m=ns(p*3.1+uSeed*3.),f=pow(1.-abs(2.*m-1.),5.),R=.84+.16*(n-.5); float sh=exp(-pow((r-R)/.07,2.)); dn=(sh*(.25+2.2*f)+.25*f*smoothstep(R,.3,r)+.05*smoothstep(R,0.,r))*(1.-smoothstep(.93,1.,r))*.5; e=mix(vec3(.12,.2,.5),mix(vec3(1.3,.34,.12),vec3(.2,.75,.62),smoothstep(.45,.6,n)),smoothstep(0.,.35,f)); }
  else { float w=uT*.12+1.1*tw/(r+.25),cs=cos(w),sn=sin(w); vec3 q=vec3(p.x*cs-p.z*sn,p.y*2.,p.x*sn+p.z*cs); float n=ns(q*.9+uSeed)*.7+ns(q*2.7+uSeed)*.5; dn=max(0.,n-.56)*(1.-smoothstep(.45,1.,r))*2.6*exp(-h*h*70.)*smoothstep(.08,.6,a.x+st*(float(i)+j)) /* clear in front of the view, or passing wisps would veil everything now and then */; float b=dot(p,uSun),lit=b>0.?1.:smoothstep(uBody*.9,uBody*1.15,length(p-uSun*b)); e=uTint*(.12+.9*lit); }
  float q=exp(-dn*st*3.2*uK); c+=T*(1.-q)*e; T*=q; if(T<.02)break; }
 gl_FragColor=vec4(c,1.-T); }`
export const discVert = LV + `varying vec2 vQ; varying vec3 vP; void main(){ vQ=position.xz; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;${LD}}`
/** Disc of gas and dust around a young star; with uBelt, debris around a planet lit by its star. */
export const discFrag = LF + NOISE + `uniform float uIn,uT,uK,uGap,uHole,uBelt,uHot,uBody; uniform vec3 uTint,uNorth,uSun; varying vec2 vQ; varying vec3 vP;
float swirl(float a,float l,float w,float p,float k){ a+=w*(p-.5); return fbm(vec3(cos(a)*k,sin(a)*k,l)); }
void main(){${LG}
 float r=length(vQ); if(r>1.||r<uIn)discard; float a=atan(vQ.y,vQ.x),lr=uBelt>.5?(r-uIn)/(1.-uIn):log(r/uIn)/log(1./uIn);
 float p=fract(uT*.04),p2=fract(p+.5),w=uBelt>.5?9.*pow(r,-1.5):4.+9.*(1.-lr),L=uBelt>.5?r*13.:lr*17.,k=uBelt>.5?2.2:1.5;
 float n=mix(swirl(a,L,w,p,k),swirl(a,L+31.,w,p2,k),abs(2.*p-1.)); n=smoothstep(.25,.75,n); float cs=abs(dot(normalize(vP),uNorth)),al; vec3 c;
 if(uBelt>.5){ al=smoothstep(0.,.12,lr)*smoothstep(1.,.45,lr)*(.15+1.1*n); vec3 q=vec3(vQ.x,0.,vQ.y); float lit=1.; { vec3 u=normalize(vec3(1.,0.,0.)); } 
  c=uTint*(.25+.9*n); c=mix(c,vec3(2.4,.62,.12)*(.2+1.5*n*n),uHot*smoothstep(1.,.1,lr)); }
 else { float arms=.5+.5*sin(2.*a+lr*26.-uT*.15); al=(.35+.9*n)*mix(.65+.6*arms,1.,uGap)*smoothstep(0.,.03,lr)*smoothstep(1.,.86,lr);
  for(int i=0;i<4;i++){ float g=i==0?.0435:i==1?.0796:i==2?.16:.25; float x=log(r/g)/.13; al*=1.-.93*uGap*exp(-x*x); }
  float rings=.5+.5*sin(lr*95.+2.*n); al*=mix(1.,.55+.6*rings,uGap*.6); float h=uHole*.9; al*=smoothstep(h-.06,h+.03,lr);
  float t=1.-lr; c=mix(uTint*vec3(.20,.12,.085),uTint*vec3(1.,.5,.2),smoothstep(.12,.55,t)); c=mix(c,uTint*vec3(2.6,1.7,1.),smoothstep(.55,1.,t)); c*=.35+1.1*n; }
 al=clamp(al*uK*(.55+.3/(cs+.2)),0.,.97); al*=smoothstep(.0,.05,cs+.012); gl_FragColor=vec4(c*al,al); }`
export const jetVert = LV + `varying vec3 vO,vN2,vV; void main(){ vO=position; vec4 v=modelViewMatrix*vec4(position,1.); vV=-v.xyz; vN2=normalMatrix*normal; gl_Position=projectionMatrix*v;${LD}}`
export const jetFrag = LF + NOISE + `uniform float uT,uK; varying vec3 vO,vN2,vV; void main(){${LG}
 float z=abs(vO.y),e=abs(dot(normalize(vN2),normalize(vV))),n=fbm(vec3(vO.xz/(z+.05)*2.,z*9.-uT*1.4)),kn=smoothstep(.45,.8,fbm(vec3(0.,uT*.35,0.)+vec3(3.,-z*7.+0.,1.))); float k=pow(e,1.8)*pow(1.-z,1.4)*(.25+.8*n+1.3*kn)*smoothstep(0.,.02,z)*uK; gl_FragColor=vec4(mix(vec3(.45,.6,1.),vec3(1.,.5,.38),z)*k*.6,1.); }`
/** Rocks: falling in (uMode 0), thrown out (1); or small galaxies merging (2). Positions are computed here from a few random numbers each. */
export const rockVert = LV + `attribute vec4 seed; uniform float uT,uK,uPx,uMode,uOut; uniform vec3 uSun; varying float vHot,vLit,vA; varying vec2 vR; void main(){
 float ph=fract(seed.x+uT*(.018+.03*seed.y)),r=uMode!=1.?mix(uOut,.97,pow(ph,1.5)):1.+ph*uOut*(.25+seed.y),a=seed.z*6.2831853+uT*.9*pow(r,-1.5)+ph*2.,y=(seed.w-.5)*(uMode<.5?.35:2.4); if(uMode>1.5)r*=smoothstep(0.,.3,r);
 vec3 p=normalize(vec3(cos(a),y,sin(a)))*r; float b=dot(p,uSun); vLit=b>0.?1.:smoothstep(.9,1.1,length(p-uSun*b)); vHot=uMode<.5?smoothstep(1.5,1.,r):exp(-ph*3.5); vA=step(fract(seed.y*7.3+seed.w*3.1),uK)*smoothstep(0.,.12,ph); vR=vec2(fract(seed.x*91.7),seed.z*6.283+uT*(seed.y-.5)*3.);
 vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*(.008+.035*pow(seed.w,5.))*length(modelMatrix[0].xyz)/max(-v.z,1e-9),1.3,46.); if(uMode>1.5){ gl_PointSize=clamp(uPx*(.10+.28*seed.w*seed.w)*length(modelMatrix[0].xyz)/max(-v.z,1e-9),3.,110.); vA*=.75*smoothstep(1.,.8,ph); } if(vA<=0.)gl_Position=vec4(9.,9.,9.,1.);${LD}}`
export const rockFrag = LF + `uniform vec3 uTint; uniform float uMode; varying float vHot,vLit,vA; varying vec2 vR; void main(){${LG}
 vec2 p=gl_PointCoord*2.-1.; if(uMode>1.5){ float c=cos(vR.y),s=sin(vR.y); p=vec2(p.x*c-p.y*s,(p.x*s+p.y*c)*(1.+2.*vR.x)); float q=dot(p,p); if(q>1.)discard; gl_FragColor=vec4(mix(uTint,vec3(1.,.85,.65),exp(-q*9.))*1.3,vA*exp(-q*5.)*(1.-q)); return; } float a=atan(p.y,p.x)+vR.y,r=length(p)*(1.12+.2*sin(a*3.+vR.x*6.)+.12*sin(a*5.+vR.x*20.)); if(r>1.)discard;
 vec3 c=uTint*(.5+.8*vR.x)*(.1+1.1*vLit*(.45+.55*clamp(.5-p.x*.5-p.y*.4,0.,1.))); c=mix(c,vec3(3.,1.,.25),vHot*.85); gl_FragColor=vec4(c,vA*smoothstep(1.,.8,r)); }`
export const flashFrag = LF + `uniform vec3 uTint; uniform float uK; varying vec2 vQ; void main(){${LG}
 float r=length(vQ); if(r>1.)discard; float f=exp(-r*r*40.)*3.+exp(-r*5.)*.9+.12*(1.-r)*(exp(-abs(vQ.x)*60.)+exp(-abs(vQ.y)*60.)); gl_FragColor=vec4(uTint*f*uK*smoothstep(1.,.7,r),1.); }`
