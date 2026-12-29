import { describe, it, expect } from 'vitest'
import { ShipId, totals, pathAt, hopAt, easeEnds, meet, moment, phaseOf, pilotSpeed, wormAt } from './voyage'
import { bodyPos, eqRotation } from './ephemeris'
import { DEEP } from '../data/deep'
import { scaleOfDay } from './cosmos'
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
    for (const ship of ['torch', 'fusion', 'sail'] as ShipId[]) for (const L of [D, 2e8]) { let p = -1, q = -1; for (let i = 0; i <= 1000; i++) { const x = L * i / 1000, m = moment(ship, x, L - x); expect(m.t).toBeGreaterThan(p); expect(m.tau).toBeGreaterThan(q); expect(m.v).toBeLessThan(C); expect(m.tau).toBeLessThanOrEqual(m.t * (1 + 1e-12)); p = m.t; q = m.tau } }
  })
  it('sail and fusion ships coast at their top speed', () => {
    const s = totals('sail', D), f = totals('fusion', D)
    expect(s.vmax / C).toBeCloseTo(.2, 6); expect(s.t / YEAR).toBeCloseTo(21.2, 1); expect(s.gamma).toBeCloseTo(1.0206, 3)
    expect(f.vmax / C).toBeCloseTo(.1, 6); expect(f.t / YEAR).toBeCloseTo(44.4, 0)
    expect(phaseOf('fusion', D * .01, D * .99)).toBe('acc'); expect(phaseOf('fusion', D / 2, D / 2)).toBe('cruise'); expect(phaseOf('fusion', D * .999, D * .001)).toBe('brake')
    expect(totals('fusion', 2e8).vmax).toBeLessThan(.02 * C) // Mars is too close to reach top speed
  })
  it('the wormhole takes the same time to any distance and jumps while in the throat', () => {
    expect(totals('worm', D).t).toBeCloseTo(totals('worm', 1e10 * LY).t, 6); expect(wormAt(0, D, 1e4, 1e4).x).toBe(0); expect(wormAt(1, D, 1e4, 1e4).rem).toBe(0)
    expect(wormAt(.499, D, 1e4, 1e4).x).toBeLessThan(1e5); expect(wormAt(.5, D, 1e4, 1e4).rem).toBeLessThan(1e5)
  })
  it('always gives a distance and a time, even where space grows for ages on the way', () => {
    const ships: ShipId[] = ['probe', 'sail', 'fusion', 'torch', 'warp', 'worm'], far = DEEP.filter(d => d.deep?.far); expect(far.length).toBeGreaterThan(5)
    for (const d of far) for (const s of ships) { const d0 = len(d.deep!.pos), r = meet(s, t => d0 * scaleOfDay(t / DAY)); expect(Number.isFinite(r.D) && Number.isFinite(r.T) && r.T > 0, d.id + ' ' + s).toBe(true); expect(r.D).toBeGreaterThanOrEqual(d0) }
    const m51 = 28e6 * LY, a = meet('probe', t => m51 * scaleOfDay(t / DAY)); expect(a.chase).toBe(true); expect(a.D).toBe(m51); expect(a.T / YEAR / 1e9).toBeCloseTo(494, -1)
    expect(meet('worm', t => m51 * scaleOfDay(t / DAY)).chase).toBe(false)
  })
  it('manual flight never exceeds the ship, nor reaches the ground', () => {
    const a = pilotSpeed('probe', 1, 1e6); expect(a.v).toBe(17); expect(a.rate).toBeCloseTo(9e5 / 17); expect(pilotSpeed('torch', 1, 1e3)).toEqual({ screen: 900, v: 900, rate: 1 })
    let alt = 1e6; for (let i = 0; i < 3000; i++) alt -= pilotSpeed('warp', 1, alt).screen / 60; expect(alt).toBeGreaterThanOrEqual(0)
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

describe('flight over a body', () => {
  it('starts and ends at the given heights, without jumps', () => {
    for (const [a, b, d] of [[160, 160, 250], [6, 6, 5000], [4000, 6, 3000], [6, 4000, 0], [5, 5, 1e-9], [.2, 8000, 1e4]]) {
      let p = hopAt(0, a, b, d); expect(p.u).toBe(0); expect(p.w).toBe(a)
      for (let i = 1; i <= 1000; i++) { const h = hopAt(i / 1000, a, b, d); expect(h.u).toBeGreaterThanOrEqual(p.u - 1e-9); expect(Math.abs(Math.log(h.w / p.w))).toBeLessThan(.03); expect(h.w).toBeLessThanOrEqual((Math.max(a, b) + d) * (1 + 1e-9)); p = h }
      expect(p.u).toBe(1); expect(p.w).toBe(b); expect(hopAt(.999999, a, b, d).u).toBeCloseTo(1, 3)
    }
  })
  it('stays low between near points', () => { expect(hopAt(.5, 160, 160, 250).w).toBeLessThan(260) })
})
