import { describe, expect, it } from 'vitest'
import { VESSELS, cabins, pieces, vesselAbout, vesselName, vesselWords } from './cabins'
import { roomAt, within } from './inside'
import { JOURNEYS } from './journeys'
import { PICS } from './missions'
type V = [number, number, number]
describe('ships that can be visited', () => {
  it('each belongs to a mission, and can be found by the names people know', () => { for (const id of VESSELS) { expect(JOURNEYS.some(j => j.id === id), id).toBe(true); for (const l of [vesselName(id), vesselAbout(id).text, vesselAbout(id).when]) for (const g of ['it', 'en'] as const) expect(l[g].length).toBeGreaterThan(4) } expect(vesselName('apollo11').it).toBe('Columbia ed Eagle'); expect(cabins('apollo8').map(r => r.out)).toEqual([undefined]); expect(pieces('apollo8').length).toBe(2); expect(vesselWords('apollo13')).toContain('aquarius'); expect(vesselWords('apollo11')).toContain('modulo lunare') })
  it('one stops and looks from free space, and spots have texts and photographs', () => { for (const id of VESSELS) for (const r of cabins(id)) { const free = (p: V) => Math.hypot(...within(p, [r]).map((x, i) => x - p[i])) < .02; expect(roomAt(r.stop, [r])).toBe(r.id); expect(free(r.stop), id + r.id).toBe(true); expect(new Set(r.spots.map(s => s.id)).size).toBe(r.spots.length); for (const s of r.spots) { expect(free(s.from), id + r.id + s.id).toBe(true); if (s.pic) expect(PICS.some(p => p.id === s.pic), s.id).toBe(true); for (const g of ['it', 'en'] as const) { expect(s.name[g].length, s.id).toBeGreaterThan(3); expect(s.text[g].length, id + s.id).toBeLessThan(290) } } } })
  it('the way through the tunnel stays inside, on both sides', () => { for (const id of VESSELS) for (const r of cabins(id)) { if (!r.out) continue; expect(cabins(id).find(x => x.id === r.out!.to)?.out?.to).toBe(r.id); const l = [r.stop, ...r.out.way]; for (let i = 1; i < l.length; i++) for (let k = 0; k <= 20; k++) { const p = l[i].map((x, j) => l[i - 1][j] + (x - l[i - 1][j]) * k / 20) as V, q = within(p, [r]); expect(Math.hypot(...q.map((x, j) => x - p[j])), `${id} ${r.id} ${p}`).toBeLessThan(.16) } } })
  it('parts lead to rooms that exist', () => { for (const id of VESSELS) for (const p of pieces(id)) { if (p.room) expect(cabins(id).some(r => r.id === p.room)).toBe(true); expect(p.text.it.length).toBeLessThan(290) } })
})
