import { describe, it, expect } from 'vitest'
// @ts-expect-error the tests run in Node, the types are for the browser
import { readFileSync } from 'fs'
// @ts-expect-error same
import { gunzipSync } from 'zlib'
import { findCities, parseCities } from './cities'
const L = parseCities(gunzipSync(readFileSync('public/names/cities.bin')).toString('utf8')), top = (q: string) => findCities(L, q)[0]
describe('towns for the sky of tonight', () => {
  it('holds sensible places', () => { expect(L.length).toBeGreaterThan(40000); for (const c of L) if (!c.n || !/^[A-Z]{2}$/.test(c.cc) || !(Math.abs(c.lat) <= 90) || !(Math.abs(c.lon) <= 180)) throw new Error(JSON.stringify(c)) })
  it('finds them by either name, with or without accents', () => { for (const [q, n, cc] of [['torino', 'Turin', 'IT'], ['Turin', 'Turin', 'IT'], ['forli', 'Forlì', 'IT'], ["l'aquila", 'L’Aquila', 'IT'], ['reggio emilia', 'Reggio nell’Emilia', 'IT'], ['parigi', 'Paris', 'FR'], ['monaco di bav', 'Munich', 'DE'], ['sao paulo', 'São Paulo', 'BR'], ['cortina', 'Cortina d’Ampezzo', 'IT']]) { const c = top(q); expect(c?.cc, q).toBe(cc); expect(c.n.replace(/'/g, '’'), q).toBe(n) } })
  it('puts the exact name before longer ones', () => { expect(top('Asti').n).toBe('Asti'); expect(top('Como').n).toBe('Como'); expect(top('Pisa').adm).toBe('PI'); expect(top('san giovanni ct').adm).toBe('CT') })
})
