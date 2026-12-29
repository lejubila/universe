import { C } from './units'
export type ShipId = 'probe' | 'sail' | 'fusion' | 'torch' | 'warp' | 'worm'
export const PROBE_V = 17, G = 9.80665e-3, WARP = 1000, WORM_T = 60
export interface Moment { t: number; tau: number; v: number; gamma: number } // s, s, km/s
/** Ships that accelerate, coast at a top speed and brake: proper acceleration (km/s²) and top speed (km/s). */
export const BOOST: Partial<Record<ShipId, { g: number; v: number }>> = { sail: { g: 1e4 * G, v: .2 * C }, fusion: { g: .05 * G, v: .1 * C }, torch: { g: G, v: C } }
/** Top speed under manual control, km/s. The wormhole ship steers with ordinary thrusters. */
export const VMAX: Record<ShipId, number> = { probe: PROBE_V, sail: .2 * C, fusion: .1 * C, torch: .95 * C, warp: WARP * C, worm: .1 * C }

/** Constant proper acceleration g from rest, after covering x km. */
export function accel(x: number, g = G): Moment {
  const t = Math.sqrt((x / C) ** 2 + 2 * x / g), p = g * t / C
  return { t, tau: C / g * Math.asinh(p), v: g * t / Math.sqrt(1 + p * p), gamma: Math.sqrt(1 + p * p) }
}
/** Distance needed to reach top speed; half the trip if it never is. */
const ramp = (ship: ShipId, D: number) => { const b = BOOST[ship]!; return Math.min(D / 2, b.v >= C ? Infinity : (1 / Math.sqrt(1 - (b.v / C) ** 2) - 1) * C * C / b.g) }
export const phaseOf = (ship: ShipId, x: number, rem: number): 'acc' | 'brake' | 'cruise' => { if (!BOOST[ship]) return 'cruise'; const r = ramp(ship, x + rem); return x < r ? 'acc' : rem < r ? 'brake' : 'cruise' }
/** State of a ship that has covered x km, with rem km left to go. */
export function moment(ship: ShipId, x: number, rem: number): Moment {
  if (ship === 'probe') return { t: x / PROBE_V, tau: x / PROBE_V, v: PROBE_V, gamma: 1 }
  if (ship === 'warp') { const t = x / (WARP * C); return { t, tau: t, v: WARP * C, gamma: 1 } }
  if (ship === 'worm') { const t = WORM_T * x / (x + rem || 1); return { t, tau: t, v: 0, gamma: 1 } } // the distance through the throat is not the distance outside
  const g = BOOST[ship]!.g, D = x + rem, r = ramp(ship, D); if (x <= r) return accel(x, g)
  const top = accel(r, g), coast = D - 2 * r, far = Math.min(x - r, coast), c = coast > 0 ? far / top.v : 0
  if (rem >= r) return { t: top.t + c, tau: top.tau + c / top.gamma, v: top.v, gamma: top.gamma }
  const b = accel(rem, g), k = coast > 0 ? coast / top.v : 0 // mirror-image braking
  return { t: 2 * top.t + k - b.t, tau: 2 * top.tau + k / top.gamma - b.tau, v: b.v, gamma: b.gamma }
}
export const totals = (ship: ShipId, D: number) => {
  const m = moment(ship, D, 0), peak = moment(ship, D / 2, D / 2)
  return { t: m.t, tau: m.tau, vmax: peak.v, gamma: peak.gamma }
}
/** Where the ship meets something that moves: gap(t) is its distance after t seconds. chase: it is never reached (it moves faster, or space grows for so long that the figures run out of range), and today's distance is used. bound: a world going round the Sun, always reached. */
export function meet(ship: ShipId, gap: (t: number) => number, bound = false): { D: number; T: number; chase: boolean } {
  const D0 = gap(0); let D = D0, T = totals(ship, D).t, last = 0
  for (let i = 0; i < 4 && isFinite(T); i++) { last = T; D = gap(T); T = totals(ship, D).t }
  return isFinite(T) && (bound || Math.abs(T - last) <= .005 * T) ? { D, T, chase: false } : { D: D0, T: totals(ship, D0).t, chase: !bound }
}
/** Wormhole film: approach the mouth, cross the throat (tunnel), emerge. near = size of the local approach, km. */
export function wormAt(w: number, D: number, a: number, b: number) {
  const e = (k: number) => { const s = Math.min(1, Math.max(0, k)); return s * s * (3 - 2 * s) }
  return w < .5 ? { x: Math.min(a, D / 4) * e(w / .4), rem: D - Math.min(a, D / 4) * e(w / .4) } : (r => ({ x: D - r, rem: r }))(Math.min(b, D / 4) * (1 - e((w - .58) / .42)))
}
/**
 * Manual flight: the speed on screen follows the distance from the nearest surface, so that approaching is always gentle.
 * When that exceeds what the ship can really do, the ship flies at its top speed and time runs faster instead.
 */
export function pilotSpeed(ship: ShipId, throttle: number, alt: number) {
  const s = Math.min(throttle * throttle * Math.max(alt, 0) * .9, VMAX[ship] * 1e5 * 31557600), v = Math.min(s, VMAX[ship]); return { screen: s, v, rate: Math.max(1, s / VMAX[ship]) }
}

/**
 * Film time u (0..1) -> distance covered. Speed on screen is proportional to the distance from the
 * nearest endpoint, so planets recede and approach gradually although the route spans ~10 decades.
 * a, b: size scale of origin and destination; cruise: share given to the middle of the trip.
 */
export function pathAt(u: number, D: number, a: number, b: number, cruise = 30): { x: number; rem: number } {
  if (u <= 0) return { x: 0, rem: D }
  if (u >= 1) return { x: D, rem: 0 }
  const F = (x: number, p: number, q: number) => Math.log1p(x / p) - Math.log1p(-x / (D + q)) + cruise * x / D
  const tot = F(D, a, b)
  const solve = (target: number, p: number, q: number) => {
    let lo = 0, hi = Math.log1p(D / p)
    for (let i = 0; i < 52; i++) { const m = (lo + hi) / 2; if (F(Math.min(D, p * Math.expm1(m)), p, q) < target) lo = m; else hi = m }
    return Math.min(D, p * Math.expm1((lo + hi) / 2))
  }
  const x = solve(u * tot, a, b)
  if (x < D / 2) return { x, rem: D - x }
  const rem = solve((1 - u) * tot, b, a) // solved from the far end to keep precision on arrival
  return { x: D - rem, rem }
}
/**
 * Flight between two heights w0 and w1 over points d apart, s from 0 to 1 (van Wijk and Nuij's smooth zoom):
 * the ground always seems to move at the same speed, so near points take a low hop and far ones a high arc.
 * u: share of the ground covered; w: height; S: length of the flight as the eye feels it.
 */
export function hopAt(s: number, w0: number, w1: number, d: number): { u: number; w: number; S: number } {
  const L = Math.log(w1 / w0)
  if (d < 1e-6 * Math.min(w0, w1)) return { u: s, w: s >= 1 ? w1 : w0 * Math.exp(L * s), S: Math.abs(L) }
  const r0 = -Math.asinh((w1 * w1 - w0 * w0 + d * d) / (2 * w0 * d)), r1 = -Math.asinh((w1 * w1 - w0 * w0 - d * d) / (2 * w1 * d)), S = r1 - r0
  if (s <= 0) return { u: 0, w: w0, S }
  if (s >= 1) return { u: 1, w: w1, S }
  return { u: w0 * Math.sinh(S * s) / Math.cosh(r0 + S * s) / d, w: w0 * Math.cosh(r0) / Math.cosh(r0 + S * s), S }
}
/** Soft start and stop on film time. */
export const easeEnds = (w: number, k = .08) => {
  const n = 1 - k, f = (s: number) => s < k ? s * s / (2 * k) : s - k / 2
  return w < 1 - k ? f(w) / n : 1 - f(1 - w) / n
}
