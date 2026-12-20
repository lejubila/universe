import { C } from './units'
export type ShipId = 'probe' | 'torch' | 'warp'
export const PROBE_V = 17, G = 9.80665e-3, WARP = 1000
export interface Moment { t: number; tau: number; v: number; gamma: number } // s, s, km/s

/** Constant proper acceleration from rest, after covering x km. */
export function accel(x: number): Moment {
  const t = Math.sqrt((x / C) ** 2 + 2 * x / G), p = G * t / C
  return { t, tau: C / G * Math.asinh(p), v: G * t / Math.sqrt(1 + p * p), gamma: Math.sqrt(1 + p * p) }
}
/** State of a ship that has covered x km, with rem km left to go. */
export function moment(ship: ShipId, x: number, rem: number): Moment {
  if (ship === 'probe') return { t: x / PROBE_V, tau: x / PROBE_V, v: PROBE_V, gamma: 1 }
  if (ship === 'warp') { const t = x / (WARP * C); return { t, tau: t, v: WARP * C, gamma: 1 } }
  if (x <= rem) return accel(x)
  const half = accel((x + rem) / 2), b = accel(rem) // flip at midpoint, then mirror-image braking
  return { t: 2 * half.t - b.t, tau: 2 * half.tau - b.tau, v: b.v, gamma: b.gamma }
}
export const totals = (ship: ShipId, D: number) => {
  const m = moment(ship, D, 0), peak = moment(ship, D / 2, D / 2)
  return { t: m.t, tau: m.tau, vmax: peak.v, gamma: peak.gamma }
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
/** Soft start and stop on film time. */
export const easeEnds = (w: number, k = .08) => {
  const n = 1 - k, f = (s: number) => s < k ? s * s / (2 * k) : s - k / 2
  return w < 1 - k ? f(w) / n : 1 - f(1 - w) / n
}
