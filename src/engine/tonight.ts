import * as THREE from 'three'
import { Place3, altAz, daylight, declination, fromAltAz, moonFrom, riseSet, standing, toSky } from '../sim/horizon'
import { seen } from '../sim/borders'
import type { Figure } from '../sim/sky'
import { FLYBY } from '../sim/apophis'
import { SkyEvent, apophis, shadow, sunCover } from '../sim/events'
import { V3, clamp, cross, dot } from '../sim/units'
import { SEEN, Eye, Pass, Spot, observer } from '../sim/station'
import { LAST, Orbit, stationOrbit } from '../station'
import { t as tr } from '../i18n'
import { Feel, Sensors } from './sensors'
/** What the interface shows: angles in degrees, moments in days since 2000. */
export interface NightView { lat: number; lon: number; place: string; live: boolean; feel: Feel; az: number; alt: number; rise?: number; set?: number; sun: number; moon: number; target: string | null; /** degrees away from the target, and the way to turn on the screen, clockwise from the right */ off: number; way: number; hit: boolean; event: SkyEvent | null; /** the pass on show */ pass: { playing: boolean; /** seconds to its start, or to its end once it has begun */ wait: number; now: boolean } | null }
const D = Math.PI / 180, vert = `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=0.; }`
/** Below the horizon the ground, half transparent; above it a veil of light by day and at dusk. */
const frag = `uniform vec3 uUp; uniform float uDay,uK; varying vec3 vD; void main(){ float a=dot(normalize(vD),uUp),w=fwidth(a)*1.2; float g=smoothstep(w,-w,a); vec3 sky=mix(vec3(.05,.08,.16),vec3(.2,.36,.62),uDay); float s=exp(-max(a,0.)*7.)*.35*(.35+uDay)+uDay*.33;
 vec3 land=mix(vec3(.012,.017,.02),vec3(.045,.06,.055),uDay); float line=smoothstep(w*2.,0.,abs(a)); vec3 c=mix(sky,land,g)+line*vec3(.3,.42,.5); gl_FragColor=vec4(c,clamp(mix(s,.86,g)+line*.7,0.,1.)*uK); }`
/** The sky from a place on Earth at a given time: horizon, compass points, Sun, Moon and planets, and the device used as a window. */
export class Tonight {
  lat = 41.9; lon = 12.48; place = ''; live = true; day = 0; sensors = new Sensors(); target: string | null = null; /** chosen from the calendar */ event: SkyEvent | null = null; /** where the space stations are, when their orbits are known */ stations: Partial<Record<Eye, Spot | null>> = {}; orbits: Partial<Record<Eye, Orbit | null>> = {}; private look3: Partial<Record<Eye, { key: string; o: ReturnType<typeof observer> }>> = {}; /** a pass being played: days a second; free: the person has turned the view */ run: { v: number; free: boolean } | null = null; /** a solar eclipse under way, or nearly */ veil: ReturnType<typeof sunCover> | null = null; at: Place3 = { N: [1, 0, 0], E: [0, 1, 0], Z: [0, 0, 1] }; az = 180; alt = 40; moon = moonFrom(0, this.at); /** seconds the wanted figure has been at the centre: then the search is over */ private hold = 0; private cur: THREE.Quaternion | null = null; private dome: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; private k = 0; private said: { key: string; a: string; b: string } | null = null; private key = ''; private rs: { rise?: number; set?: number; up: boolean } = { up: true }
  /** Apophis, in the hours it can be seen without a telescope. */ rock: ReturnType<typeof apophis> | null = null
  get pointing() { return this.sensors.state === 'on' || this.sensors.state === 'loose' || this.sensors.state === 'wait' }
  move(lat: number, lon: number, place: string) { if (this.pass && Math.hypot(lat - this.lat, lon - this.lon) > .5) { this.event = this.run = null; if (this.target === 'ISS') this.target = null } /* a pass belongs to its place */ this.lat = clamp(lat, -89.9, 89.9); this.lon = lon; this.place = place; this.sensors.decl = declination(this.lat, lon, 2000 + this.day / 365.25); this.tick() }
  /** Sets the time; none: the present, from now on. */
  time(day?: number) { this.live = day === undefined; if (day !== undefined) this.day = day; this.tick() }
  tick() { if (this.live) this.day = (Date.now() - 946728000000) / 864e5; this.at = standing(this.lat, this.lon, this.day); this.moon = moonFrom(this.day, this.at); this.veil = dot(this.moon.dir, seen('sun', this.day)) > .9994 ? sunCover(this.day, this.lat, this.lon) : null; this.rock = Math.abs(this.day - FLYBY) < .5 ? apophis(this.day, this.lat, this.lon) : null; if (this.rock && this.rock.mag > 7) this.rock = null; for (const c of SEEN) this.stations[c] = this.watch(c)?.at(this.day) ?? null }
  /** The station of the pass on show, else the International one. */
  get craft(): Eye { return this.pass?.craft ?? 'iss' }
  get station() { return this.stations[this.craft] ?? null }
  /** The orbit of the International one, which the app also shows in 3D. */
  get orbit() { return this.orbits.iss ?? null }
  /** A station seen from here; none too far from the day its orbit was measured. */
  private watch(c: Eye) { const O = this.orbits[c]; if (!O || Math.abs(this.day - O.day) > LAST) return null; const key = `${this.lat}|${this.lon}|${O.day}`; if (this.look3[c]?.key !== key) this.look3[c] = { key, o: observer(this.lat, this.lon, O.at, c) }; return this.look3[c]!.o }
  async loadOrbit(c: Eye = 'iss') { return this.orbits[c] = await stationOrbit(c) ?? this.orbits[c] ?? null }
  get pass(): Pass | null { return this.event?.kind === 'pass' ? this.event as Pass : null }
  /** Where to look for the station: at it, or at the point where it will appear. */
  stationAim(): V3 | null { const p = this.pass, s = this.station; if (s && s.alt > 0 && (!p || this.day >= p.from - 1e-4)) return s.dir; return p ? fromAltAz(p.start[0], p.start[1], this.at).f : null }
  /** Plays the pass on show in about twenty seconds, the view going after the station. */
  play() { const p = this.pass; if (!p) return; if (this.run) { this.run = null; return } if (this.pointing) this.sensors.stop(); this.target = null; if (this.day < p.from - .001 || this.day > p.to - 1e-5) { this.time(p.from - 15 / 86400); const s = this.station; if (s) this.look(s.dir) } this.run = { v: (p.to - p.from + 40 / 86400) / 22, free: false } }
  step(dt: number): boolean { const p = this.pass, r = this.run; if (!r) return false; if (!p) { this.run = null; return true } this.time(this.day + r.v * Math.min(dt, .1)); const s = this.station; if (s && !r.free) { const g = 1 - Math.exp(-dt * 1.6), d = (s.az - this.az + 540) % 360 - 180; this.az = (this.az + d * g + 360) % 360; this.alt = clamp(this.alt + (Math.min(s.alt, 70) - this.alt) * g, -60, 88) } if (this.day > p.to + 25 / 86400) { this.run = null; return true } return false }
  look(d: V3) { [this.az, this.alt] = altAz(d, this.at); this.alt = clamp(this.alt, -60, 88) }
  drag(dx: number, dy: number, k: number) { if (this.pointing) { this.sensors.nudge -= dx * k / D; return } if (this.run) this.run.free = true; this.az = (this.az - dx * k / D / Math.max(.2, Math.cos(this.alt * D)) + 360) % 360; this.alt = clamp(this.alt + dy * k / D, -60, 88) }
  /** Which way the view looks. */
  aim(dt: number): { f: V3; up: V3; q?: THREE.Quaternion } {
    const s = this.pointing ? this.sensors.aim() : null; if (!s) { this.cur = null; return fromAltAz(this.az, this.alt, this.at) }
    const f = toSky(s.f, this.at), up = toSky(s.up, this.at), r = cross(f, up), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...r), new THREE.Vector3(...up), new THREE.Vector3(-f[0], -f[1], -f[2]))); this.cur = this.cur ? this.cur.slerp(q, 1 - Math.exp(-dt * 11)) : q; [this.az] = altAz(f, this.at); this.alt = clamp(altAz(f, this.at)[1], -60, 88) // a hand shakes: small moves are smoothed
    const g = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cur), u = new THREE.Vector3(0, 1, 0).applyQuaternion(this.cur); return { f: [g.x, g.y, g.z], up: [u.x, u.y, u.z], q: this.cur.clone() }
  }
  /** Sizes in pixels and, in half widths of the disc, where the Moon covers the Sun or Earth's shadow covers the Moon, along the right and the top of the picture. */
  discs(focal: number, cam: THREE.Quaternion) {
    const inv = cam.clone().invert(), to = (d: V3) => new THREE.Vector3(...d).applyQuaternion(inv), off = (a: V3, b: V3, r: number) => { const p = to(a), q = to(b); return [(q.x / -q.z - p.x / -p.z) / r, (q.y / -q.z - p.y / -p.z) / r] }, v = this.veil, S = Math.tan(.2667 * D), sun = v ? { size: Math.min(500, 3.2 * Math.max(9, focal * Math.tan(v.R * D))), cut: [...off(v.sun, v.moon, Math.tan(v.R * D)), v.r / v.R, 1] } : { size: 60, cut: [0, 0, 0, 0] }
    let moon = { size: Math.min(500, Math.max(26, 2 * focal * S)), cut: [0, 0, 0, 0] }; if (dot(this.moon.dir, seen('sun', this.day)) < -.998) { const s = shadow(this.day), o = off(s.moon, s.dir, S); if (s.off < s.half + 3) moon = { ...moon, cut: [o[0], o[1], s.half, 2] } } return { sun, moon } }
  draw(scene: THREE.Scene, dt: number, on: boolean) {
    this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 4)); if (this.k < .01) { if (this.dome) this.dome.visible = false; return 0 }
    if (!this.dome) { this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uUp: { value: new THREE.Vector3() }, uDay: { value: 0 }, uK: { value: 0 } }, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false })); this.dome.frustumCulled = false; this.dome.renderOrder = -3; scene.add(this.dome) }
    const u = this.dome.material.uniforms; this.dome.visible = true; u.uUp.value.set(...this.at.Z); u.uDay.value = daylight(this.day, this.at) * (1 - .92 * (this.veil?.cover ?? 0) ** 8); u.uK.value = this.k; return this.k
  }
  /** f, up: the camera; hit: whether the wanted figure is now at the centre. */
  view(f: Figure, target: { id: string; dir: V3 } | null, cam: THREE.Quaternion, id: string, dt: number): NightView {
    const w = target && target.id !== 'ISS' ? target : f, p = this.pass, k = `${w.id}|${this.lat}|${this.lon}|${Math.floor(this.day * 24)}`; if (k !== this.key) { this.key = k; this.rs = riseSet(() => w.dir, this.lat, this.lon, this.day) }
    const [az, alt] = altAz(w.dir, this.at); let off = 0, way = 0; if (target) { const v = new THREE.Vector3(...target.dir).applyQuaternion(cam.clone().invert()); off = Math.acos(clamp(-v.z, -1, 1)) / D; way = -Math.atan2(v.y, v.x) / D } const near = !!target && (id === target.id && off < 14 || off < 7); this.hold = near && target!.id !== 'ISS' ? this.hold + dt : 0; if (this.hold > 5) { this.target = null; this.hold = 0 }
    return { lat: this.lat, lon: this.lon, place: this.place, live: this.live, feel: this.sensors.state, az, alt, rise: this.rs.rise, set: this.rs.set, sun: altAz(seen('sun', this.day), this.at)[1], moon: this.moon.lit, target: this.target, off, way, hit: near, event: this.event, pass: p && { playing: !!this.run, now: this.day >= p.from && this.day <= p.to, wait: ((this.day < p.from ? p.from : p.to) - this.day) * 86400 } }
  }
  labels(out: { id: string; text: string; x: number; y: number; cls: string; pr: number; go?: () => void }[], L: 'it' | 'en', far: (d: V3) => [number, number, boolean], name: (id: string) => string, wander: string[], pick: (id: string) => void) {
    tr(L, 'compass').split(' ').forEach((n, i) => { const [x, y, ok] = far(fromAltAz(i * 45, 0, this.at).f); if (ok) out.push({ id: `ca${L}${i}`, text: n, x, y: y - 24, cls: i % 2 ? 'card half' : 'card', pr: i % 2 ? .6 : -1, go: () => {} }) })
    const put = (id: string, d: V3, dy: number, cls: string) => { if (dot(d, this.at.Z) < -.01) return; const [x, y, ok] = far(d); if (ok) out.push({ id: 'cw' + id, text: name(id), x, y: y + dy, cls, pr: .3, go: () => pick(id) }) }
    if (this.event?.kind === 'shower') { const [x, y, ok] = far(this.event.dir); if (ok) out.push({ id: 'radiant' + L, text: tr(L, 'radiant'), x, y: y + 4, cls: 'star', pr: -1, go: () => {} }) }
    for (const c of SEEN) { const s = this.stations[c]; if (!s || s.alt <= 0) continue; const [x, y, ok] = far(s.dir); if (ok) out.push({ id: 'station' + c + L, text: tr(L, c === 'css' ? 'tiangong' : c === 'hst' ? 'hubbleSky' : 'station'), x, y: y + 12, cls: s.lit > .5 ? 'star' : 'faint near', pr: -1, go: () => {} }) }
    if (this.rock) put('apophis', this.rock.dir, 6, 'star')
    const s = this.station, p = this.pass; if (p) { const h = (d: number) => new Intl.DateTimeFormat(L === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(946728000000 + d * 864e5)); if (this.said?.key !== p.id + L) this.said = { key: p.id + L, a: h(p.from), b: h(p.to) }; for (const [k, [az, alt], text] of [['a', p.start, this.said.a], ['b', p.end, this.said.b]] as const) { const d = fromAltAz(az, alt, this.at).f; if (s && s.alt > 0 && dot(s.dir, d) > .99) continue; const [x, y, ok] = far(d); if (ok) out.push({ id: `pass${k}${L}`, text, x, y: y + 6, cls: 'planet', pr: -.5, go: () => {} }) } }
    put('sun', seen('sun', this.day), this.veil ? 34 : 14, 'star'); if (!this.veil) put('moon', this.moon.dir, 12, 'planet'); for (const id of wander) put(id, seen(id, this.day), 0, 'planet')
  }
}
