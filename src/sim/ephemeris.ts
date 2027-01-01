import { Body, HelioVector, GeoMoon, JupiterMoons, RotateVector, RotationAxis, Rotation_EQD_EQJ, SiderealTime, Vector, MakeTime } from 'astronomy-engine'
import { FLYBY, past } from './apophis'
import { AU, PC, V3, add, cross, eqToWorld, lerp, norm, dot } from './units'

const RAD = Math.PI / 180, SPAN = 365250 // the analytic theories are trusted for +-1000 years around J2000
const P: Record<string, [Body, number]> = { mercury: [Body.Mercury, 87.9691], venus: [Body.Venus, 224.701], earth: [Body.Earth, 365.256], mars: [Body.Mars, 686.98],
  jupiter: [Body.Jupiter, 4332.59], saturn: [Body.Saturn, 10759.22], uranus: [Body.Uranus, 30688.5], neptune: [Body.Neptune, 60182], pluto: [Body.Pluto, 90560] }
const GAL: Record<string, number> = { io: 1.769138, europa: 3.551181, ganymede: 7.154553, callisto: 16.689018 }
/** Circular mean orbits in the parent's equatorial plane: [parent, a km, period d, inclination deg, phase deg] */
const MOONS: Record<string, [string, number, number, number, number]> = {
  enceladus: ['saturn', 238042, 1.370218, 0, 200], rhea: ['saturn', 527108, 4.518212, .35, 40], titan: ['saturn', 1221870, 15.945, .35, 130], iapetus: ['saturn', 3560820, 79.3215, 15.5, 290],
  triton: ['neptune', 354759, 5.876854, 156.9, 60], charon: ['pluto', 19591, 6.387230, 0, 0], selam: ['dinkinesh', 3.1, 2.1946, 0, 0] }
/** Heliocentric elements: a AU, e, i, node, peri, M0, epoch (days from J2000) */
const KEP: Record<string, number[]> = { ceres: [2.766, .0775, 10.588, 80.268, 73.738, 291.38, 8055.5], eris: [67.86, .43607, 44.04, 35.95, 151.64, 205.99, 7455.5],
  haumea: [43.18, .195, 28.21, 122.17, 239.04, 218.2, 7655.5], makemake: [45.43, .1613, 28.98, 79.62, 294.83, 165.5, 7655.5],
  vesta: [2.361366, .0902037, 7.143926, 103.701293, 151.468648, 81.190156, 9655.5], eros: [1.4582437, .222878, 10.828544, 304.267971, 178.918132, 62.511455, 9655.5], bennu: [1.126391, .2037451, 6.034944, 2.060866, 66.223061, 101.703952, 4017.5],
  '67p': [3.4622495, .6409081, 7.0402949, 50.1355738, 12.7982497, 8.8599274, 5760.5], arrokoth: [44.0525784, .0355572, 2.4506139, 159.0377268, 188.8507463, 310.9839309, 9655.5], ryugu: [1.1895856, .1903153, 5.8842188, 251.5880150, 211.4537247, 161.6887853, 6939.5], halley: [17.928635, .967936, 162.19053, 59.098947, 112.241431, 0, -5075.03],
  dinkinesh: [2.19162398, .1121272082, 2.093522118, 21.3824871, 66.78496497, 101.0224565, 8705.208333], donaldjohanson: [2.38321108, .1869534721, 4.425554046, 262.7769905, 212.7956012, 36.98518408, 9241.25], apophis: [.9221876884, .1914815685, 3.345895086, 203.8408517, 126.7211933, 238.039586, 10682.5] }
/** The orbit of Apophis once the Earth has bent it. */
const APO2 = [1.10354339, .1894381249, 2.223372334, 203.5879884, 71.39710582, 318.6534073, 10707.5], els = (id: string, t: number) => id === 'apophis' && t > FLYBY ? APO2 : KEP[id]
/** Closest approaches of Halley to the Sun (days from J2000), from 1066 to 2134: the planets shift each return by months, so a fixed period would miss them. */
const HALLEY = [[1066, 3, 20], [1145, 4, 18], [1222, 9, 28], [1301, 10, 25], [1378, 11, 10], [1456, 6, 9], [1531, 8, 26], [1607, 10, 27], [1682, 9, 15], [1759, 3, 13], [1835, 11, 16], [1910, 4, 20], [1986, 2, 9], [2061, 7, 28], [2134, 3, 27]].map(([y, m, d]) => Date.UTC(y, m - 1, d, 12) / 864e5 - 10957.5)
/** Mean anomaly of a body on a Kepler orbit, in radians between -pi and pi. */
function meanAt(id: string, t: number) {
  const [a, , , , , M0, ep] = els(id, t); let f = M0 / 360 + (t - ep) / (365.256 * a ** 1.5) % 1; const H = HALLEY, n = H.length - 1
  if (id === 'halley') { if (t < H[0]) f = (t - H[0]) / period(id) % 1; else if (t >= H[n]) f = (t - H[n]) / period(id) % 1; else { let i = 0; while (t >= H[i + 1]) i++; f = (t - H[i]) / (H[i + 1] - H[i]) } }
  return (f - Math.round(f)) * 2 * Math.PI
}
function eccentric(e: number, M: number) { let E = e > .6 ? Math.sign(M) * Math.PI : M; for (let k = 0; k < 30; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-13) break } return E }
/** Times at which to sample an orbit starting from t, so that the line stays smooth where the body runs fast; undefined for the others. */
export function orbitTimes(id: string, t: number, n: number) {
  if (!KEP[id]) return; const [a, e] = els(id, t), M = meanAt(id, t), E = eccentric(e, M), P = 365.256 * a ** 1.5; return Array.from({ length: n }, (_, i) => { const x = E + 2 * Math.PI * i / n; return t + (x - e * Math.sin(x) - M) / (2 * Math.PI) * P })
}
export const PROXIMA_POS: V3 = [0, 0, 0] // set from the catalogue value below
{ const ra = 217.42895 * RAD, de = -62.67949 * RAD, d = 1.30197 * PC
  const w = eqToWorld(Math.cos(ra) * Math.cos(de) * d, Math.sin(ra) * Math.cos(de) * d, Math.sin(de) * d); PROXIMA_POS[0] = w[0]; PROXIMA_POS[1] = w[1]; PROXIMA_POS[2] = w[2] }
const EXO: Record<string, [number, number, number]> = { proximab: [.04856 * AU, 11.1868, 20], proximad: [.02885 * AU, 5.122, 190] }

export const period = (id: string): number => P[id]?.[1] ?? GAL[id] ?? (id === 'moon' ? 27.321661 : MOONS[id]?.[2] ?? EXO[id]?.[1] ?? (KEP[id] ? 365.256 * KEP[id][0] ** 1.5 : 0))
const wrap = (t: number, p: number) => Math.abs(t) <= SPAN ? t : t - Math.round(t / p) * p

/** IAU (WGCCRE 2015) pole and prime meridian for bodies astronomy-engine does not orient: [ra, dec, W0, degrees per day, change of pace: sunlight makes Bennu turn faster and faster]. 67P: its pace changed near the Sun, so longitude 0 is set to put Rosetta's landing on the small lobe, where it happened. Ceres: Kait crater on longitude 0, as in the Dawn maps. */
const IAU: Record<string, number[]> = { ceres: [291.418, 66.764, 170.65, 952.1532714], vesta: [309.031, 42.235, 285.39, 1617.3329428], eros: [11.35, 17.22, 326.07, 1639.38864745], bennu: [85.4522, -60.3678, 140.688, 2011.14645095, 1.815e-6], ryugu: [96.43112, -66.38741, 274.16225, 1131.98280286], '67p': [69.54, 64.11, 170.4, 716.715], arrokoth: [317.5, -24.9, 0, 542.714], dinkinesh: [90, -66.56, 0, 2310.96] }
export function eqRotation(id: string, t: number) {
  const I = IAU[id], b = id === 'sun' ? Body.Sun : id === 'moon' ? Body.Moon : P[id]?.[0]; if (!b && !I) return null
  const d = Math.abs(t) > SPAN ? t % SPAN : t; if (id === 'earth') { const T = MakeTime(d), M = Rotation_EQD_EQJ(T), g = SiderealTime(T) * 15 * RAD, f = (x: number, y: number, z: number) => { const v = RotateVector(M, new Vector(x, y, z, T)); return eqToWorld(v.x, v.y, v.z) }; return { north: f(0, 0, 1), prime: f(Math.cos(g), Math.sin(g), 0) } } // the library's own axis for Earth has a pole angle that flips around 2000
  const ax = I ? null : RotationAxis(b!, MakeTime(d)), a = (I ? I[0] : ax!.ra * 15) * RAD, dc = I ? I[1] * RAD : 0, w = (I ? (I[2] + I[3] * d + (I[4] && Math.abs(d) < 36525 ? I[4] * d * d : 0)) % 360 : ax!.spin) * RAD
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
    const [a, e, i, O, w] = els(id, t), E = eccentric(e, meanAt(id, t))
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), cw = Math.cos(w * RAD), sw = Math.sin(w * RAD), cO = Math.cos(O * RAD), sO = Math.sin(O * RAD), ci = Math.cos(i * RAD), si = Math.sin(i * RAD)
    const X = x * (cw * cO - sw * sO * ci) - y * (sw * cO + cw * sO * ci), Y = x * (cw * sO + sw * cO * ci) + y * (cw * cO * ci - sw * sO), Z = x * sw * si + y * cw * si
    const q: V3 = [X * AU, Z * AU, -Y * AU], n = id === 'apophis' ? past(t) : null; return n ? lerp(q, add(relPos('earth', t), n.p), n.k) : q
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
  const h = ({ haumea: 3.915, makemake: 22.83, eris: 378.9, halley: 52.8, donaldjohanson: 252, apophis: 27.4 } as Record<string, number>)[id] ?? 600, a = (t * 24 / h % 1) * 2 * Math.PI
  return { north: [0, 1, 0], prime: [Math.cos(a), 0, -Math.sin(a)] }
}
