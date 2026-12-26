// @ts-expect-error the project has no types for node
import { readFileSync } from 'fs'
import { expect, test } from 'vitest'
import { GROUPS, histogram, resonance, rockPath, rockPos, sizeOf, unpack } from './belts'
const f = readFileSync('public/belts.bin'), R = unpack(f.buffer.slice(f.byteOffset, f.byteOffset + f.length) as ArrayBuffer), N = readFileSync('public/belts.txt', 'utf8').split('\n') as string[], at = (n: string) => N.findIndex(x => x.endsWith(' ' + n)), J = (jd: number) => jd - 2451545
test('the catalogue is whole', () => { expect(N.length).toBe(R.n); expect(R.n).toBeGreaterThan(17000); for (let k = 0; k < R.n; k++) { if (!(R.a[k] > 0 && R.e[k] >= 0 && R.e[k] < 1 && R.g[k] < 7 && sizeOf(R, k).km > .5 && sizeOf(R, k).km < 1300)) throw new Error(N[k]) } })
test('the largest have their measured size', () => { expect(sizeOf(R, at('Sedna'))).toMatchObject({ known: true }); expect(sizeOf(R, at('Sedna')).km).toBeCloseTo(995, 0) })
test('positions agree with JPL Horizons', () => { // ecliptic x, y, z in AU
  for (const [n, jd, x, y, z, tol] of [['Pallas', 2461041.5, 2.898022, -1.412616, .728354, .004], ['Pallas', 2463232.5, .534104, 1.794602, -1.28951, .03], ['Sedna', 2461041.5, 39.398217, 71.069863, -17.051536, .15], ['Sedna', 2463232.5, 33.916663, 72.290026, -16.588198, .3]] as const) { const p = rockPos(R, at(n), J(jd)); expect(Math.hypot(p[0] - x, p[1] - z, p[2] + y), n + jd).toBeLessThan(tol) } })
test('a path closes and passes through the object', () => { const k = at('Pallas'), v = rockPath(R, k, 720), p = rockPos(R, k, 9000); expect(v[0]).toBeCloseTo(v[2160], 5); let d = 9; for (let j = 0; j < 720; j++) d = Math.min(d, Math.hypot(v[j * 3] - p[0], v[j * 3 + 1] - p[1], v[j * 3 + 2] - p[2])); expect(d).toBeLessThan(.02) })
test('Jupiter keeps its gaps open', () => { const h = histogram(R, GROUPS.main, 2, 3.5, 150), near = (a: number) => h[Math.floor((a - 2) * 100)], side = (a: number) => (h[Math.floor((a - 2.06) * 100)] + h[Math.floor((a - 1.94) * 100)]) / 2; for (const [p, q] of [[3, 1], [5, 2]]) { const a = resonance(5.2044, p, q); expect(near(a), p + ':' + q).toBeLessThan(side(a) * .35) } })
