import * as THREE from 'three'
import { AU, V3, clamp, smooth } from '../sim/units'
import { BeltId, GROUPS, Rocks, axes, beltOf, meanOf, rockPath, rockPos, sizeOf, turn, unpack } from '../sim/belts'
import { OrbitLine } from './orbitLine'
import type { Engine } from './engine'
/** Colours tell the groups apart, they are not those of the rocks. Same order as the groups in sim/belts.ts. */
export const HUES = ['#e8bd84', '#5fcf9d', '#77a6ff', '#ff9d6b', '#c3bdd6', '#e27fb8', '#f4ec8a']
const vert = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 P,Q; attribute vec4 K; attribute float G; uniform vec3 uSun; uniform float uT,uPr,uPick,uA[7]; uniform vec3 uHue[7]; varying vec4 vC;
void main(){ float e=K.x,M=K.y+K.z*uT; M-=6.28318530718*floor(M/6.28318530718+.5); float E=M+e*sin(M)*(1.+e*cos(M)); if(e>.6)E=M<0.?min(E,M-.5*e):max(E,M+.5*e);
 for(int j=0;j<7;j++)E-=clamp((E-e*sin(E)-M)/(1.-e*cos(E)),-.7,.7);
 int g=int(G+.5); float a=uA[g]; bool on=abs(float(gl_VertexID)-uPick)<.5; if(on)a=1.; if(a<.004){ gl_Position=vec4(9.,9.,9.,1.); return; }
 vec3 p=(P*(cos(E)-e)+Q*sin(E)+uSun)*${AU.toFixed(1)}; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vC=vec4(uHue[g],a*(.55+.45*K.w)); gl_PointSize=uPr*(1.7+2.2*K.w*K.w); if(on){ vC=vec4(1.); gl_PointSize=uPr*9.; }
 #include <logdepthbuf_vertex>
}`
const frag = `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 vC; void main(){
 #include <logdepthbuf_fragment>
 float r=length(gl_PointCoord*2.-1.),k=1.-smoothstep(.55,1.,r); if(k<=0.)discard; gl_FragColor=vec4(vC.rgb,vC.a*k); }`
export interface RockView { k: number; name: string; group: number; km: number; to: number; known: boolean; a: number; e: number; i: number; days: number; r: number; earth: number }
export interface BeltView { id: BeltId; rock: RockView | null }
/** Both belts as dots on their real orbits, solved by the graphics card. Seen only from afar: from nearby space there is nothing to see. */
export class Belts {
  rocks: Rocks | null = null; names: string[] | null = null; id: BeltId | null = null; picked = -1; shown = true; private pts?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private line?: OrbitLine; private base = 1e99; private wait?: Promise<Rocks>; private words?: Promise<string[]>
  constructor(private e: Engine) {}
  load() { return this.wait ??= fetch(import.meta.env.BASE_URL + 'belts.bin').then(r => { if (!r.ok) throw new Error('belts ' + r.status); return r.arrayBuffer() }).then(b => { this.build(unpack(b)); return this.rocks! }).catch(x => { this.wait = undefined; throw x }) }
  loadNames() { return this.words ??= fetch(import.meta.env.BASE_URL + 'belts.txt').then(r => { if (!r.ok) throw new Error('belts ' + r.status); return r.text() }).then(s => this.names = s.split('\n')).catch(x => { this.words = undefined; throw x }) }
  private build(r: Rocks) {
    const P = new Float32Array(r.n * 3), Q = new Float32Array(r.n * 3), K = new Float32Array(r.n * 4), G = Float32Array.from(r.g), g = new THREE.BufferGeometry()
    for (let k = 0; k < r.n; k++) { const [p, q] = axes(r, k); P.set(p, k * 3); Q.set(q, k * 3); K[k * 4] = r.e[k]; K[k * 4 + 2] = 2 * Math.PI / turn(r.a[k]); K[k * 4 + 3] = beltOf(r.g[k]) === 'main' ? smooth(13.5, 6, r.H[k]) : smooth(9.5, 3, r.H[k]) }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const [n, v, s] of [['P', P, 3], ['Q', Q, 3], ['K', K, 4], ['G', G, 1]] as const) g.setAttribute(n, new THREE.BufferAttribute(v, s))
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uSun: { value: new THREE.Vector3() }, uT: { value: 0 }, uPr: this.e.starU.uPr, uPick: { value: -1 }, uA: { value: new Array(7).fill(0) }, uHue: { value: HUES.map(h => new THREE.Color(h)) } }, transparent: true, depthWrite: false })); this.pts.frustumCulled = false; this.pts.renderOrder = 4; this.pts.visible = false; this.e.scene.add(this.pts); this.rocks = r; this.e.wake()
  }
  /** Strength of a belt for a camera at D from the Sun and z from what it looks at (both AU). */
  private alpha(id: BeltId, D: number, z: number) { const k = id === this.id ? 1 : this.id ? .3 : .62; return k * (id === 'main' ? smooth(.5, 2.2, z) * (1 - smooth(45, 130, D)) : smooth(12, 34, z) * (1 - smooth(900, 2600, D))) }
  /** sun: from the camera, km; dist: camera from its target, km; t: days; ok: nothing else forbids them. */
  update(sun: V3, dist: number, t: number, ok: boolean) {
    const m = this.pts, r = this.rocks; if (!m || !r) { if (this.shown && ok && dist > .3 * AU && dist < 3000 * AU && !this.wait) this.load().catch(x => console.warn('belts', x)); return }
    const D = Math.hypot(...sun) / AU, z = dist / AU, on = ok && (this.shown || !!this.id), u = m.material.uniforms, A = u.uA.value as number[]; for (const id of ['main', 'kuiper'] as BeltId[]) { const a = on ? this.alpha(id, D, z) : 0; for (const g of GROUPS[id]) A[g] = a }
    const pick = ok && this.id ? this.picked : -1; m.visible = A.some(a => a > .004) || pick >= 0; if (this.line) this.line.visible = pick >= 0; if (!m.visible) return
    if (Math.abs(t - this.base) > 2000) { this.base = t; const k = m.geometry.getAttribute('K') as THREE.BufferAttribute, v = k.array as Float32Array; for (let j = 0; j < r.n; j++) v[j * 4 + 1] = meanOf(r, j, t); k.needsUpdate = true } // short spans keep the card's arithmetic exact
    u.uT.value = t - this.base; u.uSun.value.set(sun[0] / AU, sun[1] / AU, sun[2] / AU); u.uPick.value = pick; if (this.line && pick >= 0) { this.line.position.set(...sun); this.line.material.uniforms.uA.value = .8 }
  }
  select(k: number) {
    this.picked = k; const r = this.rocks; if (k < 0 || !r) return; if (!this.line) { this.line = new OrbitLine(new THREE.Color(1, .9, .7), this.e.lineRes, this.e.lineW); this.e.scene.add(this.line) }
    this.line.path(rockPath(r, k, 720).map(x => x * AU)); this.id = beltOf(r.g[k]); this.loadNames().then(() => this.e.emit(), () => {}); this.e.wake()
  }
  /** The dot under a tap, if any. at: pixels of a position from the camera. */
  near(sun: V3, t: number, max: number, at: (p: V3) => [number, number, boolean], x: number, y: number) {
    const r = this.rocks, A = this.pts?.material.uniforms.uA.value as number[] | undefined; if (!r || !A || !this.pts!.visible) return -1; let best = -1, bd = max
    for (let k = 0; k < r.n; k++) { if (A[r.g[k]] < .12) continue; const p = rockPos(r, k, t), [a, b, f] = at([p[0] * AU + sun[0], p[1] * AU + sun[1], p[2] * AU + sun[2]]); if (!f) continue; const d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = k } }
    return best
  }
  /** Distance from which a rock, wherever it is on its path, is seen with the Sun. */
  room(k: number, t: number) { const r = this.rocks!, d = Math.hypot(...rockPos(r, k, t)); return clamp(d * 3.1, 7.5, 900) * AU }
  view(t: number, earth: V3): BeltView | null {
    if (!this.id) return null; const r = this.rocks, k = this.picked; if (!r || k < 0) return { id: this.id, rock: null }
    const p = rockPos(r, k, t), s = sizeOf(r, k); return { id: this.id, rock: { k, name: this.names?.[k] ?? '', group: r.g[k], km: s.km, to: s.to, known: s.known, a: r.a[k], e: r.e[k], i: r.i[k] * 180 / Math.PI, days: turn(r.a[k]), r: Math.hypot(...p), earth: Math.hypot(p[0] - earth[0] / AU, p[1] - earth[1] / AU, p[2] - earth[2] / AU) } }
  }
}
