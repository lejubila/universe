// The search box and the worlds of other stars: node scripts/find.mjs <url> <folder> [phone]. Found by name, opened with a tap and with Enter.
import { chromium } from 'playwright'
const [, , url, out, phone] = process.argv, br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await (await br.newContext(phone ? { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true } : { viewport: { width: 900, height: 640 } })).newPage(); pg.setDefaultTimeout(60000)
let bad = 0; const ck = (n, x, d = '') => { if (!x) bad++; console.log(x ? 'ok  ' : 'FAIL', n, d) }; pg.on('pageerror', e => { bad++; console.log('[pageerror]', e.message) })
await pg.goto(url + '/?lang=it&q=low'); await pg.waitForFunction(() => window.__universe && window.__deep && window.__universe.view.cat === 3)
const box = pg.locator('.finder input[type=search]').first(), rows = () => pg.locator('.list section button span').allTextContents(), name = () => pg.evaluate(() => { const e = window.__universe; return e.bodies.get(e.focus).def.name.it })
await box.fill('KELT-9 b'); let l = await rows(); ck('KELT-9 b comes first', l[0] === 'KELT-9 b', l.join()); await pg.screenshot({ path: `${out}/find${phone ? '_ph' : ''}.png` }); await pg.locator('.list section button').first().click(); await pg.waitForTimeout(300); ck('a tap opens it', await name() === 'KELT-9 b', await name())
await box.fill('kelt-9'); l = await rows(); ck('the star and its world', l.includes('KELT-9') && l.includes('KELT-9 b'), l.join())
for (const [q, n] of [['51 pegasi b', '51 Peg b'], ['trappist-1e', 'TRAPPIST-1 e'], ['proxima b', 'Proxima b'], ['marte', 'Marte'], ['trappist', 'TRAPPIST-1']]) { await box.fill(q); await box.press('Enter'); await pg.waitForTimeout(300); ck('Enter: ' + q, await name() === n, await name()) }
await box.fill('kepler'); l = await rows(); ck('a common word is not flooded', l.length < 20, l.length); await box.fill('qwertyx'); ck('nothing found says so', !(await rows()).length && /Nessun/.test(await pg.locator('.list').innerText()))
console.log('problems', bad); await br.close(); process.exit(bad ? 1 : 0)
