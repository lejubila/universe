import { describe, it, expect } from 'vitest'
// @ts-expect-error the tests run in Node, the types are for the browser
import { existsSync, readFileSync } from 'fs'
import { SITE, siteFiles } from './pages'
const F = siteFiles(readFileSync('index.html', 'utf8')), P = Object.entries(F).filter(([f]) => f.endsWith('.html'))
describe('pages for search engines', () => {
  it('each has its own title, description and address, and nothing left blank', () => { expect(P.length).toBeGreaterThan(150); const T = new Set<string>(); for (const [f, h] of P) { const t = /<title>(.*?)<\/title>/.exec(h)?.[1] ?? '', d = /name="description" content="(.*?)"/.exec(h)?.[1] ?? '', c = /rel="canonical" href="(.*?)"/.exec(h)?.[1]; expect(t.length, f).toBeGreaterThan(15); expect(d.length, f).toBeGreaterThan(50); expect(d.replace(/&\w+;/g, '-').length, f).toBeLessThanOrEqual(160); expect(c, f).toBe(SITE + f.replace(/index\.html$/, '')); expect(h, f).not.toMatch(/undefined|NaN|\[object|<!--(head|read)-->/); if (f !== 'index.html') { expect(T.has(t), t).toBe(false); T.add(t) } } })
  it('links and pictures lead somewhere', () => { for (const [f, h] of P) { const here = new URL((/<base href="(.*?)"/.exec(h)?.[1] ?? '.'), 'http://x/' + f); for (const [, u] of h.matchAll(/(?:href|src)="(?!https?:|data:|#|\/)([^"]+)"/g)) { const p = decodeURI(new URL(u, here).pathname).slice(1), g = p === '' || p.endsWith('/') ? p + 'index.html' : p; if (!F[g] && !existsSync('public/' + g)) throw new Error(`${f} -> ${u}`) } } })
  it('the map lists every page, and both languages point at each other', () => { for (const [f] of P) expect(F['sitemap.xml'], f).toContain(`<loc>${SITE}${f.replace(/index\.html$/, '')}</loc>`); expect(F['en/explore/mars/index.html']).toContain('hreflang="it" href="https://universe.4allis.it/it/scopri/marte/"') })
})
