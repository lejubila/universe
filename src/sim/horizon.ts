import { WMM } from '../data/wmm'
import { bodyPos, rotation } from './ephemeris'
import { seen } from './borders'
import { V3, add, clamp, cross, dot, mul, norm, smooth, sub } from './units'
const D = Math.PI / 180
/** The three directions of someone standing on Earth: north and east along the ground, and straight up. Latitude and east longitude in degrees, days since 2000. */
export interface Place3 { N: V3; E: V3; Z: V3 }
export function standing(lat: number, lon: number, day: number): Place3 {
  const { north, prime } = rotation('earth', day), east = cross(north, prime), a = lat * D, o = lon * D, out = add(mul(prime, Math.cos(o)), east, Math.sin(o))
  return { Z: add(mul(north, Math.sin(a)), out, Math.cos(a)), N: add(mul(north, Math.cos(a)), out, -Math.sin(a)), E: add(mul(prime, -Math.sin(o)), east, Math.cos(o)) }
}
/** Degrees from north towards east, and degrees above the horizon. */
export const altAz = (d: V3, p: Place3): [number, number] => [(Math.atan2(dot(d, p.E), dot(d, p.N)) / D + 360) % 360, Math.asin(clamp(dot(d, p.Z), -1, 1)) / D]
export const fromAltAz = (az: number, alt: number, p: Place3) => { const c = Math.cos(alt * D), s = Math.sin(alt * D), h = add(mul(p.N, Math.cos(az * D)), p.E, Math.sin(az * D)); return { f: add(mul(h, c), p.Z, s), up: add(mul(h, -s), p.Z, c) } }
/** The Moon from a point of the ground: it is close enough for the place to matter. lit: share of the disc in sunlight. */
export function moonFrom(day: number, p: Place3) { const g = sub(bodyPos('moon', day), bodyPos('earth', day)), v = sub(g, mul(p.Z, 6371)), dir = norm(v), sun = norm(sub(mul(bodyPos('earth', day), -1), g)); return { dir, sun, lit: (1 - dot(dir, sun)) / 2 } }
/** Next rising and setting within a day, in days since 2000; always up or always down when there is neither. */
export function riseSet(at: (day: number) => V3, lat: number, lon: number, day: number): { rise?: number; set?: number; up: boolean } {
  const h = (t: number) => dot(at(t), standing(lat, lon, t).Z), up = h(day) > 0; let a = h(day), rise: number | undefined, set: number | undefined
  for (let i = 1; i <= 100; i++) { const t = day + i / 100, b = h(t); if (a <= 0 !== b <= 0) { let lo = t - .01, hi = t; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (h(m) <= 0 === a <= 0) lo = m; else hi = m } if (a <= 0) rise ??= hi; else set ??= hi } a = b }
  return { rise, set, up }
}
/** 0 by night, 1 by day: twilight in between. */
export const daylight = (day: number, p: Place3) => smooth(-.21, .02, dot(seen('sun', day), p.Z))
/** Angle between magnetic and true north, degrees, positive when the needle points east of north: World Magnetic Model, at sea level unless a height is given. */
export function declination(lat: number, lon: number, year: number, km = 0) {
  lat = clamp(lat, -89.9, 89.9); const f = 1 / 298.257223563, e2 = f * (2 - f), s = Math.sin(lat * D), Rc = 6378.137 / Math.sqrt(1 - e2 * s * s), x = (Rc + km) * Math.cos(lat * D), z = (Rc * (1 - e2) + km) * s, r = Math.hypot(x, z), gl = Math.asin(z / r), st = Math.cos(gl), ct = Math.sin(gl), dt = clamp(year - 2025, -5, 8)
  // Schmidt functions of the colatitude, and their slopes, up to degree 12
  const P: number[][] = [[1]], Q: number[][] = [[0]]; for (let n = 1; n <= 12; n++) { P[n] = []; Q[n] = []; for (let m = 0; m <= n; m++) if (m === n) { const k = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n)); P[n][n] = k * st * P[n - 1][n - 1]; Q[n][n] = k * (st * Q[n - 1][n - 1] + ct * P[n - 1][n - 1]) } else { const a = (2 * n - 1) / Math.sqrt(n * n - m * m), b = Math.sqrt(((n - 1) ** 2 - m * m) / (n * n - m * m)), p2 = P[n - 2]?.[m] ?? 0, q2 = Q[n - 2]?.[m] ?? 0; P[n][m] = a * ct * P[n - 1][m] - b * p2; Q[n][m] = a * (ct * Q[n - 1][m] - st * P[n - 1][m]) - b * q2 } }
  let X = 0, Y = 0, Zd = 0; for (const [n, m, g0, h0, dg, dh] of WMM) { const g = g0 + dg * dt, h = h0 + dh * dt, k = (6371.2 / r) ** (n + 2), c = Math.cos(m * lon * D), q = Math.sin(m * lon * D); X += k * (g * c + h * q) * Q[n][m]; Y += k * m * (g * q - h * c) * P[n][m] / st; Zd -= k * (n + 1) * (g * c + h * q) * P[n][m] }
  const w = gl - lat * D; return Math.atan2(Y, X * Math.cos(w) - Zd * Math.sin(w)) / D
}
/** What the back of a device looks at, from its three angles (W3C) and the way its screen is turned: east, north and up. turn: degrees to add, clockwise. */
export function aimOf(alpha: number, beta: number, gamma: number, screen: number, turn = 0): { f: V3; up: V3; top: V3; face: number } {
  const [cA, sA, cB, sB, cG, sG] = [alpha - turn, beta, gamma].flatMap(a => [Math.cos(a * D), Math.sin(a * D)])
  const x: V3 = [cA * cG - sA * sB * sG, sA * cG + cA * sB * sG, -cB * sG], y: V3 = [-sA * cB, cA * cB, sB], z: V3 = [cA * sG + sA * sB * cG, sA * sG - cA * sB * cG, cB * cG], c = Math.cos(screen * D), s = Math.sin(screen * D)
  return { f: mul(z, -1), up: add(mul(x, s), y, c), top: y, face: z[2] }
}
/** From east, north and up to the render frame. */
export const toSky = (v: V3, p: Place3): V3 => add(add(mul(p.E, v[0]), p.N, v[1]), p.Z, v[2])
