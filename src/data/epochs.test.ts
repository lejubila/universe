import { describe, expect, it } from 'vitest'
import { eraOf, ageOf } from './epochs'
import { sunAt, SUN_LIFE, ENGULF } from '../sim/cosmos'
import { BIRTHS, CYGX1, SGRA_SEED, planetAt } from '../sim/life'

const sun = (g: number) => eraOf({ id: 'sun', kind: 'star', g, form: { star: sunAt(g) }, life: SUN_LIFE })
const world = (id: string, g: number, kind = 'planet') => { const s = sunAt(g), p = BIRTHS[id] && planetAt(BIRTHS[id], g); return eraOf({ id, kind, g, form: p && p.size !== 1 ? { planet: p } : undefined, t0: BIRTHS[id]?.t0, a: 1.496e8, host: { stage: s.stage, L: s.L, sun: true } }) }

describe('the card follows the date', () => {
  it('today nothing is out of the ordinary', () => {
    expect(sun(0)).toBeNull(); for (const id of ['earth', 'mars', 'saturn', 'moon']) expect(world(id, 0)).toBeNull()
    for (const id of ['sgra', 'cygx1']) expect(eraOf({ id, kind: 'hole', g: 0 })).toBeNull()
    for (const id of ['milkyway', 'crab']) expect(eraOf({ id, kind: id === 'crab' ? 'nebula' : 'galaxy', g: 0 })).toBeNull()
  })
  it('the Sun goes through its phases in order', () => {
    const keys = [-4.5681, -4.5675, -4.56, -2, 3, 7.5, 7.65, 7.71, 7.7155 + 2e-5, 20].map(g => sun(g)?.key)
    expect(keys).toEqual(['cloud', 'proto', 'young', 'faint', 'bright', 'giant', 'helium', 'agb', 'nebula', 'dwarf'])
  })
  it('Earth: from magma to a desert', () => {
    expect([-4.4, -4, -3, -2, -.68, -.5, -.2, -.01, .5, 1.3, 3].map(g => world('earth', g)?.key)).toEqual(['magma', 'oceans', 'microbes', 'oxygen', 'snowball', 'cambrian', 'green', 'mammals', 'warm', 'boil', 'desert'])
    expect(world('earth', -4.562)?.key).toBe('grow'); expect(world('earth', ENGULF.earth - .05)?.key).toBe('scorch')
  })
  it('other worlds and black holes', () => {
    expect(world('mars', -3.8)?.key).toBe('wet'); expect(world('saturn', -.3)?.key).toBe('norings'); expect(world('moon', -2)?.text.it).toMatch(/km/)
    expect(eraOf({ id: 'cygx1', kind: 'hole', g: CYGX1 - 1e-9 })?.key).toBe('star'); expect(eraOf({ id: 'sgra', kind: 'hole', g: SGRA_SEED - .1 })?.key).toBe('none'); expect(eraOf({ id: 'sgra', kind: 'hole', g: -10 })?.text.en).toMatch(/% of today/)
  })
  it('every text exists in both languages, and ages count from birth', () => {
    for (const g of [-4.5681, -4.5, -1, 1, 7.6, 30]) { const e = sun(g); if (e) for (const l of ['it', 'en'] as const) { expect(e.name[l].length).toBeGreaterThan(3); expect(e.text[l].length).toBeGreaterThan(30); expect(e.text[l]).not.toMatch(/\d[.,]?\d{3}%/) } }
    expect(ageOf({ id: 'sun', kind: 'star', g: 0, life: SUN_LIFE })).toBeCloseTo(4.5677); expect(ageOf({ id: 'earth', kind: 'planet', g: -5, t0: -4.56 })).toBeUndefined()
  })
})
