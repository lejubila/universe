import { describe, it, expect } from 'vitest'
import { bodyPos, orbitTimes } from './ephemeris'
import { AU, len, sub } from './units'
const d = (iso: string) => (Date.parse(iso) - 946728000000) / 864e5, r = (id: string, t: number) => len(bodyPos(id, t)) / AU, gap = (a: string, b: string, t: number) => len(sub(bodyPos(a, t), bodyPos(b, t))) / AU
describe('orbits of small bodies', () => {
  it('Halley: perihelion and closest approach to Earth in 1986 and 1910, farthest point in 2023', () => {
    expect(r('halley', d('1986-02-09T12:00Z'))).toBeCloseTo(.575, 2); expect(gap('halley', 'earth', d('1986-04-11T00:00Z'))).toBeGreaterThan(.38); expect(gap('halley', 'earth', d('1986-04-11T00:00Z'))).toBeLessThan(.46)
    expect(gap('halley', 'earth', d('1910-05-20T00:00Z'))).toBeLessThan(.25); expect(r('halley', d('2023-12-09T00:00Z'))).toBeGreaterThan(35); expect(r('halley', d('2061-07-28T12:00Z'))).toBeLessThan(.6) })
  it('67P at perihelion with Rosetta, Bennu when OSIRIS-REx touched it, Arrokoth at the flyby', () => { expect(r('67p', d('2015-08-13T02:00Z'))).toBeCloseTo(1.243, 2); expect(gap('bennu', 'earth', d('2020-10-20T22:00Z'))).toBeCloseTo(2.23, 1); expect(r('arrokoth', d('2019-01-01T05:33Z'))).toBeCloseTo(43.3, 0) })
  it('an orbit is sampled evenly along its length, starting from the body', () => { const T = orbitTimes('halley', 9000, 360)!; expect(T[0]).toBeCloseTo(9000, 3); let m = 0; for (let i = 0; i < 360; i++) m = Math.max(m, len(sub(bodyPos('halley', T[i]), bodyPos('halley', T[(i + 1) % 360]))) / AU); expect(m).toBeLessThan(.5) })
})
