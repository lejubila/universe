const V = `varying vec3 vO; void main(){ vO=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=0.; }`
export const volVert = V
const H = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}`
export const bakeVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`
/** Face-on map of a disc galaxy: rgb = light, a = dust. Baked once, then marched as a thin volume. */
export const bakeFrag = `varying vec2 vUv; uniform float uType,uArms,uPitch,uBar,uBlue,uSeed; ${H}
void main(){ vec2 p=(vUv*2.-1.); float r=length(p)+1e-4,th=atan(p.y,p.x); vec2 s=vec2(uSeed*7.1,uSeed*3.3); float w=f2(p*3.+s)-.5; float edge=smoothstep(1.,.62,r+w*.25);
 vec3 old=vec3(1.,.8,.56),yng=vec3(.5,.68,1.25),hii=vec3(1.5,.32,.5); vec3 c=vec3(0.); float dust=0.;
 float fine=f2(p*26.+s),mid=f2(p*9.+s*2.),spk=pow(n2(p*190.+s),9.)+.6*pow(n2(p*330.+s),14.);
 if(uType<.5){ float r0=max(uBar*.62,.05),ph=uArms*(th-log(max(r,r0)/r0)/uPitch)+w*2.6; float arm=pow(.5+.5*cos(ph),2.2),sub=pow(.5+.5*cos(ph*1.+2.4+mid*5.),3.)*.3; arm=(arm+sub)*smoothstep(r0*.75,r0*1.25,r); float lane=pow(.5+.5*cos(ph+.85),5.)*smoothstep(r0*.6,r0*1.4,r);
  float disc=exp(-r*3.4); c+=old*disc*1.1*(.75+.5*mid); c+=yng*uBlue*arm*exp(-r*2.1)*(.15+2.2*pow(mid,2.2)+1.2*pow(fine,3.))*1.5; c+=hii*uBlue*arm*smoothstep(.62,.8,n2(p*38.+s))*exp(-r*1.8)*.8*step(.16,r);
  float al=abs(p.x),ac=abs(p.y); c+=old*step(.01,uBar)*exp(-pow(al/(uBar*.62),4.)-pow(ac/(uBar*.17),2.))*.8; dust=(lane*1.5+.45*arm)*smoothstep(.3,.75,fine)*exp(-r*1.5)*2.2+.5*disc*smoothstep(.45,.7,mid); c+=(yng*arm+old*.4)*spk*exp(-r*1.5)*2.4; }
 else if(uType<1.5){ dust=0.; }
 else if(uType<2.5){ float k=f2(p*2.6+s+w),b=exp(-pow(abs(p.x+w*.3)/.5,2.)-pow(abs(p.y+w*.2)/(.17+.2*(1.-uBar)),2.)); c+=old*b*.6; c+=yng*uBlue*smoothstep(.35,.8,k)*exp(-r*2.)*(.3+1.6*fine); c+=hii*smoothstep(.66,.8,n2(p*17.+s))*exp(-r*2.2)*.9; dust=smoothstep(.5,.75,mid)*exp(-r*2.)*1.3; c+=yng*spk*exp(-r*2.)*2.; }
 else { float rr=r+w*.07; float ring=exp(-pow((rr-.84)/.055,2.)),inr=exp(-pow((rr-.22)/.05,2.)); c+=yng*uBlue*ring*(.4+2.2*pow(mid,1.5)); c+=hii*ring*smoothstep(.55,.8,n2(p*24.+s)); c+=old*(inr*.9+exp(-r*9.)); float sp=pow(.5+.5*cos(uArms*2.*(th+r*1.3)+w*4.),4.)*smoothstep(.2,.3,r)*smoothstep(.84,.6,r); c+=mix(old,yng,.5)*sp*.22*(.5+mid); dust=.3*mid*inr; edge=smoothstep(1.,.92,r); }
 gl_FragColor=vec4(sqrt(clamp(c*edge*.25,0.,1.)),clamp(dust*edge*.4,0.,1.)); }`
const HIT = `vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d);vec3 q=o-d*b;float h=r*r-dot(q,q);if(h<0.)return vec2(1.,-1.);h=sqrt(h);return vec2(-b-h,-b+h);}`
/** uCam and rays in galaxy units (disc radius 1, y = disc normal). */
export const galFrag = `uniform sampler2D uTex; uniform vec3 uCam; uniform mat3 uM; uniform float uK,uBulge,uDisc,uBand,uJet,uSph,uPix,uRed,uN; varying vec3 vO; ${HIT}
float gs(vec3 o,vec3 d,float s,float k){ float t=-dot(o,d); vec3 q=o+d*t; return k*exp(-dot(q,q)/(s*s))*smoothstep(-1.6,1.6,t/s); }
void main(){ vec3 d=normalize(uM*vO); vec3 o=uCam; float jit=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); vec3 c=vec3(0.); float T=1.,Th=1.;
 vec2 s=sph(o,d,1.02); if(s.y>max(s.x,0.)){ float t0=max(s.x,0.),t1=s.y; float y0=(-.085-o.y)/d.y,y1=(.085-o.y)/d.y; t0=max(t0,min(y0,y1)); t1=min(t1,max(y0,y1)); float mid=-dot(o,d);
  if(t1>t0&&uDisc>.01){ float dt=(t1-t0)/uN,lod=0.; for(float i=0.;i<uN;i++){ float t=t0+dt*(i+jit); vec3 p=o+d*t; lod=max(0.,log2(max(t,.002)*uPix*512.)); vec4 m=textureLod(uTex,p.xz*.5+.5,lod); float h=.013+.02*exp(-dot(p.xz,p.xz)*7.); float a=exp(-abs(p.y)/h),b=exp(-abs(p.y)/.007);
    m.rgb*=m.rgb*4.; m.a*=2.5; c+=m.rgb*a*T*dt*uDisc*9.; T*=exp(-m.a*b*dt*uDisc*60.); if(t<mid)Th=T; } } }
 vec3 old=vec3(1.,.78,.5); float B=uBulge*(1.-uSph); float g=gs(o,d,.035,1.6)+gs(o,d,.1,.8)+gs(o,d,.2,.2); c+=old*g*B*Th;
 if(uSph>0.){ float e=gs(o,d,.045,1.5)+gs(o,d,.14,.8)+gs(o,d,.36,.3)+gs(o,d,.62,.07); float dk=1.; if(uBand>0.){ float t=-o.y/d.y; vec3 p=o+d*t; float r=length(p.xz); if(t>0.&&r<.7) { float q=sin(p.x*31.+3.*sin(p.z*19.))*sin(p.z*27.+2.*sin(p.x*13.)); dk=1.-uBand*.9*smoothstep(.52,.3,r+q*.04)*smoothstep(.03,.12,r)*(.78+.22*q); }; } c+=vec3(1.,.8,.58)*e*uSph*dk; }
 if(uJet>0.&&dot(uCam,uCam)>.0009){ float k=dot(d,vec3(0,1,0)),dn=1.-k*k; float a=dot(o,d),e=o.y; float y=clamp((e-k*a)/max(dn,1e-4),0.,.32); vec3 q=vec3(0.,y,0.); float t=dot(q-o,d); float r=length(o+d*t-q),w=.0035+y*.03; if(t>0.)c+=vec3(.45,.65,1.)*uJet*exp(-r*r/(w*w))*(1.6-4.*y)*smoothstep(.03,.3,length(uCam))*(.75+.35*sin(y*95.)); }
 float y=dot(c,vec3(.3,.5,.2)); c=mix(c,y*vec3(1.25,.8,.5),uRed); gl_FragColor=vec4(c*uK,(1.-T)*min(uK,1.)); }`
const F3 = `float f3(vec3 p){ return texture(uNoise,p*.13).r*.5+texture(uNoise,p*.31+.3).r*.28+texture(uNoise,p*.77+.7).r*.15+texture(uNoise,p*1.9).r*.07; }`
/** Large-scale structure of one nebula, stored once in a 3D texture: r = shape, g = coarse part of the detail. */
export const nebBakeFrag = `precision highp sampler3D; varying vec2 vUv; uniform sampler3D uNoise; uniform float uSeed,uZ; ${F3}
void main(){ vec3 p=vec3(vUv,uZ)*2.-1.,sd=vec3(uSeed,uSeed*1.7,uSeed*.6),q=p*4.3+sd.yzx; gl_FragColor=vec4(f3(p*1.6+sd),texture(uNoise,q*.13).r*.5+texture(uNoise,q*.31+.3).r*.28+.11,0.,1.); }`
/** Light (rgb) and dust (a) of the gas at one point. */
const GAS = `precision highp sampler3D; uniform sampler3D uNoise,uVol; uniform vec3 uA,uB; uniform float uType,uSeed;
float dt3(vec3 p){ return texture(uNoise,p).r-.5; }
vec4 gas(vec3 p){ vec3 sd=vec3(uSeed,uSeed*1.7,uSeed*.6); vec2 vo=texture(uVol,p*.5+.5).rg; float r=length(p),n=vo.r;
  if(uType<.5?r>.55&&r+(n-.5)*1.5>1.:uType<1.5?length(p*vec3(1.,1.35,1.2))+(n-.5)*.5>.95:length(p*vec3(1.,.72,1.))+(n-.5)*.34>1.12)return vec4(0.); // empty space
  float m=vo.g+.27*dt3(p*4.1+sd.zxy)+.14*dt3(p*9.7); vec3 e; float a=0.;
  if(uType<.5){ float q=r+(n-.5)*1.5; float k=smoothstep(.5,.66,n+m*.16-.05)*smoothstep(1.,.45,q); float cav=smoothstep(.12,.42,r+(m-.5)*.4); e=mix(uB*1.25,uA,smoothstep(.1,.62,r+(m-.5)*.5))*k*cav*2.6+uB*.18*smoothstep(.55,.0,r); a=smoothstep(.52,.68,m+n*.25-.1)*smoothstep(1.,.6,q)*5.; e+=uA*pow(max(0.,1.-abs(m-.5)*9.),3.)*.8*k; }
  else if(uType<1.5){ float rd=1.-abs(n-.5+dt3(p*1.9+sd)*.12)*17.,r2=1.-abs(m-.5)*13.; float fl=pow(max(0.,rd),2.)*.8+pow(max(0.,r2),3.)*.7; float q=length(p*vec3(1.,1.35,1.2))+(n-.5)*.5; e=uA*fl*smoothstep(.95,.6,q)*smoothstep(.15,.5,q)*4.2+uB*smoothstep(.8,.0,q)*(.16+.3*m); a=fl*smoothstep(.9,.6,q)*2.5; }
  else { vec3 q=p*vec3(1.,.72,1.); float rr=length(q)+(n-.5)*.34; float sh=exp(-pow((rr-.6)/.11,2.)),ou=exp(-pow((rr-.78)/.1,2.)); float eq=1.-.72*pow(abs(p.y)/max(r,.01),2.); float st=.55+.9*m*m*2.; e=(uA*ou*1.1+mix(uA,uB,.65)*sh*.75)*eq*st*(.35+1.5*smoothstep(.35,.7,m))+uB*.11*smoothstep(.62,.1,rr); a=ou*m*.5; }
  return vec4(e,a); }`
/** Second precomputed map: gas() itself, so that a moving view needs a single read per step. */
export const gasBakeFrag = `varying vec2 vUv; uniform float uZ; ${GAS}
void main(){ gl_FragColor=gas(vec3(vUv,uZ)*2.-1.); }`
const march = (decl: string, read: string) => `${decl} uniform vec3 uCam; uniform mat3 uM; uniform float uK,uN; varying vec3 vO; ${HIT}
void main(){ vec3 d=normalize(uM*vO),o=uCam; vec2 s=sph(o,d,1.); if(s.y<max(s.x,0.))discard; float t0=max(s.x,0.),dt=(s.y-t0)/uN,j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); vec3 c=vec3(0.); float T=1.;
 for(float i=0.;i<uN;i++){ vec3 p=o+d*(t0+dt*(i+j)); vec4 g=${read}; c+=g.rgb*T*dt; T*=exp(-g.a*dt*1.6); if(T<.01)break; }
 vec3 q=o-d*dot(o,d); if(uType>.5&&dot(o,d)<0.)c+=vec3(.8,.9,1.)*exp(-dot(q,q)*9e4)*3.; float fade=smoothstep(0.,.25,s.y-s.x); float l=max(c.r,max(c.g,c.b)); c*=uType<.5?.8:.9; c/=1.+.35*l; gl_FragColor=vec4(c*uK*fade,(1.-T)*fade*min(uK,1.)); }`
export const nebFrag = march(GAS, 'gas(p)')
export const nebFastFrag = march('precision highp sampler3D; uniform sampler3D uGas; uniform float uType;', 'texture(uGas,p*.5+.5)')
/** Stored diffuse background: four taps average out the sampling pattern of the capture. */
export const bgFrag = `uniform samplerCube uEnv,uOld; uniform float uTx,uMix; varying vec3 vO; void main(){ vec3 d=normalize(vO),a=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0)))*uTx,b=cross(d,a);
 vec3 c=(textureLod(uEnv,d+a+b,0.).rgb+textureLod(uEnv,d-a+b,0.).rgb+textureLod(uEnv,d+a-b,0.).rgb+textureLod(uEnv,d-a-b,0.).rgb)*.25;
 if(uMix<1.)c=mix((textureLod(uOld,d+a+b,0.).rgb+textureLod(uOld,d-a+b,0.).rgb+textureLod(uOld,d+a-b,0.).rgb+textureLod(uOld,d-a-b,0.).rgb)*.25,c,uMix); gl_FragColor=vec4(c,1.); }`
/** Shows the nebula image prepared by DeepSky.prepass: quick and soft while moving, sharp once still. */
export const viewVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`
export const viewFrag = `varying vec2 vUv; uniform sampler2D uLow,uHi; uniform float uF; void main(){ gl_FragColor=uF>=1.?texture2D(uHi,vUv):uF<=0.?texture2D(uLow,vUv):mix(texture2D(uLow,vUv),texture2D(uHi,vUv),uF); }`
/** Schwarzschild black hole: every pixel's light path is integrated backwards. Lengths in horizon radii. */
export const holeFrag = `precision highp sampler3D; uniform sampler3D uNoise; uniform samplerCube uEnv; uniform vec3 uCam; uniform mat3 uM; uniform float uT,uDisc,uTemp,uN,uAlpha,uS,uThin; varying vec3 vO;
vec3 bb(float k){ k=clamp(k,1000.,30000.)/100.; vec3 c; c.r=k<66.?1.:1.2929*pow(k-60.,-.1332); c.g=k<66.?.39008*log(k)-.63184:1.1299*pow(k-60.,-.0755); c.b=k>66.?1.:k<19.?0.:.5432*log(k-10.)-1.1963; c=clamp(c,0.,1.5); return c*c; }
vec4 disc(vec3 p,vec3 v){ float r=length(p.xz); if(r<3.||r>15.)return vec4(0.); float om=.7071/(r*sqrt(r)),an=atan(p.z,p.x); vec3 tg=vec3(-p.z,0.,p.x)/r; float be=sqrt(.5/(r-1.)); float g=sqrt(1.-1./r)*sqrt(1.-be*be)/(1.+be*dot(tg,v));
 float n=0.; for(int i=0;i<2;i++){ float ph=fract(uT*.02+float(i)*.5); float a=an-om*(ph-.5)*50.*4.; vec2 q=vec2(cos(a),sin(a))*r; float w=1.-abs(ph*2.-1.); n+=w*(texture(uNoise,vec3(q*.045,r*.16+float(i)*.4)).r*.55+texture(uNoise,vec3(q*.12,r*.5+float(i)*.7)).r*.45); }
 float prof=pow(3./r,1.9)*smoothstep(3.,3.5,r)*smoothstep(15.,8.,r); float den=smoothstep(.25,.78,n+.1); float k=uTemp*pow(3.2/r,.55)*g; return vec4(bb(k)*prof*den*pow(g,2.8)*3.4*uDisc,clamp(den*1.5*smoothstep(15.,9.,r)*smoothstep(3.,3.3,r),0.,.94)*min(uDisc*1.6,1.)); }
void main(){ vec3 d=normalize(uM*vO),o=uCam; float r0=length(o); vec3 er=o/r0; float rd=dot(d,er); d=normalize(d-er*rd+er*rd*sqrt(1.-1./max(r0,1.05)));
 float tc=-dot(o,d); vec3 q=o+d*tc; float b=length(q); vec3 bh=q/max(b,1e-5); vec3 col=vec3(0.); float A=1.; bool dead=false; vec3 v=d;
 const float RS=45.;
 if(b>30.||(tc<0.&&r0>RS)){ float al=(1./b)*(1.+tc/r0)*1.0; v=normalize(d-bh*tan(min(al,.6))); }
 else { vec3 p=o; if(r0>RS){ p=o+d*(tc-sqrt(RS*RS-b*b)); v=normalize(d-bh*(1./b)*(tc/r0-sqrt(RS*RS-b*b)/RS)); } vec3 hv=cross(p,v); float h2=dot(hv,hv);
  for(float i=0.;i<uN;i++){ float r=length(p); if(r<1.01){dead=true;break;} if(r>RS&&dot(p,v)>0.)break; float dt=clamp(r*.11*uS,.03,6.); if(r<5.)dt=min(dt,(.06+.085*abs(r-1.5))*uS); if(uThin>0.)dt=min(dt,.12*uS+.9*abs(p.y)+max(0.,r-15.)*.3);
   vec3 a=-1.5*h2*p/pow(r,5.); vec3 vm=v+a*dt*.5; vec3 pn=p+vm*dt; float rn=length(pn); vec3 an=-1.5*h2*pn/pow(rn,5.); v=vm+an*dt*.5;
   if(uDisc>0.&&p.y*pn.y<0.){ vec3 hp=mix(p,pn,p.y/(p.y-pn.y)); vec4 e=disc(hp,normalize(v)); col+=e.rgb*A; A*=1.-e.a; if(A<.02)break; } p=pn; }
  if(!dead&&length(p)<2.2&&dot(p,v)<0.)dead=true; v=normalize(v); float rr=length(p); if(!dead)v=normalize(v-bh*0.+(-normalize(p-v*dot(p,v)+1e-6))*(1.-abs(dot(p,v))/rr)/max(b,2.6)); }
 col/=1.+.22*max(col.r,max(col.g,col.b)); if(!dead&&A>.01) col+=textureLod(uEnv,v*uM,0.).rgb*A; gl_FragColor=vec4(col,uAlpha); }`
/** Real galaxy and quasar positions, in comoving megaparsecs. */
export const cloudVert = `attribute vec4 info; uniform vec3 uCam; uniform float uA,uPr,uLim,uPx,uForm,uQ; varying vec3 vC; varying vec4 vS; varying float vI;
void main(){ vec3 p=position*uA-uCam; float r=length(p); gl_Position=projectionMatrix*viewMatrix*vec4(p/r,1.); gl_Position.z=0.; float m=info.x+5.*log(max(r,1e-5)*1e5)/2.302585; float f=pow(10.,-.4*(m-uLim)); float ap=info.y*.001/r*uPx*2.; float s;
 if(uQ>.5){ s=1.6+.35*pow(f,.16); vC=mix(vec3(.62,.78,1.25),vec3(1.2,.62,.35),clamp((info.y-1.)/3.6,0.,1.)); vS=vec4(0.,1.,1.,1.); vI=min(1.6,.22*pow(f,.4))/(1.+r*.00012); s=min(s,4.); }
 else { s=clamp(ap,1.7+.6*min(1.,f*.05),90.); float e=info.w<1.&&info.w>-9.?1.:0.; vC=mix(vec3(.72,.85,1.12),vec3(1.15,.86,.58),clamp(1.-info.w/6.,0.,1.)*step(info.w,50.)+step(50.,info.w)*.6); float a=fract(sin(dot(position,vec3(12.98,78.2,37.7)))*437.5)*6.283; vS=vec4(cos(a),sin(a),max(.18,info.z),e); vI=min(1.3,.2*pow(f,.36))*(ap>1.7?1.:1.); }
 vI*=uForm; gl_PointSize=s*uPr; if(vI<.006||info.x>90.)gl_Position=vec4(9.,9.,9.,1.); }`
export const cloudFrag = `varying vec3 vC; varying vec4 vS; varying float vI; void main(){ vec2 p=gl_PointCoord*2.-1.; p=vec2(p.x*vS.x+p.y*vS.y,-p.x*vS.y+p.y*vS.x); p.y/=vS.z; float r=length(p); if(r>1.)discard; float k=exp(-r*r*3.2)*.7+exp(-r*r*26.)*.6; gl_FragColor=vec4(vC*k*vI*smoothstep(1.,.7,r),1.); }`
/** Stars inside a galaxy: boxes of points at several scales that follow the camera and repeat, thinned out to match the local density. Invented one by one, right on the whole. */
export const inVert = `attribute vec4 seed; uniform sampler2D uTex; uniform vec3 uCam; uniform mat3 uM; uniform float uK,uPr,uDisc,uBulge,uSph; varying vec3 vC; varying float vI;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){ float s=1.1*pow(.3,seed.w); vec3 b=vec3(s,uSph>.5?s:min(s,.13),s),k=floor(uCam/b-position+.5),w=b*(position+k),r=w-uCam; float l=length(r/b),d=length(r); float id=h(k*7.3+seed.xyz*91.);
 float q=length(w),xz=length(w.xz); vec4 m=textureLod(uTex,w.xz*.5+.5,2.); m.rgb*=m.rgb*4.; float y=dot(m.rgb,vec3(.3,.5,.2)),disc=uDisc*(1.-uSph)*exp(-abs(w.y)/(.013+.02*exp(-xz*xz*7.)))*smoothstep(1.,.8,xz)*(.05+2.2*y),old=(uBulge*(1.-uSph)*.9+uSph*1.3)*exp(-q*(uSph>.5?4.5:11.));
 float n=disc+old,keep=step(id,min(1.,n*1.5)); float g=h(seed.zxy*57.+k),L=.4+5.*pow(g,14.); float yng=disc/(n+1e-4)*smoothstep(.0,.5,m.b-m.r*.75);
 vec3 warm=mix(vec3(1.,.62,.36),vec3(1.,.88,.7),fract(g*17.)),cold=mix(vec3(1.,.95,.9),vec3(.55,.72,1.3),fract(g*23.)); vC=mix(warm,cold,step(fract(g*31.),yng*.8+.12)); vI=keep*uK*L*smoothstep(.5,.34,l)*smoothstep(0.,.03,d/s)*(.45+.55*exp(-d*6.));
 gl_Position=projectionMatrix*viewMatrix*vec4((r*uM)/max(d,1e-9),1.); gl_Position.z=0.; gl_PointSize=(1.5+1.5*sqrt(L)+.5*smoothstep(.25,.05,l))*uPr; if(vI<.01)gl_Position=vec4(9.,9.,9.,1.); }`
export const inFrag = `varying vec3 vC; varying float vI; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; gl_FragColor=vec4(mix(vC,vec3(1.),.4*exp(-r*9.))*vI*(exp(-r*4.5)),1.); }`
export const shellFrag = `precision highp sampler3D; uniform sampler3D uNoise; uniform vec3 uCam; uniform float uK; varying vec3 vO; void main(){ vec3 n=normalize(vO); float f=texture(uNoise,n*.9).r*.5+texture(uNoise,n*2.3+.4).r*.32+texture(uNoise,n*5.1).r*.18; f=clamp((f-.5)*3.4+.5,0.,1.); vec3 c=mix(mix(vec3(.05,.12,.5),vec3(.1,.5,.55),smoothstep(0.,.45,f)),mix(vec3(.9,.7,.2),vec3(.85,.2,.08),smoothstep(.7,1.,f)),smoothstep(.42,.68,f)); vec3 v=normalize(vO-uCam); float e=pow(1.-abs(dot(n,v)),2.5); gl_FragColor=vec4(c*(.035+.5*e)*uK,1.); }`
