import { describe, expect, it } from 'vitest'
import { PLACE_BODIES, PLACE_TYPES, Place, placeDir } from './places'
import { BODIES } from './bodies'

const files = import.meta.glob('../../public/names/*.json', { eager: true, import: 'default' }) as Record<string, Place[]>, load = (id: string) => files[`../../public/names/${id}.json`]
describe('named places', () => {
  it('every body with places exists, and every file is sound', () => {
    for (const id of PLACE_BODIES) {
      expect(BODIES.some(b => b.id === id), id).toBe(true); const l = load(id); expect(l.length, id).toBeGreaterThan(10)
      for (const p of l) { expect(PLACE_TYPES[p[1]], `${id} ${p[1]}`).toBeDefined(); expect(Math.abs(p[2])).toBeLessThanOrEqual(90); expect(Math.abs(p[3])).toBeLessThanOrEqual(180); expect(p[4]).toBeGreaterThan(0); expect(p[0].length).toBeGreaterThan(0) }
      for (let i = 1; i < l.length; i++) expect(l[i][4]).toBeLessThanOrEqual(l[i - 1][4]) // largest first: the labels rely on it
    }
  })
  it('well-known places are where they should be', () => {
    const at = (id: string, n: string) => load(id).find(p => p[0] === n)!
    expect(at('moon', 'Tycho').slice(2, 4)).toEqual([-43.3, -11.22]); expect(at('mars', 'Olympus Mons')[3]).toBeCloseTo(-133.8, 0); expect(at('earth', 'Rome')[6]).toBe('Roma'); expect(at('earth', 'Mount Everest')[7]).toBe(8848)
  })
  it('directions follow the map: longitude 0 faces +x, 90° east faces -z', () => { const a = placeDir(0, 0), b = placeDir(0, 90), c = placeDir(90, 0); expect(a[0]).toBeCloseTo(1); expect(b[2]).toBeCloseTo(-1); expect(c[1]).toBeCloseTo(1) })
})
