import * as THREE from 'three'
import type { Engine } from './engine'
import { CONS } from '../data/constellations'
import { Figure, Orbit, SPAN, axes, buildFigures, gapTo, orbitView, raDec, sideRange, toRaDec, tonight } from '../sim/sky'
import { borderLines, conAt, seen } from '../sim/borders'
import { PC, V3, add, clamp, dot, len, mul, norm, smooth, sub } from '../sim/units'
import { SEEN } from '../sim/station'
import { easeEnds, pathAt } from '../sim/voyage'
import { fmtDate, rough, t as tr } from '../i18n'
import { Segments } from './orbitLine'
import { NightView, Tonight } from './tonight'
import type { SkyEvent } from '../sim/events'
import { fromAltAz } from '../sim/horizon'

export type SkyMode = 'earth' | 'side' | 'time' | 'sun' | 'night'
/** The planets the ancients knew. */
const WANDER = ['mercury', 'venus', 'mars', 'jupiter', 'saturn']
export interface SkyView { id: string; mode: SkyMode; year: number; playing: boolean; /** days from today, along the zodiac */ off: number; borders: boolean; night: NightView | null }
interface Pose { pos: V3; q: THREE.Quaternion; fov: number }
const D = Math.PI / 180, look = (f: V3, up: V3) => { const r = norm([f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...r), new THREE.Vector3(...up), new THREE.Vector3(-f[0], -f[1], -f[2]))) }
const markVert = `attribute vec2 dot; attribute vec3 lit; attribute vec4 cut; varying float vA; varying vec3 vL; varying vec4 vC; uniform float uPr; void main(){ vA=dot.y; vL=lit; vC=cut; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position.z=0.; gl_PointSize=dot.x*uPr; if(dot.y<.004)gl_Position=vec4(9.,9.,9.,1.); }`
const markFrag = `varying float vA; varying vec3 vL; varying vec4 vC; void main(){ vec2 p=vec2(gl_PointCoord.x*2.-1.,1.-gl_PointCoord.y*2.); float r=length(p); if(r>1.)discard; if(vC.w>.5&&vC.w<1.5){ vec2 q=p*1.6; float s=length(q),m=length(q-vC.xy),fr=smoothstep(vC.z-.02,vC.z+.02,m),tot=smoothstep(vC.z-.97,vC.z-1.03,length(vC.xy)); gl_FragColor=vec4(vec3(1.,.9,.66)*smoothstep(1.02,.98,s)*fr+vec3(.8,.87,1.)*exp(-max(s-1.,0.)*5.)*tot*fr*.8*smoothstep(1.,.8,r),vA); return; } if(dot(vL,vL)>.5){ float k=smoothstep(-.06,.12,dot(vec3(p,sqrt(max(0.,1.-r*r))),vL)); vec3 tone=vec3(1.); if(vC.w>1.5){ float d=length(p-vC.xy); tone=mix(vec3(1.)-.4*smoothstep(vC.z+1.9,vC.z,d),vec3(.42,.13,.06),smoothstep(vC.z+.05,vC.z-.12,d)); } gl_FragColor=vec4(vec3(1.,.97,.9)*tone*(.09+.95*k),vA*smoothstep(1.,.9,r)); return; } gl_FragColor=vec4(vec3(1.,.93,.8)*(exp(-r*r*7.)+.25*(1.-r)),vA); }`

/** The constellations: their lines, the view from Earth, the view from the side and the figures of the past and the future. */
export class Sky {
  /** Official borders on show. */ borders = false; off = 0; private walls: ReturnType<typeof borderLines> | null = null; private wall: Segments | null = null; private wallKey = ''; private wallFade = 0; private zod = 0; private months: [string, V3][] = []; private sunAt: V3 = [1, 0, 0]
  night = new Tonight(); private seenAt = 0
  on = false; /** Lines also outside this view. */ lines = false; id = 'Ori'; mode: SkyMode = 'earth'; year = 0; playing = false; figs: Map<string, Figure> | null = null
  private ra = 0; private de = 0; private fov = 50; private gfov = 50; private o: Orbit = { th: 0, ph: 0, r: 1 }; private go: Orbit = { th: 0, ph: 0, r: 1 }; private p = 1
  /** From the last pose to the one the mode asks for. */ private blend: { k: number; dur: number; from: Pose; enter: boolean } | null = null
  /** Swing between the view from Earth and the one from the side. */ private swing: { k: number; a: Orbit; b: Orbit; fa: number; fb: number; back: boolean } | null = null
  private home: V3 = [0, 0, 0]; private was: { day: number; rate: number } | null = null; private lit = new Map<string, number>(); private fade = 0; private seg: Segments | null = null; private marks: THREE.Points | null = null; private lookAt = 0; private free = false
  constructor(private e: Engine) {}
  /** Where a star is, in parsecs from the Sun, some years after 2000. */
  private at = (i: number, y = this.e.starU.uYears.value): V3 => { const p = this.e.starPos, v = this.e.vel; return v ? [p[i * 3] + v[i * 3] * y, p[i * 3 + 1] + v[i * 3 + 1] * y, p[i * 3 + 2] + v[i * 3 + 2] * y] : [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]] }
  private today = (i: number) => this.at(i, this.year0)
  private get year0() { return ((this.was ? this.now : this.e.day) / 365.25) }
  private now = 0
  get moving() { return this.on && (!!this.blend || !!this.swing) }
  /** 0 seen from Earth, 1 from the side. */
  side = 0
  build() { return this.figs ??= buildFigures(i => this.at(i, 0)) }
  get view(): SkyView | null { const N = this.night, a = N.target === 'ISS' ? N.stationAim() : null, t = a ? { id: 'ISS', dir: a } : N.target && N.target !== 'ISS' ? this.figs!.get(N.target)! : null, dt = this.e.clockT - this.seenAt; this.seenAt = this.e.clockT; return this.on ? { id: this.id, mode: this.mode, year: this.year, playing: this.playing, off: this.off, borders: this.borders, night: this.mode === 'night' ? N.view(this.figs!.get(this.id)!, t, this.e.cam.quaternion, this.id, dt) : null } : null }
  /** Planets, moons and the Sun would only cover the stars. */
  hides(kind: string, id: string) { return this.on && !(this.blend?.enter && this.blend.k < .75) && (kind !== 'star' || id === 'sun' || id === 'proxima' && this.side < .01) }
  private get base() { return this.e.cam.aspect < 1 ? 58 : 45 }
  /** Half the clear part of the picture, as tangents of the angles for a field of view of 90 degrees: across and up. */
  private room(): [number, number] { return [Math.min(1.5, this.e.cam.aspect) * .78, Math.max(.3, this.e.clear * 2) * .86] }
  /** Field of view, in degrees, that shows the whole figure: its real width and height, not the circle round it. */
  private fit(f: Figure, wide = 1) { const [x, y] = this.room(), a = axes(f.ra, f.de); let T = .05; for (const i of f.stars) { const d = norm(this.at(i, this.year0)), z = Math.max(.12, dot(d, a.f)); T = Math.max(T, Math.abs(dot(d, a.r)) / z / x, Math.abs(dot(d, a.up)) / z / y) } return clamp(2 * Math.atan((T + .03) * wide) / D, 14, 100) }
  private pose(): Pose { return { pos: this.e.camPos, q: this.e.cam.quaternion.clone(), fov: this.e.cam.fov } }
  open(id?: string) {
    const e = this.e, F = this.build(); id = id && F.has(id) ? id : tonight(F); if (this.on) { this.select(id); return }
    if (e.view.voyage?.state === 'flying') return; const from = this.pose(); e.enterSky(); this.was = { day: e.day, rate: e.rate }; this.now = (Date.now() - 946728000000) / 864e5; e.day = this.now; e.rate = 1; this.year = this.off = this.zod = 0; this.playing = false; this.mode = 'earth'; this.side = 0; this.swing = null; this.on = true; this.fade = 0; this.lit.clear()
    const b = e.bodies.get(e.focus)!, out = norm(sub(e.camPos, b.pos)); this.home = mul(out, Math.max(1.5e6, b.def.R * 400)); const d = len(sub(add(b.pos, this.home), e.camPos)); this.aim(id); this.blend = { k: 0, dur: d > 1e13 ? 6 : 3.4, from, enter: true }; e.emit()
  }
  private aim(id: string) { const f = this.build().get(id)!; this.id = id; this.ra = f.ra; this.de = f.de; this.gfov = this.fov = this.fit(f, this.mode === 'time' ? 1.35 : 1.12); if (this.mode === 'night') { this.gfov = this.fov = clamp(this.fov * 1.25, 45, 95); this.night.look(f.dir) } this.free = false }
  select(id: string) { if (!this.build().has(id) || !this.on) return; if (this.mode === 'night') { if (this.night.pointing) { this.night.target = id; this.e.emit(); return } } const from = this.pose(), far = this.side > 0; if (this.mode === 'side' || this.mode === 'sun') { this.mode = 'earth'; this.playing = false; this.setDay(0) } this.swing = null; this.side = 0; this.aim(id); this.blend = { k: 0, dur: far ? 3.4 : 1.8, from, enter: false }; this.e.emit() }
  /** The sky at the moment of an event of the calendar, turned towards it. */
  show(v: SkyEvent) {
    if (!this.on) return; if (this.mode !== 'night') this.setMode('night'); const N = this.night, from = this.pose(); N.sensors.stop(); N.target = null; N.run = null; N.time(v.day); N.event = v; N.look(v.dir); this.e.day = v.day; this.fov = this.gfov = v.fov * (this.e.cam.aspect < 1 ? 1.25 : 1); let best = this.id, g = 9; for (const f of this.build().values()) { const x = gapTo(f, v.dir, i => this.at(i)); if (x < g) { g = x; best = f.id } } this.id = best; this.free = false; this.blend = { k: 0, dur: 2.2, from, enter: false }; this.e.emit()
  }
  /** The one before or after, going round the sky eastwards. */
  step(n: number) { const l = [...this.build().values()].filter(f => this.mode !== 'night' || f.id === this.id || this.night.pointing || dot(f.dir, this.night.at.Z) > .1).sort((a, b) => (a.ra + 7) % (2 * Math.PI) - (b.ra + 7) % (2 * Math.PI)), i = l.findIndex(f => f.id === this.id); this.select(l[(i + n + l.length) % l.length].id) }
  setMode(m: SkyMode) {
    if (!this.on || m === this.mode) return; if (m === 'side' && this.mode === 'night') this.setMode('earth'); const f = this.build().get(this.id)!, was = this.mode; this.playing = false
    if (was === 'time') this.setYear(0); if (was === 'sun') this.setDay(0); if (was === 'night') { this.night.sensors.stop(); this.night.run = null; this.night.target = this.night.event = null; this.setDay(0) }
    if (m === 'night') { for (const c of SEEN) void this.night.loadOrbit(c).then(o => { if (o) { this.night.tick(); this.e.wake() } }); this.night.time(); this.e.day = this.night.day; const up = (id: string) => dot(this.build().get(id)!.dir, this.night.at.Z); if (up(this.id) < .2) this.id = ['Ori', 'Tau', 'Gem', 'Leo', 'UMa', 'Vir', 'Boo', 'Sco', 'Lyr', 'Cyg', 'Sgr', 'Peg', 'Cas', 'Per', 'Cen', 'Cru', 'Car'].sort((a, b) => Math.abs(up(a) - .7) - Math.abs(up(b) - .7))[0] }
    if (m === 'side') { const tall = this.e.cam.aspect < 1, [x, y] = this.room(), T = Math.tan(this.base / 2 * D); this.blend = { k: 0, dur: 1.4, from: this.pose(), enter: false }; this.p = f.far / 2; const r = clamp(sideRange(f, i => this.at(i), T * (tall ? y : x), T * (tall ? x : y)), this.p * 1.2, 12000); this.o = { th: 0, ph: 0, r: this.p }; this.swing = { k: 0, a: this.o, b: tall ? { th: .22, ph: 1.32, r } : { th: 1.3, ph: .2, r }, fa: this.cur(), fb: this.base, back: false }; this.ra = f.ra; this.de = f.de; this.free = false }
    this.mode = m
    if (was === 'side' && m === 'night') { this.swing = null; this.side = 0 }
    if (was === 'side' && m !== 'night') { const th = Math.atan2(Math.sin(this.o.th), Math.cos(this.o.th)); this.ra = f.ra; this.de = f.de; this.gfov = this.fov = this.fit(f, m === 'time' ? 1.35 : 1.12); this.swing = { k: 0, a: { ...this.o, th }, b: { th: 0, ph: 0, r: this.p }, fa: this.e.cam.fov, fb: this.fov, back: true } }
    else if (m !== 'side') { const from = this.pose(); this.aim(this.id); this.blend = { k: 0, dur: 1.4, from, enter: false } }
    if (m === 'sun') { this.setDay(0, true); this.gfov = this.fov = this.e.cam.aspect < 1 ? 78 : 62; [this.ra, this.de] = toRaDec(this.sunAt); const y = new Date(946728000000 + this.now * 864e5).getUTCFullYear(); this.months = Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(y, i, 1)); return [new Intl.DateTimeFormat(this.e.lang === 'it' ? 'it-IT' : 'en-GB', { month: 'long', timeZone: 'UTC' }).format(d), seen('sun', (d.getTime() - 946728000000) / 864e5)] }) }
    if (m === 'time') this.playing = true
    this.e.emit()
  }
  private cur() { return this.e.cam.fov }
  setYear(y: number, playing = false) { this.year = clamp(Math.round(y), -SPAN, SPAN); this.playing = playing; this.e.day = this.now + this.year * 365.25; this.e.wake() }
  /** Moves the Sun along the zodiac: days from today. The view goes with it unless the person has turned it away. */
  setDay(d: number, playing = false) { this.off = clamp(d, 0, 365); this.playing = playing; this.e.day = this.now + this.off; this.sunAt = seen('sun', this.e.day); if (this.mode === 'sun') this.id = conAt(this.sunAt); this.free = false; this.e.wake() }
  play() { if (this.mode === 'sun') { if (!this.playing && this.off >= 365) this.off = 0; this.playing = !this.playing; this.free = false; this.e.emit(); return } if (this.mode !== 'time') return; if (!this.playing && this.year >= SPAN) this.year = -SPAN; this.playing = !this.playing; this.e.emit() }
  /** Back to the date the world had. The camera is then free to go anywhere. */
  leave() { if (!this.on) return; this.on = false; this.playing = false; const w = this.was!; this.was = null; this.night.sensors.stop(); this.night.run = null; this.night.target = this.night.event = null; this.e.starU.uLim.value = 7; this.side = 0; this.blend = this.swing = null; this.e.exitSky(w.day, w.rate) }
  drag(dx: number, dy: number) {
    if (this.swing || this.blend?.enter) return; if (this.mode === 'side') { this.go.th -= dx * .005; this.go.ph = clamp(this.go.ph + dy * .005, -1.5, 1.5); return }
    const k = this.cur() * D / this.e.canvas.clientHeight; if (this.mode === 'night') { if (this.blend && !this.night.pointing) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.e.cam.quaternion); this.night.look([f.x, f.y, f.z]) } this.blend = null; this.night.drag(dx, dy, k); this.free = true; return } if (this.blend) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.e.cam.quaternion); [this.ra, this.de] = toRaDec([f.x, f.y, f.z]); this.blend = null } this.ra += dx * k / Math.max(.2, Math.cos(this.de)); this.de = clamp(this.de + dy * k, -1.55, 1.55); this.free = true
  }
  /** During a tour the view from the side keeps turning slowly. */
  sway(dt: number) { if (this.mode === 'side' && !this.swing) this.go.th += dt * .035; this.e.wake() }
  zoom(k: number) { if (this.swing) return; if (this.mode === 'side') this.go.r = clamp(this.go.r * Math.exp(k), this.p * .15, 12000); else this.gfov = clamp(this.gfov * Math.exp(k * .7), this.mode === 'night' ? 3 : 8, 110) }
  pick(d: V3) { if (this.mode === 'side' || this.e.view.tour) return; let best = '', g = .3; for (const f of this.build().values()) { if (dot(f.dir, d) < Math.cos(f.rad + .35)) continue; const x = gapTo(f, d, i => this.at(i)); if (x < g) { g = x; best = f.id } } if (best && best !== this.id) this.select(best) }
  /** Moves the clock while the figures change shape. */
  clock(dt: number) { const T = this.e.view.tour; if (T?.paused && this.mode !== 'earth') return this.mode !== 'side'; if (this.mode === 'night') { const N = this.night; if (N.run ? N.step(dt) : false) this.e.emit(); N.tick(); if (N.run || N.live && SEEN.some(c => (N.stations[c]?.alt ?? 0) > 0)) this.e.wake(); this.e.day = N.day; return true } if (this.mode === 'sun') { if (this.playing && !this.blend) { const f = this.free; this.setDay(this.off + dt * (T ? 18 : 9), true); this.free = f; if (this.off >= 365) { this.playing = false; this.e.emit() } } return true } if (this.mode !== 'time') return false; if (this.playing) { this.setYear(this.year + dt * SPAN / 14, true); if (this.year >= SPAN) { this.playing = false; this.e.emit() } } return true }
  camera(dt: number, anchor: V3): Pose {
    const f = this.build().get(this.id)!, e = 1 - Math.exp(-dt * 9); this.fov += (this.gfov - this.fov) * e; let pos = add(anchor, this.home), q: THREE.Quaternion, fov = this.fov; const s = this.swing
    if (s || this.mode === 'side') {
      if (s) { s.k = Math.min(1, s.k + dt / 5.5); const k = easeEnds(s.k, .3), h = s.back ? 1 - k : k; this.o = { th: s.a.th + (s.b.th - s.a.th) * k, ph: s.a.ph + (s.b.ph - s.a.ph) * k, r: s.a.r * (s.b.r / s.a.r) ** k }; this.go = { ...this.o }; fov = s.fa + (s.fb - s.fa) * k; this.side = clamp(h, .001, 1) }
      else { this.o.th += (this.go.th - this.o.th) * e; this.o.ph += (this.go.ph - this.o.ph) * e; this.o.r *= (this.go.r / this.o.r) ** e; fov = this.base; this.side = 1 }
      const w = orbitView(f, this.p, this.o); pos = mul(w.pos, PC); q = look(w.f, w.up); if (s && s.k >= 1) { this.swing = null; if (s.back) this.side = 0 }
    } else { if (this.mode === 'sun' && !this.free) { const [r, d] = toRaDec(this.sunAt), g = 1 - Math.exp(-dt * 3); this.ra += Math.atan2(Math.sin(r - this.ra), Math.cos(r - this.ra)) * g; this.de += (d - this.de) * g; this.e.wake() } const N = this.mode === 'night' ? this.night.aim(dt) : null, a = N ?? axes(this.ra, this.de); q = N?.q ?? look(a.f, a.up); if (N) { [this.ra, this.de] = toRaDec(a.f); if (this.night.pointing) { this.free = true; this.e.wake() } } this.side = 0 }
    const b = this.blend; if (b) {
      b.k = Math.min(1, b.k + dt / b.dur); const k = b.k * b.k * (3 - 2 * b.k), d = sub(pos, b.from.pos), L = len(d)
      if (b.enter && L > 1) { const { x } = pathAt(easeEnds(b.k, .25), L, Math.max(1, this.e.reach * .6), 1e6, 8); pos = add(b.from.pos, d, x / L) } else if (this.mode !== 'side') pos = add(b.from.pos, d, k)
      q = b.from.q.clone().slerp(q, b.enter ? smooth(0, .8, b.k) : k); fov = b.from.fov + (fov - b.from.fov) * k; if (b.k >= 1) this.blend = null }
    this.e.starU.uLim.value = 7 + clamp(Math.log2(50 / fov), 0, 2) * .6 * (1 - this.side)
    if (this.free && !this.blend && (this.mode === 'earth' || this.mode === 'night') && (this.lookAt += dt) > .2) { this.lookAt = 0; const d = raDec(this.ra, this.de), here = gapTo(f, d, i => this.at(i)); let best = this.id, g = here - .035; for (const x of this.build().values()) { if (dot(x.dir, d) < Math.cos(Math.min(3, x.rad + g))) continue; const y = gapTo(x, d, i => this.at(i)); if (y < g) { g = y; best = x.id } } if (best !== this.id) { this.id = best; this.e.emit() } }
    return { pos, q, fov }
  }
  /** The official borders: they only change with the chosen constellation. */
  private drawWalls(dt: number) {
    const w = this.on && this.borders && this.mode !== 'time' ? 1 - this.side : 0; this.wallFade += (w - this.wallFade) * (1 - Math.exp(-dt * 5)); if (this.wallFade < .01) { if (this.wall) this.wall.visible = false; return }
    const L = this.walls ??= borderLines(); if (!this.wall) { this.wall = new Segments(L.length, this.e.lineRes, this.e.lineW); this.wall.renderOrder = -6; this.e.scene.add(this.wall) } this.wall.visible = true
    const k = this.id + this.wallFade.toFixed(2); if (k === this.wallKey) return; this.wallKey = k; this.wall.begin(); for (const { a, b, of } of L) { const on = of.includes(this.id); this.wall.put(a, b, on ? [1, .62, .35] : [.5, .5, .58], (on ? .75 : .2) * this.wallFade) } this.wall.end()
  }
  /** Draws the lines and the marks for the camera as it is now. */
  draw(dt: number, show: number) {
    this.drawWalls(dt); const e = this.e, w = this.on ? 1 : this.lines ? show : 0; this.fade += (w - this.fade) * (1 - Math.exp(-dt * 4)); if (this.fade < .01 && !this.on || !e.starPos.length) { if (this.seg) this.seg.visible = false; if (this.marks) this.marks.visible = false; return }
    const F = this.build(); if (!this.seg) { let n = 200; for (const f of F.values()) n += f.segs.length; this.seg = new Segments(n, e.lineRes, e.lineW); this.seg.renderOrder = -5; e.scene.add(this.seg); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(192), 3)); g.setAttribute('dot', new THREE.BufferAttribute(new Float32Array(128), 2)); g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(192), 3)); g.setAttribute('cut', new THREE.BufferAttribute(new Float32Array(256), 4)); this.marks = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: markVert, fragmentShader: markFrag, uniforms: { uPr: e.starU.uPr }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); this.marks.frustumCulled = false; this.marks.renderOrder = -4; e.scene.add(this.marks) }
    const S = this.seg, c = mul(e.camPos, 1 / PC), gap = 7 / e.focal(), s = this.side; const home = 1 - smooth(4, 60, len(c)); /* away from the Sun the other figures would be a tangle */ S.visible = true; S.begin()
    const line = (A: V3, B: V3, col: [number, number, number], a: number, trim = gap) => { // stops short of the stars at its ends
      if (a < .004) return; const p = sub(A, c), q = sub(B, c), da = len(p) || 1e-9, db = len(q) || 1e-9, ang = Math.acos(clamp(dot(p, q) / da / db, -1, 1)), h = trim ? Math.min(.3, trim / (ang || 1e-9)) : 0, x = h * da / ((1 - h) * db + h * da), y = (1 - h) * da / (h * db + (1 - h) * da); const u = sub(q, p); S.put(add(p, u, x), add(p, u, y), col, a) }
    for (const f of F.values()) {
      const on = this.on && f.id === this.id ? 1 : 0; let l = this.lit.get(f.id) ?? 0; l += (on - l) * (1 - Math.exp(-dt * 6)); this.lit.set(f.id, l); const a = ((this.on ? (this.mode === 'time' ? .13 : this.mode === 'sun' ? .17 : .24) * (1 - s) * home : .34) * (1 - l) + .95 * l) * this.fade, col: [number, number, number] = [.45 + .55 * l, .6 + .16 * l, .95 - .5 * l]
      for (const [i, j] of f.segs) line(this.at(i), this.at(j), col, a)
    }
    const f = F.get(this.id)!, g = this.marks!.geometry, P = g.attributes.position as THREE.BufferAttribute, K = g.attributes.dot as THREE.BufferAttribute; let n = 0
    if (this.on) {
      if (this.mode === 'time' && Math.abs(this.year) > 300) for (const [i, j] of f.segs) line(this.today(i), this.today(j), [.6, .7, .8], .38 * smooth(300, 6000, Math.abs(this.year))) // today's figure stays, pale
      for (const i of f.stars) { const p = this.at(i), r = sub(p, c), m = e.starM(i) + 5 * Math.log10(len(p) / 10); if (s) line([0, 0, 0], p, [.55, .65, .8], .17 * s, 0); if (n < 54) { P.setXYZ(n, r[0], r[1], r[2]); K.setXY(n++, clamp(13 - 1.7 * m, 5, 13), (.35 + .6 * s) * this.fade) } }
      this.zod += ((this.mode === 'sun' ? 1 : 0) - this.zod) * (1 - Math.exp(-dt * 4)); if (this.zod > .01) { // the yearly path of the Sun is the plane of Earth's orbit; the Sun, larger than life, and the planets of that day
        for (let i = 0; i < 120; i++) { const p = i * Math.PI / 60, q = p + Math.PI / 60; S.put([Math.cos(p), 0, Math.sin(p)], [Math.cos(q), 0, Math.sin(q)], [1, .66, .3], .7 * this.zod) }
        for (const [, d] of this.months) S.put([d[0], -.012, d[2]], [d[0], .012, d[2]], [1, .66, .3], .9 * this.zod)
        P.setXYZ(n, ...this.sunAt); K.setXY(n++, 46, this.zod); for (const id of WANDER) { P.setXYZ(n, ...seen(id, e.day)); K.setXY(n++, 12, this.zod) } }
      if (s) { P.setXYZ(n, -c[0], -c[1], -c[2]); K.setXY(n++, 14, s) }
    }
    const sky = this.night.draw(e.scene, dt, this.on && this.mode === 'night' && !this.blend?.enter), M = g.attributes.lit as THREE.BufferAttribute; (M.array as Float32Array).fill(0); const X = g.attributes.cut as THREE.BufferAttribute; (X.array as Float32Array).fill(0); X.needsUpdate = true; if (sky) {
      const N = this.night, d = N.discs(e.focal(), e.cam.quaternion); P.setXYZ(n, ...(N.veil?.sun ?? seen('sun', N.day))); X.setXYZW(n, ...d.sun.cut as [number, number, number, number]); K.setXY(n++, d.sun.size, sky);
      if (N.event?.kind === 'shower') { const r = N.event.dir, a = new THREE.Vector3(...r), u = new THREE.Vector3(0, 1, 0).cross(a).normalize(), v = a.clone().cross(u), at = (t: number, w: number) => { const q = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(u, Math.sin(t) * Math.cos(w)).addScaledVector(v, Math.sin(t) * Math.sin(w)); return [q.x, q.y, q.z] }; for (let i = 0; i < 12; i++) { const t = .13 + (i * 5 % 7) * .035; S.put(at(t, i * .524), at(t + .1 + t * .5, i * .524), [.75, .9, 1], .55 * sky) } } // meteors seem to stream out of one point
      if (N.pass) { const l = N.pass.path.map(([, az, alt, ok]) => ({ d: fromAltAz(az, alt, N.at).f, ok })); for (let i = 1; i < l.length; i++) { const on = l[i - 1].ok && l[i].ok; S.put(l[i - 1].d, l[i].d, on ? [1, .8, .42] : [.5, .56, .66], (on ? .85 : .3) * sky) } } // its way across the sky: bright where it can be seen
      for (const c of SEEN) { const s = N.stations[c]; if (s && s.alt > 0) { P.setXYZ(n, ...s.dir); K.setXY(n++, s.lit > .5 ? c === 'iss' ? 20 : c === 'css' ? 15 : 10 : c === 'hst' ? 5 : 8, (s.lit > .5 ? 1 : .35) * sky) } }
      if (N.rock && dot(N.rock.dir, N.at.Z) > 0) { P.setXYZ(n, ...N.rock.dir); K.setXY(n++, clamp(21 - 2.2 * N.rock.mag, 5, 16), sky) } for (const id of WANDER) { P.setXYZ(n, ...seen(id, N.day)); K.setXY(n++, 12, sky) }
      const q = e.cam.quaternion.clone().invert(), l = new THREE.Vector3(...N.moon.sun).applyQuaternion(q); P.setXYZ(n, ...N.moon.dir); M.setXYZ(n, l.x, l.y, l.z); X.setXYZW(n, ...d.moon.cut as [number, number, number, number]); K.setXY(n++, d.moon.size, N.veil ? 0 : sky) } M.needsUpdate = true
    S.end(); this.marks!.visible = n > 0; g.setDrawRange(0, n); P.needsUpdate = K.needsUpdate = true
  }
  /** Names of the constellations, and of the stars of the chosen one. */
  labels(out: { id: string; text: string; x: number; y: number; cls: string; pr: number; go?: () => void }[], project: (rel: V3) => [number, number, boolean]) {
    const e = this.e, L = e.lang, F = this.build(), c = e.camPos, side = this.side > .15, put = (p: V3) => project(sub(mul(p, PC), c)); if (this.blend?.enter && this.blend.k < .7) return
    const f = F.get(this.id)!; for (const s of e.stars) { if (!f.stars.includes(s.i)) continue; const p = this.at(s.i), [x, y, ok] = put(p), m = e.starM(s.i) + 5 * Math.log10(len(p) / 10); if (ok && (side || m < 4.6)) out.push({ id: (side ? 'cd' : 'cs') + s.i, text: side ? `${s.n}, ${rough(L, len(p))}` : s.n, x, y, cls: 'faint near', pr: 1 + m / 10, go: () => e.onPick(e.ensureStar(s)) }) }
    if (side) { const [x, y, ok] = put([0, 0, 0]); if (ok) out.push({ id: 'consun', text: tr(L, 'sunEarth'), x, y, cls: 'star', pr: 0, go: () => {} }); return }
    const N = this.mode === 'night' ? this.night : null; if (N) { const far = (d: V3) => put(add(mul(c, 1 / PC), d, 1e3)), ax = new THREE.Vector3(0, 0, -1).applyQuaternion(e.cam.quaternion), [x, y] = far([ax.x, ax.y, ax.z]); N.labels(out, L, far, id => e.bodies.get(id)!.def.name[L], WANDER, id => e.onPick(id)); if (N.pointing) out.push({ id: 'aim', text: '', x, y: y - 4, cls: 'aim', pr: -3, go: () => {} }) }
    if (this.mode === 'sun') { const far = (d: V3) => put(add(mul(c, 1 / PC), d, 1e3)); { const [x, y, ok] = far(this.sunAt); if (ok) out.push({ id: 'cosun', text: `${e.bodies.get('sun')!.def.name[L]}, ${fmtDate(L, e.day).date.replace(/ \d{4}$/, '')}`, x, y: y + 12, cls: 'star', pr: 0, go: () => {} }) }
      for (const id of WANDER) { const [x, y, ok] = far(seen(id, e.day)); if (ok) out.push({ id: 'cw' + id, text: e.bodies.get(id)!.def.name[L], x, y, cls: 'planet', pr: .9, go: () => e.onPick(id) }) }
      this.months.forEach(([m, d], i) => { const [x, y, ok] = far(d); if (ok) out.push({ id: `cm${L}${i}`, text: m, x, y: y + 2, cls: 'month', pr: 2.5, go: () => {} }) }) }
    if (this.mode === 'sun') { // the name of the constellation the Sun is in comes before all others: above its figure, inside the clear part of the picture, away from the name of the Sun
      const mid = project(raDec(this.ra, this.de)), sun = project(this.sunAt), pts = f.stars.map(i => put(this.at(i))).filter(p => p[2]), name = CONS.find(k => k.id === this.id)!.name[L], half = name.length * 4.6 + 12, H = e.canvas.clientHeight, small = e.canvas.clientWidth <= 760
      if (pts.length) { let x = pts.reduce((a, p) => a + p[0], 0) / pts.length, y = Math.min(...pts.map(p => p[1])) - 34; x = clamp(x, half, Math.max(half, mid[0] * 2 - half)); const top = small ? 104 : x - half < 450 ? 174 : 70; /* below the buttons */ y = clamp(y, top, mid[1] + H * e.clear - 40); if (Math.abs(x - sun[0]) < half + 75 && y > sun[1] - 50 && y < sun[1] + 40) y = sun[1] - 62 < top ? sun[1] + 44 : sun[1] - 62; out.push({ id: 'co*' + this.id, text: name, x, y, cls: 'con now', pr: -2, go: () => {} }) } }
    for (const k of CONS) { if (this.mode === 'sun' && k.id === this.id) continue; const g = F.get(k.id)!, on = k.id === this.id; if (N && !on && k.id !== N.target && dot(g.dir, N.at.Z) < -.03) continue; let q = g.dir; if (this.mode === 'time') q = norm(g.stars.reduce((a, i) => add(a, norm(this.at(i))), [0, 0, 0] as V3)); let [x, y, ok] = put(mul(q, 50)); if (N?.pointing && on) { const m = project(raDec(this.ra, this.de)), W = e.canvas.clientWidth, h = k.name[L].length * 4.6 + 12; x = clamp(x, h, W - h); y = clamp(y, 70, e.canvas.clientHeight * .66); if (Math.abs(y - m[1]) < 48 && Math.abs(x - m[0]) < h + 26) y = m[1] - 48 } /* the name of what is pointed at is always there, off the circle */ if (ok) out.push({ id: (on ? 'co!' : 'co') + k.id, text: k.name[L], x, y: y - 12, cls: on ? 'con now' : 'con', pr: on ? N ? -2 : 2 : 3 + Math.acos(clamp(dot(q, raDec(this.ra, this.de)), -1, 1)), go: () => { if (!e.view.tour) this.select(k.id) } }) }
  }
}
