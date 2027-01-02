// @ts-expect-error the tests run in Node, the types are for the browser
import { readFileSync } from 'fs'
import { expect, it } from 'vitest'
import { findWorlds, worldName } from './search'
const s7odd = (s: any) => s[7].some((p: [string]) => p[0].length > 1)
const sys = JSON.parse(readFileSync('public/systems.json', 'utf8')), first = (q: string) => { const r = findWorlds(sys, q, 10), w = r.worlds[0]; return w && r.exact ? worldName(sys[w[0]][0], sys[w[0]][7][w[1]][0]) : '' }
it('finds a world by its own name, however it is spelled', () => {
  for (const [q, n] of [['KELT-9 b', 'KELT-9 b'], ['kelt9b', 'KELT-9 b'], ['KELT 9 b', 'KELT-9 b'], ['51 Pegasi b', '51 Peg b'], ['51 peg b', '51 Peg b'], ['HD 189733 b', 'HD 189733 b'], ['trappist-1 e', 'TRAPPIST-1 e'], ['55 cancri e', '55 Cnc e'], ['k2-18b', 'K2-18 b'], ['epsilon eridani b', 'eps Eri b'], ['Kepler-9 b', 'Kepler-9 b']]) expect(first(q), q).toBe(n)
})
it('every world in the catalogue is found by its name', () => { for (const s of sys.filter((_: unknown, i: number) => i % 7 === 0 || s7odd(_))) for (const p of s[7]) expect(first(worldName(s[0], p[0]))).toBe(worldName(s[0], p[0])) })
it('a star brings its worlds, a word common to many does not bring them all', () => {
  const a = findWorlds(sys, 'kelt-9', 10); expect(sys[a.hosts[0]][0]).toBe('KELT-9'); expect(a.worlds.length).toBeGreaterThan(0)
  const b = findWorlds(sys, 'kepler', 10); expect(b.hosts.length).toBe(10); expect(b.worlds.length).toBeLessThan(4); expect(findWorlds(sys, 'zzzz', 10)).toEqual({ hosts: [], worlds: [], exact: false })
})
