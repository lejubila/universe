import { expect, it } from 'vitest'
import { FLYBY, shine } from './apophis'
import { bodyPos } from './ephemeris'
import { skyEvents } from './events'
import { tell } from '../data/events'
import { altAz, standing } from './horizon'
import { V3, add, dot, len, mul, norm, sub } from './units'
const d = (s: string) => (Date.parse(s) - 946728000000) / 864e5, geo = (t: number) => sub(bodyPos('apophis', t), bodyPos('earth', t))
it('Apophis passes 38,000 km from the centre of the Earth, and its path has no jumps', () => {
  expect(len(geo(FLYBY))).toBeGreaterThan(37900); expect(len(geo(FLYBY))).toBeLessThan(38100); expect(Math.abs(FLYBY - d('2029-04-13T21:45Z')) * 1440).toBeLessThan(3)
  for (let t = FLYBY - 20; t < FLYBY + 20; t += .05) { const v = len(sub(geo(t + .01), geo(t))) / 864; expect(v, String(t - FLYBY)).toBeGreaterThan(4.5); expect(v, String(t - FLYBY)).toBeLessThan(8) } })
it('stands in the sky of Rome where JPL Horizons says, as bright as it says', () => { for (const [h, az, alt, mag] of [['19:00', 134.1, 20.05, 3.39], ['20:30', 179.93, 47.29, 2.86], ['21:30', 256.06, 43.87, 3.37], ['22:30', 305.02, 10.29, 5.79]] as const) {
  const t = d(`2029-04-13T${h}:00Z`), P = standing(41.9, 12.48, t), v = sub(geo(t), mul(P.Z, 6369)), [a, e] = altAz(norm(v), P), s = add(bodyPos('apophis', t), [0, 0, 0] as V3), ph = Math.acos(dot(norm(mul(s, -1)), norm(mul(v, -1)))); expect(Math.abs(a - az), h).toBeLessThan(.6); expect(Math.abs(e - alt), h).toBeLessThan(.5); expect(Math.abs(shine(len(v), len(s), ph) - mag), h + ' ' + shine(len(v), len(s), ph)).toBeLessThan(.35) } })
it('is in the calendar of the places that see it, from three years ahead', () => { const find = (lat: number, lon: number, from: string) => skyEvents(lat, lon, d(from)).find(x => x.kind === 'flyby'), R = find(41.9, 12.48, '2027-01-01T00:00Z')!; expect(R.rate).toBeLessThan(3.2); expect(R.alt).toBeGreaterThan(35); expect((R.to! - R.from!) * 24).toBeGreaterThan(2); expect(find(41.9, 12.48, '2026-03-01T00:00Z')).toBeUndefined(); expect(find(41.9, 12.48, '2029-04-20T00:00Z')).toBeUndefined(); for (const g of ['it', 'en'] as const) expect(tell(R, g, x => x, () => '21:30').text).not.toMatch(/undefined|NaN| {2}/); expect(find(37.8, -122.4, '2028-06-01T00:00Z')).toBeUndefined() }, 30000)
