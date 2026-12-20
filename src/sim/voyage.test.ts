import { describe, it, expect } from 'vitest'
import { totals, pathAt, easeEnds, moment } from './voyage'
import { bodyPos, eqRotation } from './ephemeris'
import { LY, YEAR, DAY, C, AU, len, sub } from './units'
const D = 4.2465 * LY
describe('voyage physics', () => {
  it('matches the known Proxima figures', () => {
    expect(totals('probe', D).t / YEAR).toBeCloseTo(74885, -3)
    const r = totals('torch', D)
    expect(r.t / YEAR).toBeCloseTo(5.87, 1); expect(r.tau / YEAR).toBeCloseTo(3.54, 1); expect(r.vmax / C).toBeCloseTo(.95, 2)
    expect(totals('warp', D).t / DAY).toBeCloseTo(1.55, 2)
  })
  it('clocks are continuous and monotonic, also across the flip', () => {
    let p = -1; for (let i = 0; i <= 1000; i++) { const x = D * i / 1000, m = moment('torch', x, D - x); expect(m.t).toBeGreaterThan(p); expect(m.v).toBeLessThan(C); p = m.t }
  })
  it('path is monotonic, hits both ends and is symmetric', () => {
    let p = -1
    for (let i = 0; i <= 500; i++) { const { x, rem } = pathAt(easeEnds(i / 500), D, 2e4, 1e5); expect(x).toBeGreaterThanOrEqual(p); expect((x + rem) / D).toBeCloseTo(1, 9); p = x }
    expect(pathAt(1, D, 2e4, 1e5).rem).toBe(0)
    expect(pathAt(.3, D, 2e4, 2e4).x / pathAt(.7, D, 2e4, 2e4).rem).toBeCloseTo(1, 6)
  })
})
describe('ephemeris', () => {
  it('places planets and moons at plausible distances', () => {
    const t = 9800
    expect(len(bodyPos('earth', t)) / AU).toBeCloseTo(1, 1)
    expect(len(sub(bodyPos('moon', t), bodyPos('earth', t)))).toBeGreaterThan(356000)
    expect(len(sub(bodyPos('moon', t), bodyPos('earth', t)))).toBeLessThan(407000)
    expect(len(sub(bodyPos('io', t), bodyPos('jupiter', t))) / 421800).toBeCloseTo(1, 1)
    expect(len(sub(bodyPos('titan', t), bodyPos('saturn', t))) / 1221870).toBeCloseTo(1, 1)
    expect(len(bodyPos('proximab', t)) / LY).toBeCloseTo(4.23, 1)
  })
  it('stays finite 75,000 years ahead', () => {
    for (const b of ['mercury', 'earth', 'moon', 'pluto', 'io', 'eris', 'triton']) for (const v of bodyPos(b, 75000 * 365.25)) expect(Number.isFinite(v)).toBe(true)
  })
  it('Earth prime meridian faces the Sun near noon UT, north pole tilted at solstice', () => {
    const r = eqRotation('earth', 7846.0)! // 2021-06-25 12:00 UT
    const s = bodyPos('earth', 7846.0), l = len(s)
    const d = (v: number[]) => -(v[0] * s[0] + v[1] * s[1] + v[2] * s[2]) / l
    expect(d(r.north)).toBeCloseTo(Math.sin(23.4 * Math.PI / 180), 1); expect(d(r.prime)).toBeGreaterThan(.88)
  })
})
