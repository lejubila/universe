import * as THREE from 'three'
import type { Body, Engine } from './engine'
import { AU, V3, dot, len, mul, norm, smooth, sub } from '../sim/units'
import { YG } from '../sim/cosmos'
import { CYGX1, HoleState, IMPACT, PlanetState, SGRA_SEED, StarState, TRITON_END, saturnDebris, theiaAt, tritonRing } from '../sim/life'
import { rotation } from '../sim/ephemeris'
import * as G from './genesisShaders'

/** What is happening to a body now. */
export interface Form { star?: StarState; planet?: PlanetState; hole?: HoleState }
const RE = 6371, DISC = 120 * AU, v3 = (a: V3) => new THREE.Vector3(...a), u = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }])) as Record<string, THREE.IUniform>
/** How much of a disc shows. It is drawn flat: from within its plane, where planets are born, it would cut the view in two and flash at every step across it, so it fades as the view goes in. */
const seen = (rel: V3, n: V3, R: number) => { const d = len(rel); return 1 - (1 - smooth(1, 1.4, d / R)) * (1 - smooth(.03, .2, Math.abs(dot(rel, n)) / d)) }
/** Clouds, discs, jets and debris around the body in view while it forms or dies. One set of objects, reused: nothing is drawn, or costs anything, in quiet times. */
export class Genesis {
  private gas: THREE.Mesh; private disc: THREE.Mesh; private belt: THREE.Mesh; private jets: THREE.Mesh; private rocks: THREE.Points; private theia: THREE.Mesh; private flash: THREE.Mesh; private T = 0; private all: THREE.Object3D[]
  /** The gas is soft, and the heaviest thing here: it is drawn on a small picture of its own, then laid over the view. */
  private small = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); private gasS = new THREE.Scene(); private haze: THREE.Mesh
  constructor(private e: Engine) {
    const pre = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const, plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    this.gas = new THREE.Mesh(new THREE.SphereGeometry(1.03, 48, 24), new THREE.ShaderMaterial({ ...pre, side: THREE.BackSide, depthTest: false, vertexShader: G.gasVert, fragmentShader: G.gasFrag, uniforms: u({ uNoise: null, uCam: v3([0, 0, 3]), uSun: v3([1, 0, 0]), uUp: v3([0, 1, 0]), uTint: new THREE.Color(1, 1, 1), uK: 1, uT: 0, uBody: 0, uLump: 0, uB: new THREE.Matrix3(), uSeed: .3, uType: 0, uN: 28 }) })); this.gas.frustumCulled = false; this.gasS.add(this.gas)
    this.haze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...pre, depthTest: false, vertexShader: G.hazeVert, fragmentShader: G.hazeFrag, uniforms: { tGas: { value: this.small.texture }, uPx: { value: new THREE.Vector2() } } })); this.haze.renderOrder = 6
    const flat = (belt: number) => new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...pre, side: THREE.DoubleSide, vertexShader: G.discVert, fragmentShader: G.discFrag, uniforms: u({ uIn: .001, uT: 0, uK: 1, uGap: 0, uHole: 0, uBelt: belt, uHot: 0, uBody: 1, uTint: new THREE.Color(1, 1, 1), uNorth: v3([0, 1, 0]), uSun: v3([1, 0, 0]) }) })); this.disc = flat(0); this.disc.renderOrder = 3; this.belt = flat(1); this.belt.renderOrder = 3
    this.jets = new THREE.Mesh(new THREE.ConeGeometry(.13, 1, 40, 12, true).translate(0, -.5, 0), new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, vertexShader: G.jetVert, fragmentShader: G.jetFrag, uniforms: u({ uT: 0, uK: 1 }) })); this.jets.renderOrder = 4; const down = new THREE.Mesh(this.jets.geometry, this.jets.material); down.rotation.x = Math.PI; down.renderOrder = 4; down.frustumCulled = false; this.jets.add(down)
    const N = 900, s = new Float32Array(N * 4).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 4))
    this.rocks = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: G.rockVert, fragmentShader: G.rockFrag, uniforms: u({ uT: 0, uK: 1, uPx: 900, uMode: 0, uOut: 7, uSun: v3([1, 0, 0]), uTint: new THREE.Color(.5, .42, .34) }) })); this.rocks.renderOrder = 4
    const mars = e.bodies.get('mars')!.mat; this.theia = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mars.clone())
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...add, depthTest: false, vertexShader: FLASH_VERT, fragmentShader: G.flashFrag, uniforms: u({ uTint: new THREE.Color(1, .8, .5), uK: 1, uSize: 1 }) })); this.flash.renderOrder = 7
    this.all = [this.haze, this.disc, this.belt, this.jets, this.rocks, this.theia, this.flash]; for (const m of this.all) { m.frustumCulled = false; m.visible = false; e.scene.add(m) }
  }
  private set(m: THREE.Object3D, o: Record<string, number | THREE.Vector3 | THREE.Color | THREE.Matrix3>) { const U = ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms; for (const k in o) U[k].value = o[k] }
  private face(m: THREE.Object3D, n: V3) { m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v3(n)) }
  /** Drawn at unit size: in kilometres such distances exceed what graphics cards interpolate precisely. */
  private cloud(rel: V3, R: number, type: number, o: Record<string, number | THREE.Vector3 | THREE.Color | THREE.Matrix3>) {
    const noise = this.e.deep.noise; if (!noise) return; const U = (this.gas.material as THREE.ShaderMaterial).uniforms; U.uNoise.value = noise; this.haze.visible = true; this.gas.position.set(rel[0] / R, rel[1] / R, rel[2] / R); U.uCam.value.set(-rel[0] / R, -rel[1] / R, -rel[2] / R); this.set(this.gas, { uType: type, uT: this.T, uBody: 0, uN: this.e.lite ? (type === 3 ? 7 : type ? 18 : 14) : type === 3 ? 14 : 34, ...o }) }
  /** Draws the small picture of the gas, just before the view. */
  prepass() {
    if (!this.haze.visible) return; const e = this.e, r = e.renderer, { width: W, height: H } = r.domElement, k = Math.min(.5, Math.sqrt((e.soft ? 2.2e5 : 6e5) / (W * H))), w = Math.ceil(W * k), h = Math.ceil(H * k), t = this.small; if (t.width !== w || t.height !== h) { t.setSize(w, h); ((this.haze.material as THREE.ShaderMaterial).uniforms.uPx.value as THREE.Vector2).set(.5 / w, .5 / h) }
    const was = r.getRenderTarget(), a = r.getClearAlpha(); r.setRenderTarget(t); r.setClearAlpha(0); r.clear(); r.render(this.gasS, e.cam); r.setClearAlpha(a); r.setRenderTarget(was)
  }
  /** Runs after the bodies are placed, before drawing. */
  update(dt: number) {
    const e = this.e, g = e.day / YG; this.T += dt; for (const m of this.all) m.visible = false
    const f = e.bodies.get(e.focus)!; if (!f || e.ship) return
    if (f.def.deep) { this.nebula(f); return }
    const h = e.bodies.get(e.starOf(e.focus))!, s = h.form?.star, n = this.plane(h)
    if (s && !h.gone) {
      const R = h.def.R, tint = h.mat.uniforms.uTint.value as THREE.Color
      if (s.disc > .003) { const M = Math.max(1, h.def.R / 4e6), k = s.disc * (h === f ? 1 : .55) * seen(h.rel, n, DISC * Math.min(M, 3)); this.disc.visible = k > .003; this.disc.position.set(...h.rel); this.disc.scale.setScalar(DISC * Math.min(M, 3)); this.face(this.disc, n); this.set(this.disc, { uT: this.T, uK: k, uGap: s.gap, uHole: s.hole, uIn: Math.max(2.6 * R / DISC, 3e-4), uNorth: v3(n), uTint: new THREE.Color(1, 1, 1).lerp(tint, .35) }) }
      if (s.jet > .003) { this.jets.visible = true; this.jets.position.set(...h.rel); this.jets.scale.setScalar(700 * AU); this.face(this.jets, n); this.set(this.jets, { uT: this.T, uK: s.jet }) }
      if (s.cloud > .004 && h === f) this.cloud(h.rel, s.cloudR, 0, { uK: s.cloud, uUp: v3(n), uTint: new THREE.Color(1.3, .55, .22).multiplyScalar(s.stage === 'cloud' ? .35 + .65 * Math.min(1, R / 5e5) : 1), uBody: 0 })
      const deepIn = s.stage === 'hole' ? smooth(Math.log(1e4), Math.log(1e10), Math.log(h.dist / h.def.R)) : 1 // on the way down to a black hole the nebula around it thins out bit by bit
      if (s.shell * deepIn > .003 && h === f) this.cloud(h.rel, s.shellR, s.sn ? 2 : 1, { uK: s.shell * deepIn * (s.sn ? 1 : 1.2), uUp: v3(n), uSeed: h.def.R % 1 * .5 + .2 })
      if (s.stage === 'blast' && h === f) this.burst(h.rel, Math.max(h.def.R * 7, len(h.rel) * .5), .35, new THREE.Color(.8, .88, 1))
      else if (s.stage === 'neutron' && h === f) this.burst(h.rel, len(h.rel) * .05, .5, new THREE.Color(.65, .8, 1))
    }
    if (f === h) return
    const p = f.form?.planet, sun = norm(sub(h.pos, f.pos)), b = f.def, R0 = f.R0 ?? b.R, px = e.focal() * e.starU.uPr.value, icy = b.kind === 'moon' && b.id !== 'moon' && b.id !== 'io' || b.kind === 'dwarf', tint = icy ? new THREE.Color(.62, .64, .68) : new THREE.Color(.5, .41, .33)
    const swarm = (rel: V3, R: number, k: number, mode: number, out: number, n: V3, c = tint) => { this.rocks.visible = k > .01; this.rocks.position.set(...rel); this.rocks.scale.setScalar(R); this.face(this.rocks, n); const q = this.rocks.quaternion.clone().invert(); this.set(this.rocks, { uT: this.T, uK: k, uMode: mode, uOut: out, uPx: px, uSun: v3(sun).applyQuaternion(q), uTint: c }) }
    const belt = (o: Body, a: number, z: number, k: number, hot: number, c: THREE.Color, n = this.axis(o)) => { const R = (o.R0 ?? o.def.R) * z; k *= seen(o.rel, n, R); if (k < .004) return; this.belt.visible = true; this.belt.position.set(...o.rel); this.belt.scale.setScalar(R); this.face(this.belt, n); this.set(this.belt, { uT: this.T, uK: k, uIn: a / z, uHot: hot, uTint: c, uNorth: v3(n) }) }
    if (p && !f.gone) {
      if (p.swarm > .01 || p.dust > .01) { const ax = this.axis(f); swarm(f.rel, Math.max(b.R, R0 * .24), Math.max(p.swarm, p.dust * .8), 0, 7, ax); if (p.dust > .01) this.cloud(f.rel, R0 * 8, 3, { uK: p.dust * .8, uUp: v3(ax), uSun: v3(sun), uBody: b.R / (R0 * 8), uLump: f.mat.uniforms.uLump.value, uB: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(), f.q, f.group.scale.clone().divideScalar(R0 * 8)).invert()), uTint: icy ? new THREE.Color(.5, .52, .58) : new THREE.Color(.62, .45, .3) }) }
      belt(f, 1.35, 6.5, p.disc, .25, new THREE.Color(.75, .55, .38))
    }
    const gulp = (g - (f.eaten ?? Infinity)) / 8e-5; if (gulp > -.15 && gulp < 1) this.burst(f.rel, len(f.rel) * (gulp < 0 ? .6 : 1.2), (gulp < 0 ? 1 + gulp / .15 : (1 - gulp) ** 2) * 1.2, new THREE.Color(1, .75, .45))
    const fam = b.parent && b.parent !== h.def.id ? e.bodies.get(b.parent)! : f
    if (fam.def.id === 'saturn') { const k = saturnDebris(g); belt(fam, 1.2, 3.4, k, 0, new THREE.Color(.8, .78, .74)); if (k > .01 && f === fam) swarm(f.rel, R0, k * .7, 0, 3.2, this.axis(f), new THREE.Color(.75, .74, .72)) }
    if (fam.def.id === 'neptune') { belt(fam, 1.25, 2.6, tritonRing(g) * .95, 0, new THREE.Color(.8, .77, .78)); const d = (g - TRITON_END) / .02; if (d > 0 && d < 1 && f === fam) swarm(f.rel, R0, .8 * (1 - d), 0, 2.6, this.axis(f), new THREE.Color(.8, .77, .78)) }
    if (fam.def.id === 'pluto' && g > -4.5003 && g < -4.4999) { const c = e.bodies.get('charon')!.form?.planet; if (c && !c.gone) belt(fam, 1.3, 17, c.swarm * .8, .1, new THREE.Color(.6, .58, .56)) }
    if (fam.def.id === 'earth' && Math.abs(g - IMPACT) < 2e-5) {
      const t = theiaAt(g), up: V3 = [0, 1, 0], R = fam.R0 ?? RE, az = Math.atan2(sun[2], sun[0]) + 2.75, dir = norm([Math.cos(az), .1, Math.sin(az)])
      if (t.r) { this.theia.visible = true; const at: V3 = [fam.rel[0] + dir[0] * t.r * R, fam.rel[1] + dir[1] * t.r * R, fam.rel[2] + dir[2] * t.r * R]; this.theia.position.set(...at); this.theia.scale.setScalar(R * .53); this.set(this.theia, { uSun: v3(sun), uCenter: v3(at), uNorth: v3(up), uSunO: v3(sun) }); const U = (this.theia.material as THREE.ShaderMaterial).uniforms; U.uBirth.value.set(.35, 0, 0, .75); U.uHasMap.value = 0; for (const o of U.uOcc.value as THREE.Vector4[]) o.w = 0 }
      if (t.flash > .01) this.burst([fam.rel[0] + dir[0] * R, fam.rel[1] + dir[1] * R, fam.rel[2] + dir[2] * R], R * 15, t.flash * 1.3, new THREE.Color(1, .72, .42))
      if (t.blast > .01) swarm(fam.rel, R, t.blast, 1, 7, up); belt(fam, 1.1, 5.6, t.disc, .9 * (1 - Math.min(1, (g - IMPACT) * 365.25e9 / 20000)) + .05, new THREE.Color(.55, .45, .37), up)
    }
  }
  /** A film starts: gas begins to swirl from rest. */
  restart() { this.T = 0 }
  /** Whether a forming disc, cloud or swarm is on screen: those move every frame. */
  get live() { return this.all.some(m => m.visible) }
  private burst(rel: V3, size: number, k: number, c: THREE.Color) { this.flash.visible = true; const d = len(rel) || 1; this.flash.position.set(rel[0] / d, rel[1] / d, rel[2] / d); this.set(this.flash, { uSize: size / d, uK: k, uTint: c }) }
  private nebula(f: Body) {
    const y = 2000 + this.e.day / 365.25, d = len(f.rel); if (f.def.id === 'crab') { const t = y - 1054.5; if (t < 0) { if (t > -300) this.burst(f.rel, d * .12, .9, new THREE.Color(.7, .8, 1)) } else if (t < 60) this.burst(f.rel, d * (.12 + 1.5 * Math.exp(-t * 1.6)), 1.3 * Math.exp(-t / 9), new THREE.Color(.85, .9, 1)) }
    if (f.def.id === 'milkyway') { const t = this.e.day / YG + 13.787, k = smooth(.12, .4, t) * (1 - smooth(3, 6, t)); if (k > .01) { const R = f.R0!, n = f.def.deep!.gal!.n ?? [0, 1, 0] as V3; this.cloud(f.rel, R * 1.25, 0, { uK: .35 * (1 - smooth(.8, 3.5, t)), uUp: v3(n), uTint: new THREE.Color(.25, .32, .6), uSeed: .7 }); this.rocks.visible = true; const d0 = len(f.rel); this.rocks.position.set(f.rel[0] / d0, f.rel[1] / d0, f.rel[2] / d0); this.rocks.scale.setScalar(R * .45 / d0); this.face(this.rocks, n); this.set(this.rocks, { uT: this.T * 2.2, uK: .035 * k, uMode: 2, uOut: 3.4, uPx: this.e.focal() * this.e.starU.uPr.value, uTint: new THREE.Color(.55, .68, 1) }) } }
    const hs = f.form?.hole
    if (f.def.id === 'cygx1' && hs) { const n: V3 = [0, Math.cos(1.2), Math.sin(1.2)], yr = (this.e.day / YG - CYGX1) * 1e9 // the progenitor, wrapped in its own wind, then the faint glow of the collapse
      if (hs.star > 0 && yr > -3000) { this.burst(f.rel, 3.5e7 * (1 - .35 * smooth(-.6, 0, yr)), 1.25 * (1 - smooth(-.3, 0, yr)), new THREE.Color(.62, .76, 1)); this.cloud(f.rel, 4.5e7, 1, { uK: .3 * (1 - smooth(-.5, 0, yr)), uUp: v3(n), uSeed: .55 }) }
      if (hs.flash > .01) this.burst(f.rel, 1.5e7, hs.flash, new THREE.Color(1, .55, .35)) }
    if (f.def.id === 'sgra') { const t = this.e.day / YG - SGRA_SEED; if (t < 0 && t > -.05) { const R = f.R0! * .023; this.burst(f.rel, Math.min(R * 220 * (3 - 2 * smooth(-.05, 0, t)), d * 1.3), .7 * smooth(-.05, -.03, t) * (1 - smooth(-.013, 0, t)), new THREE.Color(.75, .82, 1)) } } // gas falling together into the seed
    if (f.def.id === 'ring' && y < -2500 && y > -6000) this.burst(f.rel, d * .12, y < -5000 ? .8 : .8 * (1 - (y + 5000) / 2500), y < -5000 ? new THREE.Color(1, .5, .25) : new THREE.Color(.7, .85, 1))
  }
  /** Plane of the disc: the one of the planets that will form in it. */
  private plane(h: Body): V3 { for (const b of this.e.bodies.values()) if (b.def.parent === h.def.id && b.orb) return b.orb.n[1] < 0 ? mul(b.orb.n, -1) : b.orb.n; return h.def.id === 'sun' || h.def.id === 'proxima' ? [0, 1, 0] : norm([.35, 1, -.25]) }
  private axis(b: Body): V3 { if (b.orb) return b.orb.n; const n = rotation(b.def.id, 0).north; return dot(n, [0, 1, 0]) < 0 ? mul(n, -1) : n }
}
const FLASH_VERT = `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uSize; varying vec2 vQ; void main(){ vQ=position.xy*2.; vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uSize; gl_Position=projectionMatrix*c;
 #include <logdepthbuf_vertex>
}`
