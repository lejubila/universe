import { describe, it, expect } from 'vitest'
// @ts-expect-error: no Node types in this project
import { existsSync, readFileSync, readdirSync } from 'fs'
import { SHOTS } from './ground'
import { BODIES } from './bodies'
import { DEEP } from './deep'
import { PHOTOS, PICS } from './missions'
/** Width and height of a lossy WebP file. */
const size = (f: string) => { const b = readFileSync(f) as any, i = b.indexOf('VP8 ') + 14; return [b.readUInt16LE(i) & 16383, b.readUInt16LE(i + 2) & 16383] }
describe('photos from the ground', () => {
  it('each has its file, texts in both languages, a credit and a source', () => { expect(new Set(SHOTS.map(s => s.id)).size).toBe(SHOTS.length); expect(readdirSync('public/ground').length).toBe(SHOTS.length)
    for (const s of SHOTS) { expect(existsSync(`public/ground/${s.id}.webp`), s.id).toBe(true); expect(s.credit).toMatch(/^NASA/); expect(s.nasa).toMatch(/^(PIA\d{5}|jsc\d{4}e\d+)$/); for (const k of ['it', 'en'] as const) expect(s.text[k].length, s.id).toBeGreaterThan(40); expect(s.wrap ? s.hfov : 360).toBe(360) } })
  it('the angle covered from top to bottom is sensible', () => { for (const s of SHOTS) { const [w, h] = size(`public/ground/${s.id}.webp`), v = s.hfov * h / w; expect(w, s.id).toBeLessThanOrEqual(8000); expect(v, s.id).toBeGreaterThan(12); expect(v, s.id).toBeLessThan(105); expect(v * (1 - s.hor), s.id).toBeLessThan(91) } })
  it('mission photos have a file, a thumbnail, a body and a source', () => { const ids = new Set([...BODIES, ...DEEP].map(b => b.id)); expect(new Set(PICS.map(p => p.id)).size).toBe(PICS.length); expect(readdirSync('public/photos').length).toBe(PHOTOS.length + 1)
    for (const p of PHOTOS) { expect(!p.body || ids.has(p.body), p.id).toBe(true); expect(existsSync(`public/photos/${p.id}.webp`) && existsSync(`public/photos/t/${p.id}.webp`), p.id).toBe(true); expect(p.credit).toMatch(p.licence ? /NASA|ESO|EHT|ESA|JAXA|China Manned|Shujianyang|Wang Xiang/ : /NASA/); if (p.nasa.startsWith('https')) expect(p.licence || /nasa\.gov/.test(p.nasa), p.id).toBeTruthy(); for (const k of ['it', 'en'] as const) expect(p.text[k].length, p.id).toBeGreaterThan(40) } })
})
