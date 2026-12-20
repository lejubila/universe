// Smoke test of the served app with its real animation loop: node scripts/live.mjs <url>
import { chromium } from 'playwright'
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await br.newPage({ viewport: { width: 640, height: 400 } }); const bad = []
pg.on('pageerror', e => bad.push(e.message)); pg.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) }); pg.on('console', m => { if (m.type() === 'error') bad.push(m.text()) })
await pg.goto(process.argv[2] + '/?lang=it&q=low'); await pg.waitForFunction(() => window.__universe, null, { timeout: 60000 })
const a = await pg.evaluate(() => [window.__universe.T, window.__universe.day]); await pg.waitForFunction(t => window.__universe.T > t + 1, a[0], { timeout: 90000 }); const b = await pg.evaluate(() => window.__universe.day)
await pg.getByRole('button', { name: 'Viaggia' }).click(); await pg.getByRole('button', { name: /^Parti per/ }).click(); await pg.waitForFunction(() => window.__universe.view.voyage?.w > .02, null, { timeout: 120000 })
console.log('loop ok', b > a[1], 'voyage running', 'problems', bad); await br.close(); process.exit(bad.length ? 1 : 0)
