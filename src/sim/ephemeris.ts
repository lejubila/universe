import { Body, HelioVector, GeoMoon, JupiterMoons, RotationAxis, MakeTime } from 'astronomy-engine'
import { AU, PC, V3, add, cross, eqToWorld, norm, dot } from './units'

const RAD = Math.PI / 180, SPAN = 365250 // the analytic theories are trusted for +-1000 years around J2000
const P: Record<string, [Body, number]> = { mercury: [Body.Mercury, 87.9691], venus: [Body.Venus, 224.701], earth: [Body.Earth, 365.256], mars: [Body.Mars, 686.98],
  jupiter: [Body.Jupiter, 4332.59], saturn: [Body.Saturn, 10759.22], uranus: [Body.Uranus, 30688.5], neptune: [Body.Neptune, 60182], pluto: [Body.Pluto, 90560] }
const GAL: Record<string, number> = { io: 1.769138, europa: 3.551181, ganymede: 7.154553, callisto: 16.689018 }
/** Circular mean orbits in the parent's equatorial plane: [parent, a km, period d, inclination deg, phase deg] */
const MOONS: Record<string, [string, number, number, number, number]> = {
  enceladus: ['saturn', 238042, 1.370218, 0, 200], rhea: ['saturn', 527108, 4.518212, .35, 40], titan: ['saturn', 1221870, 15.945, .35, 130], iapetus: ['saturn', 3560820, 79.3215, 15.5, 290],
  triton: ['neptune', 354759, 5.876854, 156.9, 60], charon: ['pluto', 19591, 6.387230, 0, 0] }
/** Heliocentric elements: a AU, e, i, node, peri, M0, epoch (days from J2000) */
const KEP: Record<string, number[]> = { ceres: [2.766, .0775, 10.588, 80.268, 73.738, 291.38, 8055.5], eris: [67.86, .43607, 44.04, 35.95, 151.64, 205.99, 7455.5],
  haumea: [43.18, .195, 28.21, 122.17, 239.04, 218.2, 7655.5], makemake: [45.43, .1613, 28.98, 79.62, 294.83, 165.5, 7655.5] }
export const PROXIMA_POS: V3 = [0, 0, 0] // set from the catalogue value below
{ const ra = 217.42895 * RAD, de = -62.67949 * RAD, d = 1.30197 * PC
  const w = eqToWorld(Math.cos(ra) * Math.cos(de) * d, Math.sin(ra) * Math.cos(de) * d, Math.sin(de) * d); PROXIMA_POS[0] = w[0]; PROXIMA_POS[1] = w[1]; PROXIMA_POS[2] = w[2] }
const EXO: Record<string, [number, number, number]> = { proximab: [.04856 * AU, 11.1868, 20], proximad: [.02885 * AU, 5.122, 190] }

export const period = (id: string): number => P[id]?.[1] ?? GAL[id] ?? (id === 'moon' ? 27.321661 : MOONS[id]?.[2] ?? EXO[id]?.[1] ?? (KEP[id] ? 365.256 * KEP[id][0] ** 1.5 : 0))
const wrap = (t: number, p: number) => Math.abs(t) <= SPAN ? t : t - Math.round(t / p) * p

/** IAU (WGCCRE 2015) pole and prime meridian for bodies astronomy-engine does not orient: [ra, dec, W0, degrees per day]. Ceres: Kait crater on longitude 0, as in the Dawn maps. */
const IAU: Record<string, number[]> = { ceres: [291.418, 66.764, 170.65, 952.1532714] }
export function eqRotation(id: string, t: number) {
  const I = IAU[id], b = id === 'sun' ? Body.Sun : id === 'moon' ? Body.Moon : P[id]?.[0]; if (!b && !I) return null
  const d = Math.abs(t) > SPAN ? t % SPAN : t, ax = I ? null : RotationAxis(b!, MakeTime(d)), a = (I ? I[0] : ax!.ra * 15) * RAD, dc = I ? I[1] * RAD : 0, w = (I ? (I[2] + I[3] * d) % 360 : ax!.spin) * RAD
  const n: V3 = I ? [Math.cos(dc) * Math.cos(a), Math.cos(dc) * Math.sin(a), Math.sin(dc)] : [ax!.north.x, ax!.north.y, ax!.north.z], q: V3 = [-Math.sin(a), Math.cos(a), 0], e = cross(n, q), c = Math.cos(w), s = Math.sin(w)
  return { north: eqToWorld(...n), prime: eqToWorld(q[0] * c + e[0] * s, q[1] * c + e[1] * s, q[2] * c + e[2] * s) }
}
const planes: Record<string, { u: V3; v: V3; n: V3 }> = {}
function plane(parent: string, inc: number) {
  const k = parent + inc; if (planes[k]) return planes[k]
  const n0 = eqRotation(parent, 0)!.north, u = norm(cross([0, 1, 0], n0)), v0 = cross(n0, u), c = Math.cos(inc * RAD), s = Math.sin(inc * RAD)
  const v: V3 = [v0[0] * c + n0[0] * s, v0[1] * c + n0[1] * s, v0[2] * c + n0[2] * s]
  return planes[k] = { u, v, n: cross(u, v) }
}
/** Position relative to the parent body (km). */
export function relPos(id: string, t: number): V3 {
  if (P[id]) { const v = HelioVector(P[id][0], MakeTime(wrap(t, P[id][1]))); return eqToWorld(v.x * AU, v.y * AU, v.z * AU) }
  if (id === 'moon') { const v = GeoMoon(MakeTime(wrap(t, 27.321661))); return eqToWorld(v.x * AU, v.y * AU, v.z * AU) }
  if (GAL[id]) { const v = (JupiterMoons(MakeTime(wrap(t, GAL[id]))) as any)[id]; return eqToWorld(v.x * AU, v.y * AU, v.z * AU) }
  if (MOONS[id]) { const [p, a, T, i, f] = MOONS[id], { u, v } = plane(p, i), m = ((t / T) % 1) * 2 * Math.PI + f * RAD, c = Math.cos(m) * a, s = Math.sin(m) * a
    return [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s] }
  if (KEP[id]) {
    const [a, e, i, O, w, M0, ep] = KEP[id], M = (M0 + 360 * ((t - ep) / period(id) % 1)) * RAD; let E = M
    for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), cw = Math.cos(w * RAD), sw = Math.sin(w * RAD), cO = Math.cos(O * RAD), sO = Math.sin(O * RAD), ci = Math.cos(i * RAD), si = Math.sin(i * RAD)
    const X = x * (cw * cO - sw * sO * ci) - y * (sw * cO + cw * sO * ci), Y = x * (cw * sO + sw * cO * ci) + y * (cw * cO * ci - sw * sO), Z = x * sw * si + y * cw * si
    return [X * AU, Z * AU, -Y * AU]
  }
  if (EXO[id]) { const [a, T, f] = EXO[id], m = ((t / T) % 1) * 2 * Math.PI + f * RAD; return [Math.cos(m) * a, 0, -Math.sin(m) * a] }
  return [0, 0, 0]
}
export const parentOf = (id: string): string => id === 'moon' ? 'earth' : GAL[id] ? 'jupiter' : MOONS[id]?.[0] ?? (EXO[id] ? 'proxima' : '')
export function bodyPos(id: string, t: number): V3 {
  if (id === 'proxima') return PROXIMA_POS
  const p = parentOf(id); return p ? add(bodyPos(p, t), relPos(id, t)) : relPos(id, t)
}
/** Orientation: prime = direction of longitude 0, north = spin axis. Moons and close-in exoplanets are tidally locked. */
export function rotation(id: string, t: number): { north: V3; prime: V3 } {
  const r = eqRotation(id, t); if (r) return r
  if (parentOf(id)) {
    const to = norm(relPos(id, t).map(v => -v) as V3), p = parentOf(id)
    let n: V3 = MOONS[id] ? plane(p, MOONS[id][3]).n : EXO[id] ? [0, 1, 0] : eqRotation(p, t)!.north
    const k = dot(n, to); n = norm([n[0] - to[0] * k, n[1] - to[1] * k, n[2] - to[2] * k]); return { north: n, prime: to }
  }
  const h = ({ haumea: 3.915, makemake: 22.83, eris: 378.9 } as Record<string, number>)[id] ?? 600, a = (t * 24 / h % 1) * 2 * Math.PI
  return { north: [0, 1, 0], prime: [Math.cos(a), 0, -Math.sin(a)] }
}
