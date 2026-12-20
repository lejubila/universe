import { describe, it, expect } from 'vitest'
import { BIRTHS, GROWN, STAR_LIFE, SUN_BORN, galaxySize, moonOrbit, planetAt, saturnRing, starAt, tritonOrbit } from './life'
import { BODIES } from '../data/bodies'
import { entries, starBirth, starEnd, storiesFor } from '../data/stories'
import { AGE, ENGULF, SUN_LIFE, YG, ageAt, comoving, exists, lookback, scaleAt, scaleOfDay, sunAt, zOf, earthAt, andromeda } from './cosmos'
describe('cosmology', () => {
  it('matches Planck 2018 reference values', () => {
    expect(ageAt(1)).toBeCloseTo(13.79, 1); expect(scaleAt(AGE)).toBeCloseTo(1, 2)
    expect(comoving(1) / 3395).toBeCloseTo(1, 1); expect(comoving(14.44) * 3.2616e-3).toBeGreaterThan(33); expect(comoving(14.44) * 3.2616e-3).toBeLessThan(34.5)
    expect(lookback(14.44)).toBeCloseTo(13.5, 1); expect(zOf(comoving(2.2))).toBeCloseTo(2.2, 3) })
  it('expands monotonically and stays at 1 for historic dates', () => { expect(scaleOfDay(3000)).toBe(1); let p = 0; for (let g = -13.7; g < 100; g += .5) { const a = scaleOfDay(g * YG); expect(a).toBeGreaterThan(p); p = a } })
  it('Sun: faint when young, red giant, then white dwarf', () => { expect(sunAt(-4.5).L).toBeGreaterThan(.65); expect(sunAt(-4.5).L).toBeLessThan(.8); expect(sunAt(1).L).toBeGreaterThan(1.05); expect(sunAt(7.585).R).toBeGreaterThan(200); expect(sunAt(9).R * 695700).toBeLessThan(10000); expect(sunAt(99).K).toBeLessThan(2600) })
  it('bodies appear and vanish in order', () => { expect(exists('earth', undefined, -5)).toBe(false); expect(exists('earth', undefined, 0)).toBe(true); expect(exists('mercury', undefined, 7.6)).toBe(false); expect(exists('mars', undefined, 9)).toBe(true); const e = earthAt(0, 2026); expect([e.lava, e.ocean, e.life, e.city, e.ice]).toEqual([0, 1, 1, 1, 0]); expect(earthAt(-.65, 0).ice).toBe(1); expect(andromeda(0)).toBe(1); expect(andromeda(9.5)).toBe(0) })
})
describe('births and ends', () => {
  const near = (a: number, b: number, k = .12) => Math.abs(a - b) <= k * Math.max(Math.abs(a), Math.abs(b), .02)
  it('today every body is exactly as catalogued', () => { for (const [id, b] of Object.entries(BIRTHS)) expect(planetAt(b, 0), id).toEqual(GROWN); expect([moonOrbit(0), tritonOrbit(0), saturnRing(0), galaxySize(AGE)]).toEqual([1, 1, 1, 1]); for (const [n, l] of Object.entries(STAR_LIFE)) { const s = starAt(l, 0, 10, 5000); expect(near(s.R, 10, 1e-6) && near(s.K, 5000, 1e-6), n).toBe(true) } })
  it('planets grow without jumps and never before their star', () => { for (const [id, b] of Object.entries(BIRTHS)) { const w = b.t1 - b.t0, x0 = -(b.lead ?? .3) + .001; let p = planetAt(b, b.t0 + x0 * w); expect(b.t0 - (b.lead ?? .3) * w, id).toBeGreaterThan(SUN_BORN); expect(p.size).toBeLessThan(.03); for (let i = 1; i < 2500; i++) { const q = planetAt(b, b.t0 + w * (x0 + i * .001)); expect(q.gone).toBe(false); expect(Math.abs(q.size - p.size), id).toBeLessThan(.03); p = q } expect(planetAt(b, b.t1 + b.cool * 2 + w * 2)).toEqual(GROWN) } })
  it('the Sun forms from a cloud, smoothly', () => { expect(sunAt(-4.569).gone).toBe(true); expect(sunAt(-4.5683).stage).toBe('cloud'); let p = sunAt(-4.5680); for (let i = 1; i < 6000; i++) { const q = sunAt(-4.568 + i * 1e-5); expect(near(q.K, p.K, .05), String(i)).toBe(true); if (-4.568 + i * 1e-5 > SUN_BORN + 1e-5) expect(near(q.R, p.R, .12), String(i)).toBe(true); p = q } expect(sunAt(-4.567).disc).toBeGreaterThan(.9); expect(sunAt(-4.55).disc).toBe(0) })
  it('the red giant swallows the inner planets in order', () => { expect(ENGULF.mercury).toBeLessThan(ENGULF.venus); expect(ENGULF.venus).toBeLessThan(ENGULF.earth); expect(ENGULF.earth).toBeLessThan(7.59); const r = sunAt(ENGULF.venus).R * 695700; expect(near(r, 107.5e6, .001)).toBe(true) })
  it('every film has chapters in order and starts while its body exists or forms', () => { const R: Record<string, number> = {}; for (const b of BODIES) R[b.id] = b.R; const L = entries(BODIES, id => R[id]); expect(L.length).toBeGreaterThan(60); expect(new Set(L.map(x => x.id)).size).toBe(L.length)
    const all = BODIES.flatMap(b => storiesFor(b, b.R, b.id === 'sun' ? SUN_LIFE : b.id === 'proxima' ? STAR_LIFE['Proxima Centauri'] : null, BIRTHS[b.id] ?? null, ENGULF[b.id] ?? Infinity)); for (const [n, l] of Object.entries(STAR_LIFE)) { all.push(starBirth(n, { it: n, en: n }, l, 2)); const e = starEnd(n, { it: n, en: n }, l, 2); if (e) all.push(e) }
    for (const s of all) { let g = -14; for (const x of [...s.steps, s.end]) { expect(x.g, s.id).toBeGreaterThan(g); expect(x.cam).toBeGreaterThan(0); g = x.g } } })
  it('a massive star ends as a neutron star, a light one as a white dwarf', () => { const b = STAR_LIFE.Betelgeuse; expect(starAt(b, b.end + 1e-9 * 2, 764, 3600).R * 695700).toBeCloseTo(12, 3); expect(starAt(b, b.end + 1e-9 * 500, 764, 3600).shell).toBeGreaterThan(.9); const v = STAR_LIFE.Vega; expect(starAt(v, v.end + .2, 2.5, 9600).stage).toBe('dwarf') })
})
