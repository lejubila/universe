import { describe, it, expect } from 'vitest'
// @ts-expect-error the tests run in Node, the types are for the browser
import { readFileSync } from 'fs'
describe('use without network', () => { it('the worker leaves the version files to the network and never answers unless asked to', () => { const s: string = readFileSync('public/sw.js', 'utf8'); expect(s).toContain("location.search === '?offline'"); expect(s.indexOf("addEventListener('fetch'")).toBeGreaterThan(s.indexOf("'?offline'")); expect(s).toMatch(/version\|offline/) }) })
