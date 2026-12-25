import { CONS } from '../data/constellations'
import { FIGURES } from '../data/figures'
import { V3, clamp, cross, dot, eqToWorld, len, mul, norm, sub } from './units'
/** Thousand years the stars can be moved from today, each way: beyond that, straight paths and constant speeds are no longer a fair guess. */
export const SPAN = 1e5
export type Place3 = (i: number) => V3
/** A figure as the stars draw it: parsecs from the Sun in the render frame, angles in radians. */
export interface Figure { id: string; segs: [number, number][]; stars: number[]; ra: number; de: number; dir: V3; rad: number; near: number; far: number; deMin: number; deMax: number }
export const raDec = (ra: number, de: number): V3 => eqToWorld(Math.cos(ra) * Math.cos(de), Math.sin(ra) * Math.cos(de), Math.sin(de))
const X = eqToWorld(1, 0, 0), Y = eqToWorld(0, 1, 0), Z = eqToWorld(0, 0, 1)
export const toRaDec = (d: V3): [number, number] => [Math.atan2(dot(d, Y), dot(d, X)), Math.asin(clamp(dot(d, Z) / len(d), -1, 1))]
/** The picture taken from Earth with celestial north up: what is ahead, up and to the right. */
export function axes(ra: number, de: number): { f: V3; up: V3; r: V3 } { const f = raDec(ra, de), s = Math.sin(de), up = eqToWorld(-Math.cos(ra) * s, -Math.sin(ra) * s, Math.cos(de)); return { f, up, r: cross(f, up) } }
export function buildFigures(at: Place3): Map<string, Figure> {
  const out = new Map<string, Figure>()
  for (const c of CONS) {
    const lines = FIGURES[c.id], segs = lines.flatMap(l => l.slice(1).map((b, i) => [l[i], b] as [number, number])), stars = [...new Set(lines.flat())], dirs = stars.map(i => norm(at(i))), ds = stars.map(i => len(at(i)))
    let dir = norm(dirs.reduce((a, d) => [a[0] + d[0], a[1] + d[1], a[2] + d[2]] as V3, [0, 0, 0] as V3)), rad = 0
    // centre of the smallest circle round the figure, found by walking towards the farthest star
    for (let k = 0; k < 200; k++) { let w = dirs[0], m = 2; for (const d of dirs) if (dot(d, dir) < m) { m = dot(d, dir); w = d } dir = norm([dir[0] + (w[0] - dir[0]) / (k + 2), dir[1] + (w[1] - dir[1]) / (k + 2), dir[2] + (w[2] - dir[2]) / (k + 2)]) }
    // then moved to the middle of its width and height in the picture
    for (let k = 0; k < 4; k++) { const a = axes(...toRaDec(dir)), q = dirs.map(d => { const z = Math.max(.12, dot(d, a.f)); return [dot(d, a.r) / z, dot(d, a.up) / z] }), m = [0, 1].map(i => (Math.max(...q.map(v => v[i])) + Math.min(...q.map(v => v[i]))) / 2); dir = norm([0, 1, 2].map(i => a.f[i] + a.r[i] * m[0] + a.up[i] * m[1]) as V3) }
    for (const d of dirs) rad = Math.max(rad, Math.acos(clamp(dot(d, dir), -1, 1)))
    const [ra, de] = toRaDec(dir), des = dirs.map(d => toRaDec(d)[1])
    out.set(c.id, { id: c.id, segs, stars, ra, de, dir, rad, near: Math.min(...ds), far: Math.max(...ds), deMin: Math.min(...des), deMax: Math.max(...des) })
  }
  return out
}
/** Angle from a direction to the nearest point of a figure, seen from the Sun. */
export function gapTo(f: Figure, d: V3, at: Place3) { let best = 9; for (const [a, b] of f.segs) { const p = norm(at(a)), q = norm(at(b)); for (const t of [0, .25, .5, .75, 1]) best = Math.min(best, Math.acos(clamp(dot(d, norm([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t])), -1, 1))) } return best }
/** Day of the year on which a right ascension crosses the meridian at nine in the evening, local solar time. */
export const eveningDay = (ra: number) => (((80 + (ra * 12 / Math.PI - 9) / 24 * 365.25) % 365.25) + 365.25) % 365.25
/** Latitudes, in degrees, from which the whole figure rises: southernmost and northernmost. */
export const seenFrom = (f: Figure): [number, number] => [Math.max(-90, f.deMax * 180 / Math.PI - 90), Math.min(90, f.deMin * 180 / Math.PI + 90)]
/** A good one to start with: famous, and high in the evening sky at this time of the year. */
export function tonight(figs: Map<string, Figure>, date = new Date()): string { const d = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5, gap = (id: string) => { const x = Math.abs(eveningDay(figs.get(id)!.ra) - d); return Math.min(x, 365.25 - x) }; return ['Ori', 'Tau', 'Gem', 'Leo', 'UMa', 'Vir', 'Boo', 'Sco', 'Lyr', 'Cyg', 'Sgr', 'Peg', 'Cas', 'Per'].sort((a, b) => gap(a) - gap(b))[0] }
/** Where the view from the side stands: turned by th and raised by ph from the line of sight, around a point p on it. */
export interface Orbit { th: number; ph: number; r: number }
export function orbitView(f: Figure, p: number, o: Orbit) { const { f: F, up, r } = axes(f.ra, f.de), h: V3 = [0, 1, 2].map(i => -F[i] * Math.cos(o.th) + r[i] * Math.sin(o.th)) as V3, d = [0, 1, 2].map(i => h[i] * Math.cos(o.ph) + up[i] * Math.sin(o.ph)) as V3, u = [0, 1, 2].map(i => up[i] * Math.cos(o.ph) - h[i] * Math.sin(o.ph)) as V3; return { pos: [0, 1, 2].map(i => F[i] * p + d[i] * o.r) as V3, f: mul(d, -1), up: u } }
/** Distance from which the whole depth of a figure, from the Sun to its farthest star, fits the picture. a: half angles of the picture along the depth and across it, as tangents. */
export function sideRange(f: Figure, at: Place3, along: number, across: number) { let w = 0; for (const i of f.stars) { const p = at(i); w = Math.max(w, len(sub(p, mul(f.dir, dot(p, f.dir))))) } return Math.max(f.far * .56 / along, w * 1.1 / across) + w * .35 }
