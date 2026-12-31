import { gunzip } from '../gunzip'
import { bodyPos } from './ephemeris'
import { CRAFTS, stationPos } from './station'
import { TRIPS, isRound } from './rounds'
import { V3, add, clamp, lerp, smooth } from './units'
/** Real paths of space probes (public/missions, from scripts/missions.mjs): times in days from J2000, places in km and speeds in km/s from a centre, already in the app's axes. */
export interface Leg { c: string; t: Float64Array; p: Float32Array; /** a path that is worked out, not stored: how far apart to sample it, days */ step?: number }
/** sun: the whole journey; near: stretches measured from a body, where kilometres matter. */
export interface Track { sun: Leg; near: Leg[]; t0: number; t1: number }
/** Distance of the landing places from the centre of the Moon, km: heights in the paths of the Apollo missions are counted from here. Apollo 10 did not land, but flew low over the place of Apollo 11. */
export const GROUND: Record<string, number> = { apollo10: 1735.47, apollo11: 1735.47, apollo12: 1735.97, apollo14: 1736.35, apollo15: 1735.46, apollo16: 1737.41, apollo17: 1734.77 }
export const TRACKS = new Map<string, Track>()
for (const [id, { t0, t1 }] of Object.entries(TRIPS)) { const l = (c: string): Leg => ({ c, t: new Float64Array([t0, t1]), p: new Float32Array(12), step: 2 / 1440 }); TRACKS.set(id, { sun: l('sun'), near: [l('earth')], t0, t1 }) }
export function decodeTrack(buf: ArrayBuffer): Track {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as [string, number][]; let o = 4 + n
  const L = head.map(([c, k]): Leg => { const t = new Float64Array(buf.slice(o, o + k * 8)); o += k * 8; const p = new Float32Array(buf.slice(o, o + k * 24)); o += k * 24; return { c, t, p } }), [sun, ...near] = L
  return { sun, near, t0: sun.t[0], t1: sun.t[sun.t.length - 1] }
}
export async function loadTrack(id: string) { const T = TRACKS.get(id); if (T) return T; const r = await fetch(`${import.meta.env.BASE_URL}missions/${id}.bin`); if (!r.ok) throw new Error('mission ' + r.status); const k = decodeTrack(await gunzip(r)); TRACKS.set(id, k); return k }
/** Place along a leg between two samples, from places and speeds at both. */
export function along(L: Leg, t: number): V3 {
  const T = L.t; let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m }
  const D = (T[b] - T[a]) * 86400, u = (t - T[a]) / (T[b] - T[a]), v = u * u, w = v * u, p = L.p, i = a * 6, j = b * 6
  return [0, 1, 2].map(k => (2 * w - 3 * v + 1) * p[i + k] + (w - 2 * v + u) * D * p[i + 3 + k] + (3 * v - 2 * w) * p[j + k] + (w - v) * D * p[j + 3 + k]) as V3
}
/** How much a stretch near a body counts: it fades in and out, because the app's planets stand a little off the measured ones. Round the Moon it must be over before the ship is in orbit. */
function weight(T: Track, L: Leg, t: number) { const a = L.t[0], b = L.t[L.t.length - 1]; if (t < a || t > b) return 0; const m = Math.min(L.c === 'moon' ? .55 : 10, (b - a) * .25); return (a < T.t0 + .01 ? 1 : smooth(a, a + m, t)) * (b > T.t1 - .01 ? 1 : 1 - smooth(b - m, b, t)) }
/** Place of a probe (km from the Sun), or null when it was not flying or its path is unknown. */
export function probePos(id: string, t: number): V3 | null {
  if (id in CRAFTS || isRound(id)) { const p = stationPos(t, id); return p && add(bodyPos('earth', t), p) }
  const T = TRACKS.get(id); if (!T || t < T.t0 || t > T.t1) return null; let p: V3 | null = null; const w = T.near.map(L => weight(T, L, t))
  if (!w.some(x => x >= 1)) p = along(T.sun, t)
  T.near.forEach((L, i) => { if (!w[i]) return; const q = add(bodyPos(L.c, t), along(L, t)); p = p && w[i] < 1 ? lerp(p, q, w[i]) : q }); return p
}
/** The stretch round a body that covers a moment. */
export const nearLeg = (id: string, c: string, t: number) => TRACKS.get(id)?.near.find(L => L.c === c && t >= L.t[0] - 1e-4 && t <= L.t[L.t.length - 1] + 1e-4)
/** Speed from the Sun's point of view, km/s. */
export function probeSpeed(id: string, t: number) { const h = 60 / 86400, a = probePos(id, t - h), b = probePos(id, t + h); return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 120 : 0 }
/** Moments at which to sample a path so that it looks smooth: the stored ones, with others in between. */
export function moments(L: Leg, a: number, b: number, most: number) { if (L.step) { const n = clamp(Math.ceil((b - a) / L.step), 1, most); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n) } const k = Array.from(L.t).filter(t => t > a && t < b), T = [a, ...k, b], n = Math.max(1, Math.min(40, Math.ceil(most / T.length))), o: number[] = []; for (let i = 0; i < T.length - 1; i++) for (let j = 0; j < n; j++) o.push(T[i] + (T[i + 1] - T[i]) * j / n); o.push(b); return o }
