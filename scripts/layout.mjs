// Checks that nothing in the trip planner is hidden under the sticky button: node scripts/layout.mjs <url> <outDir>
import { chromium } from 'playwright'
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0
for (const lang of ['it', 'en']) for (const [w, h] of [[1280, 720], [390, 844]]) {
  const pg = await br.newPage({ viewport: { width: w, height: h } }); pg.on('pageerror', e => { bad++; console.log(e.message) }); await pg.goto(`${process.argv[2]}/?lang=${lang}&q=low`); await pg.waitForFunction(() => window.__universe, null, { timeout: 60000 })
  await pg.evaluate(() => { window.__universe.loop = () => {} }); await pg.getByRole('button', { name: lang === 'it' ? 'Viaggia' : 'Travel' }).click()
  const r = await pg.evaluate(() => { const b = q => document.querySelector(q).getBoundingClientRect(), go = b('.plan>.go').top; return { film: go - b('.plan .row').bottom, data: go - b('.plan .grid').bottom, wide: document.querySelector('.plan').scrollWidth - document.querySelector('.plan').clientWidth } })
  const ok = r.film >= 0 && r.data >= 0 && r.wide <= 0; if (!ok) bad++; console.log(lang, w + 'x' + h, ok ? 'ok' : 'HIDDEN', JSON.stringify(r)); await pg.screenshot({ path: `${process.argv[3]}/plan_${lang}_${w}.png`, timeout: 60000 }); await pg.close() }
await br.close(); process.exit(bad ? 1 : 0)
