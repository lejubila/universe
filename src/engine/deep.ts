import { worldName } from '../data/search'
import * as THREE from 'three'
import type { Engine, Body, StarRec } from './engine'
import { bvToK, kToRgb } from './engine'
import type { BodyDef } from '../data/bodies'
import { COMPANIONS, DEEP, Deep, Gal, RS_SUN, discNormal } from '../data/deep'
import { LY, PC, V3, add, clamp, cross, dot, len, mul, norm, smooth, sub } from '../sim/units'
import { nebSize } from '../sim/life'
import { YG, ageOfDay, andromeda, galaxyGrowth, merged, scaleOfDay, zOf } from '../sim/cosmos'
import * as D from './deepShaders'
import { Pass } from 'three/addons/postprocessing/Pass.js'

const MPC = PC * 1e6, KPC = PC * 1e3
type Sys = [host: string, p: V3, teff: number | null, rad: number | null, mass: number | null, vmag: number | null, star: number, planets: [string, number, number, number | null, number | null, number | null, number, string][]]
export const isVol = (d: BodyDef) => d.kind === 'galaxy' || d.kind === 'nebula'
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
interface Vol { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; size: number; y: V3; R: number; fast?: THREE.ShaderMaterial }
/** Worlds of other stars whose colour is known, or so hot that they glow: HD 189733 b was measured deep blue by Hubble in 2013. */
const LOOK: Record<string, V3> = { 'HD 189733 b': [.1, .24, .68], 'KELT-9 b': [1, .58, .3] }

/** Runs before the scene is drawn, only on frames that are really drawn. */
export class NebulaPass extends Pass { constructor(private e: Engine) { super(); this.needsSwap = false } setSize() {} render(_r: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget) { this.e.deep?.prepass(); this.e.genesis?.prepass() } }
const STRIPS = 8
/** A hole left by a star of the catalogue: nothing falls into it. */
const LONE = { disc: 0, T: 4000, tilt: .4 }

export class DeepSky {
  private neb: Vol | null = null; private nebS = new THREE.Scene(); private nebM!: THREE.Mesh; private view!: THREE.Mesh; private low!: THREE.WebGLRenderTarget; private hi!: THREE.WebGLRenderTarget; private seen: { v: Vol; a: number[] } | null = null; strip = 0; private dt = 0; private flying = false; private rest = 0; private times: number[] = []; private top = 1; moveScale = .85; private volMat!: THREE.ShaderMaterial; private volRt = new Map<string, THREE.WebGL3DRenderTarget>()
  private vols = new Map<string, Vol>(); noise!: THREE.Data3DTexture; private bakeScene = new THREE.Scene(); private bakeCam = new THREE.OrthographicCamera(); private bakeMat!: THREE.ShaderMaterial; private rts = new Map<string, THREE.WebGLRenderTarget>()
  private dome!: THREE.Mesh; private bg!: THREE.Mesh; private shell!: THREE.Mesh; private env!: THREE.WebGLCubeRenderTarget; private envV: THREE.WebGLCubeRenderTarget[] = []; private cap: { at: V3; day: number; face: number } | null = null; private ready = false; private still = 0; private lastCam: V3 = [0, 0, 0]; private camE!: THREE.CubeCamera; private camV!: THREE.CubeCamera
  private envKey = ''; private envAge = 0; private envDir: V3 = [0, 0, 0]; private envAt: V3 | null = null; private volAt: V3 | null = null; private volDay = 0
  gal: { n: number; a: Float32Array; info: THREE.BufferAttribute; pts: THREE.Points; names: string[]; hidden: Map<number, number> } | null = null
  qso: { n: number; a: Float32Array; pts: THREE.Points; names: string[]; info: THREE.BufferAttribute; hidden: Map<number, number> } | null = null
  sys: Sys[] = []; sysByStar = new Map<number, number>(); hip: Uint32Array | null = null; holeActive = ''; private cu = { uCam: { value: new THREE.Vector3() }, uA: { value: 1 }, uPr: { value: 1 }, uLim: { value: 8 }, uPx: { value: 900 }, uForm: { value: 1 } }
  constructor(private e: Engine) {
    for (const d of DEEP) e.addBody(d)
    for (const [id, n, hole, a, P, R, K] of COMPANIONS) { const L = R * R * (K / 5772) ** 4, h = e.bodies.get(hole)!, t = h.def.deep!.hole!.tilt, b = e.addBody({ id, kind: 'star', parent: hole, R: R * 695700, tex: 'sun', max: 4, color: kToRgb(K), albedo: 1, kelvin: K, absM: 4.74 - 2.5 * Math.log10(L), temp: K - 273, year: P, dist: a, name: { it: n, en: n }, desc: { it: 'Stella compagna del buco nero, in orbita reciproca con lui.', en: 'Companion star of the black hole; the two orbit each other.' } }); b.orb = { a, P, ph: 1.1, n: [0, Math.cos(t), Math.sin(t)] } }
  }
  private init() {
    const n = 64, oct = [[4, .5], [8, .27], [16, .15], [32, .08]], d = new Float32Array(n ** 3) // tileable fractal noise
    for (const [f, w] of oct) { const g = new Float32Array(f ** 3); for (let i = 0; i < g.length; i++) g[i] = rnd(i + f * 991); const s = f / n, ax = Array.from({ length: n }, (_, i) => { const x = i * s, k = Math.floor(x), t = x - k; return [k % f, (k + 1) % f, t * t * (3 - 2 * t)] }); let o = 0
      for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [x0, x1, u] = ax[x], [y0, y1, v] = ax[y], [z0, z1, q] = ax[z], G = (a: number, b: number, c: number) => g[a + f * (b + f * c)], L = (a: number, b: number, t: number) => a + (b - a) * t; d[o++] += w * L(L(L(G(x0, y0, z0), G(x1, y0, z0), u), L(G(x0, y1, z0), G(x1, y1, z0), u), v), L(L(G(x0, y0, z1), G(x1, y0, z1), u), L(G(x0, y1, z1), G(x1, y1, z1), u), v), q) } }
    let a = 9, b = -9; for (const v of d) { a = Math.min(a, v); b = Math.max(b, v) } const u8 = new Uint8Array(d.length); for (let i = 0; i < d.length; i++) u8[i] = clamp((d[i] - a) / (b - a), 0, 1) * 255
    const t = this.noise = new THREE.Data3DTexture(u8, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true
    const bk = (n: string) => ({ value: 0 }); this.bakeMat = new THREE.ShaderMaterial({ vertexShader: D.bakeVert, fragmentShader: D.bakeFrag, uniforms: { uType: bk(''), uArms: bk(''), uPitch: bk(''), uBar: bk(''), uBlue: bk(''), uSeed: bk('') }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); this.bakeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat))
    const S = this.e.phone ? 512 : 1024, V = this.e.phone ? 512 : 640, mk = (S: number) => new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.env = mk(S); this.envV = [mk(V), mk(V)]; this.camE = new THREE.CubeCamera(1e-4, 1e16, this.env); this.camE.layers.set(1); this.camV = new THREE.CubeCamera(1e-4, 1e16, this.envV[0]); this.camV.layers.set(2)
    for (const c of [this.camE, this.camV]) for (const k of c.children) k.layers = c.layers
    const ball = new THREE.SphereGeometry(1, 48, 24), add3 = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, side: THREE.BackSide } as const
    this.dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ ...add3, vertexShader: D.volVert, fragmentShader: D.holeFrag, uniforms: { uNoise: { value: t }, uEnv: { value: this.env.texture }, uCam: { value: new THREE.Vector3() }, uM: { value: new THREE.Matrix3() }, uT: { value: 0 }, uDisc: { value: 1 }, uTemp: { value: 6000 }, uN: { value: 130 }, uS: { value: 1 }, uAlpha: { value: 1 }, uThin: { value: 0 } } })); this.dome.renderOrder = -5
    this.bg = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: D.volVert, fragmentShader: D.bgFrag, uniforms: { uEnv: { value: this.envV[0].texture }, uOld: { value: this.envV[1].texture }, uMix: { value: 1 }, uTx: { value: 1.5 / V } } })); this.bg.renderOrder = -13
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vO; void main(){ vO=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=0.; }', fragmentShader: D.shellFrag, uniforms: { uNoise: { value: t }, uCam: { value: new THREE.Vector3() }, uK: { value: 0 } } })); this.shell.renderOrder = -19
    this.volMat = new THREE.ShaderMaterial({ vertexShader: D.bakeVert, fragmentShader: D.nebBakeFrag, uniforms: { uNoise: { value: t }, uSeed: { value: 0 }, uZ: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.low = rt(); this.hi = rt(); this.nebM = new THREE.Mesh(); this.nebM.frustumCulled = false; this.nebS.add(this.nebM)
    this.view = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: D.viewVert, fragmentShader: D.viewFrag, uniforms: { uLow: { value: this.low.texture }, uHi: { value: this.hi.texture }, uF: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.view.renderOrder = -11.5
    for (const m of [this.dome, this.bg, this.shell, this.view]) { m.frustumCulled = false; m.visible = false; this.e.scene.add(m) }
  }
  /** Catalogues load after the app is already usable. */
  async load() {
    this.init(); const base = import.meta.env.BASE_URL, get = async (u: string) => { const r = await fetch(base + u); if (!r.ok) throw new Error(u); return r }, e = this.e
    const s2 = await (await get('stars2.bin')).arrayBuffer(), n = s2.byteLength / 16; e.setMotion(new Float32Array(s2, 0, n * 3)); this.hip = new Uint32Array(s2, n * 12, n)
    this.sys = await (await get('systems.json')).json(); this.sys.forEach((s, i) => { if (s[6] >= 0) this.sysByStar.set(s[6], i) })
    const [gb, gn] = await Promise.all([get('galaxies.bin').then(r => r.arrayBuffer()), get('galaxies.txt').then(r => r.text())]), g = new Float32Array(gb); this.gal = { ...this.cloud(g, 7, 0), a: g, names: gn.split('\n'), hidden: new Map() }
    const [qb, qn] = await Promise.all([get('quasars.bin').then(r => r.arrayBuffer()), get('quasars.txt').then(r => r.text())]), q = new Float32Array(qb); this.qso = { ...this.cloud(q, 4, 1), a: q, names: qn.split('\n'), hidden: new Map() }
  }
  private cloud(a: Float32Array, st: number, q: number) {
    const n = a.length / st, p = new Float32Array(n * 3), f = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set(a.subarray(i * st, i * st + 3), i * 3); if (q) f.set([-25.5, a[i * 4 + 3], 1, 0], i * 4); else f.set(a.subarray(i * 7 + 3, i * 7 + 7), i * 4) }
    const g = new THREE.BufferGeometry(), info = new THREE.BufferAttribute(f, 4); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('info', info)
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: D.cloudVert, fragmentShader: D.cloudFrag, uniforms: { ...this.cu, uQ: { value: q } }, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); pts.frustumCulled = false; pts.renderOrder = -15; pts.visible = false; pts.layers.enable(1); this.e.scene.add(pts); return { n, info, pts }
  }

  // ------------------------------------------------------------ positions in time
  posOf(d: Deep, id: string, day: number): V3 {
    const g = day / YG; if (d.far) return mul(d.pos, scaleOfDay(day)); if (g < .01) return d.pos
    if (id === 'andromeda' || id === 'triangulum') { const c = this.e.bodies.get('milkyway')!.def.deep!.pos, r = sub(d.pos, c), f = id === 'andromeda' ? andromeda(g) : .25 + .75 * andromeda(g), side = norm(cross(r, [0, 1, 0])); return add(add(c, r, f), side, f > 0 && f < .3 ? 60 * KPC * Math.sin(f * 10) : 0) }
    return d.pos
  }
  // ------------------------------------------------------------ objects created on demand
  ensureGalaxy(i: number): string {
    const id = 'gal' + i, G = this.gal!; if (this.e.bodies.has(id)) return id; const [x, y, z, M, R, ba, T] = G.a.subarray(i * 7, i * 7 + 7), p: V3 = [x * MPC, y * MPC, z * MPC], r = (k: number) => rnd(i * 3.7 + k), ell = T < 0 && T > -9, irr = T >= 9 && T < 20, t = T > 20 ? 3 : clamp(T, 0, 9)
    const gal: Gal = { type: ell ? 1 : irr ? 2 : 0, arms: 2 + Math.floor(r(1) * 2.6), pitch: .13 + t * .035 + r(2) * .05, bar: r(3) > .45 ? r(4) * .45 : 0, bulge: ell ? 1 : 1.5 - t * .15, blue: .45 + t * .11, seed: r(5) * 40, inc: Math.acos(clamp((ba - .15) / .85, 0, 1)) * 180 / Math.PI, pa: r(6) * 180 }, mpc = Math.hypot(x, y, z)
    G.hidden.set(i, M); G.info.setX(i, 99); G.info.needsUpdate = true; const nm = G.names[i]
    this.e.addBody({ id, kind: 'galaxy', R: R * KPC, color: [1, .95, .85], albedo: 1, hypo: true, name: { it: nm, en: nm }, desc: { it: '', en: '' }, deep: { pos: p, far: true, ly: mpc * 3.26156e6, z: zOf(mpc), gal, est: true } }); this.made(id, () => { G.info.setX(i, G.hidden.get(i)!); G.hidden.delete(i); G.info.needsUpdate = true }); return id
  }
  ensureQuasar(i: number): string {
    const id = 'qso' + i, Q = this.qso!; if (this.e.bodies.has(id)) return id; const [x, y, z, red] = Q.a.subarray(i * 4, i * 4 + 4), mpc = Math.hypot(x, y, z), ms = 10 ** (8.6 + rnd(i) * 1.1), nm = 'SDSS J' + Q.names[i]
    this.e.addBody({ id, kind: 'hole', R: ms * RS_SUN, color: [.8, .9, 1], albedo: 1, hypo: true, name: { it: nm, en: nm }, desc: { it: '', en: '' }, mass: ms * 1.98847e30, deep: { pos: [x * MPC, y * MPC, z * MPC], far: true, ly: mpc * 3.26156e6, z: red, est: true, hole: { disc: 1.25, T: 6500 + rnd(i + 3) * 3500, tilt: .3 + rnd(i + 7) * 1 } } }); this.made(id, () => {}); return id
  }
  ensureSystem(k: number): string { const s = this.sys[k]; if (s[6] >= 0) return this.e.ensureStar(this.e.starRec(s[6], s[0]))
    const id = 'sys' + k, e = this.e; if (e.bodies.has(id)) return id; const K = s[2] ?? 5000, R = s[3] ?? .8, L = R * R * (K / 5772) ** 4
    e.addBody({ id, kind: 'star', R: R * 695700, tex: 'sun', max: 4, color: kToRgb(K), albedo: 1, kelvin: K, absM: 4.74 - 2.5 * Math.log10(L), temp: K - 273, mass: s[4] ? s[4] * 1.98847e30 : undefined, name: { it: s[0], en: s[0] }, desc: { it: '', en: '' } }, mul(s[1], PC)); this.attach(id, k); this.made(id, () => {}); return id }
  attach(star: string, k: number) {
    const e = this.e, s = this.sys[k], n = norm([rnd(k) - .5, 1.4, rnd(k + .5) - .5]), K = e.bodies.get(star)!.def.kelvin!
    s[7].forEach(([nm, P, a, rade, me, teq, yr, how], i) => { const r = rade ?? (me ? (me < 2 ? me ** .28 : me < 120 ? me ** .59 * .8 : 13) : 2), T = teq ?? 278 * Math.sqrt((e.bodies.get(star)!.def.R / 695700) ** 2 * (K / 5772) ** 4) ** .5 / Math.sqrt(a), sd = rnd(k * 7.1 + i), gas = r > 3.4, proc = gas ? 'gas' : r > 1.75 ? 'haze' : T > 1100 ? 'lava' : T > 150 && T < 330 ? 'ice' : 'rock'
      const col: V3 = LOOK[`${s[0]} ${nm}`] ?? (gas ? (T > 1600 ? [.62, .3, .2] : T > 900 ? [.42, .42, .55] : T > 350 ? [.7, .78, .9] : sd > .5 ? [.86, .74, .56] : [.6, .76, .86]) : proc === 'haze' ? (T > 700 ? [.62, .52, .45] : [.5, .68, .8]) : [.5, .45, .4]), full = worldName(s[0], nm)
      const b = e.addBody({ id: star + '_' + i, kind: 'exo', parent: star, R: r * 6371, color: col, albedo: .3, proc, rocky: gas || proc === 'haze' ? 0 : .9, seed: sd * 50, hypo: true, atmo: gas || proc === 'haze' ? { top: 1.012, H: .0022, ray: [10, 18, 30], mie: [12, 12, 12], g: .5, sun: 1.8 } : proc === 'ice' ? { top: 1.018, H: .0015, ray: [26, 60, 140], mie: [20, 20, 20], g: .76, sun: 6 } : undefined, mass: me ? me * 5.972e24 : undefined, year: P, dist: a * 1.495978707e8, temp: Math.round(T - 273), name: { it: full, en: full }, desc: { it: '', en: '' }, exo: { year: yr, how, rEst: rade === null } })
      b.orb = { a: a * 1.495978707e8, P, ph: rnd(k + i * 3.3) * 6.283, n } })
  }
  private dyn: { id: string; undo: () => void }[] = []
  made(id: string, undo: () => void) { this.dyn.push({ id, undo }); while (this.dyn.length > 14) { const i = this.dyn.findIndex(d => !this.e.inUse(d.id)); if (i < 0) break; const [d] = this.dyn.splice(i, 1); d.undo(); this.e.removeBody(d.id); this.drop(d.id) } }
  private drop(id: string) { const v = this.vols.get(id); if (v) { this.e.scene.remove(v.mesh); v.mat.dispose(); this.vols.delete(id) } this.rts.get(id)?.dispose(); this.rts.delete(id) }

  // ------------------------------------------------------------ rendering
  private bake(id: string, g: Gal, size: number) {
    const old = this.rts.get(id); const rt = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), u = this.bakeMat.uniforms, r = this.e.renderer, cur = r.getRenderTarget()
    u.uType.value = g.type; u.uArms.value = g.arms; u.uPitch.value = g.pitch; u.uBar.value = g.bar; u.uBlue.value = g.blue; u.uSeed.value = g.seed % 17; r.setRenderTarget(rt); r.render(this.bakeScene, this.bakeCam); r.setRenderTarget(cur); this.rts.set(id, rt); old?.dispose(); return rt.texture
  }
  /** Fills a few layers of a 3D map per call, so that preparing it never blocks a frame; true when complete. */
  private layers(rt: THREE.WebGL3DRenderTarget, mat: THREE.ShaderMaterial, from: number, count: number) {
    const r = this.e.renderer, cur = r.getRenderTarget(), m = this.bakeScene.children[0] as THREE.Mesh, to = Math.min(rt.depth, from + count); m.material = mat
    for (let i = from; i < to; i++) { mat.uniforms.uZ.value = (i + .5) / rt.depth; r.setRenderTarget(rt, i); r.render(this.bakeScene, this.bakeCam) } r.setRenderTarget(cur); m.material = this.bakeMat; return to === rt.depth
  }
  private bakeNebula(id: string, v: Vol, seed: number, size: number) {
    if (size > 32) { if (!this.job || this.job.id !== id) { this.job?.rt.dispose(); this.job = { id, v, seed, at: 0, rt: this.shapeRt(size) } } if (v.size) return; size = 32 } // the fine map is prepared by prepare()
    const rt = this.shapeRt(size); this.volMat.uniforms.uSeed.value = seed; this.layers(rt, this.volMat, 0, size); this.useShape(id, v, rt)
  }
  private shapeRt(size: number) { return new THREE.WebGL3DRenderTarget(size, size, size, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }) }
  private useShape(id: string, v: Vol, rt: THREE.WebGL3DRenderTarget) { this.volRt.get(id)?.dispose(); this.volRt.set(id, rt); v.mat.uniforms.uVol.value = rt.texture; v.size = rt.width; if (this.gasOf === v) this.gasOf = null; this.seen = null }
  private job: { id: string; v: Vol; seed: number; at: number; rt: THREE.WebGL3DRenderTarget } | null = null; private gasJob: { v: Vol; at: number } | null = null
  /** Advances the maps of the nebula in view: first its shape, then light and dust. */
  private prepare() {
    const J = this.job, v = this.neb, N = 8
    if (J) { this.volMat.uniforms.uSeed.value = J.seed; if (this.layers(J.rt, this.volMat, J.at, N)) { for (const [k, o] of this.vols) if (k !== J.id && this.volRt.has(k) && o.size > 32) this.bakeNebula(k, o, this.e.bodies.get(k)!.def.deep!.neb!.seed, 32); this.useShape(J.id, J.v, J.rt); this.job = null } else J.at += N; return } // only the nebula in view keeps its fine map
    const size = this.e.lite ? 128 : 192; if (!v || v.size < 128 || this.gasOf === v && this.gasRt!.width === size) return
    if (this.gasRt && this.gasRt.width !== size) { this.gasRt.dispose(); this.gasRt = null; this.gasJob = null } if (this.gasJob?.v !== v) this.gasJob = { v, at: 0 }; this.gasOf = null
    const shared = ['uNoise', 'uVol', 'uA', 'uB', 'uType', 'uSeed'], g = this.gasMat ??= new THREE.ShaderMaterial({ vertexShader: D.bakeVert, fragmentShader: D.gasBakeFrag, uniforms: Object.fromEntries(['uZ', ...shared].map(k => [k, { value: 0 as unknown }])), depthTest: false, depthWrite: false, blending: THREE.NoBlending })
    const rt = this.gasRt ??= new THREE.WebGL3DRenderTarget(size, size, size, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
    for (const k of shared) g.uniforms[k].value = v.mat.uniforms[k].value // the renderer keeps the first uniforms object: change values, never the object
    if (!this.layers(rt, g, this.gasJob.at, N)) { this.gasJob.at += N; return }
    this.gasJob = null; this.gasOf = v; v.fast ??= new THREE.ShaderMaterial({ vertexShader: D.volVert, fragmentShader: D.nebFastFrag, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...v.mat.uniforms, uN: { value: 32 }, uGas: { value: null } } }); v.fast.uniforms.uGas.value = rt.texture
  }
  private inner: THREE.Points | null = null
  /** Shows the stars of the galaxy in view as the camera goes in. */
  private stars(b: Body, v: Vol, k: number) {
    if (!this.inner) { const N = this.e.phone ? 30000 : 72000, a = new Float32Array(N * 3), s = new Float32Array(N * 4); for (let i = 0; i < N; i++) { a.set([rnd(i + .1), rnd(i + .37), rnd(i + .73)], i * 3); s.set([rnd(i + .21), rnd(i + .52), rnd(i + .84), i % 6], i * 4) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 4)); const n = (value: unknown) => ({ value }); this.inner = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: D.inVert, fragmentShader: D.inFrag, uniforms: { uTex: n(null), uCam: n(new THREE.Vector3()), uM: n(new THREE.Matrix3()), uK: n(1), uPr: n(1), uDisc: n(1), uBulge: n(1), uSph: n(0) }, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); this.inner.frustumCulled = false; this.inner.renderOrder = -10.5; this.e.scene.add(this.inner) }
    const u = (this.inner.material as THREE.ShaderMaterial).uniforms, m = v.mat.uniforms; this.inner.visible = true; u.uTex.value = m.uTex.value; u.uCam.value.copy(m.uCam.value); u.uM.value.copy(m.uM.value); u.uK.value = k; u.uPr.value = this.e.starU.uPr.value; u.uDisc.value = m.uDisc.value; u.uBulge.value = m.uBulge.value; u.uSph.value = m.uSph.value; void b
  }
  private gasMat: THREE.ShaderMaterial | null = null; private gasRt: THREE.WebGL3DRenderTarget | null = null; private gasOf: Vol | null = null
  private volume(b: Body): Vol {
    const id = b.def.id; let v = this.vols.get(id); if (v) return v; const dp = b.def.deep!, u = norm(dp.pos), g = dp.gal, y: V3 = g ? g.n ?? discNormal(u, g.inc ?? 30, g.pa ?? 0) : norm(add(mul(u, -1), discNormal(u, 80, dp.neb!.seed * 20), .45)), x = norm(Math.abs(y[1]) > .95 ? cross(y, [1, 0, 0]) : cross([0, 1, 0], y)), z = cross(x, y), M = new THREE.Matrix3().set(...x, ...y, ...z)
    const base = { vertexShader: D.volVert, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const, com = { uCam: { value: new THREE.Vector3() }, uM: { value: M }, uK: { value: 1 }, uN: { value: 30 } }
    const mat = g ? new THREE.ShaderMaterial({ ...base, fragmentShader: D.galFrag, uniforms: { ...com, uTex: { value: null }, uBulge: { value: g.bulge }, uDisc: { value: g.type === 1 ? 0 : 1 }, uBand: { value: g.band ?? 0 }, uJet: { value: g.jet ?? 0 }, uSph: { value: g.type === 1 ? 1 : 0 }, uPix: { value: .001 }, uRed: { value: 0 } } })
      : new THREE.ShaderMaterial({ ...base, fragmentShader: D.nebFrag, uniforms: { ...com, uNoise: { value: this.noise }, uVol: { value: null }, uA: { value: new THREE.Vector3(...dp.neb!.a) }, uB: { value: new THREE.Vector3(...dp.neb!.b) }, uType: { value: dp.neb!.type }, uSeed: { value: dp.neb!.seed } } })
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.06, 40, 20), mat); mesh.frustumCulled = false; mesh.layers.enable(1); mesh.layers.enable(2); this.e.scene.add(mesh); v = { mesh, mat, size: 0, y, R: b.def.R }; this.vols.set(id, v); return v
  }
  /** Distance scale factors shared with the star field: returns how much of the fixed sky panorama to show. */
  update(dt: number, f: number, moving: boolean): { pano: number; stars: boolean; form: number } {
    this.dt = dt; this.flying = moving; const e = this.e; if (!this.noise) return { pano: 1, stars: true, form: 1 }
    const age = ageOfDay(e.day), g = e.day / YG, A = scaleOfDay(e.day), form = Math.abs(g) < .01 ? 1 : galaxyGrowth(age), dSun = e.sky.on ? 0 : len(e.camPos) / LY, /* the view of the constellations keeps the sky seen from Earth */ mw = e.bodies.get('milkyway')!, out = smooth(800, 3500, dSun), phone = e.phone, pr = e.starU.uPr.value, mg = g > 7 ? merged(g) : 0
    const L = Math.log10(Math.max(1e-6, len(mw.rel) / MPC)), near = smooth(-2.2, -.9, L), inMW = len(mw.rel) < mw.def.R * 1.25, red = smooth(20, 100, g) * .85; const live: Vol[] = []; if (this.inner) this.inner.visible = false; let own: Vol | null = null, top: Vol | null = null, topPx = 60
    for (const b of e.bodies.values()) {
      const d = b.def; if (!isVol(d)) continue; const v0 = this.vols.get(d.id), neb = d.kind === 'nebula', id = d.id; let K = neb ? (Math.abs(g) < .0002 ? .85 : 0) * (1 - smooth(60, 160, dSun / 1000)) * (dSun < 100 && e.focus !== id ? .35 : 1) : (id === 'milkyway' ? out : e.focus === id ? Math.max(near, .5) : .1 + .9 * near) * form * 1.05; const inside = !neb && e.focus === id; if (!neb) K *= Math.max(inside ? .022 : 0, .007 + .993 * smooth(.02, 1.3, b.dist / d.R) ** 1.4)
      if (id === 'andromeda' && g > 8.8) K = 0; if (id === 'momz14' && age < .28) K = 0; if (neb && nebSize(id, 2000 + e.day / 365.25) <= 0) K = 0
      if (b.px < 1.1 || K < .004) { if (v0) v0.mesh.visible = false; continue }
      const v = this.volume(b), u = v.mat.uniforms; v.R = d.R; v.mesh.visible = true; v.mesh.position.set(b.rel[0] / d.R, b.rel[1] / d.R, b.rel[2] / d.R); v.mesh.renderOrder = -12 - Math.log10(b.dist) * .01 + (neb ? .5 : 0); const M = u.uM.value as THREE.Matrix3; u.uCam.value.copy(v.mesh.position).negate().applyMatrix3(M); u.uK.value = K
      const big = b.px > 60; if (d.deep!.gal) { const want = phone ? (big ? 768 : 256) : b.px > 250 ? 1536 : big ? 1024 : 256; if (want > v.size) { v.size = want; u.uTex.value = this.bake(id, d.deep!.gal, want) } u.uPix.value = 1 / (f * pr); u.uRed.value = red; u.uN.value = big ? (phone ? 22 : 44) : 10; if (d.deep!.gal.type !== 1) { const m = id === 'milkyway' || id === 'andromeda' ? mg : 0; u.uDisc.value = (1 - m) * (Math.abs(g) < .01 ? 1 : .35 + .65 * smooth(1, 4, age)); u.uSph.value = m } } else { u.uN.value = big ? (phone ? 18 : 64) : 10; const want = big ? 128 : 32; if (want > v.size) this.bakeNebula(id, v, d.deep!.neb!.seed, want) }
      if (inside && !moving && b.dist < d.R * 1.5) this.stars(b, v, form * (1 - smooth(.35, 1.5, b.dist / d.R)))
      live.push(v); if (neb && e.focus === id) own = v; if (neb && b.px > topPx) { top = v; topPx = b.px }
    }
    // Inside the Milky Way the diffuse background hardly changes: keep it in a cube map instead of marching it every frame.
    // It is refreshed one face per frame, all from the same point, then faded in: never six faces at once, which would freeze slow GPUs.
    const fk = e.bodies.get(e.focus)!, use = !this.covered && inMW && out > 0 && live.length > 0 && (fk.def.kind !== 'galaxy' || e.focus === 'milkyway'); let cached = false; this.still = len(sub(this.lastCam, e.camPos)) > 1e-5 * fk.dist ? 0 : this.still + dt; this.lastCam = e.camPos
    if (!use || moving) { this.volAt = this.cap = null; this.ready = false; if (moving) for (const v of live) v.mat.uniforms.uN.value = Math.min(v.mat.uniforms.uN.value, e.lite ? 10 : 20) }
    else {
      const lim = own ? Math.max(60 * LY, fk.dist * .3) : 3 * LY, gone = this.volAt ? len(sub(this.volAt, e.camPos)) : 1e99, u = (this.bg.material as THREE.ShaderMaterial).uniforms
      if (!this.cap && (gone > lim * 3 || gone > lim && this.still > .25 || Math.abs(this.volDay - e.day) > 3e8 && u.uMix.value >= 1)) this.cap = { at: e.camPos, day: e.day, face: 0 }
      if (this.cap && this.capture(this.cap, live, own)) { const n = this.envV.reverse()[0]; u.uOld.value = this.envV[1].texture; u.uEnv.value = n.texture; u.uMix.value = this.ready ? 0 : 1; this.volAt = this.cap.at; this.volDay = this.cap.day; this.cap = null; this.ready = true }
      u.uMix.value = Math.min(1, u.uMix.value + dt * 2.5); cached = this.ready
    }
    // Clouds of catalogued galaxies and quasars
    const show = L > -2.3 && form > .01; this.cu.uCam.value.set(e.camPos[0] / MPC, e.camPos[1] / MPC, e.camPos[2] / MPC); this.cu.uA.value = A; this.cu.uPr.value = pr; this.cu.uPx.value = f; this.cu.uForm.value = form * smooth(-2.3, -1.2, L); this.cu.uLim.value = 7.5 + 3 * Math.max(0, L + 1.5); if (this.gal) this.gal.pts.visible = show; if (this.qso) this.qso.pts.visible = show && L > .7
    const RU = 14260 * MPC * A, far = len(e.camPos) / RU; this.shell.visible = far > .12 && g > -13.55; if (this.shell.visible) { this.shell.position.set(-e.camPos[0] / RU, -e.camPos[1] / RU, -e.camPos[2] / RU); const u = (this.shell.material as THREE.ShaderMaterial).uniforms; u.uCam.value.copy(this.shell.position).negate(); u.uK.value = smooth(.12, .7, far) * .5 }
    this.hole(dt, f, live); for (const v of live) if (cached && v !== own || this.covered) v.mesh.visible = false; this.bg.visible = cached && !this.covered
    this.neb = top && (top as Vol).mesh.visible ? top : null; this.view.visible = !!this.neb; if (this.neb) this.neb.mesh.visible = false; else this.seen = null; this.prepare()
    const sky = e.skyGlow; const T = 2.725 / A, c = T > 700 ? kToRgb(T) : [0, 0, 0], k = smooth(700, 3200, T) * .9; sky.set(c[0] * k, c[1] * k, c[2] * k)
    return { pano: (1 - out) * form, stars: dSun < 60000, form }
  }
  /** Draws one face of the spare background cube as seen from c.at; true when all six are done. */
  private capture(c: { at: V3; face: number }, live: Vol[], own: Vol | null) {
    const r = this.e.renderer, rt = this.envV[1], cam = this.camV, cur = r.getRenderTarget(), off = sub(this.e.camPos, c.at), keep = live.map(v => { const u = v.mat.uniforms, s = { p: v.mesh.position.clone(), n: u.uN.value, vis: v.mesh.visible }, R = v.R; if (v === own) v.mesh.visible = false; u.uN.value = 56; v.mesh.position.set(s.p.x + off[0] / R, s.p.y + off[1] / R, s.p.z + off[2] / R); u.uCam.value.copy(v.mesh.position).negate().applyMatrix3(u.uM.value); return s })
    if (cam.coordinateSystem !== r.coordinateSystem) { cam.coordinateSystem = r.coordinateSystem; cam.updateCoordinateSystem() } cam.updateMatrixWorld()
    this.sizePix(rt.width, () => { r.setRenderTarget(rt, c.face); r.render(this.e.scene, cam.children[c.face] as THREE.Camera) }); r.setRenderTarget(cur)
    live.forEach((v, i) => { const s = keep[i], u = v.mat.uniforms; v.mesh.position.copy(s.p); v.mesh.visible = s.vis; u.uN.value = s.n; u.uCam.value.copy(s.p).negate().applyMatrix3(u.uM.value) }); return ++c.face === 6
  }
  private sizePix(size: number, fn: () => void) { const e = this.e, u = e.starU.uPr, o = u.value, vis = e.dotsVisible(false), b = this.bg.visible, d = this.dome.visible, w = this.view.visible; this.bg.visible = this.dome.visible = this.view.visible = false; u.value = this.cu.uPr.value = Math.max(.8, size / (Math.PI / 2) / (e.focal() / 1)); fn(); u.value = this.cu.uPr.value = o; this.bg.visible = b; this.dome.visible = d; this.view.visible = w; e.dotsVisible(vis) }
  /** A nebula is too costly to march on every frame. While the view moves it is drawn from the precomputed gas map, at the highest resolution the device keeps fluid; once still, a sharp image is built a strip per frame and then simply reused. */
  prepass() {
    const v = this.neb; if (!v) return; const r = this.e.renderer, u = v.mat.uniforms, c = u.uCam.value as THREE.Vector3, cam = this.e.cam, q = cam.quaternion, P = cam.projectionMatrix.elements, size = this.e.frameSize(), R = c.length(), k = 3000 / R, F = (this.view.material as THREE.ShaderMaterial).uniforms.uF
    const a = [Math.log(R) * 1500, c.x * k, c.y * k, c.z * k, q.x * 6000, q.y * 6000, q.z * 6000, q.w * 6000, P[0] * 1000, P[8] * 1000, P[9] * 1000, u.uK.value * 100, size.x * 9, size.y * 9], moved = this.seen?.v !== v || a.some((x, i) => Math.abs(x - this.seen!.a[i]) > 1) // about a third of a pixel
    if (!moved && this.strip >= STRIPS) { F.value = Math.min(1, F.value + this.dt * 4); return }
    if (moved && this.e.adaptive && !this.flying) this.tune()
    if (moved) this.rest = 0; else if (!this.strip && (this.rest += this.dt) < .12) return // a short pause in a drag is not a stop
    const t = moved ? this.low : this.hi, w = moved ? Math.ceil(size.x * this.moveScale) : size.x, h = moved ? Math.ceil(size.y * this.moveScale) : size.y, cur = r.getRenderTarget(), al = r.getClearAlpha(), ac = r.autoClear, n = u.uN.value, fast = this.gasOf === v
    if (t.width !== w || t.height !== h) t.setSize(w, h)
    if (moved) { this.seen = { v, a }; this.strip = 0; F.value = 0; t.scissorTest = false; if (fast) v.fast!.uniforms.uN.value = this.e.lite ? 28 : 40; else u.uN.value = 14 } else { const y = Math.floor(h * this.strip / STRIPS); t.scissorTest = true; t.scissor.set(0, y, w, Math.floor(h * ++this.strip / STRIPS) - y); u.uN.value = this.e.lite ? 36 : 64 }
    this.nebM.geometry = v.mesh.geometry; this.nebM.material = moved && fast ? v.fast! : v.mat; this.nebM.position.copy(v.mesh.position); r.setClearAlpha(0); r.autoClear = true; r.setRenderTarget(t); r.render(this.nebS, cam); r.setRenderTarget(cur); r.setClearAlpha(al); r.autoClear = ac; u.uN.value = n
  }
  /** Resolution of the moving nebula: rises while frames are fast, drops when they are not, and never returns to a level that proved too slow. */
  private tune() {
    this.times.push(this.dt * 1000); if (this.times.length < 12 && !(this.times.length > 3 && this.times.reduce((a, b) => a + b) > 250)) return; const m = this.times.sort((a, b) => a - b)[this.times.length >> 1], s = this.moveScale; this.times = []
    if (m > 22 && s > .5) { this.top = s * .95; this.moveScale = Math.max(.5, s * clamp(Math.sqrt(18 / m), .6, .88)) } else if (m < 18.5) this.moveScale = Math.min(this.top, s * 1.08)
  }
  /** While this holds, slow frames are answered here and not by lowering the resolution of the whole view. */
  get busy() { return !!this.neb && this.strip === 0 && this.moveScale > .5 }
  /** Close to a black hole the bent sky fills the whole view: what lies behind need not be drawn, nor kept up to date while ages race by. */
  private covered = false
  private dayWas = 0
  private hole(dt: number, f: number, live: Vol[]) {
    const e = this.e; let h: Body | null = null; for (const b of e.bodies.values()) if ((b.def.kind === 'hole' ? (b.form?.hole?.seen ?? 1) > 0 : b.form?.star?.stage === 'hole') && b.dist < b.def.R * 3000 && (!h || b.dist / b.def.R < h.dist / h.def.R)) h = b
    this.dome.visible = !!h; this.holeActive = h?.def.id ?? ''; if (!h) { this.envAt = null; this.covered = false; return } const hd = h.def.deep?.hole ?? LONE, u = (this.dome.material as THREE.ShaderMaterial).uniforms, t = hd.tilt, y: V3 = [0, Math.cos(t), Math.sin(t)], x: V3 = [1, 0, 0], z = cross(x, y), M = u.uM.value as THREE.Matrix3; M.set(...x, ...y, ...z)
    u.uCam.value.set(-h.rel[0] / h.def.R, -h.rel[1] / h.def.R, -h.rel[2] / h.def.R).applyMatrix3(M); u.uDisc.value = hd.disc * (h.form?.hole?.disc ?? 1); u.uThin.value = hd.disc; /* the same steps with the disc still dark, so that the sky does not jump when it lights up */ u.uTemp.value = hd.T; u.uT.value += dt; u.uN.value = e.phone ? 64 : 170; u.uS.value = e.phone ? 1.6 : 1; u.uAlpha.value = (1 - smooth(Math.log(300), Math.log(3000), Math.log(h.dist / h.def.R))) * (h.form?.hole?.seen ?? 1); this.covered = u.uAlpha.value >= 1
    const slow = Math.abs(e.day - this.dayWas) < Math.max(dt, 1e-3) * 2; this.dayWas = e.day // with time racing the companion would only flicker, and every capture is a heavy frame
    const comp = [...e.bodies.values()].find(b => b.def.parent === h!.def.id), dir = comp ? norm(comp.rel) : [0, 0, 0] as V3, key = h.def.id + this.vols.size + (this.gal ? 1 : 0) + (this.qso ? 1 : 0) + (comp?.mat.uniforms.uHasMap.value ?? 0)
    this.envAge += dt; if (key !== this.envKey || !this.envAt || this.envAge > .3 && ( len(sub(this.envAt, e.camPos)) > Math.max(.01 * LY, 0) || comp && slow && dot(dir, this.envDir) < .99996)) { this.envAge = 0; this.envKey = key; this.envAt = e.camPos; this.envDir = dir; if (comp) { const l = comp.mesh; l.layers.enable(1); comp.corona?.layers.enable(1) } for (const v of live) v.mesh.visible = true; this.sizePix(this.env.width, () => this.camE.update(e.renderer, e.scene)) }
    if (comp && u.uAlpha.value > .5) { comp.group.visible = false; if (comp.corona) comp.corona.visible = false } // its lensed image is already in the environment
  }
  // ------------------------------------------------------------ picking
  /** Nearest catalogue object to a screen ray; tol = tolerance in radians. */
  pick(dir: V3, tol: number): string | null {
    const e = this.e, L = len(e.camPos) / LY, best = { c: Math.cos(tol), id: () => null as string | null }
    if (L < 20000) { const p = e.starPos, v = e.vel, y = e.starU.uYears.value, c = mul(e.camPos, 1 / PC); for (let i = 1; i < p.length / 3; i++) { const x = p[i * 3] + (v ? v[i * 3] * y : 0) - c[0], Y = p[i * 3 + 1] + (v ? v[i * 3 + 1] * y : 0) - c[1], z = p[i * 3 + 2] + (v ? v[i * 3 + 2] * y : 0) - c[2], r = Math.hypot(x, Y, z), k = (x * dir[0] + Y * dir[1] + z * dir[2]) / r; if (k > best.c && e.starM(i) + 5 * Math.log10(r / 10) < 7.4 && Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) < 9e4) { best.c = k; best.id = () => e.ensureStar(e.starRec(i)) } } }
    else { const A = this.cu.uA.value, c = mul(e.camPos, 1 / MPC), lim = this.cu.uLim.value; for (const [S, st, q] of [[this.gal, 7, 0], [this.qso, 4, 1]] as const) if (S?.pts.visible) for (let i = 0; i < S.n; i++) { const x = S.a[i * st] * A - c[0], Y = S.a[i * st + 1] * A - c[1], z = S.a[i * st + 2] * A - c[2], r = Math.hypot(x, Y, z), k = (x * dir[0] + Y * dir[1] + z * dir[2]) / r; if (k > best.c && (q ? -25.5 : S.a[i * 7 + 3]) + 5 * Math.log10(Math.max(r, 1e-5) * 1e5) < lim + 1.5) { best.c = k; best.id = () => q ? this.ensureQuasar(i) : this.ensureGalaxy(i) } } }
    return best.id()
  }
}
export type { StarRec }; void bvToK
