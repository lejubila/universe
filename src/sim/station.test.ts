import { describe, it, expect } from 'vitest'
import { Elements, observer, orbit, passes, valid } from './station'
import { tell } from '../data/events'
import { toIcs } from '../data/ics'
const el: Elements = { EPOCH: '2026-12-25T16:51:43.133184', MEAN_MOTION: 15.4999616, ECCENTRICITY: .00066468, INCLINATION: 51.6324, RA_OF_ASC_NODE: 72.1812, ARG_OF_PERICENTER: 167.1757, MEAN_ANOMALY: 192.9402, BSTAR: .00011918023 }
const d = (s: string) => (Date.parse(s) - 946728000000) / 864e5, f = orbit(el), P = passes(41.9, 12.48, el, d('2026-12-26T08:00:00Z'))
describe('the Space Station', () => {
  it('is where the reference program (satellite.js 7.2) puts it, now and two weeks on', () => { for (const [h, x] of [[0, [2080.858, 6473.813, 0]], [100, [-561.558, -5584.525, -3830.739]], [336, [3590.609, 3689.205, 4432.084]]] as const) { const p = f(d('2026-12-25T16:51:43.133Z') + h / 24); expect(Math.hypot(...p.map((v, i) => v - x[i])), `${h} h`).toBeLessThan(.02) } })
  it('stands in the sky of Rome where JPL Horizons says, within a second or so', () => { const o = observer(41.9, 12.48, f); for (const [m, az, alt] of [[42, 303.66, 22.03], [43, 302.18, 41.76], [45, 129.32, 42.97], [47, 127.29, 12.44]]) { const s = o.at(d(`2026-12-28T05:${m}:00Z`)); expect(Math.abs(s.az - az)).toBeLessThan(.2); expect(Math.abs(s.alt - alt)).toBeLessThan(.5) } })
  it('finds the passes that can be seen: dark sky, station in sunlight, high enough', () => { expect(P.length).toBeGreaterThan(5); const o = observer(41.9, 12.48, f), t = P.find(p => Math.abs(p.day - d('2026-12-28T05:44:00Z')) < .002)!; expect(t.alt).toBeGreaterThan(84); expect(t.starts).toBe('shadow'); expect(t.ends).toBe('low'); expect(t.mag).toBeLessThan(-3.5)
    for (const p of P) { expect(p.to).toBeGreaterThan(p.from); expect((p.to - p.from) * 1440).toBeLessThan(8); for (const k of [p.from, p.day, p.to]) { const s = o.at(k); expect(s.alt).toBeGreaterThan(9.9); expect(s.lit).toBeGreaterThan(.5); expect(o.sun(k)).toBeLessThan(-5) } expect(p.path[0][2]).toBeLessThan(3); expect(p.path.at(-1)![2]).toBeLessThan(3) } })
  it('is never seen from the far north', () => expect(passes(78, 15, el, d('2026-12-26T08:00:00Z'))).toHaveLength(0))
  it('refuses data that is not its orbit', () => { expect(valid(el)).toBe(true); for (const x of [null, {}, { ...el, MEAN_MOTION: 1 }, { ...el, INCLINATION: 98 }, { ...el, EPOCH: 'x' }, { ...el, BSTAR: NaN }]) expect(valid(x as Elements)).toBe(false) })
  it('is told in words and goes into the calendar, ten minutes ahead', () => { for (const p of P) for (const g of ['it', 'en'] as const) { const s = tell(p, g, () => undefined, () => '06:00'); expect(s.text).not.toMatch(/undefined|NaN| {2}/); const i = toIcs(p, s.title, s.text, { name: 'Roma', lat: 41.9, lon: 12.48 }, g, 'u', 0); expect(i).toContain('TRIGGER:-PT10M'); expect(i).not.toContain('NaN') } })
})
