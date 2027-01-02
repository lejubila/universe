import * as THREE from 'three'
import { ROW, measure } from '../data/sizes'
import { LY } from '../sim/units'
import { NOISE } from './shaders'
import { loadShape } from './shapes'
/** The bodies side by side, their feet at the same height, from an asteroid to the largest black hole, all to the same scale. Seen without perspective: what is twice as large is drawn twice as wide, wherever it stands. One unit of this scene is one point of the screen. Round bodies are flat squares on which the shader works out the sphere: the edge stays perfect even when only a sliver of a giant is in view. */
const n = ROW.length, half = ROW.map(x => x.wide ?? x.r), high = ROW.map(x => x.r * (x.flat ?? 1)), X = [0]; for (let i = 1; i < n; i++) X[i] = X[i - 1] + half[i - 1] * 1.22 + half[i]
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** How long each step from one body to the next takes, compared with the others: larger leaps need more time. */
const W = [0]; for (let i = 1; i < n; i++) W[i] = W[i - 1] + .7 + Math.abs(Math.log(Math.max(half[i], high[i]) / Math.max(half[i - 1], high[i - 1])))
const weight = (s: number) => { const i = clamp(Math.floor(s), 0, n - 2); return W[i] + (W[i + 1] - W[i]) * (s - i) }, unweight = (w: number) => { let i = 0; while (i < n - 2 && W[i + 1] < w) i++; return i + (w - W[i]) / (W[i + 1] - W[i]) }
const VERT = `varying vec2 vP; uniform float uPad; void main(){ vP=position.xy*2.*uPad; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*uPad,0.,1.); }`
const FRAG = NOISE + `varying vec2 vP; uniform sampler2D uMap,uClouds,uRing; uniform float uHas,uCloud,uT,uSpin,uPx; uniform vec3 uCol,uRim; uniform vec2 uRingR,uBox;
vec4 at(sampler2D m,vec3 q){ vec2 uv=vec2(.5+atan(q.x,q.z)/6.2831853,.5+asin(clamp(q.y,-1.,1.))/3.1415927),a=dFdx(uv),b=dFdy(uv); a.x-=floor(a.x+.5); b.x-=floor(b.x+.5); return textureGrad(m,uv,a,b); }
void main(){ float r=length(vP),e=uPx,d=smoothstep(1.+e,1.-e,r); vec3 n=vec3(vP,sqrt(max(0.,1.-r*r))); if(r>1.)n=vec3(vP/r,0.); vec4 o=vec4(0.);
#ifdef PLANET
 float c=cos(TILT),s=sin(TILT); vec3 q=vec3(n.x,n.y*c+n.z*s,n.z*c-n.y*s); c=cos(uSpin); s=sin(uSpin); q=vec3(q.x*c-q.z*s,q.y,q.z*c+q.x*s);
 vec3 L=normalize(vec3(-.5,.42,.76)),k=mix(uCol*.7,at(uMap,q).rgb,uHas); if(uCloud>0.)k=mix(k,vec3(.95),at(uClouds,q).g*uCloud);
 float l=max(0.,dot(n,L)); l=smoothstep(0.,.12,l)*l; vec3 v=k*(l*1.55+.03)+uRim*pow(1.-n.z,3.)*(.15+l)*1.1; o=vec4(v*d,d);
 #ifdef RING
 vec2 w=vec2(vP.x,vP.y*FLAT/sin(TILT)); float R=length(w); vec4 t=texture2D(uRing,vec2((R-uRingR.x)/(uRingR.y-uRingR.x),.5)); if(R>uRingR.x&&R<uRingR.y&&(vP.y<0.||r>1.)){ float a=t.a*.95; vec3 z=t.rgb*1.35; /* the shadow of the planet falls behind it, away from the light */ if(dot(w,vec2(-.55,-.83))<0.&&abs(w.y*.55-w.x*.83)<.95)z*=.12; o=vec4(z*a+o.rgb*(1.-a),a+o.a*(1.-a)); }
 #endif
#endif
#ifdef STAR
 float g=fbm(n*mix(16.,4.,uHas)+vec3(0.,uT*.04,uT*.03)),h=clamp(.82+.85*(g-.48),0.,1.2),m=.3+.7*pow(n.z,.55); vec3 v=mix(uCol*uCol,uCol,clamp(h*m,0.,1.))*(.3+.75*h)*m*1.12;
 float f=exp(-(max(r,1.)-1.)*6.5)*.3*smoothstep(PAD,1.05,r); o=vec4(v*d+uCol*f*(1.-d),d);
#endif
#ifdef HOLE
 float a=atan(vP.y,vP.x),f=exp(-(max(r,1.)-1.)*7.)*(.4+.5*fbm(vec3(cos(a)*2.,sin(a)*2.,r*3.-uT*.1)))*smoothstep(PAD,1.2,r),z=exp(-pow((r-1.04)/max(.02,uPx*1.5),2.)); o=vec4((vec3(1.,.55,.2)*f*(1.+.5*cos(a-2.6))+vec3(1.,.85,.6)*z*.9)*(1.-d),d);
#endif
#ifdef ORBIT
 float f=0.; vec4 A=vec4(.1731,.3187,.6388,1.); for(int i=0;i<4;i++)f+=(i==3?1.:.5)*smoothstep(uPx*1.6,uPx*.4,abs(r-A[i])); o=vec4(vec3(1.,.75,.45)*f*.9+vec3(1.,.9,.7)*2.*smoothstep(uPx*3.5,uPx,r),0.);
#endif
#ifdef PHOTO
 vec2 w=vP/uBox; /* read outside the test: inside it the card cannot tell the size of the picture along its border, and draws a line there */ vec3 t=texture2D(uMap,w*.5+.5).rgb; float m=max(abs(w.x),abs(w.y)); if(m<1.)o=vec4(t*uHas*1.1*(1.-smoothstep(.95,.99,m)),0.);
#endif
 if(o.a<.002&&dot(o.rgb,o.rgb)<1e-7)discard; gl_FragColor=o; }`
const wide = (x: typeof ROW[0], g: 'it' | 'en') => Math.max(x.name[g].length, measure(x, g).length) * 3.6 + 8
interface Thing { o: THREE.Object3D; m?: THREE.ShaderMaterial; maps: string[]; got: boolean }
export class Sizes {
  scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -4000, 4000); /** Which body is in the middle, with its fraction on the way to the next. */ at = 0; private run: { a: number; b: number; t: number; dur: number } | null = null; private things: (Thing | undefined)[] = []; private held = 0; private U = 1; private C: [number, number] = [0, 0]; private view = [1, 1, 0, 0]; private T = 0; private quad = new THREE.PlaneGeometry(1, 1); private sky: THREE.Mesh; /** How much lower than the middle of the free part of the screen they stand, in points: room for the names is left below. */ private low = 0; /** Where the panel with the comment begins, as a share of the height. */ end = 1; private zoomK = 1
  constructor(private tex: (n: string) => Promise<THREE.Texture>, private color: (K: number) => [number, number, number], env: THREE.Texture | null) {
    this.scene.environment = env; this.scene.environmentIntensity = .12; const L = new THREE.DirectionalLight(0xffffff, 3.2); L.position.set(-.5, .42, .76); this.scene.add(L)
    this.sky = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uAt: { value: 0 }, uAsp: { value: 1 }, uK: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy*2.,0.,1.); }', fragmentShader: 'varying vec2 vP; uniform sampler2D uMap; uniform float uAt,uAsp,uK; void main(){ gl_FragColor=vec4(texture2D(uMap,vec2(.3+uAt+vP.x*.22*uAsp,.62+vP.y*.44)).rgb*uK,1.); }', depthTest: false, depthWrite: false })); this.sky.frustumCulled = false; this.sky.renderOrder = -9; this.sky.visible = false; void tex('milkyway').then(t => { const m = this.sky.material as THREE.ShaderMaterial; m.uniforms.uMap.value = t; m.uniforms.uK.value = 1.1; this.sky.visible = true })
    this.scene.add(this.sky)
  }
  get moving() { return !!this.run || Math.abs(this.held) > .001 }
  /** Goes to a body, passing by those in between. */
  go(id: string, sec: number, jump = false) { const b = ROW.findIndex(x => x.id === id); if (b < 0) return; this.zoomK = 1; if (jump) { this.at = b === 0 ? 0 : b - 1; this.held = 0 } const a = this.at + this.held; this.held = 0; this.at = clamp(a, 0, n - 1); this.run = { a: weight(this.at), b: W[b], t: 0, dur: b < this.at ? 2.5 : clamp(sec * .62, 2.5, 9) } }
  /** Slides along the row by hand, in points of the screen. */
  drag(dx: number) { this.held = clamp(this.held - dx / (this.view[0] * .42), -this.at, n - 1 - this.at) }
  zoom(k: number) { this.zoomK = clamp(this.zoomK * Math.exp(k), .35, 3) }
  /** Kilometres to a point for a body to fill its share of the free part of the screen. */
  private fit(i: number) { const [w, h, sx, sy] = this.view, x = i === 0 ? half[0] * 1.25 : half[i]; return Math.max(2 * x / (w * (1 - 2 * Math.abs(sx)) * .48), 2 * high[i] / (h * (1 - 2 * Math.abs(sy)) * .52)) }
  tick(dt: number, on: boolean, touching: boolean, w: number, h: number, sx: number, sy: number) {
    this.view = [w, h, sx, sy]; if (on) { this.T += dt; const r = this.run; if (r) { r.t = Math.min(1, r.t + dt / r.dur); this.at = unweight(r.a + (r.b - r.a) * smooth(r.t)); if (r.t >= 1) { this.at = Math.round(this.at); this.run = null } } if (!touching) { this.held *= Math.exp(-dt * .9); if (Math.abs(this.held) < .001) this.held = 0 } }
    const s = clamp(this.at + this.held, 0, n - 1), i = Math.min(n - 2, Math.floor(s)), u = s - i, a = this.fit(i), b = this.fit(i + 1), l = Math.log(b / a), k = Math.abs(l) < 1e-3 ? u : (Math.exp(l * u) - 1) / (Math.exp(l) - 1), U = this.U = a * Math.exp(l * u) * this.zoomK, cx = X[i] + (X[i + 1] - X[i]) * k, cy = high[i] + (high[i + 1] - high[i]) * k; this.C = [cx, cy]; this.low = clamp(this.end * h - h * (.5 + sy) - cy / U - 50, -.1 * h, h * .09)
    const c = this.cam; c.left = -w * (.5 + sx); c.right = w * (.5 - sx); c.top = h * (.5 + sy); c.bottom = -h * (.5 - sy); c.updateProjectionMatrix(); { const m = (this.sky.material as THREE.ShaderMaterial).uniforms; m.uAt.value = s * .006; m.uAsp.value = w / h }
    for (let j = 0; j < n; j++) { const x = (X[j] - cx) / U, R = half[j] / U, glow = ROW[j].kind === 'star' || ROW[j].kind === 'hole' || ROW[j].box ? 1.7 : 1, see = Math.abs(j - s) < 7 && x - R * glow < c.right && x + R * glow > c.left && R > .4; if (Math.abs(j - s) < 4 || see) this.make(j); else if (Math.abs(j - s) > 6) this.drop(j); const t = this.things[j]; if (!t) continue; t.o.visible = see; if (!see) continue
      const r = ROW[j].r / U, f = ROW[j].flat ?? 1; t.o.position.set(x, (high[j] - cy) / U - this.low, 0); if (t.m) { t.o.scale.set(2 * r, 2 * r * f, 1); t.m.uniforms.uPx.value = .75 / r; t.m.uniforms.uT.value = this.T; t.m.uniforms.uSpin.value = -this.T * .12 - j } else { const k = ROW[j].id === 'eros' ? 8.42 / U : r; t.o.scale.setScalar(k); t.o.rotation.set(ROW[j].id === 'eros' ? -.3 : .2, ROW[j].id === 'eros' ? .25 * Math.sin(this.T * .2) : this.T * .15 + j, 0) } }
  }
  private make(j: number) {
    const x = ROW[j], old = this.things[j]; if (old) { if (!old.got && old.maps.length) this.dress(j, old); return }
    if (x.kind === 'rock') { const o = new THREE.Group(), t: Thing = { o, maps: x.tex ? [x.tex + '_2k'] : [], got: false }; this.things[j] = t; this.scene.add(o); void loadShape(x.id).then(g => { if (g) { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: x.tex ? 0xffffff : new THREE.Color(...x.color!).multiplyScalar(x.id === '67p' ? 1.6 : 1.1), roughness: 1 })); o.add(m); this.dress(j, t) } }); return }
    const c = x.kind === 'star' ? x.tint ?? this.color(x.K!) : x.color ?? [1, 1, 1], q = Math.max(...c), pad = x.box ? Math.max(...x.box) * LY / x.r : x.ring ? x.ring[1] * 1.01 : x.kind === 'star' || x.kind === 'hole' ? 1.7 : 1.02, D: Record<string, string> = { [x.kind.toUpperCase()]: '', PAD: pad.toFixed(3), TILT: x.ring ? '.36' : '.12', FLAT: (x.flat ?? 1).toFixed(3) }; if (x.ring) D.RING = ''
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: D, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uPad: { value: pad }, uMap: { value: null }, uClouds: { value: null }, uRing: { value: null }, uRingR: { value: new THREE.Vector2(...(x.ring ?? [1, 2])) }, uBox: { value: new THREE.Vector2(...(x.box ?? [1, 1]).map(v => v * LY / x.r) as [number, number]) }, uHas: { value: x.kind === 'star' && x.r > 1e7 ? 1 : 0 /* giants have few, huge bubbles */ }, uCloud: { value: 0 }, uT: { value: 0 }, uSpin: { value: 0 }, uPx: { value: .01 }, uCol: { value: new THREE.Vector3(...(x.kind === 'star' ? c.map(v => v / q) : c) as [number, number, number]) }, uRim: { value: new THREE.Vector3(...(x.rim ?? [0, 0, 0])) } } })
    const o = new THREE.Mesh(this.quad, m); o.frustumCulled = false; o.renderOrder = n - j; /* the glow of a giant stays behind the smaller ones */ const t: Thing = { o, m, maps: x.box ? ['../sizes/' + x.id] : x.kind === 'planet' && x.tex ? [x.tex + '_2k', ...x.id === 'earth' ? ['earth_clouds_2k'] : [], ...x.ring ? ['saturn_ring'] : []] : [], got: false }; this.things[j] = t; this.scene.add(o); this.dress(j, t)
  }
  private dress(j: number, t: Thing) {
    if (t.got) return; t.got = true; t.maps.forEach((name, i) => void this.tex(name).then(p => { if (!t.got) return; if (t.m) { const u = t.m.uniforms; if (i === 0) { u.uMap.value = p; u.uHas.value = 1 } else if (name === 'saturn_ring') u.uRing.value = p; else { u.uClouds.value = p; u.uCloud.value = .9 } } else { const m = (t.o.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined; if (m) { m.map = p; m.needsUpdate = true } else t.got = false } }).catch(() => { t.got = false }))
  }
  /** Far behind or far ahead: its map leaves the graphics card, and comes back by itself if needed. */
  private drop(j: number) { const t = this.things[j]; if (!t?.got) return; t.o.visible = false; t.got = false; for (const m of t.maps) void this.tex(m).then(p => p.dispose()).catch(() => {}) }
  /** Names and measures, under their feet. */
  labels(lang: 'it' | 'en') { const [w, h, sx, sy] = this.view, s = this.at + this.held, y = h * (.5 + sy) + this.C[1] / this.U + this.low + 2; return ROW.flatMap((x, i) => { const px = w * (.5 + sx) + (X[i] - this.C[0]) / this.U, R = half[i] / this.U; return R < 5 || px < 0 || px > w ? [] : [{ id: 'size-' + x.id, text: x.name[lang] + '\n' + measure(x, lang), x: clamp(px, wide(x, lang), w - wide(x, lang)), y: Math.min(y, h - 60), cls: 'size', pr: Math.abs(i - s), go: () => { this.run = null; this.held = i - this.at } }] }) }
}
