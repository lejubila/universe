import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { BODIES, BodyDef } from '../data/bodies'
import { orbitTimes, bodyPos, period, relPos, rotation, parentOf } from '../sim/ephemeris'
import { AU, C, DAY, LY, PC, V3, add, clamp, cross, dot, eqToWorld, len, lerp, mul, norm, smooth, sub } from '../sim/units'
import { ShipId, WORM_T, easeEnds, hopAt, meet, moment, pathAt, phaseOf, pilotSpeed, totals, wormAt } from '../sim/voyage'
import * as S from './shaders'
const { MASK } = S
import { DeepSky, isVol, NebulaPass } from './deep'
import type { Ev } from '../data/deep'
import { DAY_MAX, DAY_MIN, ENGULF, SUN_LIFE, YG, ageOfDay, earthAt, sunAt } from '../sim/cosmos'
import { BIRTHS, Birth, GROWN, holeAt, STAR_LIFE, StarLife, TRITON_END, exoBirth, galaxySize, guessLife, moonOrbit, nebSize, planetAt, saturnRing, starAt, swallowed, tritonOrbit } from '../sim/life'
import { PASSES, Story, storiesFor } from '../data/stories'
import { JOURNEYS, journeyStory, probeDef } from '../data/journeys'
import { isRound, pace } from '../sim/rounds'
import { GROUND, TRACKS, loadTrack, moments, nearLeg, probePos, probeSpeed } from '../sim/probes'
import { Craft, makeProbe } from './probes'
import { StationModel, makeStation } from './station'
import { pieces } from '../data/cabins'
import { stance, stationNow, stationPos, sunlit } from '../sim/station'
import { SAGAS, sagaStory, sagasOf } from '../data/sagas'
import { HABS, Hab, isHab } from '../data/habs'
import { houseOf } from '../data/halls'
import { makeTiangong } from './tiangong'
import { Form, Genesis } from './genesis'
import { Ship, makeShip } from './ships'
import { Sound } from './sound'
import { Surface, hasThird, hasTiles, tileUniforms } from './surface'
import { DEM_BODIES, Dem, heightAt, loadDem, patchGeometry } from './terrain'
import { Comet } from './comet'
import { loadShape } from './shapes'
import { OrbitLine } from './orbitLine'
import { BeltView, Belts } from './belts'
import type { BeltId } from '../sim/belts'
import { BELTS } from '../data/belts'
import { Sky, SkyView } from './sky'
import { FAR } from '../data/figures'
import { PLACE_BODIES, Place, loadPlaces, placeDir, placeName } from '../data/places'
import { SHOTS, Shot, shotUrl } from '../data/ground'
import type { Inside, InsideView } from './inside'
import { PICS } from '../data/missions'
import { FLIGHTS, Flight, LOW_SUN, SOLAR_DAY } from '../data/flights'
import { Chapter, Stop, TOURS, Tour, chapters, starFilm, cutStory, spoken, stopAt, subject, withoutPics } from '../data/tours'
import { Voice } from '../voice'
import { told, voiceSecs } from '../data/voice'
import { SHIP, ShipOutput } from './shipLayer'

export type Quality = 'low' | 'med' | 'high'
const YR = 31557600
/** Planetary theories are only valid for some thousand years around now; far epochs reuse a representative configuration. */
const orbOf = (day: number) => Math.abs(day) < 4e6 ? day : day % 36525
/** Maps changed after a browser may have stored them, for up to a week: a new address makes it fetch them again. */
const REDONE: Record<string, string> = { bennu: '?2' }
export const RATES = [-1e8 * YR, -1e6 * YR, -1e3 * YR, -100 * YR, -10 * YR, -YR, -2592000, -86400, -3600, 0, 1, 60, 3600, 86400, 2592000, YR, 10 * YR, 100 * YR, 1e3 * YR, 1e6 * YR, 1e8 * YR]
/** Pixel ratio cap, MSAA samples, atmosphere steps, texture size (k). Phones get their own budget. */
/** Low quality on a computer draws at most this many pixels, whatever the screen size. */
/** Pixels drawn at low quality on a computer: gas clouds and galaxies cost much more per pixel than solid bodies. */
const LOW_PIXELS = { heavy: 1e6, solid: 2.1e6 }
interface Profile { pr: number; msaa: number; steps: number; tex: number }
const DESKTOP: Record<Quality, Profile> = { low: { pr: 1, msaa: 0, steps: 8, tex: 2 }, med: { pr: 1.5, msaa: 4, steps: 14, tex: 4 }, high: { pr: 2, msaa: 4, steps: 22, tex: 8 } }
const PHONE: Record<Quality, Profile> = { low: { pr: 1, msaa: 0, steps: 8, tex: 2 }, med: { pr: 1.3, msaa: 0, steps: 8, tex: 4 }, high: { pr: 2, msaa: 0, steps: 10, tex: 4 } }
export interface StarRec { i: number; n: string; p: V3; m: number; M: number; bv: number; s: string; c: string }
export interface VoyageView { ship: ShipId; dest: string; origin: string; state: 'flying' | 'arrived'; paused: boolean; w: number; t: number; tau: number; v: number; gamma: number; rem: number; D: number; turn: 0 | 1 | 2; phase: 'acc' | 'brake' | 'cruise' | 'opening' | 'throat' | 'leaving' }
export interface PilotView { v: number; rate: number; throttle: number; aim: string | null; near: string; alt: number }
export interface FilmView { /** the date to show, when it is not that of the clock */ when?: number; id: string; body: string; kind: Story['kind']; name: Story['name']; title: Story['name']; step: number; steps: Story['steps']; f: number; paused: boolean; done: boolean; since: number; est: boolean; /** missions: km from the Sun and from Earth, km/s */ probe?: { sun: number; earth: number; v: number; high?: number; v0?: number }; /** missions: how fast the story runs */ pace: number }
export interface TourView { id: string; name: Tour['name']; i: number; ch: Chapter[]; f: number; paused: boolean; done: boolean; /** no date to show: the row of sizes */ row?: boolean; /** place of the stop in the whole tour */ at: number; /** the world it is about */ about?: string; shot?: string }
/** Rooms with a window over the rest of the Station, and the pieces left out there: those one is in or looks through. */
const BALCONY: Record<string, string[]> = { cupola: ['cupola', 'tranquility'], kibo: ['kibo', 'harmony', 'columbus'], nauka: ['*nauka', 'zvezda'] }
/** How the ship is turned round its own length: the windows of the capsule on the side of the Moon, which crews liked to have overhead. */
/** Ships of one piece, or almost: they are looked at from closer. */
const ALONE = new Set(['apollo7', 'apollo8', 'dragon', 'soyuz'])
const HULL_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -125 * Math.PI / 180)
/** How the lunar module is turned while it is docked: up towards the tail of the other ship, its windows on the side of the other's hatch. */
const LM_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)))
/** Ships with parts that move even with the engine off. */
const LIVELY = new Set<ShipId>(['torch', 'warp', 'worm'])
export interface View { /** the mission whose ship is being visited, outside or inside */ vessel: string; /** inside the Space Station, or inside that ship */ room: InsideView | null; film: FilmView | null; tour: TourView | null; /** the view of the constellations */ sky: SkyView | null; lines: boolean; follow: boolean; focus: string; day: number; rate: number; alt: number; earth: number; ship: ShipId | null; voyage: VoyageView | null; pilot: PilotView | null; inside: boolean; crew: boolean; sound: boolean; labels: boolean; orbits: boolean; /** the belt whose card is open */ belt: BeltView | null; belts: boolean; names: boolean; adaptive: boolean; cap: boolean; capAuto: boolean; places: string | null; quality: Quality; gone: boolean; hr: number; cat: number }

export interface Body { shape?: THREE.BufferGeometry | null; comet?: Comet; dem?: Dem | null; patch?: THREE.Mesh; R0?: number; K0?: number; M0?: number; life?: StarLife | null; birth?: Birth | null; eaten?: number; form?: Form; orb?: { a: number; P: number; ph: number; n: V3 }; gone?: boolean; def: BodyDef; pos: V3; rel: V3; dist: number; px: number; group: THREE.Group; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; atmo?: THREE.Mesh; ring?: THREE.Mesh; corona?: THREE.Mesh; orbit?: OrbitLine; orbitDay: number; level: Record<string, number>; want: number; q: THREE.Quaternion; fixed?: V3; star?: StarRec; kin: string[] }
interface Film { s: Story; /** before its chapters were stretched for the reading */ raw: Story; t: number; k: number; paused: boolean; done: boolean; back: number | null; scale: number; scene?: number; aim?: [number, number]; /** missions: how far the view had to back off to keep the probe in the picture */ wide?: number; phi?: number; /** missions round a body: share of the chapter gone by at each moment */ beat?: { t: number[]; w: number[] }; /** beside the Station: when it starts, where it looked from a moment ago, the date of the pieces on show */ base?: number; look?: V3; built?: number; /** and the evened-out length of a frame */ even?: number }
interface Pilot { throttle: number; v: number; rate: number; aim: string | null; near: string; alt: number; st: V3; chase: THREE.Quaternion }
interface Voyage { az?: number; ship: ShipId; dest: string; origin: string; D: number; dir: V3; P0: V3; P1: V3; off0: V3; off1: V3; O0: V3; O1: V3; day0: number; film: number; w: number; paused: boolean; done: boolean; avoid: V3 | null; q0: THREE.Quaternion; x: number; rem: number }

export function bvToK(bv: number) { const b = clamp(bv, -.35, 2.2); return 4600 * (1 / (.92 * b + 1.7) + 1 / (.92 * b + .62)) }
export function kToRgb(k: number): [number, number, number] {
  const t = clamp(k, 1500, 30000) / 100, f = (v: number) => (clamp(v, 0, 255) / 255) ** 2.2
  const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -.1332, g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -.0755, b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04
  return [f(r), f(g), f(b)]
}
const SMALL = new Set(['asteroid', 'comet', 'kbo'])
const KNOWN: Record<string, [number, number]> = { Sirius: [1.711, 9940], 'Rigil Kentaurus': [1.2175, 5790], Toliman: [.859, 5260], Betelgeuse: [764, 3600], "Barnard's Star": [.187, 3195], Vega: [2.5, 9600], Rigel: [74, 12100], Antares: [680, 3660], Polaris: [46, 6015], Aldebaran: [45, 3900], Arcturus: [25.4, 4286], Procyon: [2.05, 6530], Altair: [1.8, 7700], Deneb: [203, 8525], Canopus: [71, 7400], Capella: [12, 4970], Pollux: [9, 4666], Spica: [7.5, 25300] }
const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]), v3a = (v: THREE.Vector3): V3 => [v.x, v.y, v.z]
/** The point an angle a (radians) away from unit vector t on a sphere, setting out at bearing az (degrees east of north). */
const beatAt = ({ t, w }: { t: number[]; w: number[] }, k: number) => { let a = 0, b = w.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (w[m] <= k) a = m; else b = m } return t[a] + (t[b] - t[a]) * Math.min(1, (k - w[a]) / (w[b] - w[a] || 1)) }
/** Turns a place round the axis of the planets' plane, in the sense in which they move for a positive change of atan2(z, x). */
const spin = (p: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c] }
function arc(t: THREE.Vector3, az: number, a: number) { const N = new THREE.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize(), E = N.clone().cross(t), z = az * Math.PI / 180; return t.clone().multiplyScalar(Math.cos(a)).addScaledVector(N, Math.cos(z) * Math.sin(a)).addScaledVector(E, Math.sin(z) * Math.sin(a)) }

/** Random numbers for the invented fine relief, always the same: 64 cells a side, four values each. */
let noiseTex: THREE.Data3DTexture | undefined
function noiseTable() {
  if (noiseTex) return noiseTex; const a = new Uint8Array(64 ** 3 * 4); let x = 0x2f6e2b1; for (let i = 0; i < a.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; a[i] = x >>> 24 }
  const t = noiseTex = new THREE.Data3DTexture(a, 64, 64, 64); t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
export class Engine {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(45, 1, 1e-4, 1e16)
  composer!: EffectComposer; bloom!: UnrealBloomPass
  bodies = new Map<string, Body>(); stars: StarRec[] = []
  day = (Date.now() - 946728000000) / 864e5; orb = this.day; rate = 1; focus = 'earth'; deep!: DeepSky; skyGlow = new THREE.Vector3(); starPos = new Float32Array(0); vel: Float32Array | null = null; private starAbs = new Float32Array(0); private starBv = new Float32Array(0); private tween: { k: number; a: number; b: number; day: number; rate: number; near: boolean; keep?: boolean } | null = null; private frel: V3 | null = null; private relId = ''; private vrel: V3 | null = null; private starPts!: THREE.Points; genesis!: Genesis; private film: Film | null = null; follow = true; /** Films follow one another: the interface starts the next. */ chain = false
  labels = true; orbits = true; names = true; places: Place[] | null = null; private placeDirs: Float32Array | null = null; private placesFor = ''; quality: Quality; lang: 'it' | 'en' = 'it'
  camPos: V3 = [0, 0, 0]; sky = new Sky(this); belts = new Belts(this)
  private onShip = false; private yaw = 0; private pitch = .2; private dist = 2e4; private gYaw = 0; private gPitch = .2; private gDist = 2e4; private lookY = 0; private lookP = 0; private head = 0; private roll = 0; private gaze: number | null = null
  private trans: { k: number; dur: number; from: string; off: V3; abs: V3; q: THREE.Quaternion; low?: boolean; round?: boolean; turn?: number; /** share of the turn towards the body already made: the camera turns from where it looks, frame by frame */ s?: number; arc?: { from: number } } | null = null
  ship: Ship | null = null; shipPos: V3 = [0, 0, 0]; private shipOff: V3 = [0, 0, 0]; private shipBody = 'earth'; private ships: Partial<Record<ShipId, Ship>> = {}
  private voy: Voyage | null = null; private man: Pilot | null = null; private cab = false; private camOff: V3 = [0, 0, 0]; private power = 0; private keys = new Set<string>(); private stick: [number, number] = [0, 0]; sound = new Sound(); private unkey = () => {}
  private patchGeo?: THREE.BufferGeometry; private tilt = 0
  private sphere = matchMedia('(pointer:coarse)').matches ? new THREE.SphereGeometry(1, 256, 128) : new THREE.SphereGeometry(1, 512, 256); private ball = new THREE.SphereGeometry(1, 64, 32); private shell = new THREE.SphereGeometry(1, 160, 80)
  starU = { uCam: { value: new THREE.Vector3() }, uBeta: { value: new THREE.Vector3() }, uPr: { value: 1 }, uLim: { value: 7 }, uStretch: { value: 0 }, uYears: { value: 0 }, uForm: { value: 1 } }
  private starMag!: THREE.BufferAttribute; private dome!: THREE.Mesh; private dots!: THREE.Points; private light = new THREE.DirectionalLight(0xffffff, 3)
  private tex = new Map<string, Promise<THREE.Texture>>(); private T = 0; private last = 0; private since = 1; private dirty = true; private capAuto = false; cap30 = false; autoQ = false; private scale = 1; private emitAt = 0; private raf = 0
  private subs = new Set<() => void>(); view!: View; onPick: (id: string) => void = () => {}; onShot: (id: string) => void = () => {}; private shotWait = ''
  private lab = new Map<string, HTMLButtonElement>(); private faint: StarRec[] = []; private faintAt = 0; private w = 1; private h = 1
  adaptive = true; phone = matchMedia('(pointer:coarse)').matches; private noMsaa = false; out!: ShipOutput; private sharp = false; private shipWas = false; private base = 1; private times: number[] = []; private ready: (() => boolean | void)[] = []; private first: (() => boolean | void)[] = [] /* first maps of bodies still without one: they do not wait */; private touching = false; private sx = 0; private sy = 0; private gx = 0; private gy = 0
  /** Moves the centre of interest away from panels (fractions of the screen). */
  /** Where the panel of a tour begins, as a share of the height of the window. */ private rowEnd = 1; above(k: number) { this.rowEnd = k; this.dirty = true }
  frame(x: number, y: number, free = .32) { this.gx = x; this.gy = y; this.free = free }
  /** Half the height of the picture left clear by the panels, as a share of the window. */
  private free = .32

  constructor(public canvas: HTMLCanvasElement, public labelBox: HTMLElement, quality: Quality) {
    this.quality = quality
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' })
    this.light.layers.enable(SHIP); this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05; this.renderer.setClearColor(0x000000)
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .16; pm.dispose()
    this.slim(); this.scene.add(this.light, this.light.target); for (const d of BODIES) this.addBody(d); this.deep = new DeepSky(this); this.genesis = new Genesis(this); this.hd = new Surface(this)
    this.snapshot(); this.buildComposer(); this.controls(); new ResizeObserver(() => this.resize()).observe(canvas.parentElement!)
  }
  async load() {
    const base = import.meta.env.BASE_URL
    const get = async (u: string) => { const r = await fetch(base + u); if (!r.ok) throw new Error(u + ' ' + r.status); return r }
    const [bin, js] = await Promise.all([get('stars.bin').then(r => r.arrayBuffer()), get('stars.json').then(r => r.json())])
    const a = new Float32Array(bin), n = a.length / 5, pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3)
    for (const [k, d] of Object.entries(FAR)) { const o = +k * 5, l = Math.hypot(a[o], a[o + 1], a[o + 2]); a[o] *= d / l; a[o + 1] *= d / l; a[o + 2] *= d / l; a[o + 3] += 5 * Math.log10(l / d) } // no distance in the catalogue: a rough one
    for (let i = 0; i < n; i++) { pos.set(a.subarray(i * 5, i * 5 + 3), i * 3); mag[i] = a[i * 5 + 3]; const c = kToRgb(bvToK(a[i * 5 + 4])), m = Math.max(...c); col.set([c[0] / m, c[1] / m, c[2] / m], i * 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.starMag = new THREE.BufferAttribute(mag, 1); g.setAttribute('mag', this.starMag); g.setAttribute('vel', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.starPos = pos; this.starAbs = mag.slice(); this.starBv = new Float32Array(n); for (let i = 0; i < n; i++) this.starBv[i] = a[i * 5 + 4]
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: S.starVert, fragmentShader: S.starFrag, uniforms: this.starU, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); p.frustumCulled = false; p.renderOrder = -10; p.layers.enable(1); this.starPts = p; this.scene.add(p)
    this.stars = js; mag[0] = 99; const px = this.stars.find(s => s.n === 'Proxima Centauri'); if (px) { mag[px.i] = 99; this.bodies.get('proxima')!.star = px }
    const gz = eqToWorld(...eq(192.85948, 27.12825)), gx = eqToWorld(...eq(266.40499, -28.93617)), gy = cross(gz, gx), M = new THREE.Matrix3().set(gx[0], gx[1], gx[2], gy[0], gy[1], gy[2], gz[0], gz[1], gz[2])
    const mw = await this.texture('milkyway'); mw.generateMipmaps = false; mw.minFilter = THREE.LinearFilter
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ vertexShader: S.skyVert, fragmentShader: S.skyFrag, uniforms: { uMap: { value: mw }, uGal: { value: M }, uK: { value: .85 }, uBeta: this.starU.uBeta, uGlow: { value: this.skyGlow } }, side: THREE.BackSide, depthTest: false, depthWrite: false })); this.dome.frustumCulled = false; this.dome.renderOrder = -20; this.dome.layers.enable(1); this.scene.add(this.dome)
    const N = 400, dg = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['color', 3], ['mag', 1], ['fade', 1]] as const) dg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * s), s).setUsage(THREE.DynamicDrawUsage))
    this.dots = new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: S.dotVert, fragmentShader: S.dotFrag, uniforms: { uPr: this.starU.uPr, uLim: this.starU.uLim }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.dots.frustumCulled = false; this.dots.renderOrder = 5; this.scene.add(this.dots)
    this.updateBodies(); const o = this.arrive('earth'); this.setOrbit(o); this.resize(); this.last = performance.now(); this.raf = requestAnimationFrame(this.loop)
  }
  setMotion(v: Float32Array) { this.vel = v; const a = this.starPts.geometry.attributes.vel as THREE.BufferAttribute; (a.array as Float32Array).set(v); a.needsUpdate = true }
  starM(i: number) { return this.starAbs[i] }
  starRec(i: number, name?: string): StarRec { const k = this.stars.find(s => s.i === i); if (k) return k; const p: V3 = [this.starPos[i * 3], this.starPos[i * 3 + 1], this.starPos[i * 3 + 2]], h = this.deep.hip?.[i]; return { i, n: name ?? (h ? 'HIP ' + h : 'HYG ' + i), p, M: this.starAbs[i], m: this.starAbs[i] + 5 * Math.log10(len(p) / 10), bv: this.starBv[i], s: '', c: '' } }
  focal() { return this.h / 2 / Math.tan(this.cam.fov * Math.PI / 360) }
  /** Cheaper settings for phones and, at low quality, for slow integrated GPUs. */
  /** Whether soft things should be drawn with few points. */ get soft() { return this.lite || this.weak }
  get lite() { return this.phone || this.quality === 'low' }
  dotsVisible(v: boolean) { const o = this.dots.visible; this.dots.visible = v; return o }
  inUse(id: string) { const r = (x: string) => x === id || this.bodies.get(x)?.def.parent === id; return r(this.focus) || r(this.shipBody) && !!this.ship || !!this.voy && (r(this.voy.dest) || r(this.voy.origin)) || !!this.trans && r(this.trans.from) }
  removeBody(id: string) { for (const [k, b] of [...this.bodies]) if (k === id || b.def.parent === id) { for (const o of [b.group, b.ring, b.corona, b.orbit]) if (o) this.scene.remove(o); b.mat.dispose(); b.orbit?.geometry.dispose(); b.orbit?.material.dispose(); this.bodies.delete(k); this.lab.get(k)?.remove(); this.lab.delete(k) } }
  dispose() { cancelAnimationFrame(this.raf); this.unkey(); this.sound.dispose(); this.renderer.dispose() }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  getView = () => this.view
  emit() { this.snapshot(); this.subs.forEach(f => f()) }

  // ---------------------------------------------------------------- bodies
  addBody(def: BodyDef, fixed?: V3, star?: StarRec): Body {
    if (def.deep) { const g = new THREE.Group(), mat = new THREE.ShaderMaterial(), b: Body = { R0: def.R, def, pos: def.deep.pos, rel: [1, 0, 0], dist: 1, px: 0, group: g, mesh: new THREE.Mesh(this.ball, mat), mat, orbitDay: 1e99, level: {}, want: 0, q: g.quaternion, kin: [] }; this.bodies.set(def.id, b); return b }
    const group = new THREE.Group(), isStar = def.kind === 'star', tint = new THREE.Color(...kToRgb(def.kelvin ?? 5772)); if (isStar) tint.multiplyScalar(1 / Math.max(tint.r, tint.g, tint.b))
    const pk = def.parent && this.bodies.get(def.parent)?.def.kind === 'star' ? this.bodies.get(def.parent)!.def : null, home = pk ? 'proxima' : 'sun', hk = pk?.kelvin ?? 5772, sc = new THREE.Color(...kToRgb(hk)); if (home === 'proxima') sc.lerp(new THREE.Color(1, 1, 1), .35); else sc.set(1, .98, .95)
    const U: Record<string, THREE.IUniform> = isStar ? { uMap: { value: null }, uTint: { value: tint }, uT: { value: 0 }, uHasMap: { value: 0 }, uScale: { value: new THREE.Vector3(1, 1, 1) } } : {
      uMap: { value: null }, uMapO: { value: null }, uMapK: { value: 1 }, uHasMap: { value: 0 }, uNight: { value: null }, uClouds: { value: null }, uNormal: { value: null }, uSpec: { value: null }, uRing: { value: null }, uScale: { value: new THREE.Vector3(...(def.flat ?? [1, 1, 1])) },
      uSun: { value: new THREE.Vector3(1, 0, 0) }, uSunCol: { value: sc }, uNorth: { value: new THREE.Vector3(0, 1, 0) }, uCenter: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(...def.color) }, uSunO: { value: new THREE.Vector3() }, uOcc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      uOff: { value: def.off ?? 0 }, uBump: { value: def.bump ?? 0 }, uRocky: { value: def.rocky ?? 0 }, uGain: { value: def.gain ?? 1 }, uSunAng: { value: .005 }, uTime: { value: 0 }, uR: { value: def.R }, uRingR: { value: new THREE.Vector2(...(def.ring ?? [1, 2])) }, uSky: { value: new THREE.Vector3(.0035, .0045, .007) }, uSat: { value: def.sat ?? 1 }, uSeed: { value: def.seed ?? (def.id.charCodeAt(0) * 3.7 + def.id.length * 5.1) % 23 }, uBirth: { value: new THREE.Vector4() }, uLump: { value: 0 }, uClock: { value: 0 }, uRingK: { value: 1 }, uFade: { value: 1 }, uIce: { value: 0 }, uEra: { value: new THREE.Vector4(0, 1, 1, 1) } }
    // with real heights, real slopes replace the ones guessed from the map's shades
    const defines: Record<string, string> = {}; if (def.id === 'earth') { defines.EARTH = ''; Object.assign(U, MASK) } if (def.proc) defines['PROC_' + def.proc.toUpperCase()] = ''; if (def.bump && !DEM_BODIES.has(def.id)) defines.BUMP = ''; if (def.ring) defines.RING = ''; if (def.rocky && !def.atmo) defines.AIRLESS = ''; if (def.young) defines.YOUNG = ''; if (def.reach) defines.SHAPE = ''
    const dem = DEM_BODIES.has(def.id); if (dem) { defines.DEM = defines.NTEX = ''; U.uNz = { value: noiseTable() }; Object.assign(U, { uDem: { value: null }, uDemSize: { value: new THREE.Vector2(1, 1) }, uDemK: { value: 0 }, uFog: { value: new THREE.Vector4() }, uFogH: { value: new THREE.Vector2(0, 10) }, uPc: { value: new THREE.Vector3(1, 0, 0) }, uPe1: { value: new THREE.Vector3(0, 1, 0) }, uPe2: { value: new THREE.Vector3(0, 0, 1) }, uRho: { value: .1 }, uLift: { value: 0 }, uCamO: { value: new THREE.Vector3() }, uCell: { value: new THREE.Vector4() }, uAlt: { value: 0 } }) }
    if (hasTiles(def.id)) { defines.HD = ''; if (hasThird(def.id)) defines.HD3 = ''; Object.assign(U, tileUniforms()) }
    const mat = new THREE.ShaderMaterial({ vertexShader: S.planetVert, fragmentShader: isStar ? S.sunFrag : S.planetFrag, uniforms: U, defines }), mesh = new THREE.Mesh(this.ball, mat); group.add(mesh)
    let patch: THREE.Mesh | undefined; if (dem) { patch = new THREE.Mesh(this.patchGeo ??= patchGeometry(this.phone ? 150 : 220, this.phone ? 192 : 288), new THREE.ShaderMaterial({ vertexShader: S.terrainVert, fragmentShader: S.planetFrag, uniforms: U, defines: { ...defines, TERRAIN: '', ...!def.flat && { ROUND: '' } }, side: THREE.DoubleSide })); patch.frustumCulled = false; patch.renderOrder = -1; patch.visible = false; group.add(patch) }
    const f = def.flat ?? [1, 1, 1]; group.scale.set(def.R * f[0], def.R * f[1], def.R * f[2]); this.scene.add(group)
    const b: Body = { R0: def.R, K0: def.kelvin, M0: def.absM, def, pos: [0, 0, 0], rel: [0, 0, 0], dist: 1, px: 0, group, mesh, mat, orbitDay: 1e99, level: {}, want: 0, q: group.quaternion, fixed, star, kin: [], patch }
    if (def.atmo) { const a = def.atmo; b.atmo = new THREE.Mesh(this.shell, new THREE.ShaderMaterial({ vertexShader: S.atmoVert, fragmentShader: S.atmoFrag, defines: def.id === 'earth' ? { STEPS: 12, CLOUDS: '' } : { STEPS: 12 }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uSteps: S.STEPS_NOW, uCam: { value: new THREE.Vector3() }, uSunO: U.uSunO, uRay: { value: new THREE.Vector3(...a.ray) }, uMie: { value: new THREE.Vector3(...a.mie) }, uSunCol: U.uSunCol, uTop: { value: a.top }, uH: { value: a.H }, uG: { value: a.g }, uPow: { value: a.sun }, uFade: U.uFade, uDust: { value: 1 }, uIn: { value: 0 }, uAmb: { value: new THREE.Vector3(...(a.amb ?? [0, 0, 0])) }, uFloor: { value: 0 }, ...MASK, uClouds: U.uClouds, uTime: U.uTime, uOff: U.uOff, uCloudR: { value: 1 + 7 / def.R } } })); b.atmo.scale.setScalar(a.top * 1.003); b.atmo.renderOrder = 1; group.add(b.atmo) }
    if (def.ring) { const g = new THREE.RingGeometry(def.ring[0] * .99, def.ring[1] * 1.01, 256, 1).rotateX(-Math.PI / 2); b.ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: S.ringVert, fragmentShader: S.ringFrag, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uRing: U.uRing, uSun: U.uSun, uCenter: U.uCenter, uNorth: U.uNorth, uRingR: U.uRingR, uR: U.uR, uRingK: U.uRingK, uFlat: U.uScale, uScale: { value: new THREE.Vector3(1, 1, 1) } } })); b.ring.renderOrder = 2; b.ring.visible = false; this.scene.add(b.ring) }
    if (isStar) { b.corona = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: S.coronaVert, fragmentShader: S.coronaFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTint: U.uTint, uT: U.uT, uK: { value: 6 }, uSize: { value: def.R * 12 } } })); b.corona.frustumCulled = false; b.corona.renderOrder = 3; this.scene.add(b.corona) }
    const fam = (x: string) => x === 'sun' || x === 'proxima' ? '' : parentOf(x) && parentOf(x) !== 'proxima' ? parentOf(x) : x
    if (!isStar) b.kin = BODIES.filter(o => o.id !== def.id && o.kind !== 'star' && fam(o.id) === fam(def.id)).map(o => o.id)
    this.bodies.set(def.id, b); return b
  }
  /** Turns a catalogue star into a body that can be visited. */
  ensureStar(s: StarRec): string {
    if (s.n === 'Proxima Centauri') return 'proxima'
    const id = 'hyg' + s.i; if (this.bodies.has(id)) return id
    const kn = KNOWN[s.n], K = kn?.[1] ?? bvToK(s.bv), bc = K < 5000 ? -.3 - ((5000 - K) / 1000) ** 2 * .55 : K > 9000 ? -.2 - (K - 9000) / 6500 : -.1, R = kn?.[0] ?? Math.sqrt(10 ** (-.4 * (s.M + bc - 4.74))) / (K / 5772) ** 2, c = kToRgb(K)
    this.starMag.setX(s.i, 99); this.starMag.needsUpdate = true
    if (s.n.startsWith('H') && this.deep.sysByStar.has(s.i)) s = { ...s, n: this.deep.sys[this.deep.sysByStar.get(s.i)!][0] }
    this.addBody({ id, kind: 'star', R: R * 695700, tex: 'sun', max: 4, color: c, albedo: 1, kelvin: K, absM: s.M, temp: K - 273, name: { it: s.n, en: s.n }, desc: { it: '', en: '' } }, mul(s.p, PC), s); const sy = this.deep.sysByStar.get(s.i); if (sy !== undefined) this.deep.attach(id, sy); this.deep.made(id, () => { this.starMag.setX(s.i, this.starAbs[s.i]); this.starMag.needsUpdate = true }); this.updateBodies(); return id
  }
  starOf(id: string) { const b = this.bodies.get(id)!; const p = b.def.parent; return b.def.kind === 'star' || b.def.deep ? id : p && this.bodies.get(p)!.def.kind === 'star' ? p : 'sun' }
  posAt(id: string, day: number): V3 { const b = this.bodies.get(id)!, l = this.local(b, day, orbOf(day)); return b.def.parent ? add(this.posAt(b.def.parent, day), l) : l }
  /** Position relative to the parent: day drives cosmic motion, orb the orbital phases. */
  private local(b: Body, day: number, orb: number): V3 {
    const d = b.def; if (d.deep) return this.deep ? this.deep.posOf(d.deep, d.id, day) : d.deep.pos
    if (d.kind === 'probe') { const p = probePos(d.id, orb) ?? [0, 0, 0] as V3; return GROUND[d.id] ? this.grounded(p, orb, GROUND[d.id]) : p }
    if (b.orb) { const { a, P, ph, n } = b.orb, u = norm(cross([0, 0, 1], n)), v = cross(n, u), m = (orb / P % 1) * 2 * Math.PI + ph; return add(mul(u, Math.cos(m) * a), v, Math.sin(m) * a) }
    if (b.star || d.id === 'proxima') { const p = b.fixed ?? bodyPos('proxima', 0), i = b.star?.i; if (i === undefined || !this.vel) return p; const y = clamp(day / 365.25, -1e6, 1e6) * PC; return [p[0] + this.vel[i * 3] * y, p[1] + this.vel[i * 3 + 1] * y, p[2] + this.vel[i * 3 + 2] * y] }
    const p = b.fixed ?? relPos(d.id, orb); if (d.id !== 'moon' && d.id !== 'triton') return p; const k = d.id === 'moon' ? moonOrbit(day / YG) : tritonOrbit(day / YG); return k === 1 ? p : mul(p, k)
  }
  /** Near the Moon's ground the path of the lunar module, counted from the landing site, follows the ground as the app draws it; its middle is 2.6 m up. */
  private grounded(p: V3, orb: number, site: number): V3 { const c = this.posAt('moon', orb), r = sub(p, c), h = len(r), alt = h - site; if (alt > 15) return p; const m = this.bodies.get('moon')!, g = m.def.R + this.groundAt(m, r, 0); return add(c, r, (h + (g + alt + .0026 - h) * (1 - smooth(4, 15, alt))) / h) }
  private updateBodies() {
    for (const b of this.bodies.values()) { const l = this.local(b, this.day, this.orb); b.pos = b.def.parent ? add(this.bodies.get(b.def.parent)!.pos, l) : l }
    if (Math.abs(this.day - this.agedAt) > (this.film ? 0 : 1) || this.agedAt > 1e90 || this.bodies.size !== this.agedN) this.age()
    for (const id of this.probes.keys()) { const b = this.bodies.get(id)!; b.gone = Math.abs(this.orb - this.day) > 1 || !probePos(id, this.orb) }
  }
  private agedAt = 1e99
  private agedN = 0
  /** Applies slow changes: birth, growth and end of every body, the light of its star, Earth's eras. */
  private age() {
    this.agedAt = this.day; this.agedN = this.bodies.size; const g = this.day / YG, calm = Math.abs(g) < 5e-8
    for (const b of this.bodies.values()) if (b.def.kind === 'star') {
      const d = b.def; if (d.id !== 'sun') b.life ??= b.orb || b.R0! < 34000 ? null : STAR_LIFE[b.star?.n ?? d.name.en] ?? guessLife(b.R0! / 695700, b.K0!)
      const s = d.id === 'sun' ? sunAt(g) : b.life && !calm ? starAt(b.life, g, b.R0! / 695700, b.K0!) : null; b.form = s ? { star: s } : undefined; if (d.id === 'sun') b.life = SUN_LIFE
      d.R = s && !(calm && s.stage === 'main') ? s.R * 695700 : b.R0!; d.kelvin = s ? s.K * (d.id === 'sun' ? b.K0! / 5772 : 1) : b.K0!; d.temp = d.kelvin - 273; d.absM = Math.min(40, b.M0! - 5 * Math.log10(d.R / b.R0!) - 10 * Math.log10(d.kelvin / b.K0!)); b.gone = s ? s.gone : g < -13.55
      b.group.scale.setScalar(d.R); (b.corona!.material as THREE.ShaderMaterial).uniforms.uSize.value = d.R * 12; const c = kToRgb(d.kelvin), m = Math.max(...c); b.mat.uniforms.uTint.value.setRGB(c[0] / m, c[1] / m, c[2] / m) }
    for (const b of this.bodies.values()) {
      const d = b.def; if (d.kind === 'star') continue
      if (d.deep) { if (d.kind === 'hole') { const hs = holeAt(d.id, g); b.form = { hole: hs }; d.R = b.R0! * hs.mass } if (d.deep.gal) d.R = b.R0! * (g > -.01 ? 1 : galaxySize(ageOfDay(this.day))); else if (d.deep.neb) d.R = b.R0! * Math.max(1e-3, nebSize(d.id, 2000 + this.day / 365.25)); b.gone = g < -13.55; continue }
      const h = this.bodies.get(this.starOf(d.id))!, hs = h.form?.star, solar = h.def.id === 'sun'
      if (b.birth === undefined) { b.birth = solar ? BIRTHS[d.id] ?? null : h.life ? exoBirth(h.life, b.R0! > 2.2e4) : null; b.eaten = solar ? ENGULF[d.id] ?? Infinity : this.eatenAt(h, b.orb?.a ?? d.dist ?? 1e99) }
      const p = b.birth && !calm ? planetAt(b.birth, g) : GROWN; b.gone = h.gone || p.gone || d.since !== undefined && g < d.since || g >= b.eaten! || !!hs?.sn && !solar || d.id === 'triton' && g > TRITON_END + .004; b.form = p === GROWN ? undefined : { planet: p }
      d.R = b.R0! * p.size; const f = d.flat ?? [1, 1, 1], U = b.mat.uniforms; b.group.scale.set(d.R * f[0], d.R * f[1], d.R * f[2]); U.uR.value = d.R
      const a = b.orb?.a ?? (solar ? this.bodies.get(d.parent ?? d.id)!.def.dist : d.dist) ?? 1e12, heat = calm || !h.form ? 0 : 278 * ((h.def.R / 695700) ** 2 * (h.def.kelvin! / 5772) ** 4) ** .25 / Math.sqrt(a / AU), melt = b.birth?.gas || d.proc === 'gas' ? 0 : smooth(1000, 1700, heat) * (d.proc === 'lava' ? 0 : 1)
      U.uBirth.value.set(Math.max(p.molten, melt), 0, p.swarm * Math.min(1, p.size * 4), Math.max(p.bare, melt)); U.uLump.value = p.lump + (d.id === 'triton' ? .5 * smooth(TRITON_END - .06, TRITON_END + .004, g) : 0); U.uFade.value = p.air * (1 - melt); if (d.ring) U.uRingK.value = saturnRing(g)
      if (d.id === 'moon' || d.id === 'triton') { const k = d.id === 'moon' ? moonOrbit(g) : tritonOrbit(g); if (Math.abs(k / (this.drift[d.id] ?? 1) - 1) > .01) { this.drift[d.id] = k; b.orbitDay = 1e99 } }
    }
    const e = earthAt(g, 2000 + this.day / 365.25), u = this.bodies.get('earth')!.mat.uniforms; u.uEra.value.set(e.lava, e.ocean, e.life, e.city); u.uIce.value = e.ice; this.starU.uYears.value = this.vel ? clamp(this.day / 365.25, -1e6, 1e6) : 0
  }
  private drift: Record<string, number> = {}
  private eatenAt(h: Body, a: number) { const l = h.life; if (!l || l.end < 0 || l.end > 100) return Infinity; const R = b0(h), w = Math.min(.1 * (l.end - l.born), l.end * .9); return swallowed(a, g => starAt(l, g, R, h.K0!).R, l.end - w, l.end - 1e-12) }

  // ---------------------------------------------------------------- films of births and ends
  private told = new Map<string, Story[]>()
  stories(id: string): Story[] { let s = this.told.get(id); const b = this.bodies.get(id); if (s || !b) return s ?? []; s = storiesFor(b.def, b.R0!, b.def.kind === 'star' ? b.life ?? null : this.bodies.get(this.starOf(id))?.life ?? null, b.birth ?? null, b.eaten ?? Infinity).concat(PASSES.filter(p => p.body === id)); this.told.set(id, s); return s }
  /** Plays a story: time and camera follow its chapters; the view can still be turned and zoomed. back = time speed to resume afterwards. */
  play(s: Story, back: number | null = null) { this.closedAt = -1e9; this.disembark(); if (this.indoors) this.outdoors()
   
    if (this.voy && !this.voy.done || !this.bodies.has(s.focus)) return; this.dissolve(); this.endFilm(); this.tween = null; this.rate = 0; this.day = s.steps[0].g * YG
    if (s.kind === 'mission') { this.orb = this.day; this.film = { s: this.voice.on && !this.tour ? spoken(s, this.lang) : s, raw: s, t: 0, k: 1, paused: false, done: false, back, scale: this.scale }; this.voice.again(); this.stage(this.film, 0); this.emit(); return }
    if (s.view === 'behind' && !this.bodies.get(s.focus)!.orb) { const id = this.bodies.get(s.focus)!.def.parent ?? s.focus, P = period(id); let bd = 1e99; for (let i = 0; i < 90; i++) { const o = P * i / 90, d = len(relPos(id, o)); if (d < bd) { bd = d; this.orb = o } } } else this.orb = orbOf(this.day)
    this.genesis.restart(); this.film = { s: this.voice.on && !this.tour ? spoken(s, this.lang) : s, raw: s, t: 0, k: 1, paused: false, done: false, back, scale: this.scale }; if (!this.tour) { this.voice.wake(); this.voice.again() } this.agedAt = 1e99; this.updateBodies(); this.flyTo(s.focus, s.steps[0].cam, true); const b = this.bodies.get(s.focus)!
    if (b.def.deep) this.setOrbit(mul(norm(this.arrive(s.focus)), s.steps[0].cam)); else if (s.view === 'orbit') { // from above its path, turned so that it rounds the Sun at the top, clear of the panel
      const p = this.posAt(s.body, s.at * YG), n = norm(cross(p, this.posAt(s.body, s.at * YG + 20))), a = norm(p); this.film.k = this.w < this.h ? 1.75 : 1; this.setOrbit(mul(norm(add(mul(n, n[1] < 0 ? -.88 : .88), a, -.47)), s.steps[0].cam * this.film.k)) }
    else { let o = this.offset(), y = this.yaw; if (s.view === 'behind') { const d = sub(this.bodies.get(this.starOf(s.focus))!.pos, b.pos); y = Math.atan2(d[2], d[0]) + 2.5 } o = this.offset(y, s.view === 'behind' ? .1 : s.view === 'above' ? .42 : .3, s.steps[0].cam); this.setOrbit(o) } this.emit()
  }
  // ---------------------------------------------------------------- real missions
  private probes = new Map<string, Craft>(); private trail: { id: string; at: string; turn: boolean; T: number[]; all: OrbitLine; done: OrbitLine; tip: OrbitLine } | null = null
  /** Loads the real path of a probe, builds its model and plays its story. */
  async mission(id: string) {
    this.voice.wake()
    const g = SAGAS.find(x => x.id === id); if (g) { await this.issReady(g.craft); if (this.voy && !this.voy.done) return; if (this.sky.on) this.sky.leave(); this.issPart = ''; this.updateBodies(); this.play(sagaStory(g)); return }
    const j = JOURNEYS.find(x => x.id === id)!; await loadTrack(id); if (j.dock) await this.issReady('iss'); if (this.voy && !this.voy.done) return
    await this.makeCraft(j); this.play(this.told.get(id)![0])
  }
  /** Where a probe is today: its path so far round the Sun, or round the world it is visiting, seen from above. */
  async where(id: string) {
    const j = JOURNEYS.find(x => x.id === id)!, T = await loadTrack(id); await this.makeCraft(j); if (this.voy && !this.voy.done) return; const now = Math.min((Date.now() - 946728000000) / 864e5, T.t1 - .01)
    this.dissolve(); if (this.sky.on) this.sky.leave(); this.endFilm(); this.endPilot(); this.tween = null; this.day = this.orb = now; this.rate = 1; this.updateBodies(); const h = this.hostOf(id), leg = h && nearLeg(id, h.id, now), p = leg ? sub(probePos(id, now)!, this.posAt(h!.id, now)) : probePos(id, now)!; this.lay(id, leg ? h!.id : 'sun', leg ? now - (isRound(id) ? .066 : 4) : 0, leg ? now + (isRound(id) ? 0 : .5) : 0)
    this.flyTo(id); this.trans = null; this.setOrbit(isRound(id) ? mul(norm(add(norm(p), [0, .5, 0])), 2.4e4 * this.tall) : mul(norm([.5, 1.1, .45]), len(p) * (leg ? 6 : 2.1) * this.tall)); this.yaw = this.gYaw; this.pitch = this.gPitch; this.dist = this.gDist; this.step = { key: 'where ' + id, redo: () => { void this.where(id) } }; this.dirty = true; this.emit()
  }
  private async makeCraft(j: typeof JOURNEYS[0]) { const { id } = j; if (this.probes.has(id)) return; const c = await makeProbe(j.model, id); if (this.probes.has(id)) return; this.scene.add(c.group); if (c.base) this.scene.add(c.base.group); this.probes.set(id, c); const b = this.addBody(probeDef(j)); b.mesh.visible = false; this.told.set(id, [journeyStory(j)]); if (isRound(id)) await this.warm3(c.group) }
  // ---- the ships of the Moon missions, seen whole and in their parts, and from inside (data/cabins.ts)
  /** The mission whose ship is being visited; the moment at which it is shown. */
  vessel = ''; private vesselAt = 0
  /** Goes beside a ship, at a moment when all of it was there. */
  async board(id: string, room = '') {
    const j = JOURNEYS.find(x => x.id === id)!; if (this.vessel !== id) {
      await loadTrack(id); await this.makeCraft(j); if (this.voy && !this.voy.done) return; const c = this.probes.get(id)!, [a, z] = c.stay!; this.dissolve(); if (this.indoors) this.outdoors(); if (this.sky.on) this.sky.leave(); this.endFilm(); this.endPilot(); this.tween = null; this.trans = null; this.voy = null; if (this.ship) this.ship.group.visible = false; this.ship = null; this.onShip = false; this.away = false; this.belts.id = null; this.belts.picked = -1; this.issPart = ''
      if (isRound(id)) this.vesselAt = sunlit(a, t => norm(mul(this.posAt('earth', t), -1)), 12 / 1440, id); else { let best = -9; for (let i = 0; i <= 60; i++) { const t = a + (z - a) * i / 60, m = this.posAt('moon', t), r = sub(probePos(id, t)!, m), k = -Math.abs(dot(norm(r), norm(mul(m, -1))) - .45) - len(r) / 4e4 - Math.max(0, 1822 - len(r)) / 50; if (k > best) { best = k; this.vesselAt = t } } } // close, over the lit side but with the Sun low enough to show the relief, and not where the later missions came down to 12 km: the ground would rush by
      this.day = this.orb = this.vesselAt; this.rate = 1; this.vessel = id; this.frAt = NaN; this.focus = id; this.updateBodies(); this.step = { key: 'vessel ' + id, redo: () => { void this.board(id) } }; this.recover(); this.lookY = this.lookP = this.head = this.roll = 0; this.gaze = null; this.part(''); this.yaw = this.gYaw; this.pitch = this.gPitch; this.dist = this.gDist; this.mid = this.gMid; this.resize() }
    if (room) { const { Inside } = await import('./inside'), k = ['apollo13', 'artemis2', 'dragon', 'soyuz'].includes(id) ? id : 'apollo'; if (this.vessel !== id) return; if (this.indoors && this.inn === this.halls.get(k)) this.inn!.go(room); else { let h = this.halls.get(k); if (!h) { const { kit } = await import('./cabins'); h = new Inside(kit(id), undefined, id); h.onPass = () => { this.meltAt = -1; this.dissolve() }; this.halls.set(k, h); if (this.weak) h.plain(); this.scene.add(h.group) } if (this.vessel !== id) return; this.dissolve(); this.haste = 0; this.inn = h; this.indoors = true; h.start(room, id); this.resize() } }
    this.dirty = true; this.emit()
  }
  /** Back to the card of the mission, or gone elsewhere. */
  private disembark() { if (!this.vessel) return; if (this.indoors) this.outdoors(); this.vessel = this.issPart = ''; this.frAt = NaN; this.probes.get(this.focus)?.hot?.(''); this.resize() }
  /** Turns to a part of the ship, lit up, or to all of it. */
  private part(id: string) {
    const c = this.probes.get(this.vessel)!, p = pieces(this.vessel).find(x => x.id === id), r = 2 * Math.PI, f = norm(p?.from ?? (this.vessel === 'artemis2' ? [.85, .35, -.5] : [.95, .3, .3])), y = Math.atan2(f[2], f[0]); this.issPart = p ? id : ''; c.hot!(this.issPart); const m = v3(c.at!(this.issPart)).applyQuaternion(HULL_Q); this.gMid = [m.x, m.y, m.z]; this.gDist = (p?.far ?? (this.vessel === 'artemis2' ? 34 : ALONE.has(this.vessel) ? 23 : 30)) / 1000 * (this.w < this.h ? 1.6 : 1.1); this.gYaw = this.yaw + ((y - this.yaw + 3 * Math.PI) % r + r) % r - Math.PI; this.gPitch = Math.asin(f[1]); this.lookY = this.lookP = this.roll = this.head = 0; this.dirty = true; this.emit()
  }
  /** The axes one looks along beside the ship: its nose ahead, the Moon below. */
  private hullQ() { const id = this.vessel, below = isRound(id) ? 'earth' : 'moon', at = (t: number) => sub(probePos(id, t) ?? probePos(id, this.vesselAt)!, this.posAt(below, t)), h = 5 / 86400, z = norm(sub(at(this.orb + h), at(this.orb - h))), d = norm(mul(at(this.orb), -1)), y = norm(add(d, z, -dot(d, z))).map(k => -k) as V3; return new THREE.Matrix4().makeBasis(v3(cross(y, z)), v3(y), v3(z)) }
  /** The axes of the room one is in: the lunar module hangs from the nose of the capsule by its roof. */
  private get cq() { const q = this.fr; if (!q || !this.vessel) return q; const c = q.clone().multiply(HULL_Q); return this.inn?.room === 'lm' ? c.multiply(LM_Q) : c }
  private halls = new Map<string, Inside>()
  // ---- the Space Station: always there once called, with the Earth below
  /** The two stations people live on, and the one in view. */ private habs: Partial<Record<Hab, StationModel>> = {}; private get homed() { return isHab(this.focus) } /** The view turns with what flies round the Earth, station or ship. */ private get tied() { return this.homed || isRound(this.focus) } get hab(): Hab { return this.focus === 'css' ? 'css' : 'iss' } private get iss() { return this.habs[this.hab] ?? null } private rounds: Partial<Record<Hab, { line: OrbitLine; day: number }>> = {}; private get issOrbit() { return this.rounds[this.hab] } private frAt = NaN; private frOf = ''; private frQ = new THREE.Quaternion(); /** the part being visited, and the middle of the view in metres from the middle of the Station */ issPart = ''; private mid: V3 = [0, 0, 0]; private gMid: V3 = [0, 0, 0]
  private async issReady(c: Hab = 'iss') {
    void this.sky.night.loadOrbit(c).then(() => { this.frAt = NaN; const o = this.rounds[c]; if (o) o.day = 1e99; this.dirty = true }); if (!this.habs[c]) { const m = await (c === 'css' ? makeTiangong() : makeStation()), I = HABS[c].info; if (!this.habs[c]) { this.habs[c] = m; this.scene.add(m.group); this.probes.set(c, m as unknown as Craft); const b = this.addBody({ id: c, kind: 'probe', R: .003, color: [1, .95, .85], albedo: .5, name: I.name, desc: I.about }); b.mesh.visible = false; this.told.set(c, sagasOf(c).map(sagaStory)); await this.warm3(m.group) } }
  }
  /** Gets the looks of an object ready beside the picture. Some graphics cards never say they have finished: after a few seconds one goes on all the same, and at worst the picture stops for a moment. */
  private mum = false
  private compiled(o: THREE.Object3D): Promise<unknown> { let t = 0; return Promise.race([this.renderer.compileAsync(o, this.cam, this.scene), new Promise(f => { t = window.setTimeout(() => { this.mum = true; f(0) }, this.mum ? 200 : 5000) })]).finally(() => clearTimeout(t)) }
  /** Sends the whole Station to the graphics card, pieces of every date included, before it is seen: doing it as each piece appears stops the picture for a moment. */
  private async warm3(g: THREE.Object3D) {
    const r = this.renderer, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), into = <T,>(f: () => T) => { const was = r.getRenderTarget(), hid: THREE.Object3D[] = []; g.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true } }); r.setRenderTarget(rt); const x = f(); r.setRenderTarget(was); for (const o of hid) o.visible = false; return x }, prep = (o: THREE.Object3D) => r.extensions.has('KHR_parallel_shader_compile') ? this.compiled(o) : r.compile(o, this.cam, this.scene)
    try { await into(() => prep(g)); for (const id of ['sun', 'moon']) { const b = this.bodies.get(id); /* they come into view halfway through */ for (const o of [b?.group, b?.corona]) if (o) await into(() => prep(o)) } const cull: THREE.Object3D[] = []; g.traverse(o => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false } }); into(() => r.render(this.scene, this.cam)); for (const o of cull) o.frustumCulled = true } catch (x) { console.warn('station', x) } rt.dispose(); this.dirty = true
  }
  async station(c: Hab = 'iss') {
    const wait = new Promise(f => setTimeout(f, 2500)); await this.issReady(c); if (!this.sky.night.orbits[c]) await Promise.race([this.sky.night.loadOrbit(c), wait]); if (this.voy && !this.voy.done) return; if (!stationPos(this.orb, c) || Math.abs(this.orb - this.day) > 1) { this.setDay((Date.now() - 946728000000) / 864e5); this.rate = 1 } this.updateBodies(); if (this.sky.on) this.sky.leave(); this.issPart = ''; this.gMid = [0, 0, 0]; this.flyTo(c)
  }
  /** Inside the Station: made when first asked for. */
  private inn: Inside | null = null; private indoors = false; /** nothing of the outside is in view: only the room is drawn */ private blind = false; /** where the windows are in the picture */ private gap: [number, number, number, number] | null = null
  /** Goes in, or to another room if already there. */
  async enter(id = 'unity') {
    const c = houseOf(id); if (this.vessel) this.disembark(); if (this.indoors) { if (this.inn!.craft === c) { this.inn!.go(id); this.dirty = true; this.emit(); return } this.outdoors() } await this.issReady(c); if (!this.sky.night.orbits[c]) await Promise.race([this.sky.night.loadOrbit(c), new Promise(f => setTimeout(f, 2500))]); if (this.voy && !this.voy.done) return; if (this.sky.on) this.sky.leave(); this.endFilm(); this.endPilot(); this.haste = 0; this.tween = null; this.trans = null; this.voy = null; if (this.ship) this.ship.group.visible = false; this.ship = null; this.onShip = false; this.away = false; this.belts.id = null; this.belts.picked = -1
    { const { Inside } = await import('./inside'); let h = this.halls.get(c); if (!h) { this.halls.set(c, h = c === 'css' ? new Inside(undefined, (await import('./palace')).palace()) : new Inside()); if (this.weak) h.plain(); this.scene.add(h.group) } this.inn = h } if (!stationPos(this.orb, c) || Math.abs(this.orb - (Date.now() - 946728000000) / 864e5) > 1) this.setDay((Date.now() - 946728000000) / 864e5); this.rate = 1; this.issPart = ''; this.focus = c; this.dist = this.gDist = .1; this.mid = this.gMid = [0, 0, 0]; this.indoors = true; this.inn.start(id, c); this.updateBodies(); this.recover(); this.resize(); this.dirty = true; this.emit()
  }
  /** Out again, beside the whole Station. */
  exit() { if (!this.indoors) return; this.outdoors(); this.visit(''); this.yaw = this.gYaw; this.pitch = this.gPitch; this.dist = this.gDist; this.mid = this.gMid; this.resize(); this.emit() }
  private outdoors() { this.indoors = this.blind = false; if (this.inn) this.inn.group.visible = false; for (const c in this.habs) { this.habs[c as Hab]!.hide([]); this.habs[c as Hab]!.beyond(false) } this.soften(1); this.out?.halves(false, [this.composer.renderTarget1, this.composer.renderTarget2]) }
  /** How fast the view is moving, evened out: 0 still, 1 fast. */
  private haste = 0
  /** The share of the sides of both pictures that is drawn, inside the Station: nobody can see the detail of what runs past. */
  private soften(k: number) { const o = this.out; if (!o) return; o.part.set(k * this.shared, k * this.thin); k *= this.shared; for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) t.viewport.set(0, 0, Math.round(t.width * k), Math.round(t.height * k)) }
  /** A ship beside the Station: the sharp picture fills the screen, and on a phone it is drawn with fewer points while the ground runs. */
  private thin = 1
  spot(id: string) { this.inn?.see(id); this.dirty = true; this.emit() }
  /** Places on the screen of what can be tapped in this room. */
  marks() { if (!this.indoors || !this.inn) return []; const q = this.cq, b = this.bodies.get(this.focus)!; if (!q) return []; return this.inn.marks().map(m => { const p = v3(m.p).multiplyScalar(.001).applyQuaternion(q), [x, y, ok] = this.project(add(b.rel, [p.x, p.y, p.z])); return { ...m, x, y, ok } }) }
  /** Where one floats: ahead and left in metres, and which way one looks. */
  floating() { const i = this.inn!; return { p: i.pos, yaw: i.yaw, pitch: i.pitch } }
  /** The Station as it is on this day; while a part is visited, as it was when that part had just been added, with the part lit up. */
  private issStage(c = this.hab) { const p = this.film || c !== this.focus ? undefined : HABS[c].parts.find(x => x.id === this.issPart); this.habs[c]!.hot(p?.hot ?? []); this.habs[c]!.set(p?.on ?? this.orb) }
  /** Goes to a part of it; none: back to the whole. */
  visit(id: string) { if (this.vessel) { this.part(id); return } const p = HABS[this.hab].parts.find(x => x.id === id); if (!this.homed || !this.iss) return; if (p && !stationPos(this.orb, this.hab)) { this.setDay((Date.now() - 946728000000) / 864e5); this.rate = 1 } this.issPart = p ? id : ''; this.issStage(); if (!p) { const a = this.turned(this.arrive(this.hab), true), r = 2 * Math.PI; this.gMid = [0, 0, 0]; this.gDist = this.issFar; this.gYaw = this.yaw + ((Math.atan2(a[2], a[0]) - this.yaw + 3 * Math.PI) % r + r) % r - Math.PI; this.gPitch = Math.asin(a[1] / len(a)); this.dirty = true; this.emit(); return } this.gMid = this.iss.at(p.at); this.gDist = p.far / 1000 * (this.w < this.h ? 1.7 : 1.15); const f = norm(p.from), y = Math.atan2(f[2], f[0]), r = 2 * Math.PI; this.gYaw = this.yaw + ((y - this.yaw + 3 * Math.PI) % r + r) % r - Math.PI; this.gPitch = Math.asin(f[1]); this.lookY = this.lookP = this.roll = this.head = 0; this.dirty = true; this.emit() }
  private get issFar() { return (this.w < this.h ? .24 : .17) * (this.hab === 'css' ? .6 : 1) }
  /** Turned with the Station: left, up and ahead become x, y and z. Only while it is the middle of the view. */
  private get fr() { if (this.vessel && this.focus === this.vessel && !this.onShip && !this.film) { if (this.frAt !== this.orb) { this.frAt = this.orb; this.frQ.setFromRotationMatrix(this.hullQ()) } return this.frQ } if (!this.tied || this.onShip) return null; if (this.frAt !== this.orb || this.frOf !== this.focus) { const s = stance(this.orb, this.focus); if (!s) return null; this.frAt = this.orb; this.frOf = this.focus; this.frQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(s.left), v3(s.up), v3(s.ahead))) } return this.frQ }
  private turned(v: V3, back = false): V3 { const q = this.fr; if (!q) return v; const o = v3(v).applyQuaternion(back ? q.clone().invert() : q); return [o.x, o.y, o.z] }
  stationNow(c = this.hab) { return stationNow(this.orb, norm(mul(this.posAt('earth', this.day), -1)), c) }
  /** One turn of its orbit, as it is around now. */
  private issLine(c: Hab) {
    const e = this.bodies.get('earth')!, b = this.bodies.get(c)!, d = this.homed ? this.dist : e.dist, k = b.gone || !this.view?.orbits || this.film || this.onShip || this.sky.on || this.focus !== c && this.focus !== 'earth' ? 0 : smooth(20, 400, d) * (1 - smooth(6e4, 2e5, d)); let o = this.rounds[c]; if (k < .01) { if (o) o.line.visible = false; return }
    o ??= this.rounds[c] = { line: new OrbitLine(c === 'css' ? new THREE.Color(1, .55, .45) : new THREE.Color(1, .8, .5), this.lineRes, this.lineW), day: 1e99 }; if (!o.line.parent) this.scene.add(o.line); if (Math.abs(this.orb - o.day) > .02) { o.day = this.orb; const v = new Float32Array(241 * 3); for (let i = 0; i <= 240; i++) v.set(stationPos(this.orb + (i / 240 - .5) / 15.5, c) ?? [0, 0, 0], i * 3); o.line.path(v) } o.line.visible = true; o.line.position.set(...e.rel); o.line.material.uniforms.uA.value = .6 * k
  }
  /** Closes the story and stays beside the probe, with time running as usual. */
  ride(id: string) { const near = this.focus === id; this.endFilm(); if (!near) this.flyTo(id, .016); this.rate = 1; this.emit() }
  /** A chapter beside the Space Station: the view is tied to it, and goes from one side to another. */
  private stageIss(f: Film, i: number, on: boolean) {
    const s = f.s.steps[i], c = s.scene!; f.scene = i; f.aim = undefined; f.wide = 0; f.beat = undefined; f.phi = undefined; if (!on) { this.dissolve(); this.trans = this.tween = null; this.voy = null; this.endPilot(); this.onShip = false; this.focus = f.s.body }
    f.base = c.built || c.run ? sunlit(s.g * YG, t => norm(mul(this.posAt('earth', t), -1)), c.run ? c.run / 86400 : undefined, f.s.body) : s.g * YG; this.day = this.orb = f.base; this.frAt = NaN; this.updateBodies(); this.gMid = c.part ? this.iss!.at(c.part) : c.mid ?? [0, 0, 0]; if (!on) { this.mid = this.gMid; this.lookY = this.lookP = this.head = this.roll = 0; this.gaze = null; const v = norm(c.view!); this.yaw = this.gYaw = Math.atan2(v[2], v[0]); this.pitch = this.gPitch = Math.asin(v[1]); this.dist = this.gDist = s.cam * this.tall }
    f.look = norm(c.view!)
  }
  private runIss(f: Film, i: number, k: number) {
    const s = f.s.steps[i], c = s.scene!; if (f.scene !== i) this.stageIss(f, i, f.scene === i - 1 && !c.built && !c.run && Math.abs(f.s.steps[i - 1].scene!.to - s.g * YG) < 1e-4 && f.s.steps[i - 1].scene!.at === 'station'); this.day = this.orb = f.base! + (c.run ? c.run / 86400 : c.built ? f.s.body === 'css' ? s.sec / 8640 /* ten times faster than real: the ground runs by gently */ : 5 / 1440 : c.to - s.g * YG) * k; const v = norm(lerp(norm(c.view!), norm(c.view1!), smooth(0, 1, k))), w = f.look!, r = 2 * Math.PI, dy = ((Math.atan2(v[2], v[0]) - Math.atan2(w[2], w[0]) + 3 * Math.PI) % r + r) % r - Math.PI, dp = Math.asin(v[1]) - Math.asin(w[1]); f.look = v
    this.yaw += dy; this.gYaw += dy; this.pitch += dp; this.gPitch = clamp(this.gPitch + dp, -1.5, 1.5); f.built = c.built && c.built[0] + (c.built[1] - c.built[0]) * Math.min(1, k * 1.25); this.gDist = Math.max(s.cam * (c.cam1 / s.cam) ** smooth(0, 1, k) * this.tall * f.k, this.minDist(f.s.body))
  }
  /** Enters a chapter of a mission: date, viewpoint and trail; joined to the one before when only time goes on. */
  private stage(f: Film, i: number) {
    if (f.s.steps[i].scene!.at === 'station') { this.stageIss(f, i, false); return }
    const S = f.s.steps, s = S[i], c = s.scene!, p = f.scene !== undefined ? S[f.scene] : undefined, on = !!p && f.scene === i - 1 && p.scene!.at === c.at && p.scene!.look === c.look && Math.abs(p.scene!.to - s.g * YG) < 1; f.scene = i; f.aim = undefined; f.wide = 0; f.beat = c.flow ? this.glide(f.s.body, s.g * YG, c.to) : c.at === 'probe' && c.look ? this.pass(f.s.body, c.look, s.g * YG, c.to) : c.at === 'sun' || c.at === 'probe' || c.ease ? undefined : this.beat(f.s.body, c.at, s.g * YG, c.to); f.phi = c.turn ? this.phi(s.g * YG) : undefined
    if (!on) { this.dissolve(); this.trans = this.tween = null; this.voy = null; this.endPilot(); this.onShip = false; this.focus = c.at === 'probe' ? f.s.body : c.at } if (GROUND[f.s.body]) { const m = rotation('moon', this.orb); this.bodies.get('moon')!.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(m.prime), v3(m.north), v3(cross(m.prime, m.north)))) } /* after a jump in time the ground is already where it must be */ this.updateBodies(); this.lay(f.s.body, c.at, c.since ?? s.g * YG, c.to, c.turn); if (on) return
    if (c.at === 'probe') { this.dist = this.gDist = s.cam; this.lookY = this.lookP = this.head = this.roll = 0; this.gaze = null; this.beside(f, c, true); return }
    const up: V3 = [0, 1, 0]; if (c.at === 'sun') { const m = probePos(f.s.body, c.to)!, a = Math.atan2(m[2], m[0]) + 1.9; this.setOrbit(mul(norm([Math.cos(a) * .75, .8, Math.sin(a) * .75]), s.cam * this.tall)); return }
    // round a body: from the side the Sun lights, far enough out of the plane of the path to see its shape
    const C = this.posAt(c.at, this.day), L = norm(mul(C, -1)), T = [.25, .5, .75].map(k => s.g * YG + (c.to - s.g * YG) * k).map(t => sub(probePos(f.s.body, t)!, this.posAt(c.at, t))), n0 = norm(cross(sub(T[1], T[0]), sub(T[2], T[1]))), n = dot(n0, add(L, up, .4)) < 0 ? mul(n0, -1) : n0
    this.setOrbit(mul(norm(add(mul(n, .75), c.at === 'earth' && len(C) < 1 ? up : L, .75)), s.cam * this.tall))
  }
  /** Round a body time slows down where the probe is close and fast, or it would flash past. */
  private beat(id: string, at: string, a: number, b: number) { const L = nearLeg(id, at, (a + b) / 2); if (!L) return; const t = moments(L, a, b, 2000), r = t.map(x => len(sub(probePos(id, x)!, this.posAt(at, x)))), w = [0]; for (let i = 1; i < t.length; i++) w.push(w[i - 1] + (t[i] - t[i - 1]) * 2 / (r[i] + r[i - 1])); const z = w[w.length - 1]; return { t, w: w.map(x => x / z) } }
  /** Beside a probe that skims a world: the view turns with it, so time is spread to make it turn evenly, wherever the closest point falls. */
  private pass(id: string, look: string, a: number, b: number) {
    const k = this.bodies.get(look)?.def.kind; if (GROUND[id] || id === 'apollo13' || k !== 'planet' && k !== 'moon' && k !== 'dwarf' || b - a > 3 || !nearLeg(id, look, a + 1e-3) || !nearLeg(id, look, b - 1e-3)) return
    const n = 400, t = [a], w = [0], at = (x: number) => sub(probePos(id, x)!, this.posAt(look, x)); let p = at(a), g: number[] = []; for (let i = 1; i <= n; i++) { const x = a + (b - a) * i / n, q = at(x); g.push(len(sub(norm(q), norm(p))) + Math.abs(Math.log(len(q) / len(p))) * .6); t.push(x); p = q } const m = g.reduce((s, x) => s + x, 0) / n
    g = g.map(x => x + m * .15); for (let k = 0; k < 2; k++) g = g.map((_, i) => { let s = 0; for (let j = -8; j <= 8; j++) s += g[clamp(i + j, 0, n - 1)]; return s / 17 }); for (const x of g) w.push(w[w.length - 1] + x); return { t, w: w.map(x => x / w[n]) }
  }
  /** Beside a ship that lands on the Moon or leaves it, time is spread by how fast the ground goes by, seen from that height: in an even run it would jump by several degrees at every picture. */
  private glide(id: string, a: number, b: number) {
    const n = Math.ceil((b - a) * 86400 * 3), t: number[] = [], w = [0], at = (x: number) => { const r = sub(probePos(id, x)!, this.posAt('moon', x)), m = rotation('moon', x), h = len(r); return { h, d: [dot(r, m.prime) / h, dot(r, m.north) / h, dot(r, cross(m.prime, m.north)) / h] as V3 } }; let p = at(a); t.push(a); let g: number[] = []
    for (let i = 1; i <= n; i++) { const x = a + (b - a) * i / n, q = at(x), h = Math.max(0, (p.h + q.h) / 2 - GROUND[id]) + .015; g.push(Math.hypot(len(sub(q.d, p.d)) * q.h, q.h - p.h) / h + .007); t.push(x); p = q }
    for (let k = 0; k < 2; k++) g = g.map((_, i) => { let m = 0; for (let j = -9; j <= 9; j++) m += g[clamp(i + j, 0, n - 1)]; return m / 19 }) // the pace itself changes gradually
    for (const x of g) w.push(w[w.length - 1] + x)
    return { t, w: w.map(x => x / w[n]) }
  }
  /** Direction of Earth from the Sun, as an angle on the plane of the planets. */
  private phi(t: number) { const p = this.posAt('earth', t); return Math.atan2(p[2], p[0]) }
  /** How far the view must be from the body in the middle to keep the probe well inside the picture. */
  private room(id: string, at: string) { const p = sub(this.posAt(id, this.day), this.posAt(at, this.day)), o = this.offset(this.yaw, this.pitch, 1), r = norm(cross([0, 1, 0], o)), u = cross(o, r), v = Math.tan(this.cam.fov * Math.PI / 360), h = v * this.w / this.h, d = dot(p, o); return Math.max(d * 1.3, d + Math.abs(dot(p, r)) / (h * .62), d + Math.abs(dot(p, u)) / (v * 1.7 * this.free)) }
  /** Speed of the stories of missions, 1 = as written. */
  pace = 1
  setPace(x: number) { this.pace = x; this.emit() }
  /** The body in whose neighbourhood a probe is, if any. */
  hostOf(id: string) { const b = this.bodies.get(id); if (!b || b.gone) return null; let best: { id: string; d: number } | null = null, q = 300; for (const o of this.bodies.values()) { if (o === b || o.gone || o.def.deep || o.def.kind === 'probe' || o.star || o.def.id === 'proxima') continue; const d = len(sub(o.pos, b.pos)), x = d / o.def.R; if (x < q && (o.def.kind !== 'star' || x < 40)) { q = x; best = { id: o.def.id, d: Math.max(0, d - o.def.R) } } } return best }
  /** Upright screens need a step back to fit the same scene. */
  private get tall() { return this.w < this.h ? 1.5 : 1 }
  /** Keeps the camera beside the probe with a body behind it, slightly to one side; what the viewer turned by hand stays. */
  private beside(f: Film, c: NonNullable<Story['steps'][0]['scene']>, first = false, dt = 0) {
    let d = norm(sub(this.posAt(f.s.body, this.day), this.posAt(c.look!, this.day))); const n = c.level ? norm(sub(this.posAt(f.s.body, this.day), this.posAt('moon', this.day))) : d, side = this.tall > 1; if (c.level) d = norm(add(add(d, norm(cross(n, d)), side ? .14 : .3), n, side ? .11 : .1)); if (c.tip) { const s = norm(mul(this.posAt(f.s.body, this.day), -1)), e = norm(add(sub(s, mul(n, dot(s, n))), cross(n, [0, 1, 0]), .3)); d = norm(add(mul(n, Math.cos(c.tip)), norm(add(mul(e, .75), cross(n, e), .66)), Math.sin(c.tip))) } // leaning towards the horizon, on the sunlit side
    const tall = this.tall > 1, y = Math.atan2(d[2], d[0]) + (c.level ? 0 : tall ? .13 : .3), p = clamp(Math.asin(d[1]) + (c.level ? 0 : tall ? .16 : .12), -1.35, 1.35), a = f.aim, r = Math.PI * 2, dy = a ? clamp(((y - a[0] + 3 * Math.PI) % r + r) % r - Math.PI, -.9 * dt, .9 * dt) : 0 /* over a pole the direction would whip round: the view catches up gently */, dp = a ? p - a[1] : 0; f.aim = [a ? a[0] + dy : y, p]
    if (first) { this.yaw = this.gYaw = y; this.pitch = this.gPitch = p } else { this.yaw += dy; this.gYaw += dy; this.pitch += dp; this.gPitch += dp }
    if (c.tip || c.level) { this.roll = 0; const v = v3(n).applyQuaternion(this.lookQ(mul(this.offset(), -1)).invert()); this.roll = Math.atan2(-v.x, v.y) } // the ground stays below
  }
  /** Lays out the path to draw: the whole journey round the Sun, or a stretch round the body in view. */
  private lay(id: string, at: string, t0: number, t1: number, turn = false) {
    const K = TRACKS.get(id)!, leg = at === 'sun' || at === 'probe' ? undefined : nearLeg(id, at, (t0 + t1) / 2), c = leg ? at : 'sun', T = leg ? moments(leg, Math.max(t0, leg.t[0]), Math.min(t1, leg.t[leg.t.length - 1]), 1500) : moments(K.sun, K.t0, Math.min(K.t1, Math.max((Date.now() - 946728000000) / 864e5, t1, K.t0 + 1)), 1500)
    const v = new Float32Array(T.length * 3); T.forEach((t, i) => { let p = leg ? sub(probePos(id, t)!, this.posAt(at, t)) : probePos(id, t)!; if (turn) p = spin(p, -this.phi(t)); v.set(p, i * 3) }); const mk = () => { const l = new OrbitLine(new THREE.Color(1, .66, .25), this.lineRes, this.lineW); this.scene.add(l); return l }, q = this.trail ?? { all: mk(), done: mk(), tip: mk() }
    q.all.path(v); q.done.path(v.slice()); q.tip.path(new Float32Array(6)); this.trail = { id, at: c, turn, T, all: q.all, done: q.done, tip: q.tip }
  }
  /** Which way an Apollo ship points at a moment. */
  private heads(id: string, way: 'way' | 'stand' | 'climb', day: number): V3 { const o = len(sub(probePos(id, day)!, this.posAt('moon', day))) < 6e4 ? 'moon' : 'earth', h = 5 / 86400, at = (t: number) => sub(probePos(id, t) ?? probePos(id, day)!, this.posAt(o, t)), v = mul(sub(at(day + h), at(day - h)), .1), up = norm(at(day)); return way === 'way' ? norm(v) : norm(add(up, v, way === 'stand' ? -1.3 : .9)) }
  /** The lower half of the lunar module stays where it landed when the upper half leaves. */
  private feet = new Map<string, { p: V3; q: THREE.Quaternion }>()
  private leftBehind(id: string, c: Craft, b: Body) {
    const s = c.base!, moon = this.bodies.get('moon')!, frame = (t: number) => { const m = rotation('moon', t); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(m.prime), v3(m.north), v3(cross(m.prime, m.north)))) }; let on = !b.gone && this.orb >= s.up && this.orb < s.to; c.spread = 0; if (on) { const q = frame(this.orb)
      let f = this.feet.get(id); if (!f || !moon.dem) { const t = s.up - .5 / 86400, w = frame(t).invert(), raw = sub(probePos(id, t)!, this.posAt('moon', t)), p = v3(norm(raw)).applyQuaternion(w); p.multiplyScalar(moon.dem ? len(raw) - GROUND[id] + .0026 + moon.def.R + heightAt(moon.dem, p.x, p.y, p.z) : len(raw)); f = { p: [p.x, p.y, p.z], q: w.multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(v3(this.heads(id, 'stand', t)), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)))) }; if (moon.dem) this.feet.set(id, f) }
      const p = v3(f.p).applyQuaternion(q), r = add(sub(moon.pos, b.pos), [p.x, p.y, p.z]), at = add(b.rel, r), d = len(r); on = len(at) < 40; s.group.position.set(...at); s.group.quaternion.copy(q).multiply(f.q); if (d < .06) c.spread = d * 1000 } s.group.visible = on }
  private placeProbes() {
    const f = this.bodies.get(this.focus)!; for (const c in this.habs) this.issLine(c as Hab); for (const [id, c] of this.probes) { const b = this.bodies.get(id)!, on = !b.gone && b.dist < 40; b.mesh.visible = false; c.group.visible = on; if (c.base) this.leftBehind(id, c, b); if (!on) continue
      if (isHab(id)) { const M = this.habs[id]!, s = stance(this.orb, id), S = norm(mul(b.pos, -1)), lit = this.stationNow(id)?.lit ?? 1; if (!s) continue; { const B = this.film?.s.body === id ? this.film.built : undefined, C = this.film?.s.steps[this.film.scene ?? 0]?.scene?.built; if (B !== undefined && C) { M.hot([]); M.set(B, (C[1] - C[0]) * .13, C[1]) } else this.issStage(id) } M.sun([dot(S, s.left), dot(S, s.up), dot(S, s.ahead)]); c.group.position.set(...b.rel); c.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(s.left), v3(s.up), v3(s.ahead))); if (this.indoors && id === this.inn!.craft) { /* from some windows the rest of the Station can be seen outside */ const g = this.inn!.group, out = this.blind || this.inn!.room === 'cupola' && this.inn!.pos[1] > -1.5 ? undefined : BALCONY[this.inn!.room]; g.visible = true; g.position.copy(c.group.position); g.quaternion.copy(c.group.quaternion); M.beyond(true); if (out) M.hide(out); c.group.visible = !!out } if (!this.ship) { this.light.position.set(...S); this.light.color.setRGB(1, .98 - .25 * (1 - lit), .95 - .4 * (1 - lit)); this.light.intensity = 3.4 * lit; this.scene.environmentIntensity = .1 + .14 * lit } continue }
      const face = JOURNEYS.find(j => j.id === id)!.face, way = c.set?.(this.orb), tied = isRound(id) && id !== this.vessel ? stance(this.orb, id) : null; let to = norm(sub(face === 'sun' ? [0, 0, 0] : this.bodies.get('earth')!.pos, b.pos))
      if (way && !tied) to = this.heads(id, way, this.orb)
      c.group.position.set(...b.rel); if (id === this.vessel && this.fr) { c.hot!(this.issPart); c.group.quaternion.copy(this.fr).multiply(HULL_Q); if (this.indoors) { c.group.visible = false; const g = this.inn!.group; g.visible = true; g.position.copy(c.group.position); g.quaternion.copy(this.cq!) } } else if (tied) { c.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(tied.left), v3(tied.up), v3(tied.ahead))); if (c.pose) c.group.quaternion.multiply(c.pose(this.orb)) } else { c.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(v3(to), new THREE.Vector3(), new THREE.Vector3(0, 1, 0))) }
      const L = norm(mul(b.pos, -1)); if (!this.ship && isRound(id)) { if (id === this.focus) { const lit = stationNow(this.orb, norm(mul(this.posAt('earth', this.day), -1)), id)?.lit ?? 1; this.light.position.set(...L); this.light.color.setRGB(1, .98 - .25 * (1 - lit), .95 - .4 * (1 - lit)); this.light.intensity = 3.4 * lit; this.scene.environmentIntensity = .24 + .1 * (1 - lit) /* by night one must still see it */ } } else if (!this.ship) { this.light.position.set(...L); this.light.color.setRGB(1, .98, .95); this.light.intensity = .6 + 3 / (1 + len(b.pos) / (150 * AU)); this.scene.environmentIntensity = .22 } }
    const q = this.trail; if (!q) return; const b = this.bodies.get(q.id)!, c = this.bodies.get(q.at)!, o = this.film?.s.body === q.id || f.def.id === q.id, show = o && this.film?.s.steps[this.film.scene ?? 0]?.scene?.at !== 'probe' && !(this.focus === q.id && this.dist < (q.at === 'sun' ? 1e6 : 2e3)) && !b.gone; q.all.visible = q.done.visible = q.tip.visible = show; if (!show) return
    let n = 0; while (n < q.T.length && q.T[n] <= this.orb) n++; const phi = q.turn ? this.phi(this.orb) : 0; for (const l of [q.all, q.done, q.tip]) { l.position.set(...c.rel); l.rotation.y = -phi } q.all.material.uniforms.uA.value = .22; q.done.material.uniforms.uA.value = q.tip.material.uniforms.uA.value = .95; q.done.geometry.instanceCount = Math.max(0, n - 1); q.done.visible = n > 1; q.tip.visible = n > 0 && n < q.T.length
    if (q.tip.visible) { const a = q.all.geometry.getAttribute('A') as THREE.InterleavedBufferAttribute, i = (n - 1) * 3, p = q.turn ? spin(sub(b.pos, c.pos), -phi) : sub(b.pos, c.pos); (q.tip.geometry.getAttribute('A') as THREE.InterleavedBufferAttribute).data.array.set(a.data.array.slice(i, i + 3), 0); q.tip.tip(p) }
  }
  /** The date is about to jump: a copy of the last picture lies over the new one and fades away. */
  private meltAt = -1
  private dissolve() {
    if (this.photo || this.meltAt === this.T) return; const c = document.createElement('canvas'), s = this.canvas, g = c.getContext('2d'); if (!g || !s.width) return; this.meltAt = this.T
    this.composer.render(); c.width = s.width; c.height = s.height; g.drawImage(s, 0, 0); c.className = 'melt'; s.parentElement!.querySelector('.melt')?.remove(); s.after(c); c.addEventListener('animationend', () => c.remove()); setTimeout(() => c.remove(), 4000)
  }
  endFilm() { this.sky.leave(); if (!this.guiding) { this.tour = null; this.ahead = this.primed = '' } const f = this.film; if (!f) return; this.film = null; if (!this.phone && this.scale < f.scale) { this.scale = f.scale; this.times = []; this.resize() } if (f.t > 5) this.recover() }
  /** When a film or a tour was last closed on purpose, not left for another place. */
  closedAt = -1e9
  /** The way back to the film or tour on screen, at the very moment it is now. */
  bookmark(): (() => void) | null {
    const t = this.tour, f = this.film; if (t) { const { id } = t.d, i = t.i; return () => { this.playTour(id); if (i > 0) this.tourGo(i) } }
    if (!f) return null; const { raw, back, pace, paused } = { ...f, pace: this.pace }, S = f.s.steps; let i = 0, x = f.done ? 0 : f.t; while (i < S.length - 1 && x >= S[i].sec) x -= S[i++].sec; const k = x / S[i].sec; return () => { this.play(raw, back); if (!this.film) return; if (i) this.chapter(i); this.film.t += k * this.film.s.steps[i].sec; this.film.paused = paused; this.pace = pace; this.emit() } }
  stopFilm() { this.closedAt = performance.now(); this.endFilm(); this.emit() }
  pauseFilm() { const f = this.film; if (!f) return; if (f.done) { this.play(f.raw, f.back); return } f.paused = !f.paused; this.emit() }
  /** Jumps to a chapter. */
  chapter(i: number) { const f = this.film; if (!f) return; if (!this.tour) this.voice.again(); f.done = false; f.t = f.s.steps.slice(0, clamp(i, 0, f.s.steps.length - 1)).reduce((a, x) => a + x.sec, 0) + 1e-3; this.emit() }
  private runFilm(f: Film, dt: number) {
    const S = f.s.steps; if (!f.paused && !f.done && (!this.trans || this.trans.k > .6)) { const q = f.s.kind === 'mission' ? f.even = (f.even ?? 1 / 60) + (Math.min(dt, .05) - (f.even ?? 1 / 60)) * .12 : dt /* the ground runs fast below, and planets race round the Sun: small differences between frames would show */; let end = Infinity; if (this.voice.busy) { end = 0; for (const x of S) if ((end += x.sec) > f.t) break } /* the chapter waits for its reading */ f.t = Math.min(f.t + q * (f.s.kind === 'mission' ? this.pace : 1), Math.max(f.t, end - 1e-3)) }
    let i = 0, t = f.t; while (i < S.length && t >= S[i].sec) t -= S[i++].sec; if (i === S.length) { i--; t = S[i].sec; if (!f.done) { f.done = true; if (f.back !== null && !this.chain) { this.rate = f.back; this.day = f.s.end.g * YG; this.endFilm(); this.emit(); return } this.emit() } }
    const k = t / S[i].sec, a = S[i], b = S[i + 1] ?? f.s.end, c = a.scene; if (c?.at === 'station') { this.runIss(f, i, k); return } if (c) { // a mission: every chapter runs through its own dates
      const m = 2 * k - 1, w = c.ease ? c.ease > 0 ? k ** c.ease : 1 - (1 - k) ** -c.ease : c.at === 'probe' ? .5 + .5 * m * (.3 + .7 * Math.abs(m)) : k; /* beside the probe time slows down around the closest point, halfway through */ if (f.scene !== i) { this.day = this.orb = a.g * YG; this.stage(f, i) } this.day = this.orb = f.beat ? beatAt(f.beat, k) : a.g * YG + (c.to - a.g * YG) * w; if (c.at === 'probe') this.beside(f, c, false, dt)
      if (c.turn) { const x = this.phi(this.day), r = 2 * Math.PI, d = ((x - f.phi! + 3 * Math.PI) % r + r) % r - Math.PI; this.yaw += d; this.gYaw += d; f.phi = x }
      let want = a.cam * (c.cam1 / a.cam) ** smooth(0, 1, k) * (c.at === 'probe' ? 1 : this.tall); if (c.at !== 'probe' && !c.close) { this.updateBodies(); const n = this.room(f.s.body, c.at); f.wide = c.cam1 < a.cam * .5 ? n : Math.max(f.wide!, n); want = Math.max(want, f.wide) } // coming home the view closes in again; round an orbit it stays wide
      this.gDist = Math.max(want * f.k, this.minDist(this.focus)); return }
    this.day = (a.g + (b.g - a.g) * k) * YG; if (f.s.view === 'orbit') this.orb = this.day; else if (!f.paused && this.bodies.get(this.focus)!.def.kind !== 'hole') this.orb += dt * (f.s.id === 'moon+birth' ? 1.1 : f.s.body === 'triton' ? .35 : f.s.view === 'behind' ? .002 : .025); let d = a.cam * (b.cam / a.cam) ** smooth(0, 1, k)
    const h = this.bodies.get(this.focus)!; if (h.def.kind === 'hole') { const m0 = holeAt(h.def.id, a.g), m1 = holeAt(h.def.id, b.g); if (m0.born && m0.mass !== m1.mass) d *= holeAt(h.def.id, this.day / YG).mass / (m0.mass * (m1.mass / m0.mass) ** smooth(0, 1, k)) * (1 - .3 * Math.min(1, Math.abs(Math.log(m1.mass / m0.mass))) * Math.sin(Math.PI * k) ** 2) } // the view backs off at the pace of a growing hole, coming a little closer halfway
    this.gDist = Math.max(d * f.k, this.minDist(this.focus))
  }

  // ---------------------------------------------------------------- guided tours
  private tour: { d: Tour; ch: Chapter[]; i: number; t: number; paused: boolean; done: boolean } | null = null
  /** True while the tour itself moves the view: any other move ends the tour. */
  private guiding = false
  /** A place named in a tour, as a body: stars of the catalogue and the worlds around them are made when they are needed. */
  world(ref: string): string | undefined {
    if (this.bodies.has(ref)) return ref; const D = this.deep; if (ref[0] === '*') { const s = this.stars.find(x => x.n === ref.slice(1)); return s && this.ensureStar(s) }
    const [n, p] = ref.split('/'), k = D.sys.findIndex(s => s[0] === n); if (k < 0) return; const id = D.ensureSystem(k); this.updateBodies() /* or the view would arrive where the new worlds are not yet, on their dark side */; return p ? `${id}_${D.sys[k][7].findIndex(x => x[0] === p)}` : id }
  private filmOf = (of: string, id: string) => this.stories(of).find(s => s.id === id)
  /** Whether tours stop at photographs. */
  pics = true
  private tourOf(id: string): Tour { const t = TOURS.find(t => t.id === id)!; return this.pics && navigator.onLine !== false ? t : withoutPics(t) /* without network there are no photographs */ }
  tourChapters(id: string) { return chapters(this.tourOf(id), (of, f) => this.tourFilm(of, f)) }
  /** Reads the chapters aloud (off at first). */
  readonly voice = new Voice()
  private tourFilm = (of: string, id: string, real = false) => { const star = of[0] === '*', f = !star ? this.filmOf(of, id) : real ? this.stories(this.world(of)!).find(s => s.id.endsWith(id.slice(id.indexOf('+')))) : starFilm(of, id); return f && this.voice.on ? spoken(f, this.lang) : f }
  /** The same film with or without the time its reading needs, at the very point where it is: what is left of this chapter is stretched to hold the whole text. */
  private retime(f: Film, raw: Story) {
    const S = f.s.steps; let i = 0, x = f.t; while (i < S.length - 1 && x >= S[i].sec) x -= S[i++].sec; const k = Math.min(1, x / S[i].sec), on = this.voice.on, steps = (on ? spoken(raw, this.lang) : raw).steps.slice(), c = steps[i]
    if (on) steps[i] = { ...c, sec: Math.max(c.sec, (voiceSecs(told(c, this.lang)) + .8) / Math.max(.1, 1 - k)) }; f.s = { ...raw, steps }; f.t = steps.slice(0, i).reduce((a, y) => a + y.sec, 0) + k * steps[i].sec; return steps[i].sec
  }
  /** Reads the mission or the film on screen: its chapter now, and the next one fetched ahead. */
  private tell() {
    const f = this.film, v = this.voice; if (!f || !v.on || f.done) { v.say(''); return }
    const S = f.s.steps; let i = 0, x = f.t; while (i < S.length - 1 && x >= S[i].sec) x -= S[i++].sec; v.say(told(S[i], this.lang), f.paused); if (x > 1.5 && S[i + 1]) v.ahead(told(S[i + 1], this.lang))
  }
  /** Turns the reading on or off. The chapter under way is read from its start; the view goes on from where it is. */
  setVoice(on: boolean) {
    const v = this.voice, t = this.tour; if (v.on === on) return; v.on = on; v.hush(); if (!t) { const f = this.film; if (f && !f.done) this.retime(f, f.raw); this.tell(); this.emit(); return }
    const f = this.film, c = t.ch[t.i], s = t.d.stops[c.stop], k = Math.min(1, t.t / c.sec); t.ch = this.tourChapters(t.d.id); if (!t.done) { t.t = on ? 0 : k * t.ch[t.i].sec
      if (f && 'story' in s) t.ch[t.i].sec = this.retime(f, cutStory(this.filmOf(s.of, s.story)!, s.from, s.to)); if (on) v.say(told(t.ch[t.i], this.lang), t.paused) } this.emit()
  }
  playTour(id: string) { this.closedAt = -1e9; if (this.voy && !this.voy.done) return; this.endFilm(); this.tour = { d: this.tourOf(id), ch: this.tourChapters(id), i: -1, t: 0, paused: false, done: false }; this.tourGo(0) }
  stopTour() { this.closedAt = performance.now(); if (this.sky.on) this.closeSky(); else this.endFilm(); this.emit() }
  pauseTour() { const t = this.tour; if (!t) return; if (t.done) { this.playTour(t.d.id); return } t.paused = !t.paused; if (this.film) this.film.paused = t.paused; this.emit() }
  /** The row of sizes covers the view: another scene, on the same canvas. */
  private sizes: import('./sizes').Sizes | null = null; private rowOn = false
  private get row() { const t = this.tour; if (this.rowOn && !(t && t.i >= 0 && 'size' in t.d.stops[t.ch[t.i].stop])) { this.rowOn = false; this.dirty = true } return this.rowOn ? this.sizes : null }
  /** Goes to a chapter: inside the film on screen, or to another stop. */
  tourGo(i: number) {
    const t = this.tour; if (!t || !t.ch[i]) return; const c = t.ch[i], s = t.d.stops[c.stop], same = this.film && t.i >= 0 && t.ch[t.i].stop === c.stop; t.i = i; t.t = 0; t.paused = t.done = false; this.guiding = true; this.voice.again(); this.voice.say(told(c, this.lang))
    try {
      if (same) { this.film!.paused = false; this.chapter(c.step) }
      else if ('story' in s) { this.play(cutStory(this.tourFilm(s.of, s.story, true)!, s.from, s.to)); if (c.step) this.chapter(c.step) }
      else if ('size' in s) { const on = !!this.row, sec = c.sec, id = s.size, first = i === 0; this.rowOn = true; if (!on) { this.endFilm(); this.trans = this.tween = null; this.moveClock((Date.now() - 946728000000) / 864e5); this.rate = 1 } if (this.sizes) this.sizes.go(id, sec, !on || first); else void import('./sizes').then(m => { this.sizes ??= new m.Sizes(n => this.texture(n), kToRgb, this.scene.environment); const x = this.tour; if (x) { const q = x.d.stops[x.ch[x.i].stop]; if ('size' in q) this.sizes.go(q.size, x.ch[x.i].sec, true) } this.dirty = true }) }
      else if ('sky' in s) { if (this.sky.on) this.sky.select(s.sky); else this.sky.open(s.sky); this.sky.setMode(s.mode ?? 'earth') }
      else if ('fly' in s) { this.endFilm(); if (Math.abs(this.day - (Date.now() - 946728000000) / 864e5) > 400) this.moveClock((Date.now() - 946728000000) / 864e5); this.flyLow(s.fly, FLIGHTS[s.fly][s.n]) }
      else if ('shot' in s) { const p = SHOTS.find(x => x.id === s.shot); this.endFilm(); if (p) this.visitPlace([p.name.it, 'ST', p.lat, p.lon, 20, ''], p.body); else { this.moveClock((Date.now() - 946728000000) / 864e5); this.rate = 1 } /* a film may have left another age behind the picture */ }
      else { // the date slides to the new one while the view travels; near today the planets take their real places at once, and the view starts from the same spot relative to them
        this.endFilm(); const id = this.world(s.see) ?? 'earth', now = (Date.now() - 946728000000) / 864e5, day = s.g !== undefined ? s.g * YG : s.at ? this.litDay(this.bodies.get(id)!, s.at, now) : now, near = Math.abs(day - this.day) < 400 && Math.abs(day) < 4e6, rate = s.g !== undefined ? 0 : 1, f = (d: number) => Math.asinh((d - this.day0) / 365.25)
        if (!near) this.moveClock(day, true) /* a few days apart the moons are seen running along their orbits instead */
        if (Math.abs(day - this.day) > (near ? .01 : 1)) { this.rate = 0; this.tween = { k: 0, a: f(this.day), b: f(day), day, rate, near, keep: !near } } else { this.tween = null; this.day = day; this.rate = rate }
        this.flyTo(id, s.dist ?? 0); if (s.at) { this.setOrbit(mul(this.surfaceDir(this.bodies.get(id)!, ...s.at, orbOf(day)), s.dist!)); if (this.trans) { this.trans.round = true; this.trans.dur = Math.max(this.trans.dur, 5.5) } } }
    } finally { this.guiding = false } this.emit()
  }
  /** Sets the date at once, keeping the view where it was relative to the body it follows. */
  private moveClock(day: number, slide = false) {
    const from = this.onShip ? 'ship' : this.focus, b = this.bodies.get(from), rel = sub(this.camPos, this.anchor(from)), low = !!b && !b.def.deep && len(rel) < b.def.R * 1.6, was = low ? this.orient(b).invert() : null
    if (low && !slide && Math.abs(day - this.day) > .01 * (SOLAR_DAY[from] ?? 1)) this.dissolve()
    if (!slide) { this.tween = null; this.day = day } if (Math.abs(day) < 4e6) this.orb = orbOf(day); this.updateBodies()
    if (was) { const turn = this.orient(b!).multiply(was), v = new THREE.Vector3(...rel).applyQuaternion(turn); this.cam.quaternion.premultiply(turn); this.camPos = add(this.anchor(from), [v.x, v.y, v.z]) } else this.camPos = add(this.anchor(from), rel) // near the ground the view turns with the globe: the same place stays below
  }
  /** The moment nearest to a day, within one orbit of a moon, when the Sun stands well up over a point of it; else when it is highest. */
  private litDay(b: Body, at: [number, number], day: number) {
    const P = period(b.def.id), n = 240; let best = 1e9, day1 = day, top = -2, topT = day
    for (let i = -n; i <= n; i++) { const t = day + P * i / (2 * n), e = dot(this.surfaceDir(b, ...at, orbOf(t)), norm(sub(this.posAt('sun', t), this.posAt(b.def.id, t)))); if (e > top) { top = e; topT = t } if (e > .55 && e < .88 && Math.abs(t - day) < best) { best = Math.abs(t - day); day1 = t } }
    return best < 1e9 ? day1 : topT
  }
  private runTour(dt: number) {
    const t = this.tour!, v = this.voice; v.say(t.done ? '' : told(t.ch[t.i], this.lang), t.paused); if (t.paused || t.done) return; const c = t.ch[t.i], s = t.d.stops[c.stop]; let over = false; if (t.t > 1.5 && t.ch[t.i + 1]) v.ahead(told(t.ch[t.i + 1], this.lang))
    if (this.film) { const S = this.film.s.steps; let i = 0, x = this.film.t; while (i < S.length - 1 && x >= S[i].sec) x -= S[i++].sec; t.i += i - c.step; t.t = x; over = this.film.done }
    else if (!this.tween && (!this.trans || this.trans.k > .6)) {
      t.t += dt; over = t.t >= c.sec && !v.busy; if (t.t > 1.5 && !this.trans) this.prepare(t.d.stops[c.stop + 1]); const b = this.bodies.get(this.focus)!, k = smooth(0, 2, t.t)
      if (this.sky.on) this.sky.sway(dt); else if (!this.trans && !this.touching) { if ('size' in s) { /* it moves by itself */ } else if ('fly' in s) { this.drag(0, 22 * dt * k); this.dirty = true } else if ('shot' in s) { /* the photograph covers the view */ } else if (!isVol(b.def) || this.dist > b.def.R * 6) this.gYaw += .025 * dt * k } } // glide over the land, or circle slowly; nebulae and galaxies seen close stay still, so they are drawn in full detail
    if (over) { if (t.i + 1 < t.ch.length) this.tourGo(t.i + 1); else { t.done = true; this.emit() } }
  }
  /** Loads the map of the next stop during this one, so that the body does not sharpen under the eyes on arrival. */
  private prepare(s?: Stop) {
    const p = s && 'shot' in s ? PICS.find(x => x.id === s.shot) : undefined, id = !s || 'sky' in s || 'size' in s ? '' : 'see' in s ? s.see : 'fly' in s ? s.fly : p?.body ?? '', key = p?.id ?? id; if (!key || this.primed === key) return; const far = !this.bodies.has(id) && !p ? this.world(id) : undefined, b = this.bodies.get(far ?? id); if (!b) return; this.primed = key
    if (far) { const r = this.renderer, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), was = r.getRenderTarget(), end = () => rt.dispose(); r.setRenderTarget(rt); void this.compiled(b.mesh).then(end, end); r.setRenderTarget(was) } // a world of another star: its look is got ready before the trip
    if (p) fetch(shotUrl(p)).then(r => r.blob()).catch(() => {}) // the viewer then finds it in the browser's cache
    if (b.def.deep) return; this.ahead = id; this.stream(b); if (s && 'fly' in s && DEM_BODIES.has(id)) this.relief(b)
  }
  private primed = ''
  /** A photograph covers the whole view: the scene behind it is not drawn, so that the viewer moves smoothly. */
  photo = false
  private tourView(): TourView | null { const t = this.tour; if (!t) return null; const sum = (n: number) => t.ch.slice(0, n).reduce((a, c) => a + c.sec, 0); return { id: t.d.id, name: t.d.name, i: t.i, ch: t.ch, f: t.done ? 1 : (sum(t.i) + Math.min(t.t, t.ch[t.i].sec)) / sum(t.ch.length), paused: t.paused, done: t.done, row: this.rowOn, at: stopAt(t.d.id, t.d.stops[t.ch[t.i].stop]), about: subject(t.d.stops[t.ch[t.i].stop]), shot: !this.trans && 'shot' in t.d.stops[t.ch[t.i].stop] ? (t.d.stops[t.ch[t.i].stop] as { shot: string }).shot : undefined } }

  private get prof() { return (this.phone ? PHONE : DESKTOP)[this.quality] }
  // ---------------------------------------------------------------- textures
  private texture(name: string): Promise<THREE.Texture> {
    let p = this.tex.get(name); if (p) return p
    const file = `${import.meta.env.BASE_URL}textures/${name}.${name === 'saturn_ring' ? 'png' : 'webp'}${REDONE[name.split('_')[0]] ?? ''}`
    p = fetch(file).then(r => { if (!r.ok) throw new Error(file); return r.blob() }).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(img => {
      const t = new THREE.Texture(img); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
      t.colorSpace = /clouds|normal|spec/.test(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; return t })
    p.catch(e => { console.warn('texture', e); setTimeout(() => this.tex.delete(name), 15000) }); this.tex.set(name, p); return p
  }
  /** Sends a large picture to the graphics card a strip at a time, one per call; true while some is left. In one piece it froze the view for a tenth of a second or more. */
  private pour(t: THREE.Texture) {
    const u = t.userData as { row?: number; src?: THREE.Texture }, { width: w, height: h } = t.image as { width: number; height: number }; if (u.row === undefined) { t.source.dataReady = t.mipmapsAutoUpdate = false; this.renderer.initTexture(t); u.row = 0; u.src = t.clone(); u.src.source = new THREE.TextureSource(t.image); return true } /* room for it, still empty */
    if (u.row >= h) return false; const y = u.row, y1 = Math.min(h, y + 128); u.row = y1; t.mipmapsAutoUpdate = y1 === h; this.renderer.copyTextureToTexture(u.src!, t, new THREE.Box2(new THREE.Vector2(0, y), new THREE.Vector2(w, y1)), new THREE.Vector2(0, y)); if (y1 < h) return true
    u.src = undefined; t.source.dataReady = true; return false
  }
  private request(b: Body, key: string, base: string, max: number, lvl: number) {
    const k = Math.min(max, lvl, this.renderer.capabilities.maxTextureSize / 1024), cur = b.level[key] ?? 0; if (k === cur) return; b.level[key] = k
    this.texture(`${base}_${k}k`).then(t => { const apply = () => { if (b.level[key] !== k) return; if (k > 2 && this.pour(t)) return true; const U = b.mat.uniforms; if (key === 'uMap' && U.uMapK && U.uMap.value && k > cur && b.px > 8) { U.uMapO.value = U.uMap.value; U.uMapK.value = 0 } U[key].value = t; if (key === 'uMap') b.mat.uniforms.uHasMap.value = 1
      if (cur > 2 && k < cur) { const n = `${base}_${cur}k`; this.tex.get(n)?.then(o => { o.dispose(); this.tex.delete(n) }) } }
      if (k > 2 && b.mat.uniforms[key].value) this.ready.push(apply); else if (k > 2) this.first.push(apply); else apply() }) // sharper maps wait for a still moment: uploading them stalls a frame.catch(() => { if (b.level[key] === k) b.level[key] = cur })
  }
  /** Next body of a tour: its map gets ready while the view is still elsewhere. */
  private ahead = ''
  private stream(b: Body) {
    const d = b.def, hi = this.prof.tex, soon = d.id === this.ahead, big = b.px > 150 || soon ? hi : b.px < 60 ? 2 : Math.min(hi, b.want || 2); b.want = big; if (!d.tex) return
    const near = d.id === this.focus && b.px > ((b.level.uMap ?? 0) > 2 ? 60 : 110) || soon ? Math.max(big, 4) : big // even at low quality, the body that fills the screen gets a decent map
    this.request(b, 'uMap', d.tex, d.max!, near)
    if (b.mat.uniforms.uMapK?.value < 1) this.melting = this.T
    if (d.id === 'earth') { this.request(b, 'uNight', 'earth_night', 8, big); this.request(b, 'uClouds', 'earth_clouds', 8, near); this.request(b, 'uSpec', 'earth_spec', 2, 2); this.request(b, 'uNormal', 'earth_normal', 2, 2) }
    if (d.ring && !b.level.ring) { b.level.ring = 1; this.texture('saturn_ring').then(t => { t.wrapS = THREE.ClampToEdgeWrapping; t.needsUpdate = true; b.mat.uniforms.uRing.value = t }) }
  }

  // ---------------------------------------------------------------- camera
  private warmed = new Set<string>(); private cold = new Set<string>()
  /** Already low when the heights arrive, as in a ship round the Moon: the shader of the relief is got ready beside the picture, which goes on with the smooth globe meanwhile. True when it can be drawn. */
  private ripe(b: Body) {
    const id = b.def.id; if (this.cold.has(id)) return false; if (this.warmed.has(id) || !this.renderer.extensions.has('KHR_parallel_shader_compile')) return true
    const p = b.patch!, r = this.renderer, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), was = r.getRenderTarget(), go = () => { rt.dispose(); this.warm(b); this.cold.delete(id); this.dirty = true }; this.cold.add(id); this.warmed.add(id); p.visible = true; r.setRenderTarget(rt); const done = this.compiled(p); r.setRenderTarget(was); p.visible = false; done.then(go, go); return false
  }
  /** Inside a room, maps and heights go to the graphics card while the head is still or no window is in view: not in the frames that cost most. */
  private get busyPane() { return this.indoors && !this.blind && this.haste > .05 }
  /** Draw the relief once out of sight while the view is still: drivers prepare a shader only at its first draw, which stalled the descent to a low flight. */
  private warm(b: Body) { const p = b.patch!, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), was = this.renderer.getRenderTarget(); this.warmed.add(b.def.id); const fc = p.frustumCulled; p.visible = true; p.frustumCulled = false; this.renderer.setRenderTarget(rt); this.renderer.render(p, this.cam); this.renderer.setRenderTarget(was); p.visible = false; p.frustumCulled = fc; rt.dispose() }
  /** Heights decoded and waiting for a quiet moment, or for the view to come close. */
  private demPut = new Map<string, () => boolean | void>()
  private putRelief(id: string) { const more = !!this.demPut.get(id)?.(); if (!more) this.demPut.delete(id); return more }
  /** Loads the heights of a body, once. */
  private relief(b: Body) {
    if (b.dem !== undefined) return; b.dem = null; const U = b.mat.uniforms
    loadDem(b.def.id, Math.min(8192, this.renderer.capabilities.maxTextureSize)).then(d => { if (!d) { setTimeout(() => { if (b.dem === null) b.dem = undefined }, 30000); return } /* no network, perhaps: tried again later */ this.demPut.set(b.def.id, () => { if (this.pour(d.tex)) return true; b.dem = d; U.uDem.value = d.tex; U.uDemSize.value.set(d.tex.image.width, d.tex.image.height); U.uDemK.value = 1; if (b.atmo) (b.atmo.material as THREE.ShaderMaterial).uniforms.uFloor.value = 1 + (d.lo - .05) / b.def.R }); this.ready.push(() => this.putRelief(b.def.id)) })
  }
  /** Relief from real heights: loaded once the body is close, then a patch of rings under the camera takes the place of the sphere. It reaches past the horizon, so nothing of the sphere would show. */
  private pace3 = 0
  private terrain(b: Body) {
    const U = b.mat.uniforms, R = b.def.R, p = b.patch!
    const mine = b.def.id === this.focus || b.def.id === 'moon' && this.focus.startsWith('apollo'); if (mine && b.px > 60) { this.relief(b); if (!this.phone || this.still > 0 || (this.pace3 = (this.pace3 + 1) % 3) === 0) if (!this.busyPane) this.putRelief(b.def.id) }
    const alt = b.dist - R, on = !!b.dem && mine && !b.gone && !b.form && alt < R * .12 && this.ripe(b), k = on ? smooth(R * .12, R * .07, alt) : 0; p.visible = on; b.mesh.visible = !on; U.uLift.value = k
    if (!on) { if (b.dem && !this.warmed.has(b.def.id) && !this.trans) { if (this.still > 1) this.warm(b); else if ((this.film || this.phone) && this.renderer.extensions.has('KHR_parallel_shader_compile')) { /* a story, or a finger zooming in, does not stand still: the shader is got ready beside it */ this.warmed.add(b.def.id); p.visible = true; void this.compiled(p).catch(() => {}); p.visible = false } } return }
    const c = new THREE.Vector3(-b.rel[0], -b.rel[1], -b.rel[2]).applyQuaternion(b.q.clone().invert()).normalize(), e1 = new THREE.Vector3().crossVectors(c, Math.abs(c.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize()
    const at = b.def.atmo, f = b.def.flat ?? [1, 1, 1], H = (at?.H ?? 1) * R, camH = b.dist - R / Math.hypot(c.x / f[0], c.y / f[1], c.z / f[2]) // over the ellipsoid that stands for the datum
    U.uFog.value.set(...(at?.haze ?? [0, 0, 0]), at?.tau ? at.tau / H * smooth(R * .12, R * .07, alt) : 0); U.uFogH.value.set(camH, H)
    U.uCamO.value.set(-b.rel[0] / R, -b.rel[1] / R, -b.rel[2] / R).applyQuaternion(b.q.clone().invert()).divide(new THREE.Vector3(...f)) // camera in the body's unit space, for the cloud layer
    if (!b.def.flat) { const { w, h } = b.dem!, x = (Math.atan2(-c.z, c.x) / (2 * Math.PI) + .5) * w - .5, y = (.5 - Math.asin(clamp(c.y, -1, 1)) / Math.PI) * h - .5; U.uCell.value.set(Math.floor(x), Math.floor(y), x - Math.floor(x), y - Math.floor(y)); U.uAlt.value = alt }
    U.uPc.value.copy(c); U.uPe1.value.copy(e1); U.uPe2.value.crossVectors(c, e1); U.uRho.value = Math.acos(clamp(R / b.dist, -1, 1)) + .1 // past the horizon, so that far peaks still show
  }
  /** Height of the ground under the camera (km over the reference sphere of radius R), when the body has an elevation model; on a flattened body it includes the drop of the ellipsoid. */
  private ground(id: string, spread = 1) { const b = this.bodies.get(id); return b && !this.onShip ? this.groundAt(b, this.offset(), spread) : 0 }
  private groundAt(b: Body, off: V3, spread = 1) { if (!b.dem) return 0; const o = v3(off).applyQuaternion(b.q.clone().invert()).normalize(), f = b.def.flat ?? [1, 1, 1]
    return heightAt(b.dem, o.x, o.y, o.z, spread) + b.def.R * (1 / Math.hypot(o.x / f[0], o.y / f[1], o.z / f[2]) - 1) }
  /** Closest the camera may come; in low flight, 300 m over the highest ground nearby. */
  private minDist(id: string) { const d = this.bodies.get(id)!.def, f = Math.max(...(d.flat ?? [1])); if (this.bodies.get(id)!.dem && !this.onShip && !this.film) return d.R + this.ground(id) + .3; if (isVol(d)) return d.R * (d.kind === 'galaxy' ? .002 : .02); if (d.kind === 'hole' || this.bodies.get(id)!.form?.star?.stage === 'hole') return d.R * 1.8; if (d.reach) return d.R * d.reach * 1.06 + .002; if (isRound(d.id) && !this.vessel) return Math.max(.007, Math.min(.03, (this.probes.get(id)?.reach ?? 9) * 1.1e-3)); if (isHab(d.id)) return this.issPart || this.film ? .009 : d.id === 'css' ? .035 : .05; if (this.vessel) return .007; if (d.kind === 'probe') return Math.max(.004, (this.probes.get(id)?.reach ?? 5) * 8e-4); return d.R * f * (d.kind === 'star' ? 1.25 : (d.atmo?.top ?? 1) * 1.004 + .002) }
  private offset(y = this.yaw, p = this.pitch, d = this.dist): V3 { return this.turned([d * Math.cos(p) * Math.cos(y), d * Math.sin(p), d * Math.cos(p) * Math.sin(y)]) }
  private lookQ(dir: V3): THREE.Quaternion { const F = this.fr; if (F) dir = this.turned(dir, true); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), v3(dir), new THREE.Vector3(0, 1, 0))); if (F) q.premultiply(F); return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.head)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.lookP + this.tilt, this.lookY, 0, 'YXZ'))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.roll)) }
  private setOrbit(o: V3) { o = this.turned(o, true); const d = len(o); this.yaw = this.gYaw = Math.atan2(o[2], o[0]); this.pitch = this.gPitch = Math.asin(clamp(o[1] / d, -.999, .999)); this.dist = this.gDist = d; this.lookY = this.lookP = this.head = this.roll = 0; this.gaze = null }
  // ---------------------------------------------------------------- constellations
  /** Everything else stops while the sky is on show. */
  enterSky() { this.disembark(); if (this.indoors) this.outdoors(); this.endFilm(); this.belts.id = null; this.belts.picked = -1; this.tween = null; this.endPilot(); if (this.ship) this.ship.group.visible = false; this.ship = null; this.voy = null; this.onShip = false; this.cab = false; this.trans = null; this.away = false; this.shotWait = ''; if (this.bodies.get(this.focus)!.def.deep || len(this.bodies.get(this.focus)!.pos) > .1 * LY) { this.rescale('earth'); this.focus = 'earth' } }
  /** The camera is left where it was: the next flight starts from there. */
  exitSky(day: number, rate: number) { this.day = day; this.orb = orbOf(day); this.rate = rate; this.lookY = this.lookP = this.head = this.roll = 0; this.updateBodies(); this.away = len(sub(this.camPos, this.bodies.get(this.focus)!.pos)) > .01 * LY; this.dirty = true }
  closeSky() { if (!this.sky.on) return; this.sky.leave(); const far = this.away; this.flyTo(this.focus); if (far && this.trans) { this.trans.round = true; this.trans.s = 0 } }
  private away = false
  wake() { this.dirty = true }
  get clockT() { return this.T }
  get clear() { return this.free }
  get reach() { return this.dist }
  private lens(fov: number) { if (Math.abs(this.cam.fov - fov) < .005) return; this.cam.fov = fov; this.cam.updateProjectionMatrix(); this.dirty = true }
  /** Camera offset for a fresh visit: lit side, slightly past the terminator. */
  private arrive(id: string): V3 {
    const b = this.bodies.get(id)!, d = b.def
    if (d.deep) { const hole = d.deep.hole, n: V3 = hole ? [0, Math.cos(hole.tilt), Math.sin(hole.tilt)] : d.deep.gal?.n ?? norm(add(mul(norm(d.deep.pos), -1), [0, 1, 0], .5)), u = norm(cross(n, Math.abs(n[0]) > .9 ? [0, 1, 0] : [1, 0, 0])); return hole ? mul(norm(add(u, n, hole.disc ? .17 : .4)), d.R * (hole.disc ? 26 : 13)) : d.kind === 'nebula' ? mul(norm(add(mul(norm(d.deep.pos), -1), [0, 1, 0], .12)), d.R * 2.5) : mul(norm(add(u, n, d.deep.gal!.type === 1 ? .4 : 1.05)), d.R * 2.9) }
    if (d.reach) return this.sunny(id, 0)
    if (isRound(id)) return norm(add(mul(norm(sub(b.pos, this.posAt('earth', this.day))), .5), norm(add(norm(mul(b.pos, -1)), [0, .3, 0])))).map(x => x * Math.max(.02, (this.probes.get(id)?.reach ?? 9) * 3e-3) * this.tall) as V3
    if (isHab(id)) { const s = this.turned(norm(mul(b.pos, -1)), true); return this.offset(Math.atan2(s[2], s[0]) + .6, .32, this.issFar) } // the Earth fills the lower part of the picture
    let y: number; const k = d.kind === 'star' ? 6 : d.ring ? 6.2 : 3.4
    if (d.kind === 'star') { const c = norm(sub(this.camPos, b.pos)); y = Math.atan2(c[2], c[0]) } else { const s = norm(sub(this.bodies.get(this.starOf(id))!.pos, b.pos)); y = Math.atan2(s[2], s[0]) + .75 }
    if (d.ring) { // sunlit side of the ring plane
      const n = rotation(id, this.orb).north, s = norm(sub(this.bodies.get(this.starOf(id))!.pos, b.pos)), h = dot(s, n), p = norm(add(s, n, -h)), q = cross(n, p)
      return mul(norm(add(add(mul(p, .78), q, .62), n, Math.sign(h) * .3)), d.R * k) }
    return this.offset(y, .16, d.R * k)
  }
  /** Small bodies: lit from one side at the date the view is heading for; a comet from afar is seen from the side, to show its tails. */
  private sunny(id: string, dist: number): V3 { const d = this.bodies.get(id)!.def, s = norm(mul(this.posAt(id, this.tween?.day ?? this.day), -1)), y = Math.atan2(s[2], s[0]), far = !!d.comet && dist > 1e5
    if (far) { const t = this.tween?.day ?? this.day, v = sub(this.posAt(id, t + .5), this.posAt(id, t - .5)), n = norm(cross(s, v)), up = n[1] < 0 ? mul(n, -1) : n, e = cross(s, up); return mul(norm(add(add(mul(up, .8), e, .6), s, .12)), dist) } // the dust spreads in the plane of the orbit: look down on it
    const near = id === 'apophis' && !dist ? sub(this.posAt('earth', this.tween?.day ?? this.day), this.posAt(id, this.tween?.day ?? this.day)) : null; if (near && len(near) < 4e5) { const e = norm(near), l = norm(cross(e, [0, 1, 0])), k = this.w < this.h; return mul(norm(add(add(mul(e, -1), l, k ? .1 : .33), [0, 1, 0], k ? -.34 : .12)), d.R * (k ? 4.2 : 3.4) * d.reach!) } // the Earth stands behind it
    return this.offset(y + .75, .2, dist || d.R * (this.w < this.h ? 3.7 : 2.9) * d.reach!) }
  private begin(dur: number) { this.shotWait = ''; const from = this.onShip ? 'ship' : this.away ? this.focus === 'sun' ? 'earth' : 'sun' : this.focus, p = from === 'ship' ? this.shipPos : this.bodies.get(from)!.pos; this.trans = { k: 0, dur, from, off: sub(this.camPos, p), abs: this.camPos, q: this.cam.quaternion.clone() }; this.away = false }
  /** Where the person last asked to go, and how to go there again. */
  step = { key: 'earth 0', redo: () => this.flyTo('earth') }
  flyTo(id: string, dist = 0, film = false) { this.disembark(); if (this.indoors) this.outdoors()
   
    if (!this.bodies.has(id) || this.voy && !this.voy.done) return; this.belts.id = null; this.belts.picked = -1; if (!film) { this.endFilm(); this.step = { key: `${id} ${dist}`, redo: () => this.flyTo(id, dist) } }
    const D = len(sub(this.bodies.get(id)!.pos, this.camPos)); this.begin(D > .1 * LY || dist > LY ? 7 : D > 1e6 ? 4.5 : 2.5); this.voy = null; this.endPilot(); this.rescale(id); if (id !== this.focus && !film && !this.bodies.get(id)!.def.deep) this.recover(); this.focus = id; this.onShip = false; const o = this.arrive(id); if (id === 'milkyway' && dist > 1e6 * LY && dist < 1e7 * LY) { const u = norm(this.posAt('andromeda', 0)), p = norm(cross(u, [0, 1, 0])); this.setOrbit(mul(norm(add(add(mul(u, -.8), p, -.5), [0, 1, 0], .3)), dist)) } // both large galaxies of the Local Group in view
    else if (this.bodies.get(id)!.def.reach) { const p = this.sunny(id, dist); this.setOrbit(p); if (this.w < this.h && dist > 1e5) { const t = v3(norm(this.posAt(id, this.tween?.day ?? this.day))).applyQuaternion(this.lookQ(mul(p, -1)).invert()); this.head = Math.atan2(-t.x, t.y) } } /* on a tall screen the tails point up */ else this.setOrbit( dist ? mul(norm(dist > LY || id === 'sun' ? [.62, .55, .56] : o), dist) : o); this.emit()
  }
  /** A whole belt, seen from above and aside. */
  showBelt(id: BeltId) { if (this.voy && !this.voy.done) return; this.flyTo('sun', BELTS.find(b => b.id === id)!.dist * AU * (this.w < this.h ? 1.7 : 1)); this.setOrbit(mul(norm([.62, .85, .56]), this.dist)); this.belts.id = id; this.belts.load().catch(x => console.warn('belts', x)); this.step = { key: 'belt ' + id, redo: () => this.showBelt(id) }; this.emit() }
  /** One of its objects, with its path, the Sun in the middle. */
  async showRock(k: number) { await this.belts.load(); if (this.voy && !this.voy.done) return; this.flyTo('sun', this.belts.room(k, this.orb) * (this.w < this.h ? 1.6 : 1)); this.tapRock(k) }
  /** The same without moving. */
  private tapRock(k: number) { this.belts.select(k); this.step = { key: 'rock ' + k, redo: () => { void this.showRock(k) } }; this.emit() }
  /** Nebulae and black holes cost more than planets: the resolution lost there is given back on leaving. */
  private rescale(id: string) { if (this.phone) return; const a = this.bodies.get(this.focus)?.def.deep, b = this.bodies.get(id)!.def.deep; if (!a && b) this.fullScale = this.scale; else if (a && !b && this.scale < this.fullScale) { this.scale = this.fullScale; this.times = []; this.resize() } }
  private heavy = false
  private weigh() { const h = !!this.bodies.get(this.focus)?.def.deep; if (h === this.heavy) return; this.heavy = h; if (this.quality !== 'low' || this.phone) return; if (h) this.scale = Math.min(1, this.scale * 1.45); this.times = []; this.resize() }
  /** Size of the picture really drawn, before it is stretched to the screen. */
  get drawn() { return [Math.round(this.w * this.base), Math.round(this.h * this.base)] }
  private fullScale = 1; private rest = false; private still = 0; private seenV: number[] = []; private seenF = ''; private lowered = -1e9; private raised = -1e9; private failures = 0
  /** A slow moment must not spoil the picture for good: when the scene changes, full quality is tried again. Devices that fail three times stay at the level that works. */
  private recover() { if (this.phone /* see recall */ || this.tour || /* always moving: stepping down again at every stop would show */ this.scale >= 1 && !this.noMsaa || this.failures >= 3 || this.T - this.lowered < 4) return; this.raised = this.T; this.scale = this.fullScale = 1; this.times = []; if (this.noMsaa) { this.noMsaa = false; this.buildComposer() } this.resize() }
  private anchor(k: string): V3 { return k === 'ship' ? this.shipPos : this.bodies.get(k)!.pos }
  /** Camera place, relative to the body, along a flight over the same body: it climbs only as much as the distance asks for, following the curve of the globe, and never dips into the relief. */
  private overfly(b: Body, off: V3): V3 {
    const t = this.trans!, R = b.def.R, eps = R * 3e-5, rs = len(t.off), re = len(off), a = norm(t.off), z = norm(off), side = sub(z, mul(a, dot(a, z))), sn = len(side), th = Math.atan2(sn, dot(a, z)), e = sn > 1e-9 ? mul(side, 1 / sn) : norm(cross(a, Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0]))
    const g0 = Math.min(t.arc ? t.arc.from : R + this.groundAt(b, t.off), rs - eps), g1 = Math.min(R + this.groundAt(b, off), re - eps), w0 = rs - g0, w1 = re - g1, d = R * th
    if (!t.arc) { t.arc = { from: g0 }; t.dur = clamp(1.4 + .5 * hopAt(0, w0, w1, d).S, 1.8, 5) }
    const h = hopAt(easeEnds(t.k, .25), w0, w1, d), dir = add(mul(a, Math.cos(th * h.u)), mul(e, Math.sin(th * h.u)))
    return mul(dir, Math.max(g0 + (g1 - g0) * h.u + h.w, b.dem ? R + this.groundAt(b, dir) + eps : 0))
  }
  private updateCamera(dt: number) {
    if (this.indoors) { const i = this.inn!, q = this.cq; if (q) { if (i.live) this.dirty = true; i.tick(dt, this.T); if (this.vessel) q.copy(this.cq!); { const h = Math.min(1, i.speed / 1.1); this.haste += (h - this.haste) * (1 - Math.exp(-dt * (h > this.haste ? 18 : 7))); if (this.haste < .02) this.haste = 0 } const o = v3(i.pos).multiplyScalar(.001).applyQuaternion(q), off: V3 = [o.x, o.y, o.z]; this.lens(this.w < this.h ? 74 : 62); this.relId = this.focus; this.frel = mul(off, -1); this.camOff = off; this.camPos = add(this.anchor(this.focus), off); this.cam.quaternion.copy(q).multiply(i.q); this.cam.updateMatrixWorld(); this.gap = i.sees(this.cam.projectionMatrix); this.blind = this.sharp && this.out.on && !this.gap; return } }
    if (this.sky.on) { const c = this.sky.camera(dt, this.bodies.get(this.focus)!.pos); if (this.sky.moving) this.dirty = true; this.lens(c.fov); this.frel = null; this.relId = ''; this.camPos = c.pos; this.camOff = sub(c.pos, this.bodies.get(this.focus)!.pos); this.cam.quaternion.copy(c.q); this.cam.updateMatrixWorld(); return }
    { const b = this.w < this.h ? 58 : 45, d = b - this.cam.fov; if (d) this.lens(Math.abs(d) < .05 ? b : this.cam.fov + d * (1 - Math.exp(-dt * 3))) }
    if (!this.onShip && !this.trans && !this.bodies.get(this.focus)!.def.deep) { const m = this.minDist(this.focus); this.gDist = Math.max(this.gDist, m); this.dist = Math.max(this.dist, m) } // a growing body can swell past the camera
    { const b = this.bodies.get(this.focus)!, a = this.dist - b.def.R - this.ground(this.focus, 0); let want = this.gaze !== null && !this.onShip && !this.film ? this.gaze : b.dem && !this.onShip && !this.film ? 1.25 * smooth(0, 1, Math.log(150 / Math.max(a, .01)) / Math.log(150 / 2.5)) : 0; if (this.trans?.low) want *= smooth(.55, 1, this.trans.k); this.tilt += (want - this.tilt) * (1 - Math.exp(-dt * 3)) } // close to the ground the view turns towards the horizon
    const e = 1 - Math.exp(-dt * 9); this.yaw += (this.gYaw - this.yaw) * e; this.pitch += (this.gPitch - this.pitch) * e; this.dist *= (this.gDist / this.dist) ** e; if (this.tied || this.vessel) { const g = 1 - Math.exp(-dt * 4); this.mid = lerp(this.mid, this.gMid, g) } else if (this.issPart) this.issPart = ''
    const part = (this.tied || this.vessel) && !this.onShip ? mul(this.turned(this.mid), .001) : null, tgt = part ? add(this.anchor(this.focus), part) : this.anchor(this.onShip ? 'ship' : this.focus); let off = this.offset(), q = this.lookQ(mul(off, -1)), pos = add(tgt, off)
    const voy = this.voy && !this.voy.done ? this.voy : null; this.relId = voy ? voy.dest : this.onShip ? this.shipBody : this.focus; if (this.onShip && this.ship && (this.cab || this.man) && !this.trans) { // view tied to the ship: from the cabin, or from behind while piloting
      const M = this.man, sq = this.ship.group.quaternion, k = this.cab ? sq : M!.chase.slerp(sq, 1 - Math.exp(-dt * 4)), o = (this.cab ? new THREE.Vector3(...this.ship.eye).multiplyScalar(.001) : new THREE.Vector3(0, .2, -1).multiplyScalar(this.dist)).applyQuaternion(k); off = [o.x, o.y, o.z]; pos = add(tgt, off)
      if (M && !this.touching) { const r = Math.exp(-dt * 4); this.lookY *= r; this.lookP *= r }
      q = k.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI + this.lookY)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.lookP - (this.cab ? 0 : .16)))
    }
    this.camOff = off; this.frel = voy ? this.vrel && mul(add(this.vrel, off), -1) : mul(this.onShip ? add(this.shipOff, off) : off, -1)
    if (this.trans) {
      this.frel = null; const t = this.trans; t.k = Math.min(1, t.k + dt / t.dur); const A = add(this.anchor(t.from), t.off), d = sub(pos, A), D = len(d)
      const fb = this.bodies.get(this.focus)!, near = !this.onShip && !this.film && t.from === this.focus && !isVol(fb.def)
      if (near && t.k < 1) { const o = this.overfly(fb, off); this.frel = mul(o, -1); pos = add(tgt, o); q = t.q.clone().slerp(this.lookQ(this.frel), smooth(0, .45, t.k)) }
      else if (!near && D > 1e-6) { const low = !!t.low && !this.onShip, { x, rem } = pathAt(easeEnds(t.k, .25), D, Math.max(len(t.off) * .6, 1e-3), low ? Math.max((len(off) - fb.def.R - this.ground(this.focus, 0)) * 2, .2) : Math.max(this.dist * .6, 1e-3), 8), n = mul(d, 1 / D); let p = x < rem ? add(A, n, x) : add(pos, n, -rem); if (x >= rem && !this.onShip) this.frel = mul(add(off, n, -rem), -1)
        if (t.round && !this.onShip) { // to the far side of a moon: go round it while closing in, instead of brushing past it
          const ra = sub(A, tgt), l0 = len(ra), l1 = len(off), k = smooth(.05, .95, t.k), y = Math.atan2(ra[2], ra[0]), h = Math.asin(clamp(ra[1] / l0, -1, 1)), d0 = Math.atan2(off[2], off[0]) - y, was = t.turn ?? 0, dy = t.turn = was + Math.atan2(Math.sin(d0 - was), Math.cos(d0 - was)) // keeps turning the same way while the moons move; by longitude and height, so that the view never turns over
          const o = this.offset(y + dy * k, h + (Math.asin(clamp(off[1] / l1, -1, 1)) - h) * k, l1 + (l0 - l1) * rem / D); p = add(tgt, o); this.frel = mul(o, -1) }
        for (const b of this.bodies.values()) { // never fly through a planet; a flight that starts or ends lower than the margin leaves and reaches that height gradually
          if (b.gone || isVol(b.def)) continue; const r = sub(p, b.pos), l = len(r), M = b.def.R * 1.12; if (l >= M) continue
          const rs = len(sub(A, b.pos)), re = len(sub(pos, b.pos)), m = Math.min(rs < M ? rs + (M - rs) * smooth(0, .35, t.k) : M, re < M ? re + (M - re) * (1 - smooth(.5, .92, t.k)) : M); if (l < m) { p = add(b.pos, r, m / (l || 1)); this.frel = null } }
        const w = smooth(0, .45, t.k); if (t.s === undefined) q = t.q.clone().slerp(this.lookQ(sub(tgt, p)), w); else { q = this.cam.quaternion.clone().slerp(this.lookQ(sub(tgt, p)), t.s >= 1 ? 1 : (w - t.s) / (1 - t.s)); t.s = w } pos = p }
      if (t.k >= 1) this.trans = null
    }
    if (this.film && !this.trans) { const h = this.bodies.get(this.starOf(this.focus))!, r = sub(pos, h.pos), m = h.def.R * 1.0015; if (h.def.id !== this.focus && !h.def.deep && len(r) < m) { pos = add(h.pos, norm(r), m); this.frel = mul(sub(pos, tgt), -1) } } // a swelling star must not swallow the camera
    if (part && this.frel) this.frel = sub(this.frel, part); this.camPos = pos; this.cam.quaternion.copy(q); this.cam.updateMatrixWorld()
  }
  private controls() {
    const c = this.canvas, pts = new Map<number, [number, number]>(); let from: [number, number] = [0, 0], moved = 0, pinch = 0, btn = 0
    c.addEventListener('contextmenu', e => e.preventDefault())
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) from = [e.clientX, e.clientY]; this.touching = true; moved = 0; btn = e.button || (e.shiftKey ? 2 : 0); pinch = 0 })
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy)
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(Math.log(pinch / d) * 1.4); pinch = d; if (this.sky.on) this.sky.drag(dx / 2, dy / 2); else if (this.indoors) { /* two fingers only float ahead or back */ } else if (!this.man) { this.lookY = clamp(this.lookY + dx * .0011, -2.6, 2.6); this.lookP = clamp(this.lookP + dy * .0011, -1.4, 1.4) } return } // two fingers moving together look around
      if (btn === 2 && !this.sky.on && !this.indoors) { this.lookY = clamp(this.lookY + dx * .0022, -2.6, 2.6); this.lookP = clamp(this.lookP + dy * .0022, -1.4, 1.4); return }
      if (this.man) { if (moved > 6) { this.stick = [clamp((e.clientX - from[0]) / 130, -1, 1), clamp((e.clientY - from[1]) / 130, -1, 1)]; this.man.aim = null } return }
      this.drag(dx, dy) })
    const up = (e: PointerEvent) => { const had = pts.delete(e.pointerId); this.touching = pts.size > 0; if (!this.touching) { this.stick = [0, 0]; if (this.indoors) this.inn!.drop() } if (had && moved < 6 && e.type === 'pointerup' && btn === 0) this.pick(e.offsetX, e.offsetY) }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0016) }, { passive: false })
    const kd = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (this.indoors && !e.ctrlKey && !e.metaKey && !e.altKey && /^(arrow(up|down|left|right)|[wasd])$/.test(e.key.toLowerCase()) && !t.closest?.('select,input')) { e.preventDefault(); this.inn!.key(e.key.toLowerCase(), true); this.dirty = true; return } if (!this.man || e.ctrlKey || e.metaKey || e.altKey || t.closest?.('select,input:not([type=range])')) return; const k = e.key.toLowerCase(), slider = t.matches?.('input[type=range]')
      if (k === ' ' && !t.closest?.('button')) { e.preventDefault(); this.throttle(0) } if (k.startsWith('arrow') ? !slider : 'wasdqerf'.includes(k) && k.length === 1) { e.preventDefault(); this.keys.add(k) } }, ku = (e: KeyboardEvent) => { this.keys.delete(e.key.toLowerCase()); this.inn?.key(e.key.toLowerCase(), false) }, bl = () => { this.keys.clear(); this.inn?.still() }
    addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', bl); this.unkey = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', bl) }
  }
  setSound(on: boolean) { this.sound.set(on); this.emit() }
  /** One-finger drag by (dx, dy) pixels: orbit the body, or look around from the cabin. A turned view drags along its own axes. */
  private drag(dx: number, dy: number) {
    if (this.rowOn) { this.dirty = true; this.row?.drag(dx); return }
    if (this.indoors) { this.dirty = true; this.inn!.drag(dx, dy, this.cam.fov * Math.PI / 180 / this.h * 1.15); return }
    if (this.sky.on) { this.dirty = true; this.sky.drag(dx, dy); return }
    if (this.cab && this.onShip) { this.lookY = clamp(this.lookY + dx * .0035, -2.8, 2.8); this.lookP = clamp(this.lookP + dy * .0035, -1.4, 1.4); return }
    const fb = this.bodies.get(this.focus)!, R = this.onShip ? 0 : fb.def.R + this.ground(this.focus, 0), k = .0052 * (this.onShip || fb.def.deep ? 1 : clamp((this.dist - R) / fb.def.R, fb.dem ? .0002 : .004, 1)), c = Math.cos(this.head), s = Math.sin(this.head); this.gYaw += (dx * c + dy * s) * k; this.gPitch = clamp(this.gPitch + (dy * c - dx * s) * k, -1.5, 1.5)
  }
  /** On-screen controls, each axis -1..1: move (as a drag; in low flight forward and sideways), look around, zoom, roll. */
  pad = { move: [0, 0], look: [0, 0], zoom: 0, roll: 0 }
  private drive(dt: number) {
    const p = this.pad, f = (x: number) => x * Math.abs(x); if (this.man || !(p.move[0] || p.move[1] || p.look[0] || p.look[1] || p.zoom || p.roll)) return; this.dirty = true
    if (p.move[0] || p.move[1]) this.drag(-f(p.move[0]) * 220 * dt, -f(p.move[1]) * 220 * dt) // the stick pushes the view the way a finger pulls the ground
    if (p.zoom) this.zoom(-p.zoom * 1.1 * dt)
    if (p.roll) this.roll = clamp(this.roll - p.roll * 1.2 * dt, -Math.PI, Math.PI)
    const lx = f(p.look[0]) * 1.4 * dt, ly = f(p.look[1]) * 1.1 * dt; if (lx && this.tilt > .3 && !this.onShip) this.head -= lx; else if (lx) this.lookY = clamp(this.lookY - lx, -2.6, 2.6) // over the ground, turning left or right is a change of heading
    if (ly) this.lookP = clamp(this.lookP - ly, -1.4, 1.4)
  }
  /** Straighten the view: no roll, eyes back on the body, or on the horizon in low flight (keeping the heading). */
  level() { const low = this.tilt > .3 && !this.onShip; this.lookY = this.lookP = this.roll = 0; this.gaze = low ? 1.42 : null; if (!low) this.head = 0; this.dirty = true }
  zoom(k: number) {
    if (this.row) { this.dirty = true; this.row.zoom(k); return }
    if (this.indoors) { this.dirty = true; this.inn!.move(-k * 1.6); return }
    if (this.sky.on) { this.dirty = true; this.sky.zoom(k); return }
    if (this.film && !this.film.done) { this.film.k = clamp(this.film.k * Math.exp(k), .2, 6); return }
    if (this.onShip) { if (this.cab) return; const s = this.ship!.size / 1000; this.gDist = clamp(this.gDist * Math.exp(k), s * 1.15, s * 40); return }
    const fd = this.bodies.get(this.focus)!.def, m = this.minDist(this.focus), R = isVol(fd) ? 0 : fd.R + this.ground(this.focus, 0); if (this.gDist > R * 1e3) k *= 1.8; this.gDist = clamp(R + (this.gDist - R) * Math.exp(k), m, 1.3e24); this.gaze = null
  }
  private project(rel: V3): [number, number, boolean] { const v = v3(rel).applyQuaternion(this.cam.quaternion.clone().invert()); const f = this.h / 2 / Math.tan(this.cam.fov * Math.PI / 360); return [this.w * (.5 + this.sx) + v.x / -v.z * f, this.h * (.5 + this.sy) - v.y / -v.z * f, v.z < 0] }
  /** Is the Station drawn under the finger, or right beside it? */
  private onStation(x: number, y: number): Hab | '' {
    const c = (Object.keys(this.habs) as Hab[]).find(c => { const b = this.bodies.get(c); return b && !b.gone && b.dist < 8 && this.habs[c]!.group.visible }); if (!c) return ''; const f = this.focal(), R = new THREE.Raycaster(), r = this.phone ? 14 : 6; R.layers.enableAll()
    for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3, k = i ? r : 0; R.ray.direction.set((x + k * Math.cos(a) - this.w * (.5 + this.sx)) / f, -(y + k * Math.sin(a) - this.h * (.5 + this.sy)) / f, -1).normalize().applyQuaternion(this.cam.quaternion); if (R.intersectObject(this.habs[c]!.group, true).length) return c } return ''
  }
  private pick(x: number, y: number) {
    if (this.rowOn) return
    if (this.indoors) return
    if (this.sky.on) { const f = this.focal(), v = new THREE.Vector3((x - this.w * (.5 + this.sx)) / f, -(y - this.h * (.5 + this.sy)) / f, -1).normalize().applyQuaternion(this.cam.quaternion); this.sky.pick([v.x, v.y, v.z]); return }
    let best = '', bd = 1e99; for (const b of this.bodies.values()) { const [a, c, f] = this.project(b.rel); if (f && !b.gone && Math.hypot(a - x, c - y) < (b.def.deep ? clamp(b.px * .5, 14, 60) : Math.max(b.px, 12)) && b.dist < bd && this.relevant(b)) { best = b.def.id; bd = b.dist } } if (!isHab(best) && !this.man && !this.film && !this.trans) best = this.onStation(x, y) || best
    if (!best && !this.trans && !this.man && !this.film && !this.tour && !this.ship) { const k = this.belts.near(this.bodies.get('sun')!.rel, this.orb, this.phone ? 18 : 9, p => this.project(p), x, y); if (k >= 0) { this.tapRock(k); return } }
    if (!best && !this.trans) { const f = this.focal(), v = new THREE.Vector3((x - this.w * (.5 + this.sx)) / f, -(y - this.h * (.5 + this.sy)) / f, -1).normalize().applyQuaternion(this.cam.quaternion); best = this.deep.pick([v.x, v.y, v.z], (this.phone ? 20 : 11) / f) ?? '' ; if (best) this.updateBodies() }
    if (this.man) { if (best) this.aim(best); return }
    if (best && (best !== this.focus || this.onShip || isHab(best) && !this.film)) this.onPick(best)
  }

  // ---------------------------------------------------------------- ship and voyages
  private setShip(id: ShipId) { if (this.ship) this.ship.group.visible = false; const s = this.ships[id] ??= (() => { const n = makeShip(id); n.group.scale.setScalar(.001); this.scene.add(n.group); return n })(); s.group.visible = true; s.inside(this.cab); this.ship = s }
  park(id: ShipId) {
    if (this.voy && !this.voy.done) return
    this.endFilm(); this.endPilot(); this.cab = false; const was = this.onShip, b = this.bodies.get(this.focus)!, s = this.starOf(this.focus), star = b.def.kind === 'star' || !!b.def.deep, pk = isVol(b.def) ? 1.7 : b.def.kind === 'hole' ? 24 : 9; if (!was) this.begin(2.6); this.voy = null; this.setShip(id)
    if (!was || this.shipBody !== this.focus) { this.shipBody = this.focus; const sd = star ? norm(sub(this.camPos, b.pos)) : norm(sub(this.bodies.get(s)!.pos, b.pos)), y = Math.atan2(sd[2], sd[0]) + (star ? 0 : .95); this.shipOff = this.offset(y, b.def.ring ? .42 : .12, b.def.R * (star ? pk : b.def.ring ? 3.8 : 2.7))
      const h = norm(cross(this.shipOff, [0, 1, 0])); this.ship!.group.quaternion.copy(this.heading(h)) } else this.ship!.group.quaternion.copy(this.heading(norm(cross(this.shipOff, [0, 1, 0]))))
    this.shipPos = add(b.pos, this.shipOff); this.onShip = true; const y = Math.atan2(this.shipOff[2], this.shipOff[0]) - .5; this.setOrbit(this.offset(y, .2, this.ship!.size * 2.9 / 1000)); this.emit()
  }
  /** From the cabin (or the on-board camera) or from outside. */
  setInside(on: boolean) { this.cab = on; this.lookY = this.lookP = 0; this.ship?.inside(on); if (!on && this.man) this.man.chase.copy(this.ship!.group.quaternion); this.emit() }
  pilot() {
    if (!this.ship || this.voy && !this.voy.done) return; this.voy = null; this.trans = null; if (!this.onShip) return
    this.man = { throttle: 0, v: 0, rate: 1, aim: null, near: this.shipBody, alt: 0, st: [0, 0, 0], chase: this.ship.group.quaternion.clone() }; this.keys.clear(); this.stick = [0, 0]; this.lookY = this.lookP = 0; this.gDist = this.dist = this.ship.size * 3 / 1000; this.emit()
  }
  throttle(x: number) { if (this.man) { this.man.throttle = clamp(x, 0, 1); this.emit() } }
  /** Turns the ship towards a body and keeps it there until the pilot steers. */
  aim(id: string | null) { if (this.man) { this.man.aim = id; this.emit() } }
  private endPilotKeepView() { const c = this.cab; this.endPilot(); this.cab = c; this.ship?.inside(c) }
  private endPilot() { if (!this.man) return; this.man = null; this.rate = 1; this.starU.uBeta.value.set(0, 0, 0); this.cab = false; this.ship?.inside(false) }
  private flyManual(dt: number) {
    const m = this.man!, s = this.ship!, q = s.group.quaternion, K = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0)
    if (this.keys.has('r')) m.throttle = Math.min(1, m.throttle + dt * .5); if (this.keys.has('f')) m.throttle = Math.max(0, m.throttle - dt * .5)
    const want: V3 = [clamp(this.stick[1] + K('s', 'arrowdown') - K('w', 'arrowup'), -1, 1), clamp(-this.stick[0] - K('d', 'arrowright') + K('a', 'arrowleft'), -1, 1), K('e', 'e') - K('q', 'q')], e = 1 - Math.exp(-dt * 5); m.st = lerp(m.st, want, e); if (len(want) > 0) m.aim = null
    if (m.aim && !this.bodies.has(m.aim)) m.aim = null
    if (m.aim) { let d = norm(sub(this.bodies.get(m.aim)!.pos, this.shipPos)); const o = this.bodies.get(m.near); if (o && m.near !== m.aim) { const R = o.def.R, r = sub(this.shipPos, o.pos), t = -dot(r, d), side = add(r, d, t); if (t > 0 && len(side) < R * 1.2) { const n = norm(len(side) > R * 1e-4 ? side : cross(d, [0, 1, 0])); d = len(r) < R * 1.5 ? norm(add(norm(r), n, .8)) : norm(sub(add(o.pos, n, R * 1.7), this.shipPos)) } } // go round whatever is in the way
      q.slerp(this.heading(d), 1 - Math.exp(-dt * 1.8)) } else q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(m.st[0] * dt * .9, m.st[1] * dt * .9, m.st[2] * dt * 1.2))).normalize()
    let near = '', alt = Infinity, ref = this.shipBody, best = Infinity; for (const b of this.bodies.values()) { if (b.gone || isVol(b.def)) continue; const l = len(sub(b.pos, this.shipPos)), a = l - b.def.R * (b.def.kind === 'hole' ? 3 : 1); if (a < alt) { alt = a; near = b.def.id } const r = l / b.def.R * (b.def.id === this.shipBody ? .6 : 1); if (r < best) { best = r; ref = b.def.id } }
    if (m.aim && !isVol(this.bodies.get(m.aim)!.def) && len(sub(this.bodies.get(m.aim)!.pos, this.shipPos)) < 1e10) ref = m.aim // fly in the frame of the target, so that it does not run away
    if (ref !== this.shipBody) { this.shipOff = sub(this.shipPos, this.bodies.get(ref)!.pos); this.shipBody = ref; this.rescale(ref); this.focus = ref }
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), dir: V3 = [f.x, f.y, f.z], N = this.bodies.get(near), away = N ? Math.max(0, dot(dir, norm(sub(this.shipPos, N.pos)))) * N.def.R * .6 : 0, sp = pilotSpeed(s.id, m.throttle, Math.max(0, alt) + away); m.near = near; m.alt = Math.max(0, alt); m.v = sp.v; m.rate = this.rate = sp.rate; this.shipOff = add(this.shipOff, dir, sp.screen * dt)
    const nb = this.bodies.get(near); if (nb) { const r = add(sub(this.bodies.get(this.shipBody)!.pos, nb.pos), this.shipOff), l = len(r), lim = nb.def.R * (nb.def.kind === 'hole' ? 3 : Math.max(...(nb.def.flat ?? [1])) * (nb.def.atmo?.top ?? 1) + .002); if (l < lim) this.shipOff = add(this.shipOff, r, (lim - l) / (l || 1)) }
    if (m.aim) { const b = this.bodies.get(m.aim)!, l = len(sub(b.pos, this.shipPos)) / b.def.R; if (l < (isVol(b.def) ? 1.6 : b.def.kind === 'hole' ? 22 : b.def.kind === 'star' ? 6 : 3.2)) { m.throttle = 0; m.aim = null } }
    this.starU.uBeta.value.copy(f).multiplyScalar(sp.v < C ? sp.v / C : 0)
  }
  leaveShip() { if (this.onShip && !(this.voy && !this.voy.done)) { this.flyTo(this.focus); if (this.ship) this.ship.group.visible = false; this.ship = null; this.emit() } }
  private heading(d: V3) { return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(v3(d), new THREE.Vector3(), new THREE.Vector3(0, 1, 0))) }
  private route(dest: string, ship: ShipId, P0: V3) { // aim at where the destination will be on arrival
    const d = this.bodies.get(dest)!, s = this.starOf(dest); let O1 = d.pos, off1: V3 = [0, 0, 0]
    const gap = (T: number) => { O1 = this.posAt(dest, this.day + T / DAY); const back = norm(sub(P0, O1)), k = isVol(d.def) ? 2 : d.def.kind === 'hole' ? 22 : d.def.kind === 'star' ? 8 : d.def.ring ? 5 : 3.6; let o = back; if (d.def.kind !== 'star' && !d.def.deep) { const l = norm(sub(this.posAt(s, this.day + T / DAY), O1)); o = norm(add(add(back, l, .9), [0, 1, 0], .2)) } off1 = mul(o, d.def.R * k); return len(sub(add(O1, off1), P0)) }
    const { D, T, chase } = meet(ship, gap, s === 'sun')
    if (chase) { const end = this.posAt(dest, this.day + T / DAY); if (off1.every(isFinite) && end.every(isFinite)) O1 = end; else gap(0) } else if (!off1.every(isFinite)) gap(0) // out of reach: pretend it stands still
    return { O1, off1, D, T, chase }
  }
  estimate(dest: string, ship: ShipId) { const P0 = this.onShip ? this.shipPos : this.bodies.get(this.focus)!.pos, r = this.route(dest, ship, P0); return { D: r.D, chase: r.chase, ...totals(ship, r.D) } }
  start(dest: string, film: number) {
    if (!this.ship || !this.onShip || dest === this.shipBody) return
    this.endPilotKeepView(); const r = this.route(dest, this.ship.id, this.shipPos), P1 = add(r.O1, r.off1), dir = norm(sub(P1, this.shipPos)), along = dot(this.shipOff, dir), perp = add(this.shipOff, dir, -along), R = this.bodies.get(this.shipBody)!.def.R
    this.trans = null; this.voy = { ship: this.ship.id, dest, origin: this.shipBody, D: r.D, dir, P0: this.shipPos, P1, off0: this.shipOff, off1: r.off1, O0: this.bodies.get(this.shipBody)!.pos, O1: r.O1, day0: this.day, film: this.ship.id === 'worm' ? Math.min(film, 40) : film, w: 0, paused: false, done: false, avoid: along < 0 && len(perp) < R * 1.7 ? mul(norm(perp), R * 1.8) : null, q0: this.ship.group.quaternion.clone(), x: 0, rem: r.D }
    const side = norm(cross(dir, [0, 1, 0])), wide = this.ship.id !== 'worm', at = norm(sub(this.bodies.get(dest)!.pos, this.shipPos)), o = norm(add(add(mul(at, -1), side, wide ? (this.w < this.h ? .07 : .42) : .22), [0, 1, 0], wide ? (this.w < this.h ? .22 : .24) : .1)); const y = Math.atan2(o[2], o[0]); this.gYaw = this.yaw + Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)); this.gPitch = Math.asin(o[1]); this.gDist = this.ship.size * 3 / 1000; this.lookY = this.lookP = 0; this.emit()
  }
  togglePause() { if (this.voy) { this.voy.paused = !this.voy.paused; this.emit() } }
  abort() { const v = this.voy; if (!v || v.done) return; this.day = v.day0; this.orb = orbOf(v.day0); this.rate = 1; this.updateBodies(); this.focus = v.origin; v.done = true; this.starU.uBeta.value.set(0, 0, 0); this.flyTo(v.origin); if (this.ship) this.ship.group.visible = false; this.ship = null; this.emit() }
  private clock(v: Voyage) { const m = moment(v.ship, v.x, v.rem); return v.ship === 'worm' ? { ...m, t: WORM_T * v.w, tau: WORM_T * v.w } : m }
  /** Keeps the destination at the same place in the picture while planets move. */
  private track(v: Voyage) { const d = sub(this.bodies.get(v.dest)!.pos, this.shipPos), a = Math.atan2(d[2], d[0]), k = Math.atan2(Math.sin(a - (v.az ?? a)), Math.cos(a - (v.az ?? a))); v.az = a; if (v.rem > .03 * v.D && Math.abs(k) < .1) { this.yaw += k; this.gYaw += k } }
  private flyVoyage(dt: number) {
    const v = this.voy!; if (!v.paused) v.w = Math.min(1, v.w + dt / v.film)
    const R0 = len(v.off0), R1 = len(v.off1), { x, rem } = v.ship === 'worm' ? wormAt(v.w, v.D, Math.max(R0 * .5, 2), Math.max(R1 * .5, 2)) : pathAt(easeEnds(v.w), v.D, R0 * .8, R1 * .8); v.x = x; v.rem = rem; const m = this.clock(v); this.day = v.day0 + m.t / DAY; this.orb = orbOf(this.day); this.updateBodies()
    const O = this.bodies.get(v.origin)!.pos, E = this.bodies.get(v.dest)!.pos, s = smooth(.3, .7, x / v.D)
    let A = add(add(v.P0, sub(O, v.O0), Math.exp(-x / 2e7)), v.dir, x), B = add(add(v.P1, sub(E, v.O1), Math.exp(-rem / 2e7)), v.dir, -rem)
    if (v.avoid) { const k = x / R0; A = add(A, v.avoid, k * Math.exp(1 - k)) }
    let p = s <= 0 ? A : s >= 1 ? B : lerp(A, B, s); const sr = len(p), keep = 695700 * 5; if (sr < keep && v.dest !== 'sun' && v.origin !== 'sun') p = mul(norm(p), keep); this.vrel = s >= 1 && len(p) > keep ? add(add(v.off1, sub(v.O1, E), 1 - Math.exp(-rem / 2e7)), v.dir, -rem) : null; this.shipPos = p
    const f = v.ship === 'torch' || v.ship === 'fusion' ? Math.PI * smooth(.46, .54, x / v.D) : 0, q = this.heading(v.dir).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f)); this.ship!.group.quaternion.copy(v.q0).slerp(q, smooth(0, .05, v.w))
    this.starU.uBeta.value.copy(v3(v.dir)).multiplyScalar(v.ship === 'warp' ? 0 : m.v / C)
    if (v.w >= 1) { v.done = true; this.rate = 1; this.shipBody = this.focus = v.dest; this.shipOff = v.off1; this.starU.uBeta.value.set(0, 0, 0); this.emit() }
  }

  // ---------------------------------------------------------------- frame
  /** Beside a visited ship, on a phone, with nobody turning the view: the ground passes slowly, thirty pictures a second are enough and leave time for the buttons. */
  private get slow() { return this.phone && this.berth && !this.touching && Math.abs(this.gYaw - this.yaw) + Math.abs(this.gPitch - this.pitch) + Math.abs(Math.log(this.gDist / this.dist)) < .004 }
  /** Outside a visited ship, on a phone. */
  private get berth() { return this.nimble && !!this.vessel && !this.indoors }
  private loop = (now: number) => { this.raf = requestAnimationFrame(this.loop); if ((this.cap30 || this.capAuto || this.slow) && now - this.last < 30 && !this.dirty) return; const dt = Math.min(.1, (now - this.last) / 1000); this.last = now; this.tick(dt, true) }
  /** One frame; lazy (only from the browser's own loop) may skip drawing a still view. */
  tick(dt: number, lazy = false) {
    this.T += dt; const fly = this.voy && !this.voy.done; if (this.vessel && (this.focus !== this.vessel || this.onShip || Math.abs(this.orb - this.vesselAt) > .1)) { this.disembark(); this.emit() } // another date: the ship was no longer so
    if (fly) { this.flyVoyage(dt); if (this.voy) this.track(this.voy) } else { if (this.man) this.flyManual(dt); else this.drive(dt); this.flow(dt); this.updateBodies(); if (this.ship) this.shipPos = add(this.bodies.get(this.shipBody)!.pos, this.shipOff) }
    if (this.first.length && !this.busyPane && !this.first[0]()) this.first.shift()
    if (this.ready.length && (!this.trans || this.trans.low && this.trans.k < .1) && !this.touching && !this.busyPane) { const job = this.ready.shift()!; if (job()) this.ready.unshift(job) } // true: there is more to do in the next frame
    const k = 1 - Math.exp(-dt * 6); this.sx += (this.gx - this.sx) * k; this.sy += (this.gy - this.sy) * k; this.cam.setViewOffset(this.w, this.h, -this.sx * this.w, -this.sy * this.h, this.w, this.h)
    { const z = this.row, t = this.tour; if (z) { z.end = this.rowEnd; z.tick(dt, !t!.paused && !t!.done, this.touching, this.w, this.h, this.sx, this.sy) } }
    this.updateCamera(dt); if (this.shotWait && !this.trans) { const id = this.shotWait; this.shotWait = ''; this.onShot(id) } this.settle(dt, !!fly); this.place(dt); this.agile(); if (this.nimble) this.recall(); this.genesis.update(dt); const ds = this.deep.update(dt, this.focal(), !!this.trans || !!fly || !!this.tween || this.sky.moving); (this.dome.material as THREE.ShaderMaterial).uniforms.uK.value = .85 * ds.pano * (1 - .6 * this.sky.side); this.sky.draw(dt, fly || this.film || this.tour || this.man || Math.abs(this.day) > 7.3e7 || len(this.camPos) > 3000 * PC ? 0 : 1 - this.veil); this.starPts.visible = ds.stars; this.starU.uForm.value = ds.form; this.drawLabels(); const cr = this.craft; if (!!cr !== this.shipWas) { this.shipWas = !!cr; this.resize() } this.out.on = this.sharp && !!cr && !this.ship?.veiled?.(); const mate = this.mate; { const few = this.nimble && !!mate, thin = few && this.flex && !this.rest ? .8 : 1; this.out.few = few; if (thin !== this.thin) { this.thin = thin; this.share(true) } } this.out.hull = this.cab || this.indoors || !cr ? null : mate ? { o: cr.group, r: 1, corners: f => { mate.group.updateMatrixWorld(); mate.corners(f); const k = (cr as Craft).reach; for (let i = 0; i < 8; i++) f(this.edge.set(i & 1 ? k : -k, i & 2 ? k : -k, i & 4 ? k : -k).applyMatrix4(cr.group.matrixWorld)) } } : { o: cr.group, r: (cr.reach + ((cr as Craft).spread ?? 0)) / 1000, corners: (cr as unknown as Partial<StationModel>).corners }; this.out.alone = this.out.on && (this.indoors || isRound(this.focus) && !this.ship && !this.vessel || Object.values(this.habs).includes(cr as unknown as StationModel)); for (const [id, c] of this.probes) if (isRound(id)) this.solo(id, c.group, !(this.out.alone && id === this.focus)); for (const c in this.habs) this.habs[c as Hab]!.main(!this.out.alone); if (this.indoors) this.inn!.main(!this.out.alone); if (!lazy || this.draw(dt)) { this.since = 0; this.dirty = false; if (!this.photo) this.paint() }
    if ((this.emitAt += dt) > (this.film?.beat ? .3 : this.vessel && !this.indoors ? .5 : this.phone && !this.indoors && (this.touching || this.still === 0) ? .25 : .1) /* writing the figures takes time from the running ground */) { this.emitAt = 0; this.emit() }
    if (this.adaptive && !this.rest && this.since === 0 && this.T > 4 && !this.trans && (!fly || this.sharp) && !this.tween && !(this.film && this.film.t < 1) && !this.deep.busy) { const c = this.canvas, w = c.width, h = c.height; this.adapt(dt * 1000 - (this.cap30 || this.capAuto || this.slow ? 16.7 : 0)); /* the cap itself adds a frame of waiting */ if ((c.width !== w || c.height !== h) && !this.photo) this.paint() /* a new size empties the canvas: never show it black */ }
  }
  /** Draws the frame; inside the Station, away from windows, only the sharp layer. */
  private paint() { const z = this.row; if (this.rowOn) { if (!z) return; const [neb, pass] = this.composer.passes as [NebulaPass, RenderPass], on = this.out.on; neb.enabled = false; pass.enabled = this.bloom.enabled = true; pass.scene = z.scene; pass.camera = z.cam; this.out.on = false; this.soften(1); const glow = this.bloom.strength; this.bloom.strength = .1; this.composer.render(); this.bloom.strength = glow; pass.scene = this.scene; pass.camera = this.cam; this.out.on = on; return }
    const see = !this.blind || !this.out.alone, inn = this.indoors && this.out.on; for (const p of this.composer.passes) if (p !== this.out && !(p instanceof RenderPass)) p.enabled = see && !(this.indoors && p === this.bloom /* the glow costs a phone dearly, and nothing outside a window needs it */)
    const calm = inn && see && (this.lite || this.nb) && this.haste < .3 && this.inn!.drift < .1; if (this.indoors) this.soften(inn && (this.lite || this.nb) && !calm ? 1 - .3 * this.haste : 1); const M = MASK.uMask.value; M[2] = 0; if (inn) { const t = this.composer.renderTarget1, x = this.out.first(this.renderer); if (see) { MASK.tMask.value = x; M[0] = 1 / t.width; M[1] = 1 / t.height; M[2] = 1 } }
    if (this.indoors) M[3] = this.out.halves(calm, [this.composer.renderTarget1, this.composer.renderTarget2]) ? 3 : 0;
    if (inn && see && this.out.alone && this.gap) for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) { /* the walls hide the rest: the outside is drawn only where the windows are */ const g = this.gap, w = t.viewport.z, h = t.viewport.w, o = t.scissor, x = Math.max(0, Math.floor(g[0] * w) - 3), y = Math.max(0, Math.floor(g[1] * h) - 3), X = Math.min(w, Math.ceil(g[2] * w) + 3), Y = Math.min(h, Math.ceil(g[3] * h) + 3), y0 = t.scissorTest ? Math.max(y, o.y) : y, y1 = t.scissorTest ? Math.min(Y, o.y + o.w) : Y; t.scissorTest = true; o.set(x, y0, X - x, Math.max(0, y1 - y0)) }
    if (!see) this.cam.layers.disableAll(); this.composer.render(); M[2] = 0; if (!see) this.cam.layers.set(0) }
  private flow(dt: number) {
    if (this.tour) this.runTour(dt); else this.tell(); if (this.sky.on && this.sky.clock(dt)) return; if (this.film) { this.runFilm(this.film, dt); return } const w = this.tween
    if (w) { w.k = Math.min(1, w.k + dt / 2.6); const s = w.k * w.k * (3 - 2 * w.k), p = w.a + (w.b - w.a) * s; this.day = Math.sinh(p) * 365.25 + this.day0; if (w.near) this.orb = this.day; if (w.k >= 1) { this.day = w.day; if (!w.keep) this.orb = orbOf(w.day); this.rate = w.rate; this.tween = null } return }
    const step = dt * this.rate / DAY, d = clamp(this.day + step, DAY_MIN, DAY_MAX); if (this.follow && !this.tour && step > 30 && !this.ship && !this.trans) for (const s of this.stories(this.focus)) { if (s.kind !== 'birth' && s.kind !== 'end') continue; const g0 = s.steps[0].g * YG; if (g0 > this.day && g0 <= d && (s.end.g - s.steps[0].g) * YG < step / dt * 60) { this.play(s, this.rate); return } }
    if ((d === DAY_MIN || d === DAY_MAX) && this.rate) this.rate = 0; this.day = d
    const F = this.bodies.get(this.focus)!.def, far = Math.abs(this.rate) <= 10 * YR && Math.abs(d) < 4e6 && !this.onShip && (F.id === 'sun' || !F.deep && !F.parent && F.kind !== 'star' && period(F.id) > 4000) // ten years a second suits the outer planets and the comets, watched from the Sun or from one of them; anywhere else sunlight would flash
    if (Math.abs(this.rate) > YR && !far) this.orb += dt * 20 * Math.sign(this.rate); else if (Math.abs(d) < 4e6) this.orb = d; else this.orb += step // at cosmic speed orbits advance slowly, or planets would only flicker
  }
  private day0 = (Date.now() - 946728000000) / 864e5
  /** Travels through time; passes through the epochs in between. */
  goTo(day: number, rate = 0) { if (this.voy && !this.voy.done) return; this.endFilm(); day = clamp(day, DAY_MIN, DAY_MAX); const f = (d: number) => Math.asinh((d - this.day0) / 365.25); this.tween = { k: 0, a: f(this.day), b: f(day), day, rate, near: Math.abs(day - this.day) < 4000 && Math.abs(day) < 4e6 }; this.emit() }
  /** Sets the date directly, without the animation. */
  setDay(day: number) { if (this.voy && !this.voy.done) return; this.endFilm(); this.tween = null; this.day = clamp(day, DAY_MIN, DAY_MAX); this.orb = orbOf(this.day); this.rate = 0; this.emit() }
  event(ev: Ev) { if (ev.id === 'sun') { this.play(this.stories('sun')[0]); return } if (ev.id === 'now') this.goTo((Date.now() - 946728000000) / 864e5, 1); else this.goTo(ev.gyr !== undefined ? ev.gyr * YG : ev.day!, ev.gyr !== undefined ? 0 : 1); if (ev.focus && (ev.focus !== this.focus || ev.dist || ev.focus === 'sun' || this.onShip)) this.flyTo(ev.focus, ev.dist ? ev.dist * LY : ev.focus === 'sun' ? 695700 * sunAt(ev.gyr!).R * 7 : 0)
    if (ev.id === 'eclipse' || ev.id === 'apollo') { const s = norm(mul(this.posAt(ev.focus!, ev.day!), -1)); this.setOrbit(mul(s, this.bodies.get(ev.focus!)!.def.R * 3.2)) } }
  /** A lowered resolution only serves motion: once the view has been still for half a second the full picture is drawn again, until the next move. */
  private settle(dt: number, fly: boolean) {
    const o = this.camOff, L = len(o) || 1, q = this.cam.quaternion, F = this.bodies.get(this.focus)!, near = F.dem && !this.onShip ? clamp((L - F.def.R - this.ground(this.focus, 0)) / L, 1e-6, 1) : 1, /* in low flight a few metres already move the picture */ a = [o[0] / L, o[1] / L, o[2] / L, Math.log(L), q.x, q.y, q.z, q.w, this.sx, this.sy, this.tilt].map(x => x * 1e4), f = this.focus + (this.onShip ? '+' : '')
    const moved = f !== this.seenF || a.some((x, i) => !(Math.abs(x - this.seenV[i]) < (i < 4 ? near : 1))) || this.touching || !!this.trans || !!this.tween || fly || !!this.man || !!this.film && !this.film.paused || !!this.row && (!this.tour!.paused && !this.tour!.done || this.row.moving) || /* at the end of a film the world goes on turning */ Math.abs(this.rate) > 300 || (this.tied || !!this.vessel) && !!this.rate /* the ground runs below even in real time */ // about a tenth of a pixel; fast time moves the scene too
    this.seenV = a; this.seenF = f; this.still = moved ? 0 : this.still + dt
    const want = !this.alive && this.still > .5 && !(this.phone && this.nearHole /* its disc never stands still */) && (this.adaptive && (this.scale < 1 || this.noMsaa) || this.eased || this.brisk); if (want === this.rest) return
    this.rest = want; this.times = []; if (this.flex) { this.share(); return } this.samples(); this.resize()
  }
  /** A ship with turning rings, a pulsing drive or an engine still dying down moves in a view that stands still: every frame is drawn, with the pixels of a moving view. */
  private get alive() { return !!this.ship && (this.power > .01 || !this.cab && LIVELY.has(this.ship.id)) }
  /** Beside the Station, or a ship round the Earth, a phone draws the running ground with the pixels of medium quality, the most it can do smoothly; the Station itself stays sharp, and a still view gets them all. */
  private get eased() { return this.nimble && !!this.craft && (this.tied || !!GROUND[this.focus] && !!this.bodies.get('moon')!.patch?.visible) && (this.phone ? this.prof.pr > PHONE.med.pr : this.pt(1.3) < 1) }
  /** Beside a ship round the Earth, whose sharp picture is its own: the ground may have fewer points still. */
  private get eased1() { return this.adaptive && this.sharp }
  /** A computer with a graphics card inside the processor: known by its name, or found out when frames come late. Beside ships and stations, and in the stories of missions, it draws as a phone does: a light background while things move, the ship sharp in its own layer. */
  private weak = false; private nb = false; private kept = 1; private get nimble() { return this.phone || this.nb }
  private slim() { const x = this.renderer.getContext(), i = x.getExtension('WEBGL_debug_renderer_info'), n = String(x.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : x.RENDERER)); this.weak = /Intel(?!.*Arc)|Mali|Adreno|SwiftShader|llvmpipe|Radeon\(?T?M?\)? (Vega|R[2-7]) |Radeon Graphics/i.test(n) }
  private agile() { const on = !this.phone && this.weak && this.adaptive && !this.photo && !this.rowOn && (this.indoors || !!this.vessel || this.tied || !!this.film && !this.bodies.get(this.focus)?.def.deep || !!this.craft && !this.ship); if (on === this.nb) return; this.nb = on; if (on) this.kept = this.scale; this.scale = on ? 1 : this.kept; this.scene1 = ''; this.times = []; this.rest = false; this.still = 0; S.STEPS_NOW.value = on ? 9 : 99; this.samples(); this.resize() }
  /** Points along each side, given as those of a phone: a computer gets the same share of a picture of a million points. */
  private pt(v: number) { return this.phone ? v : v / 1.3 * Math.sqrt(1e6 / (this.w * this.h)) }
  /** Antialiasing of the main picture: dropped by the adapter, back while the view rests. */
  private samples() { const n = this.nb || this.noMsaa && !this.rest ? 0 : this.prof.msaa; for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose() } }
  /** Lowers cost until the typical frame is smooth. One-off stalls are ignored; quality never creeps back up, to avoid oscillation. */
  hd!: Surface
  /** What a phone could draw smoothly in each kind of scene is remembered: coming back, it starts from there and not from slow frames. */
  private learnt = new Map<string, number>(); private scene1 = ''; private wasIn = false
  private recall() { const b = this.bodies.get(this.focus), k = [this.indoors ? 'in' : '', this.nearHole ? 'hole' : b?.patch?.visible ? 'low' : b && b.px > 60 ? b.def.kind + (b.def.atmo ? '+' : '') : '', this.craft ? 1 : 0].join(); if (k !== this.scene1) { const was = this.scene1; this.scene1 = k; this.times = []; const s = this.learnt.get(k) ?? (/^,(planet|moon|low)/.test(k) && /^,(planet|moon|low)/.test(was) ? this.scale /* closer to the same ground */ : 1); if (s !== this.scale) { this.scale = s; if (this.indoors) this.resize() } } if (this.indoors !== this.wasIn) { this.wasIn = this.indoors; this.resize() } if (this.flex) this.share() }
  private adapt(ms: number) {
    this.times.push(ms); if (this.times.length < (this.nimble ? 16 : 30) && !(this.times.length > 7 && this.times.reduce((a, b) => a + b) > 700)) return // reacts within a second even when very slow
    const t = this.times.sort((a, b) => a - b), late = t[Math.floor(t.length * .75)], m = Math.max(t[t.length >> 1], late > 24 ? (t[0] + late) / 2 : 0); this.times = []; if (late < 24) return // one frame in four late is already felt as a stutter
    if (this.flex) { const lo = this.nearHole ? .35 : .5, at = Math.min(this.scale, this.want), k = clamp(Math.sqrt(17 / m), .65, .92); if (at > (this.sharp ? .6 : lo) + .01) this.scale = Math.max(lo, at * k); else if (this.sharp && this.out.ease()) { this.resize(); return } else if (at > lo + .01) this.scale = Math.max(lo, at * k); else { this.floor(m); return } this.learnt.set(this.scene1, this.scale); this.share(); return }
    if (this.sharp) { if (this.out.ease()) { this.resize(); return } if (this.voy && !this.voy.done) return }
    if (!this.weak && !this.phone && (this.craft && !this.ship || this.indoors || this.film?.s.kind === 'mission')) { this.weak = true; return }
    if (this.T - this.raised < 45) { this.failures++; this.raised = -1e9 } this.lowered = this.T
    if (this.prof.msaa && !this.noMsaa) { this.noMsaa = true; this.buildComposer(); this.resize() } else if (this.scale > .5) { this.scale = Math.max(.5, this.scale * clamp(Math.sqrt(17 / m), .7, .9)); if (this.nimble) this.learnt.set(this.scene1, this.scale); this.resize() } else this.floor(m)
  }
  /** Still slow at the lowest resolution: first lower the quality, if the person never chose one, then draw at most 30 frames a second. */
  private floor(m: number) {
    if (this.autoQ && this.quality !== 'low' && m > 45) { this.autoQ = false; this.set({ quality: 'low' }); return }
    if (!this.capAuto) { this.capAuto = true; this.emit() }
  }
  /** Whether to draw this frame: a still view is drawn twice a second, enough for slow time and arriving pictures; moving or animated scenes every frame. */
  private melting = -9
  private draw(dt: number) {
    const b = this.bodies.get(this.focus), live = this.still < .5 || this.alive || this.dirty || this.genesis.live || !!this.deep.holeActive || this.deep.busy || this.hd?.fading || this.T - this.melting < .3 || !!b && (b.def.kind === 'star' && b.px > 60 || !!this.rate && !!b.patch?.visible) // star surfaces boil; in low flight the ground turns under the view
    this.since += dt; if (!live && this.since < .5) return false
    return true
  }
  private tail = 0; private tailDay = 0 // the knots of a comet's tail drift with the date, but never so fast as to flicker
  private place(dt: number) {
    this.tail = (this.tail + clamp(this.day - this.tailDay, -.2, .2) * 8) % 1e4; this.tailDay = this.day
    this.veil = 0; const f = this.h / 2 / Math.tan(this.cam.fov * Math.PI / 360), inv = new THREE.Quaternion(), tmp = new THREE.Vector3(), da = this.dots.geometry.attributes as Record<string, THREE.BufferAttribute>; let i = 0
    for (const b of this.bodies.values()) {
      const d = b.def; b.rel = this.frel && d.id === this.relId ? this.frel : sub(b.pos, this.camPos); b.dist = len(b.rel); b.px = d.R / b.dist * f }
    for (const b of this.bodies.values()) {
      const d = b.def; if (d.deep) continue; if (b.gone || this.sky.hides(d.kind, d.id)) { b.group.visible = false; if (b.ring) b.ring.visible = false; if (b.corona) b.corona.visible = false; if (b.comet) b.comet.group.visible = false; if (b.orbit) b.orbit.visible = false; continue }
      if (b.form?.star?.stage === 'hole') { b.group.visible = false; if (b.corona) b.corona.visible = false; continue } // drawn by the black-hole pass
      const star = d.kind === 'star', sid = this.starOf(d.id), sb = this.bodies.get(sid)!, vis = b.px > .5 && !this.blind; b.group.visible = vis; if (this.blind && b.dem && d.id === 'moon' && this.vessel) this.ripe(b); const U = b.mat.uniforms, sv = sub(sb.pos, b.pos), sd = len(sv) || 1
      if (vis) {
        if (b.px > 1.5) this.stream(b); b.group.position.set(...b.rel); if (d.reach && b.shape === undefined && b.px > 1.5) { b.shape = null; loadShape(d.id).then(g => { b.shape = g ?? undefined; this.dirty = true }) } b.mesh.geometry = b.shape ?? (b.px > 140 ? this.sphere : this.ball)
        const r = b.orb && !star ? this.locked(b) : b.fixed || b.orb ? { north: [0, 1, 0] as V3, prime: [1, 0, 0] as V3 } : rotation(d.id, this.orb), z = cross(r.prime, r.north); b.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(r.prime), v3(r.north), v3(z)))
        if (b.patch) this.terrain(b)
        if (star) U.uT.value = this.T; else { if (U.uMapK.value < 1 && (U.uMapK.value += dt / 1.3) >= 1) { U.uMapK.value = 1; U.uMapO.value = null }
          const s = norm(sv), fl = d.flat ?? [1, 1, 1]; U.uSun.value.set(...s); U.uNorth.value.set(...r.north); U.uCenter.value.set(...b.rel); U.uSunAng.value = sb.def.R / sd; U.uClock.value = this.T; U.uTime.value = d.id === 'earth' ? (this.orb * .012) % 1 : (this.orb * .003) % 10 /* as the spin: in a film, where millions of years go by every second, the date would throw the clouds about at random */
          inv.copy(b.q).invert(); tmp.set(...s).applyQuaternion(inv); U.uSunO.value.set(tmp.x / fl[0], tmp.y / fl[1], tmp.z / fl[2]).normalize()
          if (b.atmo) { b.atmo.visible = b.px > 3 && U.uFade.value > .01; tmp.set(-b.rel[0] / d.R, -b.rel[1] / d.R, -b.rel[2] / d.R).applyQuaternion(inv); const am = b.atmo.material as THREE.ShaderMaterial; am.uniforms.uCam.value.set(tmp.x / fl[0], tmp.y / fl[1], tmp.z / fl[2]); const cr = am.uniforms.uCam.value.length(), at = d.atmo!; am.side = cr < at.top * 1.002 ? THREE.BackSide : THREE.FrontSide; const inAir = smooth(at.top, 1 + (at.top - 1) * .4, cr); am.uniforms.uDust.value = 1 + ((at.dust ?? 1) - 1) * inAir; am.uniforms.uIn.value = at.dust ? inAir : 0; if (d.id === this.focus && at.dust) { const c = am.uniforms.uCam.value as THREE.Vector3; this.veil = inAir * smooth(-.05, .12, c.clone().normalize().dot(U.uSunO.value)) } } // from inside, the sky is the far side of the shell
          let k = 0; if (b.px > 4) for (const id of b.kin) { const o = this.bodies.get(id)!, c = sub(o.pos, b.pos), t = dot(c, s); if (t > 0 && k < 4 && len(add(c, s, -t)) < d.R + o.def.R + t * sb.def.R / sd) U.uOcc.value[k++].set(c[0], c[1], c[2], o.def.R) } for (; k < 4; k++) U.uOcc.value[k].w = 0
        }
      }
      if (b.ring) { b.ring.visible = vis && !!U.uRing.value && U.uRingK.value > .004; b.ring.position.copy(b.group.position); b.ring.quaternion.copy(b.q) }
      if (b.corona) { b.corona.visible = b.px > 2; b.corona.position.set(...b.rel) }
      let mag: number, fade = 1; if (star) { mag = d.absM! + 5 * Math.log10(b.dist / PC / 10); fade = 1 - .975 * smooth(6, 90, b.px) } else { const ph = (1 - dot(norm(b.rel), norm(sv))) / 2; mag = -26.74 - 2.5 * Math.log10(Math.max(1e-30, d.albedo * (d.R / b.dist) ** 2 / (sd / AU) ** 2 * (1 - ph * .98) * 10 ** (-.4 * (sb.def.absM! - 4.83)))); fade = 1 - smooth(1, 2.6, b.px); if (d.ring) fade *= .999; if (d.kind === 'probe') { mag = d.id === this.film?.s.body || d.id === this.focus || d.id === 'iss' && b.dist < 6e4 ? -1.5 : 30; fade = smooth(20, 200, b.dist) } if (d.comet) mag = Math.min(mag, d.comet[1] + 5 * Math.log10(b.dist / AU) + d.comet[2] * Math.log10(sd / AU)) }
      if (i < 400 && fade > 0) { const k = Math.max(.02, 1 - d.R * 1.08 / b.dist) * Math.min(1, 1e15 / b.dist); da.position.setXYZ(i, b.rel[0] * k, b.rel[1] * k, b.rel[2] * k); const c = star ? kToRgb(d.kelvin!) : d.color, m = Math.max(...c); da.color.setXYZ(i, c[0] / m, c[1] / m, c[2] / m); da.mag.setX(i, mag); da.fade.setX(i, fade); i++ }
      if (d.comet) { if (!b.comet) { b.comet = new Comet(d.comet[0]); this.scene.add(b.comet.group) } const w = sub(this.local(b, this.day, this.orb + .25), this.local(b, this.day, this.orb - .25)); b.comet.update(b.rel, mul(sv, -1), w, this.tail, f) }
      this.placeOrbit(b)
    }
    if (this.probes.size) this.placeProbes()
    { const s = this.bodies.get('sun')!, g = this.day / YG; this.belts.update(s.rel, this.bodies.get(this.focus)!.dist, this.orb, !s.gone && g > -3.9 && g < 5 && !this.sky.on && !this.onShip && !(this.voy && !this.voy.done) && (!this.film || this.film.s.kind === 'mission')) }
    this.weigh(); this.hd.update(this.bodies.get(this.focus), dt, !!this.trans, !!this.tour || this.phone && (this.touching || this.still === 0))
    this.dots.geometry.setDrawRange(0, i); for (const k of ['position', 'color', 'mag', 'fade']) da[k].needsUpdate = true
    if (!this.ship) { this.power = 0; this.sound.update(null, dt) }
    this.starU.uCam.value.set(this.camPos[0] / PC, this.camPos[1] / PC, this.camPos[2] / PC)
    if (this.ship) {
      const rel = this.onShip && !this.trans ? mul(this.camOff, -1) : sub(this.shipPos, this.camPos); this.ship.group.position.set(...rel); const v = this.voy, on = v && !v.done
      let ls: Body | null = null, lv = 1e99; for (const b of this.bodies.values()) if (b.def.kind === 'star' && !b.gone || b.def.deep?.hole?.disc) { const l = len(sub(b.pos, this.shipPos)); if (l < lv) { lv = l; ls = b } }
      const L = norm(sub(ls!.pos, this.shipPos)); this.light.position.set(...L); const c = kToRgb(ls!.def.kelvin ?? 8000), mx = Math.max(...c); this.light.color.setRGB(.4 + .6 * c[0] / mx, .4 + .6 * c[1] / mx, .4 + .6 * c[2] / mx); this.light.intensity = .35 + 3.4 / (1 + lv / Math.max(150 * AU, ls!.def.R * 60)); this.scene.environmentIntensity = .16 + .3 * smooth(50 * AU, 2000 * AU, lv)
      const id = this.ship.id, fl = on ? v.x / v.D : 0, flip = id === 'torch' || id === 'fusion' ? 1 - smooth(.44, .47, fl) * (1 - smooth(.53, .56, fl)) : 1, ph = on ? phaseOf(id, v.x, v.rem) : 'cruise'
      const M = this.man, want = on && !v.paused ? smooth(.02, .06, v.w) * (1 - smooth(.95, .995, v.w)) * flip * (id === 'fusion' && ph === 'cruise' || id === 'sail' && ph !== 'acc' ? 0 : 1) : M ? M.throttle : 0; this.power += (want - this.power) * (1 - Math.exp(-dt * 5))
      const wp = id !== 'warp' ? 0 : on ? smooth(.1, .2, v.w) * (1 - smooth(.8, .9, v.w)) : M ? smooth(C, 60 * C, M.v) : 0; this.ship.tick(on && v.paused ? 0 : dt, this.power < .01 ? 0 : this.power, wp, v && id === 'worm' ? v.w : -1)
      this.sound.update({ ship: id, power: on && v.paused ? 0 : this.power, warp: wp, tunnel: on && id === 'worm' && !v.paused ? smooth(.34, .41, v.w) * (1 - smooth(.58, .64, v.w)) : 0, inside: this.cab }, dt)
    }
  }
  private locked(b: Body) { const to = norm(mul(this.local(b, this.day, this.orb), -1)); return { north: b.orb!.n, prime: to } }
  lineRes = { value: new THREE.Vector2(1, 1) }; lineW = { value: 1.2 }
  private placeOrbit(b: Body) {
    const d = b.def, p = b.orb?.P ?? period(d.id); if (!p) return; const par = b.pos, c: V3 = d.parent ? this.bodies.get(d.parent)!.rel : this.bodies.get('sun')!.rel, size = len(sub(par, d.parent ? this.bodies.get(d.parent)!.pos : [0, 0, 0])), cd = len(c)
    const show = this.orbits && !(this.film && this.film.s.id !== 'moon+birth' && this.film.s.id !== 'sun+end' && !((this.film.s.view === 'orbit' || this.film.s.kind === 'mission' && this.focus === 'sun') && (d.kind === 'planet' || d.id === this.film.s.body)) && this.film.s.body !== 'triton') && !(this.voy && !this.voy.done) && !this.onShip && cd < size * 40 && cd > 0 && (!d.parent || cd < size * 25), o = show ? (d.reach ? smooth(4e5, 4e6, b.dist) : smooth(25, 160, b.dist / d.R)) * (d.parent ? .32 : .42) * (d.kind === 'dwarf' || SMALL.has(d.kind) ? .4 : 1) * (1 - smooth(15, 40, cd / size)) * (.16 + .84 * smooth(.05, .8, this.dist / size)) : 0
    if (o < .01 || this.indoors /* from a window no guide lines: twenty of them cost a phone more than the Moon itself */) { if (b.orbit) b.orbit.visible = false; return }
    if (!b.orbit || Math.abs(this.orb - b.orbitDay) > Math.max(36525, p * 3)) {
      const n = d.comet ? 1440 : 360, v = new Float32Array((n + 1) * 3), T = b.orb ? undefined : orbitTimes(d.id, this.orb, n); for (let i = 0; i <= n; i++) v.set(this.local(b, this.day, T ? T[i % n] : this.orb + p * (i % n) / n), i * 3); b.orbitDay = this.orb
      if (!b.orbit) { b.orbit = new OrbitLine(new THREE.Color(...d.color).lerp(new THREE.Color(.6, .65, .75), .5), this.lineRes, this.lineW); this.scene.add(b.orbit) } b.orbit.path(v) }
    b.orbit.visible = true; b.orbit.position.set(...c); b.orbit.material.uniforms.uA.value = o
  }
  private relevant(b: Body) { const d = b.def; if (d.deep) { if (d.id === this.focus || d.id === this.voy?.dest) return true; const s = len(this.camPos) / LY; return d.kind === 'galaxy' ? d.id === 'milkyway' ? s > 6e4 : b.px > 2.2 && (b.px > 5 || d.deep.ly > 4e6 || s > 3e4) && !(d.id === 'andromeda' && this.day > 8.8 * YG) : d.kind === 'nebula' ? b.px > 3 && s < 1.2e5 : d.deep.far ? b.dist < .02 * d.deep.ly * LY : s > 150 && s < 1.2e5 }
    if (d.kind === 'star') { if (b.orb) return b.dist < b.orb.a * 400; return len(this.camPos) < 2e4 * LY || b.dist < 2e3 * LY } const par = this.bodies.get(d.parent ?? 'sun')!, sep = len(sub(b.pos, par.pos)); return par.dist < sep * (d.parent ? 30 : 60) }
  /** Loads the named places of the body in focus. */
  private ensurePlaces() {
    const id = this.focus; if (id === this.placesFor) return; this.placesFor = id; this.places = this.placeDirs = null; if (!PLACE_BODIES.has(id)) return
    loadPlaces(id).then(p => { if (this.placesFor !== id) return; const D = new Float32Array(p.length * 3); p.forEach((q, i) => D.set(placeDir(q[2], q[3]), i * 3)); this.places = p; this.placeDirs = D; this.emit() }, x => console.error(x))
  }
  /** World direction of a surface point of a body, from its centre. */
  private surfaceDir(b: Body, lat: number, lon: number, t = this.orb): V3 { const v = new THREE.Vector3(...placeDir(lat, lon)).applyQuaternion(this.orient(b, t)); return [v.x, v.y, v.z] }
  /** Orientation of a body now: the one stored with it is refreshed only while it is on screen. */
  private orient(b: Body, t = this.orb) { const d = b.def, r = b.orb && d.kind !== 'star' ? this.locked(b) : b.fixed || b.orb ? { north: [0, 1, 0] as V3, prime: [1, 0, 0] as V3 } : rotation(d.id, t), z = cross(r.prime, r.north); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(r.prime), v3(r.north), v3(z))) }
  /** Flies above a named place of the body in focus, high enough to see it whole. */
  visitPlace(p: Place, id = this.focus) {
    const b = this.bodies.get(id); if (!b || this.voy && !this.voy.done || b.gone) return
    if (id !== this.focus || this.onShip) this.flyTo(id); else { this.endFilm(); this.endPilot(); this.begin(2.5) }
    const R = b.def.R, alt = clamp(p[4] * 1.5, R * .025, R * 1.6); this.setOrbit(mul(this.surfaceDir(b, p[2], p[3]), R + alt)); if (this.trans) this.trans.low = true; this.emit()
    this.step = { key: `${id} ${p[0]} ${p[2]}`, redo: () => this.visitPlace(p, id) }
  }
  /** Goes above the place where a photograph was taken; once there, the interface opens it. */
  visitShot(s: Shot) { if (this.voy && !this.voy.done) return; this.visitPlace([s.name.it, 'ST', s.lat, s.lon, 20, ''], s.body); if (this.trans) this.shotWait = s.id }
  /** Low flight to a chosen view: the clock moves to the nearest hour of low Sun and stops, the camera sits at the given height, turned towards the sight. */
  flyLow(id: string, f: Flight) {
    const b = this.bodies.get(id); if (!b || this.voy && !this.voy.done || b.gone) return
    this.endFilm(); this.moveClock(this.lowSun(b, f)); this.rate = 0 // the time jump moves the bodies: start from the same place relative to them
    if (id !== this.focus || this.onShip) this.flyTo(id); else { this.endPilot(); this.begin(4) } if (this.trans) { this.trans.low = true; this.trans.dur = Math.max(this.trans.dur, 4) } // a slow descent from orbit to the ground
    const q = this.orient(b), fl = b.def.flat ?? [1, 1, 1], R = b.def.R, T = new THREE.Vector3(...placeDir(f.lat, f.lon)), C = arc(T, f.az + 180, f.back / R)
    const surf = (v: THREE.Vector3) => R / Math.hypot(v.x / fl[0], v.y / fl[1], v.z / fl[2]), P = C.clone().multiplyScalar(surf(C) + f.alt), Q = T.clone().multiplyScalar(surf(T) + f.h)
    const D = Q.clone().sub(P).normalize(), Cw = C.clone().applyQuaternion(q), Dw = D.clone().applyQuaternion(q); this.setOrbit(mul(v3a(Cw), surf(C) + f.alt))
    const Fb = Dw.clone().addScaledVector(Cw, -Dw.dot(Cw)).normalize().applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), Cw.clone().negate(), new THREE.Vector3(0, 1, 0))).invert()) // in the frame of lookQ before its turns
    this.head = Math.atan2(-Fb.x, Fb.y); this.gaze = Math.acos(clamp(-D.dot(C), -1, 1)); this.emit()
    this.step = { key: `${id} low ${f.name.en}`, redo: () => this.flyLow(id, f) }
  }
  /** The nearest moment, within one solar day, when the Sun stands low over a sight and not in front of the view; else when it is highest, from behind if it can. */
  private lowSun(b: Body, f: Flight) {
    const T = new THREE.Vector3(...placeDir(f.lat, f.lon)), F = arc(T, f.az, 1e-3).sub(T).normalize(), P = SOLAR_DAY[b.def.id] ?? 1, n = 480, [lo, hi] = (LOW_SUN[b.def.id] ?? [6, 22]).map(x => Math.sin(x * Math.PI / 180)), best: [number, number][] = [[1e9, 0], [1e9, 0]]; let top = -2, topT = this.day
    for (let i = 0; i <= 2 * n; i++) {
      const dt = P * (i - n) / (2 * n), t = this.day + dt, s = new THREE.Vector3(...norm(sub(this.posAt('sun', t), this.posAt(b.def.id, t)))).applyQuaternion(this.orient(b, orbOf(t)).invert()), e = s.dot(T)
      const k = s.addScaledVector(T, -e).normalize().dot(F) < .34 ? 0 : 1; if (e - k * .01 > top) { top = e - k * .01; topT = t } if (e < lo || e > hi) continue
      if (Math.abs(dt) < best[k][0]) best[k] = [Math.abs(dt), t] // sun behind or beside the view first
    }
    return best[0][0] < 1e9 ? best[0][1] : best[1][0] < 1e9 ? best[1][1] : topT
  }
  /** Names on the surface of the body in focus, the larger ones first, only for the body as it is today. */
  private placeLabels(out: { id: string; text: string; x: number; y: number; cls: string; pr: number; go?: () => void }[]) {
    const b = this.bodies.get(this.focus), P = this.places, D = this.placeDirs, g = this.day / YG; if (!b || !P || !D || b.gone || b.form || b.def.hypo || b.px < 140 || this.film || this.onShip) return // no real names on an invented map
    const earth = b.def.id === 'earth', year = 2000 + this.day / 365.25; if (earth && Math.abs(g) > 1e-3) return
    b.mesh.updateWorldMatrix(true, false); const m = b.mesh.matrixWorld.elements, f = this.focal(), R = b.def.R, r = b.rel, pick: [number, number][] = [], low = b.patch?.visible ? .02 : .3, lift = (i: number) => b.patch?.visible && b.dem ? R + heightAt(b.dem, D[i * 3], D[i * 3 + 1], D[i * 3 + 2]) * b.mat.uniforms.uLift.value : R
    for (let i = 0; i < P.length; i++) {
      const x = D[i * 3], y = D[i * 3 + 1], z = D[i * 3 + 2]; let nx = m[0] * x + m[4] * y + m[8] * z, ny = m[1] * x + m[5] * y + m[9] * z, nz = m[2] * x + m[6] * y + m[10] * z; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l
      const H = lift(i), px = r[0] + nx * H, py = r[1] + ny * H, pz = r[2] + nz * H, d = Math.hypot(px, py, pz); if (-(nx * px + ny * py + nz * pz) / d < low) continue // on the far side or near the edge
      const t = P[i][1]; if (earth && (t === 'cc' || t === 'ci' || t === 'sb') && (year < 1900 || year > 2200)) continue
      const s = P[i][4] / d * f; if (s > 34) pick.push([i, s])
    }
    pick.sort((a, c) => c[1] - a[1]); for (const [i, s] of pick.slice(0, 40)) { const p = P[i], n = D.subarray(i * 3, i * 3 + 3), w = this.surfaceAt(r, m, n, lift(i)); const [x, y, front] = this.project(w); if (front) out.push({ id: 'pl' + this.focus + i, text: placeName(p, this.lang), x, y: y - 13, cls: 'place', pr: 1.5 + 1 / (1 + s), go: () => this.visitPlace(p) }) }
  }
  /** Marks where the photographs from the ground were taken; of two too near to tell apart, only the first shows. */
  private shotLabels(out: { id: string; text: string; x: number; y: number; cls: string; pr: number; go?: () => void }[]) {
    const b = this.bodies.get(this.focus); if (!b || b.gone || b.form || b.px < 140 || this.film || this.onShip || Math.abs(this.day) > 36525) return
    for (const s of SHOTS) { if (s.body !== this.focus) continue; const n = this.surfaceDir(b, s.lat, s.lon), p = placeDir(s.lat, s.lon), H = b.def.R + (b.patch?.visible && b.dem ? heightAt(b.dem, p[0], p[1], p[2]) * b.mat.uniforms.uLift.value : 0), w = add(b.rel, n, H); if (-dot(n, norm(w)) < (b.patch?.visible ? .02 : .3)) continue
      const [x, y, front] = this.project(w); if (front) out.push({ id: 'sh' + s.id, text: s.mission[this.lang], x, y: y - 13, cls: 'place shot', pr: 1.4, go: () => this.visitShot(s) }) }
  }
  private surfaceAt(r: V3, m: number[], n: Float32Array, R: number): V3 { const x = m[0] * n[0] + m[4] * n[1] + m[8] * n[2], y = m[1] * n[0] + m[5] * n[1] + m[9] * n[2], z = m[2] * n[0] + m[6] * n[1] + m[10] * n[2], l = Math.hypot(x, y, z); return [r[0] + x / l * R, r[1] + y / l * R, r[2] + z / l * R] }
  /** How much a daylit sky hides the stars around the camera, 0 to 1. */
  private veil = 0
  private drawLabels() {
    if (this.rowOn) { this.tags(this.row?.labels(this.lang) ?? []); return }
    const out: { id: string; text: string; x: number; y: number; cls: string; s?: StarRec; pr: number; go?: () => void }[] = [], fly = this.voy && !this.voy.done
    this.ensurePlaces(); if (this.names && !fly && !this.sky.on && !this.indoors) { this.placeLabels(out); this.shotLabels(out) }
    const big = [...this.bodies.values()].filter(b => b.px > 12 && !b.def.deep && !b.gone), hid = (rel: V3, dist: number) => big.some(o => o.dist < dist * .999 && dot(norm(rel), norm(o.rel)) > Math.cos(Math.asin(Math.min(1, o.def.R / o.dist))))
    if (this.labels && this.sky.on) this.sky.labels(out, r => this.project(r)); else if (this.labels && !(this.tied && !this.trans && (this.dist < 1 || this.indoors)) && !(this.indoors || this.vessel && !this.trans && this.dist < 1)) {
      const calls = !!JOURNEYS.find(j => j.id === this.film?.s.body)?.dock /* the second point on the line is the Station it is going to */, day = this.veil > .5 // under a daylit sky only the Sun and the Moon are named
      for (const b of this.bodies.values()) { const d = b.def; if (day && d.id !== 'sun' && d.id !== 'moon' || this.film && (d.kind === 'dwarf' || d.kind === 'nebula' || d.kind === 'hole' || SMALL.has(d.kind) && d.id !== this.film.s.body && d.id !== this.focus || d.id === this.focus && this.film.s.body === d.id && d.kind !== 'probe' || d.kind === 'probe' && (d.id !== this.film.s.body && !(d.id === 'iss' && calls) || this.focus === d.id) || (b.form?.planet?.size ?? 1) < .3) || b.gone || isHab(d.id) && b.dist < 8 || b.px > (d.deep ? 260 : 46) || !this.relevant(b) || d.id === this.focus && !this.onShip && b.px > 20) continue; if (b.star && d.id !== 'proxima' && d.id !== this.focus && d.id !== this.voy?.dest && d.absM! + 5 * Math.log10(b.dist / PC / 10) > 3) continue; if (d.id === 'proxima' && b.dist > .5 * LY && this.voy?.dest !== 'proxima' && this.focus !== 'proxima' && this.starOf(this.voy?.dest ?? 'sun') !== 'proxima') continue
        const [x, y, f] = this.project(b.rel); if (!f || hid(b.rel, b.dist)) continue; if (d.parent) { const p = this.project(this.bodies.get(d.parent)!.rel), pp = this.bodies.get(d.parent)!.px; if (Math.hypot(p[0] - x, p[1] - y) < Math.min(pp, 400) + 14) continue }
        out.push({ id: d.id, text: d.name[this.lang], x, y: y + Math.min(b.px, 46), cls: d.kind, pr: d.kind === 'probe' ? calls && d.id === 'iss' ? -.5 : -1 : d.id === this.voy?.dest ? 0 : d.kind === 'star' ? 1 : d.kind === 'planet' || d.kind === 'exo' ? 2 : d.kind === 'moon' ? 3 : d.deep ? 3.5 : 4 }) }
      if (this.T > this.faintAt) { this.faintAt = this.T + 1; const cp = mul(this.camPos, 1 / PC); this.faint = len(cp) > 3000 || Math.abs(this.day) > 3.65e8 ? [] : this.stars.filter(s => !this.bodies.has('hyg' + s.i) && s.n !== 'Proxima Centauri').map(s => ({ s, m: s.M + 5 * Math.log10(len(sub(s.p, cp)) / 10) })).filter(o => o.m < 1.7).sort((a, b) => a.m - b.m).slice(0, 18).map(o => o.s) }
      if (!day && (!fly || this.voy!.ship !== 'torch')) for (const s of this.faint) { const yy = this.starU.uYears.value, V = this.vel, sp: V3 = V ? [s.p[0] + V[s.i * 3] * yy, s.p[1] + V[s.i * 3 + 1] * yy, s.p[2] + V[s.i * 3 + 2] * yy] : s.p, rel = sub(mul(sp, PC), this.camPos), [x, y, f] = this.project(rel); if (f && !hid(rel, 1e99)) out.push({ id: 'hyg' + s.i, text: s.n, x, y, cls: 'faint', s, pr: 5 }) }
    }
    this.tags(out)
  }
  /** Writes names on the picture, the most important first, none over another. */
  private tags(out: { id: string; text: string; x: number; y: number; cls: string; s?: StarRec; pr: number; go?: () => void }[]) {
    out.sort((a, b) => a.pr - b.pr); const boxes: number[][] = [], seen = new Set<string>()
    for (const o of out) { const rows = o.text.split('\n'), w = Math.max(...rows.map(r => r.length)) * 6.6 + 12; if (o.x < -50 || o.x > this.w + 50 || o.y < 0 || o.y > this.h) continue; const bx = [o.x - w / 2, o.y + 4, o.x + w / 2, o.y + 4 + 18 * rows.length], full = () => boxes.some(q => q[0] < bx[2] && q[2] > bx[0] && q[1] < bx[3] && q[3] > bx[1]); if (full()) { if (o.pr !== -.5) continue; o.y -= 34; bx[1] -= 34; bx[3] -= 34 /* above its point */; if (full()) continue } boxes.push(bx); seen.add(o.id)
      let el = this.lab.get(o.id); if (!el) { el = document.createElement('button'); el.tabIndex = -1; el.className = 'lb ' + o.cls; el.onclick = o.go ?? (() => this.onPick(o.s ? this.ensureStar(o.s) : o.id)); this.labelBox.append(el); this.lab.set(o.id, el) } if (el.textContent !== o.text) el.textContent = o.text
      el.style.display = ''; el.style.transform = `translate(${o.x.toFixed(1)}px,${(o.y + 4).toFixed(1)}px) translateX(-50%)` }
    for (const [id, el] of this.lab) if (!seen.has(id)) el.style.display = 'none'
  }
  private snapshot() {
    const b = this.bodies.get(this.focus), v = this.voy; let vv: VoyageView | null = null
    if (v) { const m = this.clock(v); vv = { ship: v.ship, dest: v.dest, origin: v.origin, state: v.done ? 'arrived' : 'flying', paused: v.paused, w: v.w, t: m.t, tau: m.tau, v: m.v, gamma: m.gamma, rem: v.rem, D: v.D, turn: v.ship !== 'torch' && v.ship !== 'fusion' || v.done || v.x < .46 * v.D ? 0 : v.x < .54 * v.D ? 1 : 2, phase: v.ship === 'worm' ? v.w < .38 ? 'opening' : v.w < .61 ? 'throat' : 'leaving' : phaseOf(v.ship, v.x, v.rem) } }
    const e = this.bodies.get('earth'); this.view = { focus: this.focus, day: this.day, rate: this.rate, alt: b ? Math.max(0, b.dist - (isVol(b.def) ? 0 : b.def.R)) : 0, gone: !!b?.gone && !this.film || !!b && !this.film && nebSize(b.def.id, 2000 + this.day / 365.25) <= 0, film: this.filmView(), tour: this.tourView(), sky: this.sky.view, lines: this.sky.lines, belt: this.belts.view(this.orb, e?.pos ?? [0, 0, 0]), belts: this.belts.shown, follow: this.follow, hr: b?.def.kind === 'hole' ? b.dist / b.def.R : 0, cat: (this.deep?.gal ? 1 : 0) + (this.deep?.qso ? 1 : 0) + (this.deep?.sys.length ? 1 : 0), earth: b && e ? len(sub(b.pos, e.pos)) : 0, ship: this.onShip ? this.ship!.id : null, voyage: vv, pilot: this.man && { v: this.man.v, rate: this.man.rate, throttle: this.man.throttle, aim: this.man.aim, near: this.man.near, alt: this.man.alt }, vessel: this.vessel, room: this.indoors ? { craft: this.inn!.craft, room: this.inn!.room, spot: this.inn!.spot, moving: this.inn!.moving } : null, inside: this.cab, crew: !!this.ship?.crew, sound: this.sound?.on ?? true, labels: this.labels, orbits: this.orbits, names: this.names, adaptive: this.adaptive, cap: this.cap30, capAuto: this.capAuto, places: this.places && this.placesFor, quality: this.quality }
  }
  private lastRate = 1
  /** Stops time, or lets it run again at the speed it had. */
  toggleTime() { const r = this.tween ? this.tween.rate : this.rate; if (r) this.lastRate = r; this.set({ rate: r ? 0 : this.lastRate }) }
  set(p: Partial<Pick<Engine, 'labels' | 'orbits' | 'rate' | 'lang' | 'follow' | 'names' | 'adaptive' | 'cap30' | 'autoQ'>> & { quality?: Quality }) { const q = p.quality && p.quality !== this.quality || p.adaptive === false && this.adaptive; if (p.rate !== undefined) { this.endFilm(); if (p.rate) this.lastRate = p.rate; if (this.tween) this.tween.rate = p.rate } Object.assign(this, p); this.dirty = true; if (p.quality) this.autoQ = false; if (p.cap30 === false) this.capAuto = false; if (q) { this.failures = 0; this.learnt.clear(); this.scale = this.out.k = 1; this.out.samples = 4; this.out.off = false; this.noMsaa = this.rest = false; this.times = []; this.buildComposer(); this.resize() } this.emit() }
  private filmView(): FilmView | null { const f = this.film; if (!f) return null; const S = f.s.steps; let i = 0, t = f.t; while (i < S.length - 1 && t >= S[i].sec) t -= S[i++].sec; return { when: f.built, pace: this.pace, id: f.s.id, body: f.s.body, kind: f.s.kind, name: f.s.name, title: f.s.title, step: i, steps: S, f: Math.min(1, f.t / S.reduce((a, x) => a + x.sec, 0)), paused: f.paused, done: f.done, since: this.day - S[0].g * YG, est: !!f.s.est, probe: f.s.kind === 'mission' ? this.probeView(f.s.body) : undefined } }
  probeView(id: string) { const p = probePos(id, this.orb); const o = p && isRound(id) ? stationNow(this.orb, [1, 0, 0], id) : null; return p ? { ...o && { high: o.km, v0: pace(id, this.orb, o.v) }, sun: len(p), earth: len(sub(p, this.posAt('earth', this.orb))), v: probeSpeed(id, this.orb) } : undefined }
  /** Another hour: time goes on from there at its real pace, or stays still if it was. */
  setHour(day: number) { const r = this.rate; this.setDay(day); this.set({ rate: r ? 1 : 0 }) }
  now() { this.goTo((Date.now() - 946728000000) / 864e5, 1) }
  private buildComposer() {
    this.composer?.dispose(); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.nb || this.noMsaa && !this.rest ? 0 : this.prof.msaa }); this.composer = new EffectComposer(this.renderer, rt)
    this.composer.addPass(new NebulaPass(this)); this.composer.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, 1.05); { const m = this.bloom.materialHighPassFilter, a = 'texture2D( tDiffuse, vUv )'; if (!m.fragmentShader.includes(a)) throw new Error('UnrealBloomPass changed'); m.fragmentShader = 'uniform float uPart;\n' + m.fragmentShader.replace(a, 'texture2D( tDiffuse, uPart < 1. ? min( vUv * uPart, uPart - .002 ) : vUv )'); m.uniforms.uPart = { value: this.shared } } { const f = this.bloom.setSize.bind(this.bloom); this.bloom.setSize = (w, h) => { const k = this.phone ? Math.min(1, 1.5 / this.whole) / 2 : this.lite || this.nb ? .5 : 1; f(w * k, h * k) } } this.composer.addPass(this.bloom); this.out?.dispose(); const k = this.out; this.out = new ShipOutput(this.scene, this.cam, () => this.bloom.renderTargetsHorizontal[0].texture); if (k) { this.out.k = k.k; this.out.samples = k.samples; this.out.off = k.off } this.composer.addPass(this.out)
    for (const b of this.bodies.values()) if (b.atmo) { const m = b.atmo.material as THREE.ShaderMaterial, st = this.prof.steps; if (m.defines.STEPS !== st) { m.defines.STEPS = st; m.needsUpdate = true } }
  }
  /** Pixels of the background image; the canvas itself can be larger when a ship is on screen. */
  frameSize() { return new THREE.Vector2(Math.floor(this.w * this.base), Math.floor(this.h * this.base)) }
  /** The craft seen from close by, a starship or a real probe: it gets the sharp layer. */
  /** The Station, when a ship is close enough to be seen with it. */
  private edge = new THREE.Vector3(); private get mate() { const m = this.habs.iss, b = this.bodies.get('iss'), o = this.bodies.get(this.focus); return m && b && o && isRound(this.focus) && !this.onShip && m.group.visible && len(sub(b.pos, o.pos)) < 6 ? m : null }
  /** Whether a ship is in the main picture too, or on the sharp layer only. */
  private solos = new Map<string, boolean>(); private solo(id: string, g: THREE.Object3D, main: boolean) { if ((this.solos.get(id) ?? true) === main) return; this.solos.set(id, main); g.traverse(o => { if (o.layers.isEnabled(SHIP)) { if (main) o.layers.enable(0); else o.layers.disable(0) } }) }
  private get craft() { const p = this.bodies.get(this.focus)?.def.kind === 'probe' ? this.probes.get(this.focus) : undefined; return this.ship ?? (p && this.dist < 40 ? p : null) }
  resize() {
    this.dirty = true
    const p = this.canvas.parentElement!; this.w = p.clientWidth || 1; this.h = p.clientHeight || 1; const flex = this.flex, pr = Math.min(devicePixelRatio, !flex && this.eased && !this.rest ? this.pt(PHONE.med.pr) : this.prof.pr, this.quality === 'low' && !this.phone ? Math.sqrt((this.heavy ? LOW_PIXELS.heavy : LOW_PIXELS.solid) / (this.w * this.h)) : 9) * (this.rest || flex ? 1 : this.scale)
    this.cam.aspect = this.w / this.h; if (!this.sky.on && !this.indoors) this.cam.fov = this.w < this.h ? 58 : 45; this.cam.updateProjectionMatrix(); const full = this.out.ratio(this.w, this.h, this.phone); this.base = this.whole = pr; this.sharp = !!this.craft && !this.out.off && (pr < full * .98 || this.indoors /* so that the outside is drawn only when a window is in view */ || !this.composer.renderTarget1.samples); const cr = this.sharp ? Math.max(pr, full) : pr; if (this.sharp) this.out.fit(this.w * cr, this.h * cr); this.renderer.setPixelRatio(cr); this.renderer.setSize(this.w, this.h, false); this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h); this.starU.uPr.value = pr; this.lineRes.value.set(this.w * pr, this.h * pr); this.lineW.value = Math.max(1, 1.15 * pr); this.share(true)
  }
  /** On a phone the picture keeps its buffers and only a part of them is drawn: making them again at every change of resolution was itself a stutter, at the start and at the end of every drag. Rooms have their own way (soften). */
  private get flex() { return this.nimble && !this.indoors }
  private whole = 1; private shared = 1
  /** The part of the buffers to draw now, along each side. */
  private get want() { const hole = this.adaptive && this.nearHole; return Math.max(.2, Math.min(1, this.rest ? 1 : this.scale, (this.berth ? this.pt(1.1) /* the ship itself has its own sharp picture */ : hole ? this.craft ? .8 : 1.1 /* bending the light costs far more than anything else, and shows little detail */ : this.film && isRound(this.focus) && this.eased1 && !this.rest ? this.pt(1.1) /* as in the visits */ : this.eased && !this.rest ? this.pt(PHONE.med.pr) : this.beside1 ? this.pt(1.25) /* the probe has its own sharp picture */ : (this.brisk || !!this.film && (isRound(this.film.s.body) || this.nb && this.film.s.kind !== 'mission' /* gas, discs and a star nearby fill the view */)) && !this.rest ? this.pt(1.5) : 9) / this.whole)) }
  /** A chapter beside a probe with a world filling the view behind it, on a phone. */
  private get beside1() { const f = this.film, c = f && !f.paused && !f.done && f.scene !== undefined ? f.s.steps[f.scene].scene : undefined; return this.flex && this.adaptive && this.sharp && c?.at === 'probe' && (this.bodies.get(c.look ?? '')?.px ?? 0) > this.h * .15 }
  /** Turned by hand on a phone: fewer points while it moves, all of them as soon as it is still. */
  private get brisk() { return this.flex && this.adaptive && !this.film && !this.tour && this.whole > 1.5 }
  /** A black hole fills the view, disc and all. */
  private get nearHole() { const h = this.deep?.holeActive; return !!h && (this.bodies.get(h)?.px ?? 0) * 15 > this.h * .25 }
  private share(force = false) {
    const k = this.flex ? this.want : 1; if (!force && Math.abs(k - this.shared) < .004) return; this.shared = k; this.dirty = true; this.bloom.materialHighPassFilter.uniforms.uPart.value = k; if (this.indoors) return
    this.soften(1); const pr = this.base = this.whole * k; this.starU.uPr.value = pr; this.lineRes.value.set(this.w * pr, this.h * pr); this.lineW.value = Math.max(1, 1.15 * pr)
  }
}
const b0 = (h: Body) => h.R0! / 695700
function eq(ra: number, de: number): V3 { const a = ra * Math.PI / 180, d = de * Math.PI / 180; return [Math.cos(a) * Math.cos(d), Math.sin(a) * Math.cos(d), Math.sin(d)] }
