import * as THREE from 'three'
import { AU, V3, clamp, cross, len, norm, smooth } from '../sim/units'
import { NOISE } from './shaders'
/** Coma and tails of a comet. Directions follow physics: the ion tail points away from the Sun, the dust one bends back along the orbit (grains pushed by sunlight, at a few percent to two thirds of the Sun's pull). Brightness and lengths are illustrative. */
const PV = `#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uC,uS,uT; uniform float uL,uW,uG,uO,uM;
`, PF = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uA,uD,uL,uClock;
` + NOISE
const END = `
 #include <logdepthbuf_vertex>
}`
const comaVert = PV + `varying vec2 vQ; void main(){ vQ=position.xy; vec4 c=viewMatrix*vec4(uC,1.); c.xy+=position.xy*uL; gl_Position=projectionMatrix*c;` + END
/** Light falls off as one over the distance from the nucleus, as in a gas flowing out steadily; measured against the viewing distance, so the head looks alike from near and far. */
const comaFrag = PF + `varying vec2 vQ; void main(){
 #include <logdepthbuf_fragment>
 float q=length(vQ); if(q>1.)discard; float x=q*uL/uD,k=min(1.4,.011/max(x,1e-4))*pow(1.-q,2.); vec3 c=mix(vec3(1.,.95,.86),vec3(.5,.95,.8),smoothstep(.02,.5,q)); gl_FragColor=vec4(c*k*uA,1.); }`
const ionVert = PV + `varying vec2 vQ; varying float vE; void main(){ vQ=position.xy; float x=position.x; vec3 p=uC+uS*uL*x,d=cross(uS,normalize(p)); float s=length(d); vE=smoothstep(.03,.35,s); p+=d/max(s,1e-4)*position.y*uW*pow(x,.6); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);` + END
const ionFrag = PF + `varying vec2 vQ; varying float vE; void main(){
 #include <logdepthbuf_fragment>
 float x=vQ.x,y=vQ.y,s=fbm(vec3(y*5.+sin(x*7.+uClock*.02)*.25,x*1.6-uClock*.004,2.)),r=vn(vec3(y*22.,x*2.2,7.)); float k=exp(-y*y*3.4)*(1.-smoothstep(.75,1.,abs(y)))*pow(1.-x,1.7)*(.35+1.1*s*s+.35*r)*smoothstep(0.,.003,x)*.07/(.05+x); gl_FragColor=vec4(vec3(.36,.62,1.)*k*uA*vE,1.); }`
/** x: age of the grains, y: how strongly light pushes them. In the frame that turns with the comet they drift away from the Sun and lag behind. */
const dustVert = PV + `varying vec2 vQ; varying float vE; void main(){ vQ=position.xy; float t=position.x*uM,b=.04+.62*position.y; vec3 o=uS*(.5*b*uG*t*t)-uT*(uO*b*uG*t*t*t/3.),p=uC+o; vE=min(3.2,1./max(.1,abs(dot(normalize(cross(uS,uT)),normalize(p))))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);` + END
const dustFrag = PF + `varying vec2 vQ; varying float vE; void main(){
 #include <logdepthbuf_fragment>
 float t=vQ.x,b=vQ.y,s=.72+.4*vn(vec3(t*26.,b*1.5,4.))+.2*vn(vec3(t*70.,b*2.,9.)); float k=pow(1.-t,1.8)*(1.-smoothstep(.35,1.,b))*smoothstep(0.,.14,b)*s*(.05/(.05+t)+.03/(.0004+t*t)*.004); gl_FragColor=vec4(vec3(1.,.87,.66)*k*uA*vE,1.); }`
const strip = (nx: number, y0: number, ny: number) => { const p: number[] = [], i: number[] = []; for (let a = 0; a <= nx; a++) for (let b = 0; b <= ny; b++) p.push((a / nx) ** 1.6, y0 + (1 - y0) * b / ny, 0); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const k = a * (ny + 1) + b; i.push(k, k + ny + 1, k + 1, k + 1, k + ny + 1, k + ny + 2) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); return g }
/** How awake a comet is at r km from the Sun: ice starts to turn into gas at a few times the Earth's distance. */
export const activity = (r: number) => smooth(5.2, 1, r / AU) ** 2
export class Comet {
  group = new THREE.Group(); private u: Record<string, THREE.IUniform> = { uC: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector3() }, uT: { value: new THREE.Vector3() }, uG: { value: 0 }, uO: { value: 0 }, uM: { value: 0 }, uD: { value: 1 }, uClock: { value: 0 } }; private parts: Record<string, THREE.IUniform>[]
  /** size: 1 for Halley, less for weaker comets. */
  constructor(private size: number) {
    this.parts = ([[new THREE.PlaneGeometry(2, 2), comaVert, comaFrag], [strip(40, -1, 8), ionVert, ionFrag], [strip(56, 0, 24), dustVert, dustFrag]] as const).map(([g, v, f], i) => { const u = { ...this.u, uL: { value: 1 }, uW: { value: 1 }, uA: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 4 - i; this.group.add(m); return u }); this.group.visible = false
  }
  /** rel: from the camera; sun: from the Sun; vel: direction of motion; f: pixels per radian. */
  update(rel: V3, sun: V3, vel: V3, clock: number, f: number) {
    const r = len(sun), a = activity(r), D = len(rel), S = this.size, L = .32 * AU * S ** .8 * a, big = L / D * f; this.group.visible = a > .002 && big > 3; if (!this.group.visible) return
    const lift = 1 + 6 * (1 - smooth(60, 400, big)) /* small on screen a real tail would be lost */, s = norm(sun), n = norm(cross(s, vel)), t = cross(n, s), g = 1.327e11 / (r * r), w = Math.sqrt(1.327e11 / r) / r, u = this.u; u.uC.value.set(...rel); u.uS.value.set(...s); u.uT.value.set(...t); u.uG.value = g; u.uO.value = w; u.uM.value = Math.min(4.6e6 * S ** .35, .85 / w) * a ** .3; u.uD.value = D; u.uClock.value = clock
    const far = smooth(2e3, 8e5, D), small = smooth(3, 30, big), [c, i, d] = this.parts; c.uL.value = 1.3e5 * S ** .6 * (.3 + .7 * a); c.uA.value = a ** .5 * (.22 + .78 * far) * small; i.uL.value = L; i.uW.value = Math.max(L * .038, D / f * 4); /* never thinner than the eye can follow */ i.uA.value = lift * a * (.008 + .5 * far) * small * clamp(S * 1.6, .35, 1); d.uA.value = lift * a * (.004 + 3.2 * far) * small
  }
}
