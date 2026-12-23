// Guided tours: runs each one to the end, shoots every chapter, then tries the controls. node tours.mjs <url> <folder> [phone] [ids]
import { createRequire } from 'module'
const { chromium } = createRequire('/app/')('playwright')
const [, , url, out, ...rest] = process.argv, phone = rest.includes('phone'), only = rest.find(x => x !== 'phone')?.split(','), problems = []
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const pg = await (await br.newContext(phone ? { viewport: { width: 393, height: 760 }, isMobile: true, hasTouch: true } : { viewport: { width: 1000, height: 620 } })).newPage(); pg.setDefaultTimeout(180000); pg.on('pageerror', e => problems.push(e.message))
await pg.goto(url + '/?lang=it&q=low'); await pg.waitForFunction(() => window.__universe && window.__deep && window.__universe.view.cat === 3)
await pg.evaluate(() => { const e = window.__universe; e.adaptive = false; e.loop = () => {}; const r = e.composer.render.bind(e.composer); e.composer.render = () => {}; window.run = n => { for (let i = 0; i < n; i++) e.tick(.05) }; window.draw = async () => { for (let i = 0; i < 40; i++) { e.composer.render = () => {}; e.tick(.001); await new Promise(f => setTimeout(f, 25)) } e.composer.render = r; e.tick(.001); e.composer.render = () => {} } })
const st = () => pg.evaluate(() => { const e = window.__universe, v = e.view, b = e.bodies.get(v.focus); return { tour: v.tour && { id: v.tour.id, i: v.tour.i, n: v.tour.ch.length, f: v.tour.f, done: v.tour.done, paused: v.tour.paused, name: v.tour.ch[v.tour.i].name.it }, focus: v.focus, gyr: +(v.day / 365.25e9).toFixed(3), gone: v.gone, px: Math.round(b.px), trans: !!e.trans } })
await pg.click('.tourbtn'); await pg.waitForSelector('.tour'); await pg.screenshot({ path: `${out}/tour_list${phone ? '_ph' : ''}.png` }); const names = await pg.locator('.tour b').allTextContents(); console.log(names.join(' | ')); await pg.click('.tours header button')
const ids = ['sun', 'edge', 'earth', 'lands', 'moons', 'holes']
for (const [k, id] of ids.entries()) { if (only && !only.includes(id)) continue
  await pg.click('.tourbtn'); await pg.locator('.tour').nth(k).click(); let last = -1, T = 0, s
  for (; T < 420; T += 1) { s = await st(); if (!s.tour) { problems.push(id + ' ended by itself at ' + last); break } if (s.tour.done) break
    if (s.tour.i !== last && !s.trans) { if (s.tour.i !== last + 1) problems.push(`${id} chapter ${last} -> ${s.tour.i}`); last = s.tour.i; await pg.evaluate(() => run(60)); s = await st(); await pg.evaluate(() => draw()); T += 5; if (s.gone) problems.push(`${id} ${last} gone`); console.log(id, `${last + 1}/${s.tour.n}`, s.tour.name, '|', s.focus, s.gyr, 'Gyr px', s.px, 'f', s.tour.f.toFixed(2)); await pg.screenshot({ path: `${out}/tour${phone ? '_ph' : ''}_${id}_${String(last).padStart(2, '0')}.png` }) }
    await pg.evaluate(() => run(20)) }
  if (s.tour && !s.tour.done) problems.push(id + ' never ends'); console.log(id, 'length', T, 's') }
const B = n => pg.locator('.film .acts button').nth(n)
await pg.evaluate(() => { window.__universe.playTour('sun'); run(100) }); await B(2).click(); let s = await st(); if (s.tour.i !== 1) problems.push('forward in film'); await B(1).click(); s = await st(); if (s.tour.i !== 0) problems.push('back in film')
await B(0).click(); const a = await st(); await pg.evaluate(() => run(100)); s = await st(); if (!s.tour.paused || Math.abs(s.tour.f - a.tour.f) > 1e-6) problems.push('pause'); await B(0).click()
await pg.evaluate(() => { window.__universe.tourGo(6); run(200) }); await B(1).click(); s = await st(); if (s.tour.i !== 5 || !(await pg.evaluate(() => !!window.__universe.film))) problems.push('back into a film'); await pg.evaluate(() => { window.__universe.tourGo(8); run(100); window.__universe.flyTo('mars'); run(100) }); s = await st(); if (s.tour || s.focus !== 'mars') problems.push('a trip elsewhere should end the tour')
await pg.evaluate(() => { window.__universe.playTour('edge'); run(100) }); await B(3).click(); s = await st(); if (s.tour) problems.push('close')
console.log('problems', JSON.stringify(problems)); await br.close()
