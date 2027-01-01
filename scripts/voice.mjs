// Texts the guided tours and the missions read aloud, taken from the running app and from its data: node scripts/voice.mjs <url> <outDir> writes voice.json there. scripts/voice.py turns it into public/voice/*.mp3 and src/data/voice.json.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { writeFileSync } from 'fs'
const [, , url, out] = process.argv, br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await (await br.newContext({ viewport: { width: 400, height: 300 } })).newPage(); pg.setDefaultTimeout(120000)
/** The same as in src/data/voice.ts. */
const voiceKey = s => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995) } return (a >>> 0).toString(36) + (b >>> 0).toString(36) }
/** Title and text, the same as in src/data/voice.ts. */ const told = (c, g) => `${c.name[g]}${/[.!?…]$/.test(c.name[g]) ? '' : '.'} ${c.text[g]}`
await pg.goto(url + '/?lang=it&q=low'); await pg.waitForFunction(() => window.__universe && window.__deep && window.__universe.view.cat === 3); await pg.evaluate(() => { window.__universe.loop = () => {} })
const ids = await (async () => { await pg.getByRole('button', { name: 'Tour guidati' }).first().click(); await pg.waitForSelector('.tour'); return pg.locator('.tour').count() })(), tours = await pg.evaluate(async () => { const e = window.__universe, o = {}; for (const id of ['sizes', 'sun', 'edge', 'earth', 'small', 'lands', 'moons', 'holes', 'sky']) o[id] = e.tourChapters(id).map(c => ({ name: c.name, text: c.text, sec: c.sec })); return o }); if (ids !== Object.keys(tours).length) throw new Error('a tour is missing from the list here')
const L = {}; for (const [tour, ch] of Object.entries(tours)) for (const c of ch) for (const g of ['it', 'en']) L[voiceKey(told(c, g))] = { g, tour, sec: c.sec, name: c.name[g], text: c.text[g] }
const dev = await createServer({ configFile: false, cacheDir: '/tmp/vite', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } }), { JOURNEYS } = await dev.ssrLoadModule('/src/data/journeys.ts'), { SAGAS } = await dev.ssrLoadModule('/src/data/sagas.ts')
for (const j of [...JOURNEYS, ...SAGAS]) for (const s of j.steps) for (const g of ['it', 'en']) L[voiceKey(told(s, g))] ??= { g, mission: j.id, sec: s.sec, name: s.name[g], text: s.text[g] }
writeFileSync(out + '/voice.json', JSON.stringify(L, null, 1)); const l = Object.values(L); console.log(l.length, 'texts', l.reduce((a, x) => a + x.text.length, 0), 'letters'); await br.close(); await dev.close(); process.exit(0)
