import { seen } from './borders'
import { altAz, standing, toSky } from './horizon'
import type { SkyEvent } from './events'
import { V3, clamp, dot, len } from './units'
/** The International Space Station from a point of the ground. Its orbit comes from fresh tracking data (src/station.ts); here it is carried forward in time. */
const D = Math.PI / 180, T0 = 946728000000, TAU = 2 * Math.PI
/** Mean elements as CelesTrak gives them (OMM). */
export interface Elements { EPOCH: string; MEAN_MOTION: number; ECCENTRICITY: number; INCLINATION: number; RA_OF_ASC_NODE: number; ARG_OF_PERICENTER: number; MEAN_ANOMALY: number; BSTAR: number }
export const epochOf = (e: Elements) => (Date.parse(e.EPOCH.replace(/(\.\d{3})\d*/, '$1') + 'Z') - T0) / 864e5
/** Only what looks like the orbit of the station is taken: anything else would give false passes. */
export const valid = (e: Partial<Elements> | null | undefined): e is Elements => !!e && typeof e.EPOCH === 'string' && isFinite(epochOf(e as Elements)) && [e.MEAN_MOTION, e.ECCENTRICITY, e.INCLINATION, e.RA_OF_ASC_NODE, e.ARG_OF_PERICENTER, e.MEAN_ANOMALY, e.BSTAR].every(x => typeof x === 'number' && isFinite(x)) && e.MEAN_MOTION! > 15 && e.MEAN_MOTION! < 16.3 && e.ECCENTRICITY! >= 0 && e.ECCENTRICITY! < .02 && Math.abs(e.INCLINATION! - 51.6) < 1
/** SGP4, the standard model these elements are made for, in its form for low orbits (Vallado et al. 2006, constants WGS 72). Gives kilometres from Earth's centre, true equator and mean equinox of date. */
export function orbit(el: Elements): (day: number) => V3 {
  const re = 6378.135, ke = 60 / Math.sqrt(re ** 3 / 398600.8), j2 = .001082616, j4 = -.00000165597, j3 = -.00000253881 / j2, T = epochOf(el), e = el.ECCENTRICITY, i = el.INCLINATION * D, w0 = el.ARG_OF_PERICENTER * D, m0 = el.MEAN_ANOMALY * D, o0 = el.RA_OF_ASC_NODE * D, B = el.BSTAR
  const c = Math.cos(i), s = Math.sin(i), c2 = c * c, c4 = c2 * c2, k41 = 3 * c2 - 1, k42 = 1 - 5 * c2, x1 = 1 - c2, x7 = 7 * c2 - 1, b2 = 1 - e * e, b = Math.sqrt(b2), n0 = el.MEAN_MOTION * TAU / 1440
  const a1 = (ke / n0) ** (2 / 3), d1 = .75 * j2 * k41 / (b * b2), q = d1 / a1 ** 2, ad = a1 * (1 - q * q - q * (1 / 3 + 134 * q * q / 81)), n = n0 / (1 + d1 / ad ** 2), a = (ke / n) ** (2 / 3), p2 = 1 / (a * b2) ** 2
  const s4 = 78 / re + 1, ts = 1 / (a - s4), eta = a * e * ts, et2 = eta * eta, ee = e * eta, psi = Math.abs(1 - et2), co = (42 / re) ** 4 * ts ** 4, co1 = co / psi ** 3.5, small = e < 1e-4
  const C1 = B * co1 * n * (a * (1 + 1.5 * et2 + ee * (4 + et2)) + .375 * j2 * ts / psi * k41 * (8 + 3 * et2 * (8 + et2))), C3 = small ? 0 : -2 * co * ts * j3 * n * s / e, C4 = 2 * n * co1 * a * b2 * (eta * (2 + .5 * et2) + e * (.5 + 2 * et2) - j2 * ts / (a * psi) * (-3 * k41 * (1 - 2 * ee + et2 * (1.5 - .5 * ee)) + .75 * x1 * (2 * et2 - ee * (1 + et2)) * Math.cos(2 * w0))), C5 = 2 * co1 * a * b2 * (1 + 2.75 * (et2 + ee) + ee * et2)
  const t1 = 1.5 * j2 * p2 * n, t2 = .5 * t1 * j2 * p2, t3 = -.46875 * j4 * p2 * p2 * n, md = n + .5 * t1 * b * k41 + .0625 * t2 * b * (13 - 78 * c2 + 137 * c4), wd = -.5 * t1 * k42 + .0625 * t2 * (7 - 114 * c2 + 395 * c4) + t3 * (3 - 36 * c2 + 49 * c4), h1 = -t1 * c, od = h1 + (.5 * t2 * (4 - 19 * c2) + 2 * t3 * (3 - 7 * c2)) * c
  const wc = B * C3 * Math.cos(w0), mc = small ? 0 : -2 / 3 * co * B / ee, oc = 3.5 * b2 * h1 * C1, lc = -.25 * j3 * s * (3 + 5 * c) / (1 + c), ac = -.5 * j3 * s, dm = (1 + eta * Math.cos(m0)) ** 3, sm = Math.sin(m0), q1 = C1 * C1
  const d2 = 4 * a * ts * q1, z = d2 * ts * C1 / 3, d3 = (17 * a + s4) * z, d4 = .5 * z * a * ts * (221 * a + 31 * s4) * C1, l2 = 1.5 * C1, l3 = d2 + 2 * q1, l4 = .25 * (3 * d3 + C1 * (12 * d2 + 10 * q1)), l5 = .2 * (3 * d4 + 12 * C1 * d3 + 6 * d2 * d2 + 15 * q1 * (2 * d2 + q1))
  return day => {
    const t = (day - T) * 1440, mf = m0 + md * t, y = wc * t + mc * ((1 + eta * Math.cos(mf)) ** 3 - dm), m1 = mf + y, w = w0 + wd * t - y, o = o0 + od * t + oc * t * t
    const A = a * (1 - C1 * t - d2 * t ** 2 - d3 * t ** 3 - d4 * t ** 4) ** 2, E = Math.max(1e-6, e - B * C4 * t - B * C5 * (Math.sin(m1) - sm)), M = m1 + n * (l2 * t * t + l3 * t ** 3 + t ** 4 * (l4 + t * l5))
    const ax = E * Math.cos(w), f = 1 / (A * (1 - E * E)), ay = E * Math.sin(w) + f * ac, u = (M + w + f * lc * ax) % TAU; let x = u; for (let k = 0; k < 10; k++) { const g = (u - ay * Math.cos(x) + ax * Math.sin(x) - x) / (1 - Math.cos(x) * ax - Math.sin(x) * ay); x += clamp(g, -.95, .95); if (Math.abs(g) < 1e-12) break }
    const cx = Math.cos(x), sx = Math.sin(x), es = ax * sx - ay * cx, el2 = ax * ax + ay * ay, pl = A * (1 - el2), rl = A * (1 - ax * cx - ay * sx), bl = Math.sqrt(1 - el2), g = es / (1 + bl), su = A / rl * (sx - ay - ax * g), cu = A / rl * (cx - ax + ay * g), S2 = 2 * su * cu, K2 = 1 - 2 * su * su, g1 = .5 * j2 / pl, g2 = g1 / pl
    const r = (rl * (1 - 1.5 * g2 * bl * k41) + .5 * g1 * x1 * K2) * re, U = Math.atan2(su, cu) - .25 * g2 * x7 * S2, O = o + 1.5 * g2 * c * S2, I = i + 1.5 * g2 * c * s * K2, cU = Math.cos(U), sU = Math.sin(U), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I)
    return [r * (cO * cU - sO * cI * sU), r * (sO * cU + cO * cI * sU), r * Math.sin(I) * sU]
  }
}
/** The station from a place: degrees, kilometres away, share of sunlight on it, magnitude (the smaller the brighter). */
export interface Spot { az: number; alt: number; km: number; lit: number; mag: number; dir: V3 }
export interface Pass extends SkyEvent { kind: 'pass'; from: number; to: number; /** brightest magnitude, estimated */ mag: number; /** where it appears and where it vanishes */ start: [number, number]; end: [number, number]; /** what hides it at the end */ ends: 'shadow' | 'low' | 'dawn'; starts: 'shadow' | 'low' | 'dusk'; /** from horizon to horizon: day, azimuth, height, whether it can be seen */ path: [number, number, number, boolean][] }
/** Heights in degrees: the station is looked for above the first one, with the Sun below the second. */
export const LOW = 10, DUSK = -5
const RE = 6371, RSUN = 695700, AU = 149597870.7
/** An observer on the real shape of the Earth. at(day): the station; up(day): its height only, quick. */
export function observer(lat: number, lon: number, orb: (day: number) => V3) {
  const cl = Math.cos(lat * D), sl = Math.sin(lat * D), N = 6378.137 / Math.sqrt(1 - .00669437999 * sl * sl), px = N * cl, pz = N * (1 - .00669437999) * sl
  /** East, north and up from here: turning the sky by sidereal time and longitude puts this place on the x axis. */
  const enu = (day: number): V3 => { const r = orb(day), h = (280.46061837 + 360.98564736629 * day + lon) * D, c = Math.cos(h), s = Math.sin(h), x = r[0] * c + r[1] * s - px, y = r[1] * c - r[0] * s, z = r[2] - pz; return [y, z * cl - x * sl, x * cl + z * sl] }
  return { up: (day: number) => { const v = enu(day); return Math.asin(v[2] / len(v)) / D },
    at: (day: number): Spot => { const v = enu(day), km = len(v), P = standing(lat, lon, day), S = seen('sun', day), sun: V3 = [dot(S, P.E), dot(S, P.N), dot(S, P.Z)], g: V3 = [v[0], v[1], v[2] + RE], along = -dot(g, sun), off = Math.sqrt(Math.max(0, dot(g, g) - along * along)), dark = RE - along * (RSUN - RE) / AU, dim = RE + along * (RSUN + RE) / AU
      const lit = along <= 0 ? 1 : clamp((off - dark) / (dim - dark), 0, 1), ph = Math.acos(clamp(-dot(v, sun) / km, -1, 1)) /* angle Sun, station, observer */, el = Math.asin(v[2] / km) / D, mag = -1.8 + 5 * Math.log10(km / 1000) - 2.5 * Math.log10(Math.max(1e-3, Math.sin(ph) + (Math.PI - ph) * Math.cos(ph))) + .2 / Math.max(.1, Math.sin(Math.max(1, el) * D))
      return { az: (Math.atan2(v[0], v[1]) / D + 360) % 360, alt: el, km, lit, mag, dir: toSky([v[0] / km, v[1] / km, v[2] / km], P) } },
    sun: (day: number) => altAz(seen('sun', day), standing(lat, lon, day))[1] }
}
/** Passes that can be seen with the naked eye: station in sunlight, sky dark, high enough. */
export function passes(lat: number, lon: number, el: Elements, from: number, days = 10): Pass[] {
  const o = observer(lat, lon, orbit(el)), out: Pass[] = [], step = 30 / 86400, fine = 5 / 86400; let a = o.up(from), b = o.up(from + step)
  for (let d = from + step; d < from + days; d += step) {
    const c = o.up(d + step); if (b > a && b >= c && b > LOW - 3) { // the top of a pass; from there back and on to the horizon
      let lo = d - step, hi = d + step; for (let k = 0; k < 20; k++) { const x = lo + (hi - lo) / 3, y = hi - (hi - lo) / 3; if (o.up(x) > o.up(y)) hi = y; else lo = x } const top = (lo + hi) / 2
      const sun = o.sun(top); if (o.up(top) > LOW && sun < DUSK + 3) {
        const see = (t: number) => { const s = o.at(t), dark = o.sun(t) < DUSK; return { t, s, dark, ok: s.alt > LOW && s.lit > .5 && dark } }, l = [see(top)]; for (let t = top - fine; l[0].s.alt > 0 && t > top - .02; t -= fine) l.unshift(see(t)); for (let t = top + fine; l.at(-1)!.s.alt > 0 && t < top + .02; t += fine) l.push(see(t))
        const i = l.findIndex(x => x.ok); let j = i; while (j >= 0 && l[j + 1]?.ok) j++
        if (i >= 0 && (j - i) * fine * 86400 >= 40 && l[i].t >= from - fine && Math.min(...l.slice(i, j + 1).map(x => x.s.mag)) < 1.5) { // the highest and the brightest points among those in sight
          let h = i, m = i; for (let k = i; k <= j; k++) { if (l[k].s.alt > l[h].s.alt) h = k; if (l[k].s.mag < l[m].s.mag) m = k } const p = l[i - 1], q = l[j + 1], H = l[h]
          out.push({ id: 'iss' + Math.round(H.t * 1440), kind: 'pass', day: H.t, dir: H.s.dir, az: H.s.az, alt: H.s.alt, fov: 80, from: l[i].t, to: l[j].t, mag: l[m].s.mag, start: [l[i].s.az, l[i].s.alt], end: [l[j].s.az, l[j].s.alt], starts: !p || p.s.alt <= LOW ? 'low' : !p.dark ? 'dusk' : 'shadow', ends: !q || q.s.alt <= LOW ? 'low' : !q.dark ? 'dawn' : 'shadow', path: l.filter((x, k) => x.s.alt > -.3 && (k % 3 === 0 || k === i || k === j || k === l.length - 1)).map(x => [x.t, x.s.az, x.s.alt, x.ok]) }) } } }
    a = b; b = c }
  return out
}
