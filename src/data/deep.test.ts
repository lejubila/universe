import { expect, test } from 'vitest'
import { COMPANIONS, DEEP, DEEP_DETAILS, EVENTS, dirOf, discNormal } from './deep'
import { LY, dot, len } from '../sim/units'
import { DAY_MAX, DAY_MIN, YG, comoving } from '../sim/cosmos'
test('every deep-sky object is complete and finite', () => {
  expect(new Set(DEEP.map(d => d.id)).size).toBe(DEEP.length)
  for (const d of DEEP) { expect(d.R).toBeGreaterThan(0); expect(len(d.deep!.pos) / LY / d.deep!.ly).toBeCloseTo(1, 6); for (const l of ['it', 'en'] as const) for (const s of [d.name, d.desc, DEEP_DETAILS[d.id].notable, DEEP_DETAILS[d.id].explored]) expect(s[l].length).toBeGreaterThan(1) }
  for (const c of COMPANIONS) expect(DEEP.some(d => d.id === c[2])).toBe(true)
})
test('redshifts agree with the stated comoving distances', () => { for (const d of DEEP) if (d.deep!.z) expect(comoving(d.deep!.z) * 3.26156e6 / d.deep!.ly).toBeCloseTo(1, 1) })
test('disc normals reproduce the apparent inclination', () => { const u = dirOf(10.685, 41.269), n = discNormal(u, 77, 38); expect(Math.abs(dot(u, n))).toBeCloseTo(Math.cos(77 * Math.PI / 180), 6) })
test('timeline events are ordered and reachable', () => { const t = EVENTS.filter(e => e.id !== 'now').map(e => e.gyr !== undefined ? e.gyr * YG : e.day!); expect(t).toEqual([...t].sort((a, b) => a - b)); for (const x of t) { expect(x).toBeGreaterThanOrEqual(DAY_MIN); expect(x).toBeLessThanOrEqual(DAY_MAX) } })
