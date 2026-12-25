import { describe, it, expect } from 'vitest'
// @ts-expect-error the tests run in Node, the types are for the browser
import { readFileSync } from 'fs'
import { CONS } from '../data/constellations'
import { DEEP_CON, FAR, FIGURES } from '../data/figures'
import { DEEP } from '../data/deep'
import stars from '../../public/stars.json'
import { conAt, sunStays } from './borders'
import { axes, buildFigures, eveningDay, gapTo, orbitView, raDec, seenFrom, tonight, toRaDec } from './sky'
import { V3, dot, len, norm, sub } from './units'
const f32 = (p: string) => { const b = readFileSync(p); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer) }, S = f32('public/stars.bin'), V = f32('public/stars2.bin')
const at = (y: number) => (i: number): V3 => { const p: V3 = [0, 1, 2].map(k => S[i * 5 + k] + V[i * 3 + k] * y) as V3; const l = len(p); return FAR[i] ? p.map(x => x * FAR[i] / l) as V3 : p }, F = buildFigures(at(0)), deg = Math.PI / 180, id = (n: string) => (stars as any[]).find(s => s.n === n).i as number
describe('constellations', () => {
  it('has all 88, complete in both languages', () => { expect(CONS.length).toBe(88); expect(new Set(CONS.map(c => c.id)).size).toBe(88); const n: Record<string, number> = {}; for (const c of CONS) { n[c.by] = (n[c.by] ?? 0) + 1; expect(FIGURES[c.id]?.length, c.id).toBeGreaterThan(0); for (const l of ['it', 'en'] as const) { expect(c.name[l]).toBeTruthy(); expect(c.text[l].length, c.id).toBeGreaterThan(25) } } expect(n).toEqual({ P: 50, K: 12, V: 4, H: 7, L: 14, C: 1 }) })
  it('every figure star has a distance and every figure a sensible size', () => { for (const f of F.values()) { expect(f.far, f.id).toBeLessThan(4000); expect(f.near, f.id).toBeGreaterThan(1); expect(f.rad / deg, f.id).toBeLessThan(55) } })
  it('Orion is where it belongs and holds its stars', () => { const f = F.get('Ori')!; expect(((f.ra / deg) + 360) % 360).toBeGreaterThan(75); expect(((f.ra / deg) + 360) % 360).toBeLessThan(90); expect(Math.abs(f.de / deg)).toBeLessThan(12); for (const n of ['Betelgeuse', 'Rigel', 'Bellatrix', 'Alnilam']) expect(f.stars, n).toContain(id(n)); expect(gapTo(f, norm(at(0)(id('Alnilam'))), at(0))).toBeLessThan(1e-3) })
  it('the picture has north up and east on the left', () => { const a = axes(1.4, .2); expect(dot(a.f, a.up)).toBeCloseTo(0, 9); expect(dot(raDec(1.4, .3), a.up)).toBeGreaterThan(0); expect(dot(raDec(1.5, .2), a.r)).toBeLessThan(0); const [r, d] = toRaDec(raDec(1.4, .2)); expect(r).toBeCloseTo(1.4, 9); expect(d).toBeCloseTo(.2, 9) })
  it('the view from the side starts from the Sun, looking at the figure', () => { const f = F.get('Ori')!, w = orbitView(f, 300, { th: 0, ph: 0, r: 300 }); expect(len(w.pos)).toBeLessThan(1e-9); expect(len(sub(w.f, f.dir))).toBeLessThan(1e-9); const s = orbitView(f, 300, { th: 1.3, ph: .2, r: 900 }); expect(dot(s.f, s.up)).toBeCloseTo(0, 9); expect(len(s.f)).toBeCloseTo(1, 9) })
  it('stars move as measured: Arcturus about 2.3 seconds of arc a year, and the Plough comes apart', () => { const i = id('Arcturus'); expect(Math.acos(dot(norm(at(0)(i)), norm(at(1000)(i)))) / deg * 3.6).toBeCloseTo(2.28, 1); const a = (y: number) => Math.acos(dot(norm(at(y)(id('Dubhe'))), norm(at(y)(id('Merak'))))) / deg; expect(Math.abs(a(1e5) - a(0))).toBeGreaterThan(1) })
  it('knows when and from where', () => { expect(Math.abs(eveningDay(F.get('Ori')!.ra) - 25)).toBeLessThan(15); expect(seenFrom(F.get('UMi')!)[0]).toBeGreaterThan(-15); expect(seenFrom(F.get('Cru')!)[1]).toBeLessThan(35); expect(tonight(F, new Date('2026-02-01'))).toBe('Ori'); expect(tonight(F, new Date('2026-08-20'))).toMatch(/Cyg|Lyr|Sgr/) })
  it('places the deep sky', () => { for (const b of DEEP) if (b.id !== 'milkyway') expect(F.has(DEEP_CON[b.id]), b.id).toBe(true) })
})
describe('borders and zodiac', () => {
  it('every named star falls in the constellation the catalogue gives it', () => { const out = (stars as any[]).filter(s => s.c && s.n !== 'Proxima Centauri' && conAt(norm(s.p)) !== s.c).map(s => s.n + ' ' + s.c + ' ' + conAt(norm(s.p))); expect(out.length, out.join()).toBeLessThan(3) })
  it('the poles and the deep sky fall where they should', () => { expect(conAt(raDec(0, Math.PI / 2))).toBe('UMi'); expect(conAt(raDec(0, -Math.PI / 2))).toBe('Oct'); for (const b of DEEP) if (b.id !== 'milkyway') expect(conAt(norm(b.deep!.pos)), b.id).toBe(DEEP_CON[b.id]) })
  it('the Sun crosses thirteen constellations, on the known dates', () => { const day = (Date.UTC(2026, 0, 1) - 946728000000) / 864e5, m = sunStays(day), date = (x: number) => new Date(946728000000 + x * 864e5).toISOString().slice(5, 10); expect([...m.keys()].sort().join()).toBe('Aqr,Ari,Cap,Cnc,Gem,Leo,Lib,Oph,Psc,Sco,Sgr,Tau,Vir'); expect(date(m.get('Oph')![0])).toMatch(/11-(29|30)/); expect(date(m.get('Oph')![1])).toMatch(/12-1[78]/); expect(date(m.get('Leo')![0])).toMatch(/08-(10|11)/); let sum = 0; for (const [a, b] of m.values()) sum += b - a; expect(sum).toBeCloseTo(365.25, 0) })
})
