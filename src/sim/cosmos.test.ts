import { describe, it, expect } from 'vitest'
import { AGE, YG, ageAt, comoving, exists, lookback, scaleAt, scaleOfDay, sunAt, zOf, earthAt, andromeda } from './cosmos'
describe('cosmology', () => {
  it('matches Planck 2018 reference values', () => {
    expect(ageAt(1)).toBeCloseTo(13.79, 1); expect(scaleAt(AGE)).toBeCloseTo(1, 2)
    expect(comoving(1) / 3395).toBeCloseTo(1, 1); expect(comoving(14.44) * 3.2616e-3).toBeGreaterThan(33); expect(comoving(14.44) * 3.2616e-3).toBeLessThan(34.5)
    expect(lookback(14.44)).toBeCloseTo(13.5, 1); expect(zOf(comoving(2.2))).toBeCloseTo(2.2, 3) })
  it('expands monotonically and stays at 1 for historic dates', () => { expect(scaleOfDay(3000)).toBe(1); let p = 0; for (let g = -13.7; g < 100; g += .5) { const a = scaleOfDay(g * YG); expect(a).toBeGreaterThan(p); p = a } })
  it('Sun: faint when young, red giant, then white dwarf', () => { expect(sunAt(-4.5).L).toBeGreaterThan(.65); expect(sunAt(-4.5).L).toBeLessThan(.8); expect(sunAt(1).L).toBeGreaterThan(1.05); expect(sunAt(7.585).R).toBeGreaterThan(200); expect(sunAt(9).R * 695700).toBeLessThan(10000); expect(sunAt(99).K).toBeLessThan(2600) })
  it('bodies appear and vanish in order', () => { expect(exists('earth', undefined, -5)).toBe(false); expect(exists('earth', undefined, 0)).toBe(true); expect(exists('mercury', undefined, 7.6)).toBe(false); expect(exists('mars', undefined, 9)).toBe(true); const e = earthAt(0, 2026); expect([e.lava, e.ocean, e.life, e.city, e.ice]).toEqual([0, 1, 1, 1, 0]); expect(earthAt(-.65, 0).ice).toBe(1); expect(andromeda(0)).toBe(1); expect(andromeda(9.5)).toBe(0) })
})
