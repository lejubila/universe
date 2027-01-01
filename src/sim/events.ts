import { Body, MakeTime, NextLocalSolarEclipse, NextLunarEclipse, NextMoonQuarter, Observer, SearchLocalSolarEclipse, SearchLunarEclipse, SearchMaxElongation, SearchMoonQuarter, SearchRelativeLongitude, SearchSunLongitude } from 'astronomy-engine'
import { bodyPos } from './ephemeris'
import { FLYBY, shine } from './apophis'
import { seen } from './borders'
import { altAz, moonFrom, standing } from './horizon'
import { raDec } from './sky'
import { V3, clamp, dot, len, mul, norm, sub } from './units'
/** What the sky has in store for one place. Moments in days since 2000, angles in degrees. */
export type Kind = 'solar' | 'lunar' | 'meet' | 'shower' | 'opposition' | 'elongation' | 'season' | 'pass' | 'flyby'
export interface SkyEvent {
  id: string; kind: Kind; /** when to look: the best moment from this place, not always that of the event itself */ day: number; dir: V3; az: number; alt: number; /** width of the view that suits it */ fov: number
  a?: string; b?: string; /** distance between two bodies */ sep?: number; type?: 'partial' | 'annular' | 'total'; /** share of the disc covered at that moment */ cover?: number; from?: number; to?: number; /** meteors an hour, under a perfect sky with the radiant overhead */ rate?: number; moonlit?: boolean; evening?: boolean; n?: number }
export interface Shower { id: string; lon: number; ra: number; de: number; rate: number }
/** Peaks by longitude of the Sun (J2000), radiants and usual rates: working list of the International Meteor Organization. */
export const SHOWERS: Shower[] = [{ id: 'QUA', lon: 283.15, ra: 230, de: 49, rate: 80 }, { id: 'LYR', lon: 32.32, ra: 271, de: 34, rate: 18 }, { id: 'ETA', lon: 45.5, ra: 338, de: -1, rate: 50 }, { id: 'SDA', lon: 127, ra: 340, de: -16, rate: 25 }, { id: 'PER', lon: 140, ra: 48, de: 58, rate: 100 }, { id: 'ORI', lon: 208, ra: 95, de: 16, rate: 20 }, { id: 'LEO', lon: 235.27, ra: 152, de: 22, rate: 10 }, { id: 'GEM', lon: 262.2, ra: 112, de: 33, rate: 150 }, { id: 'URS', lon: 270.7, ra: 217, de: 76, rate: 10 }]
const D = Math.PI / 180, T0 = 946728000000, date = (d: number) => new Date(T0 + d * 864e5), WANDER = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'], BODY: Record<string, Body> = { mercury: Body.Mercury, venus: Body.Venus, mars: Body.Mars, jupiter: Body.Jupiter, saturn: Body.Saturn }
/** Bright stars the planets pass close to: J2000 right ascension and declination. */
export const MARKS: Record<string, [number, number]> = { Aldebaran: [68.98, 16.509], Pollux: [116.329, 28.026], Regulus: [152.093, 11.967], Spica: [201.298, -11.161], Antares: [247.352, -26.432], Pleiades: [56.75, 24.12] }
const apart = (a: V3, b: V3) => Math.acos(clamp(dot(a, b), -1, 1)) / D, star = (id: string) => raDec(MARKS[id][0] * D, MARKS[id][1] * D)
const RSUN = 695700, RMOON = 1737.4, RE = 6371
/** Sun and Moon from a point of the ground: half widths in degrees, how far apart, share of the Sun covered. */
export function sunCover(day: number, lat: number, lon: number) {
  const p = standing(lat, lon, day), e = bodyPos('earth', day), up = mul(p.Z, RE), s = sub(mul(e, -1), up), m = sub(sub(bodyPos('moon', day), e), up), R = Math.asin(RSUN / len(s)) / D, r = Math.asin(RMOON / len(m)) / D, d = apart(norm(s), norm(m))
  let cover = 0; if (d < R + r) { if (d <= Math.abs(R - r)) cover = r >= R ? 1 : (r / R) ** 2; else { const a = Math.acos(clamp((d * d + R * R - r * r) / (2 * d * R), -1, 1)), b = Math.acos(clamp((d * d + r * r - R * R) / (2 * d * r), -1, 1)); cover = (R * R * (a - Math.sin(2 * a) / 2) + r * r * (b - Math.sin(2 * b) / 2)) / (Math.PI * R * R) } }
  return { sun: norm(s), moon: norm(m), R, r, d, cover } }
/** Where Earth's shadow falls at the distance of the Moon, seen from Earth's centre: half width of the dark part in half widths of the Moon, enlarged by 2% for the air. */
export function shadow(day: number) { const e = bodyPos('earth', day), m = sub(bodyPos('moon', day), e), dm = len(m), ds = len(e), u = 1.02 * (Math.asin(RE / dm) + Math.asin(RE / ds) - Math.asin(RSUN / ds)), r = Math.asin(RMOON / dm); return { dir: norm(e), moon: norm(m), half: u / r, off: apart(norm(e), norm(m)) * D / r } }

/** Apophis from a point of the ground, in the days it passes: direction, distance (km) and magnitude. */
export function apophis(day: number, lat: number, lon: number) { const e = bodyPos('earth', day), s = bodyPos('apophis', day), v = sub(sub(s, e), mul(standing(lat, lon, day).Z, RE)), km = len(v), dir = norm(v), sun = len(s); return { dir, km, mag: shine(km, sun, Math.acos(clamp(dot(dir, norm(s)), -1, 1))) } }
/** When Apophis can be seen from a place without a telescope, in the dark and at least 10° high, and when it is brightest; null where it cannot. */
export function flyby(lat: number, lon: number) { let day = NaN, a = NaN, b = NaN, m = 9; for (let i = -96; i <= 96; i++) { const d = FLYBY + i / 288, P = standing(lat, lon, d), x = apophis(d, lat, lon); if (x.mag > 6 || Math.asin(dot(x.dir, P.Z)) / D < 10 || Math.asin(dot(seen('sun', d), P.Z)) / D > -7) continue; if (isNaN(a)) a = d; b = d; if (x.mag < m) { m = x.mag; day = d } } return isNaN(day) || m >= 5 ? null : { day, from: a, to: b, mag: m, alt: Math.asin(dot(apophis(day, lat, lon).dir, standing(lat, lon, day).Z)) / D } }
/** The best moment to look at something, within half a day of its time: in the dark, well above the horizon, not too far from the event. */
function best(at: (d: number) => V3, t: number, lat: number, lon: number, dark: number, low: number, pull = 40) {
  let top = -1e9, day = NaN; for (let i = -72; i <= 72; i++) { const d = t + i / 144, p = standing(lat, lon, d), sun = Math.asin(dot(seen('sun', d), p.Z)) / D; if (sun > dark) continue; const alt = Math.asin(dot(at(d), p.Z)) / D; if (alt < low) continue; const v = Math.min(alt, 45) - Math.abs(d - t) * pull + Math.min(0, -12 - sun) * 1.5; if (v > top) { top = v; day = d } } return day }
/** Events of a year from a day on, and eclipses of the next three, for a place; in order of time. Only what can really be seen from there. */
export function skyEvents(lat: number, lon: number, from: number, days = 366): SkyEvent[] {
  const out: SkyEvent[] = [], to = from + days, far = from + 3 * 365.25, o = new Observer(lat, lon, 0), t0 = MakeTime(date(from)), add = (e: Omit<SkyEvent, 'az' | 'alt' | 'dir'>, at: (d: number) => V3) => { const dir = at(e.day), [az, alt] = altAz(dir, standing(lat, lon, e.day)); out.push({ ...e, dir, az, alt }) }, moon = (d: number) => moonFrom(d, standing(lat, lon, d)).dir
  // eclipses of the Sun: the library follows them from this very point; at sunrise or sunset the most that can be seen
  try { for (let k = 0, s = SearchLocalSolarEclipse(t0, o); k < 12 && s.peak.time.ut < far; k++, s = NextLocalSolarEclipse(s.peak.time, o)) {
    const a = s.partial_begin.time.ut, b = s.partial_end.time.ut; let day = NaN, c = 0; for (let i = 0; i <= 120; i++) { const d = i === 120 ? s.peak.time.ut : a + (b - a) * i / 119, x = sunCover(d, lat, lon); if (Math.asin(dot(x.sun, standing(lat, lon, d).Z)) / D > .3 && x.cover > c) { c = x.cover; day = d } } if (c > .01) { const atPeak = Math.abs(day - s.peak.time.ut) < .003; add({ id: 'solar' + Math.round(day), kind: 'solar', day, fov: 8, type: atPeak ? s.kind as SkyEvent['type'] : 'partial', cover: c, from: a, to: b }, d => sunCover(d, lat, lon).sun) } } } catch { /* none in reach */ }
  for (let k = 0, m = SearchLunarEclipse(t0); k < 12 && m.peak.ut < far; k++, m = NextLunarEclipse(m.peak)) { // those in the outer shadow only are too faint to notice
    if (!m.sd_partial) continue; const h = m.sd_partial / 1440; let day = NaN, near = 1; for (let i = -60; i <= 60; i++) { const d = m.peak.ut + h * i / 60; if (Math.asin(dot(moon(d), standing(lat, lon, d).Z)) / D > 2 && Math.abs(i / 60) < near) { near = Math.abs(i / 60); day = d } } if (!isNaN(day)) add({ id: 'lunar' + Math.round(day), kind: 'lunar', day, fov: 8, type: m.sd_total ? 'total' : 'partial', cover: m.obscuration, from: m.peak.ut - h, to: m.peak.ut + h, n: m.sd_total * 2 }, moon) }
  // the Moon and the planets close together, and the planets with each other or with bright stars
  const meet = (a: string, b: string, A: (d: number) => V3, B: (d: number) => V3, step: number, max: number) => { const f = (d: number) => apart(A(d), B(d)); let p = f(from - step), c = f(from); for (let d = from; d < to; d += step) { const n = f(d + step); if (c <= p && c < n && c < max + step * 13) { let lo = d - step, hi = d + step; for (let i = 0; i < 24; i++) { const x = lo + (hi - lo) / 3, y = hi - (hi - lo) / 3; if (f(x) < f(y)) hi = y; else lo = x } const t = (lo + hi) / 2; if (f(t) < max) { const day = best(d => { const u = A(d), v = B(d), P = standing(lat, lon, d).Z; return dot(u, P) < dot(v, P) ? u : v }, t, lat, lon, -5, 6, a === 'moon' ? 40 : 10), sep = day >= from ? f(day) : 99; if (sep < max * 1.3) add({ id: a + b + Math.round(day), kind: 'meet', day, a, b, sep, fov: clamp(sep * 7, 14, 40) }, d => norm([0, 1, 2].map(i => A(d)[i] + B(d)[i]) as V3)) } } p = c; c = n } }
  const topo = (d: number) => moon(d); for (const [i, a] of WANDER.entries()) { const A = (d: number) => seen(a, d); meet('moon', a, topo, A, .25, a === 'mercury' ? 5 : 4); for (const b of WANDER.slice(i + 1)) meet(a, b, A, d => seen(b, d), 1, 2.5); for (const b of Object.keys(MARKS)) { const v = star(b); meet(a, b, A, () => v, 1, b === 'Pleiades' ? 2.5 : 1.6) } }
  for (const s of SHOWERS) for (let y = date(from).getUTCFullYear(); y <= date(to).getUTCFullYear(); y++) {
    const t = SearchSunLongitude((s.lon + .01397 * (y - 2000)) % 360, new Date(Date.UTC(y, 0, 1)), 368)?.ut; if (t === undefined || date(t).getUTCFullYear() !== y || t < from - .5 || t > to) continue; const v = raDec(s.ra * D, s.de * D), day = best(() => v, t, lat, lon, -12, 12, 25); if (isNaN(day) || day < from) continue
    const m = moonFrom(day, standing(lat, lon, day)); add({ id: s.id + y, kind: 'shower', day, a: s.id, fov: 75, rate: s.rate * Math.sin(altAz(v, standing(lat, lon, day))[1] * D), moonlit: m.lit > .45 && dot(m.dir, standing(lat, lon, day).Z) > .05 }, () => v) }
  for (const a of ['mars', 'jupiter', 'saturn']) { const t = SearchRelativeLongitude(BODY[a], 0, t0).ut; if (t < to) { const day = best(d => seen(a, d), t, lat, lon, -10, 8, 5); if (day >= from) add({ id: a + 'opp', kind: 'opposition', day, a, fov: 50 }, d => seen(a, d)) } }
  for (const a of ['mercury', 'venus']) for (let k = 0, x = SearchMaxElongation(BODY[a], t0); k < 9 && x.time.ut < to; k++, x = SearchMaxElongation(BODY[a], x.time.AddDays(5))) { const day = best(d => seen(a, d), x.time.ut, lat, lon, -6, 7, 5); if (day >= from) add({ id: a + Math.round(day), kind: 'elongation', day, a, sep: x.elongation, evening: x.visibility === 'evening', fov: 50 }, d => seen(a, d)) }
  if (from < FLYBY && far > FLYBY) { const f = flyby(lat, lon); if (f) add({ id: 'apophis', kind: 'flyby', day: f.day, a: 'apophis', from: f.from, to: f.to, rate: f.mag, fov: 70 }, d => apophis(d, lat, lon).dir) }
  for (let y = date(from).getUTCFullYear(); y <= date(to).getUTCFullYear(); y++) for (let q = 0; q < 4; q++) { const t = SearchSunLongitude(q * 90, new Date(Date.UTC(y, q * 3 + 2, 10)), 25)!.ut; if (t >= from && t < to) { let day = t; const Z = (d: number) => dot(seen('sun', d), standing(lat, lon, d).Z); for (let i = -72; i <= 72; i++) if (Z(t + i / 144) > Z(day) + 1e-6) day = t + i / 144; add({ id: 'season' + q + y, kind: 'season', day, n: q, from: t, fov: 60 }, d => seen('sun', d)) } }
  return out.sort((a, b) => a.day - b.day)
}
/** Is it one not to be missed? Eclipses covering at least half of the disc, at a good height and at their peak; the rich showers when the Moon stays out of the way; meetings really close, well above the horizon. */
export function grand(v: SkyEvent): boolean {
  if (v.kind === 'solar') return v.alt >= 5 && (v.type !== 'partial' || v.cover! >= .5)
  if (v.kind === 'lunar') return v.alt >= 8 && v.cover! >= .5 && Math.abs(v.day - (v.from! + v.to!) / 2) * 1440 <= Math.max(20, (v.n ?? 0) / 2)
  if (v.kind === 'flyby') return true
  if (v.kind === 'shower') return v.rate! >= 40 && !v.moonlit
  return v.kind === 'meet' && v.alt >= 10 && v.sep! <= (v.b! in MARKS ? .5 : 1)
}
/** The next four phases of the Moon: 0 new, 1 first quarter, 2 full, 3 last quarter. */
export function phases(from: number): { q: number; day: number }[] { const l = [], t = MakeTime(date(from)); for (let k = 0, m = SearchMoonQuarter(t); k < 4; k++, m = NextMoonQuarter(m)) l.push({ q: m.quarter, day: m.time.ut }); return l }
