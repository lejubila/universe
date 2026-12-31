import { describe, expect, it } from 'vitest'
import { ROOMS as STATION, doors as doorsOf, roomAt as at, route as way, within as near } from './inside'
import { PALACE } from './palace'
import { PICS } from './missions'
type V = [number, number, number]
for (const [house, ROOMS] of [['the Space Station', STATION], ['Tiangong', PALACE]] as const) {
const within = (p: V) => near(p, ROOMS), roomAt = (p: V) => at(p, ROOMS), route = (a: string, b: string) => way(a, b, ROOMS), doors = (id: string) => doorsOf(id, ROOMS), free = (p: V) => Math.hypot(...within(p).map((x, i) => x - p[i])) < .16
describe('inside ' + house, () => {
  it('one stops in free space, in the right room, and spots have texts and photographs', () => { for (const r of ROOMS) { expect(roomAt(r.stop), r.id).toBe(r.id); expect(free(r.stop), r.id).toBe(true); for (const s of r.spots) { expect(free(s.from), s.id).toBe(true); expect(roomAt(s.from), s.id).toBe(r.id); if (s.pic) expect(PICS.some(p => p.id === s.pic), s.id).toBe(true); for (const g of ['it', 'en'] as const) { expect(s.name[g].length, s.id).toBeGreaterThan(3); expect(s.text[g].length, s.id).toBeLessThan(260) } } } })
  it('every way between two rooms stays inside', () => { for (const a of ROOMS) for (const b of ROOMS) { if (a === b) continue; const l = [a.stop, ...route(a.id, b.id)]; expect(l[l.length - 1], a.id + b.id).toEqual(b.stop); for (let i = 1; i < l.length; i++) for (let k = 0; k <= 20; k++) { const p = l[i].map((x, j) => l[i - 1][j] + (x - l[i - 1][j]) * k / 20) as V; expect(free(p), `${a.id} ${b.id} ${p}`).toBe(true) } } })
  it('every room can be reached through doors', () => { const seen = new Set([ROOMS[0].id]); for (const id of seen) for (const d of doors(id)) seen.add(d.id); expect(seen.size).toBe(ROOMS.length) })
})
}
describe('the two stations', () => it('have no room or thing by the same name', () => { const n = [...STATION, ...PALACE].flatMap(r => [r.id, ...r.spots.map(s => r.id + '/' + s.id)]); expect(new Set(n).size).toBe(n.length) }))
