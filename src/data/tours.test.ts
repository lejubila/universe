import { describe, it, expect } from 'vitest'
import { BODIES } from './bodies'
import { DEEP } from './deep'
import { CONS } from './constellations'
import { PICS } from './missions'
import { FLIGHTS } from './flights'
import { TOURS, chapters, cutStory, withoutPics } from './tours'
import { entries } from './stories'
const known = new Set([...BODIES, ...DEEP].map(b => b.id)), films = new Set(entries(BODIES, id => BODIES.find(b => b.id === id)!.R).map(x => x.id))
describe('guided tours', () => {
  it('every stop points to something that exists, with text in both languages', () => {
    for (const t of TOURS) for (const s of t.stops) {
      if ('story' in s) { expect(films.has(s.story), s.story).toBe(true); expect(known.has(s.of)).toBe(true) } else if ('fly' in s) { expect(FLIGHTS[s.fly][s.n], s.fly + s.n).toBeTruthy(); expect(s.sec, s.fly + s.n).toBeGreaterThan(s.text.it.length / 28) }
      else if ('shot' in s) { const p = PICS.find(x => x.id === s.shot)!; expect(p, s.shot).toBeTruthy(); expect(s.sec, s.shot).toBeGreaterThan((s.text ?? p.text).it.length / 28) }
      else if ('sky' in s) { expect(CONS.some(c => c.id === s.sky), s.sky).toBe(true); for (const k of ['it', 'en'] as const) expect(s.text[k].length).toBeGreaterThan(30); expect(s.sec, s.name.en).toBeGreaterThan(s.text.it.length / 28) }
      else { expect(known.has(s.see), s.see).toBe(true); if (s.at) { expect(s.dist, s.see).toBeGreaterThan(BODIES.find(b => b.id === s.see)!.R * 1.5); expect(Math.abs(s.at[0])).toBeLessThanOrEqual(90) } for (const k of ['it', 'en'] as const) { expect(s.name[k].length).toBeGreaterThan(2); expect(s.text[k].length).toBeGreaterThan(30) } expect(s.sec, s.name.en).toBeGreaterThan(s.text.it.length / 28) } } })
  it('a cut film ends where its next chapter starts', () => { const st = (g: number) => ({ g, cam: g * 10, sec: 1, name: { it: '', en: '' }, text: { it: '', en: '' } }), c = cutStory({ steps: [st(1), st(2), st(3)], end: { g: 9, cam: 9 } } as any, 0, 2); expect(c.steps.length).toBe(2); expect(c.end.g).toBe(3) })
  it('every tour still has something to show without its photographs', () => { for (const t of TOURS) { const s = withoutPics(t).stops; expect(s.length, t.id).toBeGreaterThan(3); expect(s.some(x => 'shot' in x)).toBe(false) } })
  it('chapters follow the stops', () => { const c = chapters(TOURS.find(t => t.id === 'lands')!, () => undefined); expect(c.map(x => x.stop)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]) })
})
