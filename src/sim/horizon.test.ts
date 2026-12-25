import { describe, it, expect } from 'vitest'
import { Body, Equator, Horizon, Illumination, MakeTime, Observer, SearchRiseSet } from 'astronomy-engine'
import { aimOf, altAz, declination, fromAltAz, moonFrom, riseSet, standing, toSky } from './horizon'
import { seen } from './borders'
import { dot, len, V3 } from './units'
const day = (s: string) => (Date.parse(s) - 946728000000) / 864e5, gap = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180)
const NOAA = [[89, -121, 28, -99.77], [80, -96, 48, -29.91], [82, 87, 54, 54.89], [43, 93, 65, .5], [-33, 109, 51, -5.49], [-59, -8, 39, -15.75], [-50, -103, 3, 27.96], [-29, -110, 94, 15.74], [14, 143, 66, -.19], [0, 21, 18, 1.29]] // latitude, longitude, height, answer
describe('the sky from a place', () => {
  it('the Sun, the Moon and the planets stand where astronomy-engine puts them', () => {
    for (const [lat, lon] of [[41.9, 12.48], [-33.9, 151.2], [64.1, -21.9], [1.3, 103.8]]) for (const s of ['2026-12-25T20:00:00Z', '2027-06-21T03:30:00Z', '2030-03-01T12:00:00Z']) {
      const d = day(s), t = MakeTime(new Date(s)), p = standing(lat, lon, d), o = new Observer(lat, lon, 0)
      for (const [b, v] of [[Body.Sun, seen('sun', d)], [Body.Jupiter, seen('jupiter', d)], [Body.Venus, seen('venus', d)], [Body.Moon, moonFrom(d, p).dir]] as [Body, V3][]) { const q = Equator(b, t, o, true, true), h = Horizon(t, o, q.ra, q.dec), [az, alt] = altAz(v, p); expect(Math.abs(alt - h.altitude), `${b} ${lat} ${s}`).toBeLessThan(.15); expect(gap(az, h.azimuth) * Math.cos(alt * Math.PI / 180), `${b} ${lat} ${s}`).toBeLessThan(.15) }
      expect(moonFrom(d, p).lit).toBeCloseTo(Illumination(Body.Moon, t).phase_fraction, 1) } })
  it('directions go to angles and back', () => { const p = standing(45, 9, 9000), v = fromAltAz(123, 34, p), [az, alt] = altAz(v.f, p); expect(az).toBeCloseTo(123, 6); expect(alt).toBeCloseTo(34, 6); expect(dot(v.f, v.up)).toBeCloseTo(0, 9); expect(len(v.up)).toBeCloseTo(1, 9) })
  it('finds sunset in Rome within a few minutes', () => { const s = '2026-12-25T12:00:00Z', r = riseSet(d => seen('sun', d), 41.9, 12.48, day(s)), w = SearchRiseSet(Body.Sun, new Observer(41.9, 12.48, 0), -1, MakeTime(new Date(s)), 1)!; expect(r.up).toBe(true); expect(Math.abs(r.set! - w.ut) * 1440).toBeLessThan(6); expect(r.rise!).toBeGreaterThan(r.set!) })
  it('the compass is corrected as in the test values of NOAA', () => { for (const [lat, lon, km, D] of NOAA) expect(gap(declination(lat, lon, 2025, km), D), `${lat} ${lon}`).toBeLessThan(.011) })
  it('reads the angles of a phone', () => {
    const near = (a: V3, b: V3) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 6))
    let a = aimOf(0, 90, 0, 0); near(a.f, [0, 1, 0]); near(a.up, [0, 0, 1]) // upright, back to the north: looks north
    a = aimOf(0, 180, 0, 0); near(a.f, [0, 0, 1]) // over the head, face down: looks at the zenith
    a = aimOf(270, 90, 0, 0); near(a.f, [1, 0, 0]) // alpha grows anticlockwise: this is east
    a = aimOf(0, 90, 0, 0, 90); near(a.f, [1, 0, 0]) // a quarter turn clockwise
    a = aimOf(90, 0, -90, 90); expect(a.up[2]).toBeCloseTo(1, 6); expect(Math.abs(a.f[2])).toBeLessThan(1e-6) // lying on its side, screen turned with it: the picture is upright
    const p = standing(41.9, 12.5, 9000); expect(altAz(toSky([1, 0, 0], p), p)[0]).toBeCloseTo(90, 6) })
})
