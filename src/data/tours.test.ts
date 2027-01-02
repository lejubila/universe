// @ts-expect-error: no Node types in this project
import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
import { STAR_LIFE } from '../sim/life'
import { BODIES } from './bodies'
import { DEEP } from './deep'
import { CONS } from './constellations'
import { PICS } from './missions'
import { FLIGHTS } from './flights'
import { TOURS, chapters, cutStory, withoutPics } from './tours'
import { entries } from './stories'
import { ROW, measure } from './sizes'
import { JOURNEYS } from './journeys'
import { SAGAS } from './sagas'
import SECS from './voice.json'
import { filmSteps } from './films'
import { MORE } from './more'
import { told, voiceKey, voiceSecs } from './voice'
const files = import.meta.glob('../../public/voice/*.mp3', { query: '?url' })
const known = new Set([...BODIES, ...DEEP].map(b => b.id)), films = new Set(entries(BODIES, id => BODIES.find(b => b.id === id)!.R).map(x => x.id))
describe('guided tours', () => {
  it('every stop points to something that exists, with text in both languages', () => {
    for (const t of TOURS) for (const s of t.stops) {
      if ('story' in s) { expect(films.has(s.story), s.story).toBe(true); expect(known.has(s.of) || !!STAR_LIFE[s.of.slice(1)]).toBe(true) } else if ('fly' in s) { expect(FLIGHTS[s.fly][s.n], s.fly + s.n).toBeTruthy(); expect(s.sec, s.fly + s.n).toBeGreaterThan(s.text.it.length / 28) }
      else if ('shot' in s) { const p = PICS.find(x => x.id === s.shot)!; expect(p, s.shot).toBeTruthy(); expect(s.sec, s.shot).toBeGreaterThan((s.text ?? p.text).it.length / 28) }
      else if ('size' in s) { expect(ROW.some(x => x.id === s.size), s.size).toBe(true); for (const k of ['it', 'en'] as const) { expect(s.name[k].length).toBeGreaterThan(2); expect(s.text[k].length).toBeGreaterThan(30) } expect(s.sec, s.name.en).toBeGreaterThan(s.text.it.length / 28) }
      else if ('sky' in s) { expect(CONS.some(c => c.id === s.sky), s.sky).toBe(true); for (const k of ['it', 'en'] as const) expect(s.text[k].length).toBeGreaterThan(30); expect(s.sec, s.name.en).toBeGreaterThan(s.text.it.length / 28) }
      else { if (s.at) { expect(s.dist, s.see).toBeGreaterThan(BODIES.find(b => b.id === s.see)!.R * 1.5); expect(Math.abs(s.at[0])).toBeLessThanOrEqual(90) } for (const k of ['it', 'en'] as const) { expect(s.name[k].length).toBeGreaterThan(2); expect(s.text[k].length).toBeGreaterThan(30) } expect(s.sec, s.name.en).toBeGreaterThan(s.text.it.length / 28) } } })
  it('every comment has its narration: after changing a text run scripts/voice.mjs and voice.py', () => { // the films are checked by scripts/tours.mjs
    for (const t of TOURS) for (const c of chapters(t, () => undefined)) for (const g of ['it', 'en'] as const) { const s = told(c, g), n = voiceSecs(s); expect(n, s).toBeGreaterThan(s.length / 25); expect(n, s).toBeLessThan(s.length / 7) }
    for (const j of [...JOURNEYS, ...SAGAS]) for (const s of j.steps) for (const g of ['it', 'en'] as const) expect(voiceSecs(told(s, g)), j.id + ' ' + told(s, g)).toBeGreaterThan(told(s, g).length / 25)
    for (const k of Object.keys({ ...SECS.tours, ...SECS.missions })) expect(`../../public/voice/${k}.mp3` in files, k).toBe(true); expect(voiceKey('Terra')).not.toBe(voiceKey('Terre'))
  })
  it('every chapter of the births and ends has its narration, whatever the star', () => {
    const L = filmSteps(); expect(L.length).toBeGreaterThan(70); for (const s of L) for (const g of ['it', 'en'] as const) { const x = told(s, g); expect(voiceSecs(x), x).toBeGreaterThan(x.length / 25) }
    for (const k of Object.keys(SECS.films)) expect(`../../public/voice/${k}.mp3` in files, k).toBe(true)
  })
  it('a cut film ends where its next chapter starts', () => { const st = (g: number) => ({ g, cam: g * 10, sec: 1, name: { it: '', en: '' }, text: { it: '', en: '' } }), c = cutStory({ steps: [st(1), st(2), st(3)], end: { g: 9, cam: 9 } } as any, 0, 2); expect(c.steps.length).toBe(2); expect(c.end.g).toBe(3) })
  it('every tour still has something to show without its photographs', () => { for (const t of TOURS) { const s = withoutPics(t).stops; expect(s.length, t.id).toBeGreaterThan(3); expect(s.some(x => 'shot' in x)).toBe(false) } })
  it('the row of sizes grows, and its stops go through it in order', () => { for (let i = 1; i < ROW.length; i++) { const w = (x: typeof ROW[0]) => x.kind === 'photo' ? x.wide! : x.r; expect(w(ROW[i]), ROW[i].id).toBeGreaterThan(w(ROW[i - 1])) }; const at = TOURS.find(t => t.id === 'sizes')!.stops.map(s => ROW.findIndex(x => 'size' in s && x.id === s.size)); expect([...at].sort((a, b) => a - b)).toEqual(at); expect(at[at.length - 1]).toBe(ROW.length - 1); const w = (id: string, g: 'it' | 'en') => measure(ROW.find(x => x.id === id)!, g); expect(w('earth', 'it')).toBe('12.740 km'); expect(w('moon', 'en')).toBe('3,475 km'); expect(w('sun', 'it')).toBe('1,39 milioni di km'); expect(w('ton618', 'en')).toBe('about 240 billion km'); expect(w('milkyway', 'it')).toBe('circa 104.000 anni luce'); expect(w('ring', 'en')).toBe('about 1.1 light years') })
  it('chapters follow the stops', () => { const c = chapters(TOURS.find(t => t.id === 'lands')!, () => undefined); expect(c.map(x => x.stop)).toEqual([...Array(14).keys()]) })
  it('every stop has its further reading, of a readable length', () => { for (const t of TOURS) { expect(MORE[t.id]?.length, t.id).toBe(t.stops.length); for (const m of MORE[t.id]) for (const g of ['it', 'en'] as const) { expect(m[g].length, m.en).toBeGreaterThan(110); expect(m[g].length, m.en).toBeLessThan(340) } } expect(Object.keys(MORE).length).toBe(TOURS.length) })
  it('the worlds of other stars are in the catalogue', () => { const S = JSON.parse(readFileSync('public/systems.json', 'utf8')) as [string, number[], number, number, number, number, number, [string][]][]; for (const t of TOURS) for (const s of t.stops) if ('see' in s && !known.has(s.see)) { const [n, p] = s.see.split('/'), y = n[0] === '*' ? null : S.find(x => x[0] === n); if (y === null) expect(STAR_LIFE[n.slice(1)], n).toBeTruthy(); else { expect(y, n).toBeTruthy(); if (p) expect(y!.at(7) instanceof Array && (y![7] as [string][]).some(x => x[0] === p), s.see).toBe(true) } } })
})
