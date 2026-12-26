import type { V3 } from './units'
/** Asteroid and Kuiper belts: real orbits from the JPL catalogue, as packed by scripts/belts.py. */
export interface Rocks { n: number; epoch: number; a: Float32Array; e: Float32Array; i: Float32Array; node: Float32Array; peri: Float32Array; M: Float32Array; /** km, 0 if never measured */ D: Float32Array; H: Float32Array; g: Uint8Array }
export type BeltId = 'main' | 'kuiper'
/** Groups: 0 main belt, 1 Jupiter's Trojans, 2 classical Kuiper belt, 3 plutinos, 4 scattered, 5 centaurs, 6 crossing the inner planets. */
export const GROUPS: Record<BeltId, number[]> = { main: [0, 1, 6], kuiper: [2, 3, 4, 5] }
export const beltOf = (g: number): BeltId => GROUPS.main.includes(g) ? 'main' : 'kuiper'
const TAU = 2 * Math.PI
export function unpack(b: ArrayBuffer): Rocks {
  const v = new DataView(b), n = v.getUint32(0, true), u = (k: number, s: number) => { const r = new Float32Array(n), x = new Uint16Array(b, 8 + n * 4 + n * 2 * k, n); for (let j = 0; j < n; j++) r[j] = x[j] * s; return r }, o = 8 + n * 16, h = new Uint8Array(b, o, n), T = TAU / 65536
  return { n, epoch: v.getFloat32(4, true), a: new Float32Array(b, 8, n), e: u(0, 1 / 65535), i: u(1, T), node: u(2, T), peri: u(3, T), M: u(4, T), D: u(5, 1 / 50), H: Float32Array.from(h, x => x / 12 - 2), g: new Uint8Array(b, o + n, n) }
}
/** Days for one turn round the Sun. */
export const turn = (a: number) => 365.256898 * a ** 1.5
/** Directions of the closest point to the Sun and of the motion there, in the frame of the scene, scaled by the two half axes (AU). */
export function axes(r: Rocks, k: number): [V3, V3] {
  const c = Math.cos, s = Math.sin, O = r.node[k], w = r.peri[k], i = r.i[k], a = r.a[k], b = a * Math.sqrt(1 - r.e[k] ** 2), f = (x: number, y: number, z: number, q: number): V3 => [x * q, z * q, -y * q]
  return [f(c(O) * c(w) - s(O) * s(w) * c(i), s(O) * c(w) + c(O) * s(w) * c(i), s(w) * s(i), a), f(-c(O) * s(w) - s(O) * c(w) * c(i), -s(O) * s(w) + c(O) * c(w) * c(i), c(w) * s(i), b)]
}
/** Mean anomaly at t (days from J2000), between -pi and pi. */
export function meanOf(r: Rocks, k: number, t: number) { const m = r.M[k] / TAU + (t - r.epoch) / turn(r.a[k]) % 1; return (m - Math.round(m)) * TAU }
function eccentric(e: number, M: number) { let E = M + e * Math.sin(M) / (1 - Math.sin(M + e) + Math.sin(M)); if (!isFinite(E) || Math.abs(E) > Math.PI) E = Math.sign(M) * Math.PI; for (let j = 0; j < 30; j++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-9) break } return E }
/** Position from the Sun, AU. */
export function rockPos(r: Rocks, k: number, t: number): V3 { const E = eccentric(r.e[k], meanOf(r, k, t)), [p, q] = axes(r, k), x = Math.cos(E) - r.e[k], y = Math.sin(E); return [p[0] * x + q[0] * y, p[1] * x + q[1] * y, p[2] * x + q[2] * y] }
/** The whole path as n + 1 points, AU. */
export function rockPath(r: Rocks, k: number, n: number) { const v = new Float32Array((n + 1) * 3), [p, q] = axes(r, k); for (let j = 0; j <= n; j++) { const E = TAU * (j % n) / n, x = Math.cos(E) - r.e[k], y = Math.sin(E); for (let c = 0; c < 3; c++) v[j * 3 + c] = p[c] * x + q[c] * y } return v }
/** Diameter in km: measured, or worked out from brightness, between a bright surface and a dark one. Beyond Neptune surfaces differ so much that only the range makes sense. */
export const sizeOf = (r: Rocks, k: number) => { if (r.D[k]) return { km: r.D[k], to: r.D[k], known: true }; const far = beltOf(r.g[k]) !== 'main', f = (al: number) => 1329 / Math.sqrt(al) * 10 ** (-r.H[k] / 5), t = r.g[k] === 1; return { km: f(far ? .3 : t ? .09 : .25), to: f(far ? .05 : t ? .05 : .05), known: false } }
/** How many objects at each mean distance, to show the gaps. */
export function histogram(r: Rocks, groups: number[], from: number, to: number, bins: number) { const h = new Array<number>(bins).fill(0); for (let k = 0; k < r.n; k++) if (groups.includes(r.g[k])) { const j = Math.floor((r.a[k] - from) / (to - from) * bins); if (j >= 0 && j < bins) h[j]++ } return h }
/** Mean distance at which an object makes p turns while a planet at distance a makes q. */
export const resonance = (a: number, p: number, q: number) => a * (q / p) ** (2 / 3)
