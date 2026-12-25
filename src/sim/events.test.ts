import { describe, it, expect } from 'vitest'
import { Observer, SearchLocalSolarEclipse, SearchLunarEclipse } from 'astronomy-engine'
import { tell } from '../data/events'
import { SkyEvent, phases, shadow, skyEvents, sunCover } from './events'
const day = (s: string) => (Date.parse(s) - 946728000000) / 864e5, iso = (d: number) => new Date(946728000000 + d * 864e5).toISOString(), E = skyEvents(41.9, 12.48, day('2027-01-01T00:00:00Z')), of = (k: string, a?: string) => E.filter(e => e.kind === k && (!a || e.a === a || e.b === a))
describe('calendar of the sky', () => {
  it('knows the eclipse of 2 August 2027 from Rome and from Luxor', () => { const s = of('solar').find(e => iso(e.day).startsWith('2027-08-02'))!; expect(s.type).toBe('partial'); expect(s.cover!).toBeGreaterThan(.7); expect(s.cover!).toBeLessThan(.85); const l = skyEvents(25.69, 32.64, day('2027-07-01T00:00:00Z'), 60).find(e => e.kind === 'solar')!; expect(l.type).toBe('total'); expect(l.cover).toBe(1) })
  it('covers the Sun as the library does', () => { for (const [a, b] of [[41.9, 12.48], [40.4, -3.7], [51.5, -.1]]) { const x = SearchLocalSolarEclipse(new Date('2027-07-01T00:00:00Z'), new Observer(a, b, 0)); expect(sunCover(x.peak.time.ut, a, b).cover).toBeCloseTo(x.obscuration, 1.7) } })
  it('puts the Moon in the shadow during a total eclipse', () => { let m = SearchLunarEclipse(new Date('2028-12-01T00:00:00Z')); expect(m.kind).toBe('total'); let s = shadow(m.peak.ut); expect(s.off + 1).toBeLessThan(s.half); s = shadow(m.peak.ut - m.sd_partial / 1440); expect(Math.abs(s.off - s.half - 1)).toBeLessThan(.12); s = shadow(m.peak.ut - m.sd_total / 1440); expect(Math.abs(s.off - s.half + 1)).toBeLessThan(.12) })
  it('has the showers on the usual nights', () => { const on = (a: string) => iso(of('shower', a)[0].day).slice(5, 10); expect(on('PER')).toMatch(/08-1[23]/); expect(on('GEM')).toMatch(/12-1[34]/); expect(on('LYR')).toMatch(/04-2[23]/) })
  it('shows only what is up', () => { for (const e of E as SkyEvent[]) { expect(e.alt, e.id).toBeGreaterThan(e.kind === 'solar' ? 0 : 1.9); expect(e.day).toBeGreaterThanOrEqual(day('2027-01-01T00:00:00Z')) } expect(new Set(E.map(e => e.id)).size).toBe(E.length); expect(E.length).toBeGreaterThan(25) })
  it('every event can be told in both languages', () => { for (const e of E) for (const l of ['it', 'en'] as const) { const s = tell(e, l, x => x, d => iso(d).slice(11, 16)); expect(s.title.length, e.id).toBeGreaterThan(5); expect(s.text, e.id).not.toMatch(/undefined|NaN|\{/) } })
  it('the phases follow one another', () => { const p = phases(day('2027-01-01T00:00:00Z')); expect(p.map(x => x.q)).toEqual([0, 1, 2, 3]); expect(iso(p[2].day).slice(0, 10)).toBe('2027-01-22') })
})
