import { describe, it, expect } from 'vitest'
import { BODIES } from './bodies'
import { CONSTELLATIONS, DETAILS, starType } from './details'
import { derive } from './physics'
import stars from '../../public/stars.json'
const by = (id: string) => derive(BODIES.find(b => b.id === id)!)
describe('body cards', () => {
  it('every body has complete text in both languages', () => { for (const b of BODIES) for (const k of ['made', 'notable', 'explored'] as const) for (const l of ['it', 'en'] as const) expect(DETAILS[b.id]?.[k][l].length, `${b.id}.${k}.${l}`).toBeGreaterThan(60) })
  it('derived physics matches reference values', () => {
    expect(by('earth').density! / 5513).toBeCloseTo(1, 2); expect(by('earth').vesc).toBeCloseTo(11.19, 1); expect(by('earth').vorb).toBeCloseTo(29.8, 1)
    expect(by('jupiter').density! / 1326).toBeCloseTo(1, 1); expect(by('jupiter').vesc! / 59.5).toBeCloseTo(1, 1); expect(by('saturn').density!).toBeLessThan(1000); expect(by('moon').vorb).toBeCloseTo(1.02, 1)
    expect(by('mars').light).toBeCloseTo(.43, 2); expect(by('titan').light).toBeCloseTo(.0109, 3); expect(by('proxima').lum).toBeCloseTo(.0017, 3); expect(by('proximab').light).toBeCloseTo(.7, 0)
    for (const b of BODIES) { const x = derive(b).density; if (x) expect(x, b.id).toBeGreaterThan(b.id === '67p' ? 500 : 600), expect(x, b.id).toBeLessThan(b.id === 'proxima' ? 1e5 : 5600) } })
  it('gravity agrees with mass and radius', () => { for (const b of BODIES) if (b.g && b.mass) expect(6.6743e-11 * b.mass / (b.R * 1000) ** 2 / b.g, b.id).toBeGreaterThan(.93), expect(6.6743e-11 * b.mass / (b.R * 1000) ** 2 / b.g, b.id).toBeLessThan(1.1) })
  it('every named star has a constellation and reads well', () => { expect(Object.keys(CONSTELLATIONS).length).toBe(88); for (const s of stars as any[]) if (s.c) expect(CONSTELLATIONS[s.c], s.n + ' ' + s.c).toBeTruthy(); expect(starType(5800, 1)[0].en).toBe('It is a yellow star, with a temperature similar to the Sun’s.') })
})
