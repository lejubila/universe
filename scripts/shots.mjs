// Visual check in headless Chromium: node scripts/shots.mjs <outDir> [quality] [only,...]
import { chromium } from 'playwright'; import http from 'http'; import { readFile } from 'fs/promises'; import { extname } from 'path'
const out = process.argv[2], Q = process.argv[3] ?? 'low', only = process.argv[4]?.split(',')
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' }
const srv = http.createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); try { const b = await readFile('dist' + (p === '/' ? '/index.html' : p)); r.writeHead(200, { 'content-type': T[extname(p) || '.html'] ?? 'application/octet-stream' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(4599)
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const pg = await br.newPage({ viewport: { width: 1280, height: 720 } }); let bad = 0
pg.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) { bad++; console.log('[' + m.type() + ']', m.text().slice(0, 900)) } }); pg.on('pageerror', e => { bad++; console.log('[pageerror]', e.message, e.stack?.split('\n')[1]) })
const t0 = Date.now(); await pg.goto(`http://localhost:4599/?lang=it&q=${Q}`); await pg.waitForFunction(() => window.__universe, null, { timeout: 90000 }); console.log('ready', Date.now() - t0, 'ms')
await pg.evaluate(() => { const e = window.__universe; e.adaptive = false; e.loop = () => {}; e.real = e.composer.render.bind(e.composer)
  window.adv = n => { const c = e.composer, r = c.render; c.render = () => {}; for (let i = 0; i < n; i++) e.tick(.05); c.render = r }
  window.draw = async () => { for (let k = 0; k < 3; k++) { e.composer.render = () => {}; e.tick(.001); delete e.composer.render; await Promise.allSettled([...e.tex.values()]) } e.tick(.001); e.emit(); await new Promise(r => setTimeout(r, 0)) } })
const want = n => !only || only.includes(n)
const shot = async n => { if (!want(n)) return; const t = Date.now(); await pg.evaluate(() => window.draw()); await pg.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); console.log(n, Date.now() - t, 'ms') }
const shot_ = async n => { await pg.evaluate(() => window.draw()); await pg.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); console.log(n) }
const fly = async (id, zoom, yaw = 0) => pg.evaluate(([id, z, y]) => { const e = window.__universe; if (e.focus !== id || e.onShip) e.flyTo(id); window.adv(160); if (z) e.gDist = e.bodies.get(id).def.R * z; e.gYaw += y; window.adv(60) }, [id, zoom, yaw])
if (want('earth')) { await fly('earth', 0); await shot('earth') }
for (const [n, id, z, y] of [['earthlow', 'earth', 1.12, 0], ['earthnight', 'earth', 3, 1.5], ['moon', 'moon', 0, 0], ['moonlow', 'moon', 1.08, .3], ['mars', 'mars', 0, 0], ['jupiter', 'jupiter', 0, 0], ['saturn', 'saturn', 0, 0], ['sun', 'sun', 0, 0], ['titan', 'titan', 0, 0], ['pluto', 'pluto', 0, 0], ['solar', 'sun', 1800, 0], ['proximab', 'proximab', 0, 0]]) if (want(n)) { await fly(id, z, y); if (n === 'solar') await pg.evaluate(() => { const e = window.__universe; e.gPitch = .6; window.adv(60) }); await shot(n) }
for (const s of ['probe', 'torch', 'warp']) if (want(s)) { await fly('earth', 0); await pg.evaluate(() => window.__universe.emit()); await pg.getByRole('button', { name: 'Viaggia' }).click(); await pg.evaluate(s => { window.__universe.park(s); window.adv(120); window.__universe.emit() }, s); await shot(s)
  await pg.getByRole('button', { name: /^Parti per/ }).click(); await pg.evaluate(() => window.adv(1)); for (const [k, n] of [['a', 130], ['b', 470], ['c', 640]]) { await pg.evaluate(n => window.adv(n), n === 640 ? 700 : n); await shot(s + '_' + k) ; if (!only) continue }
  console.log(s, JSON.stringify(await pg.evaluate(() => { const v = window.__universe.view; return { f: v.focus, year: 2000 + v.day / 365.25, st: v.voyage?.state, tau: v.voyage?.tau / 31557600 } })))
  await pg.getByRole('button', { name: /^Esplora/ }).click() }
if (want('ui')) {
  await fly('earth', 0); await pg.evaluate(() => window.__universe.emit()); await pg.getByRole('button', { name: 'EN' }).click(); await pg.getByRole('searchbox').fill('eu'); await shot_('search'); await pg.getByRole('searchbox').press('Enter'); await pg.evaluate(() => window.adv(160)); await pg.getByRole('button', { name: 'Settings' }).click(); await shot_('menu_en')
  const st = await pg.evaluate(() => { const e = window.__universe, s = e.stars.find(x => x.n === 'Betelgeuse'); e.flyTo(e.ensureStar(s)); window.adv(200); return e.view.focus }); console.log('star', st); await pg.getByRole('button', { name: 'Settings' }).click(); await shot_('betelgeuse')
  await pg.setViewportSize({ width: 390, height: 844 }); await fly('mars', 0); await shot_('mob'); await pg.getByRole('button', { name: 'Travel' }).click(); await pg.evaluate(() => window.adv(120)); await shot_('mob_plan'); await pg.getByRole('button', { name: /^Depart/ }).click(); await pg.evaluate(() => window.adv(300)); await shot_('mob_fly')
  console.log('abort', await pg.evaluate(() => { const e = window.__universe; e.abort(); window.adv(160); return [e.focus, e.view.voyage, e.ship] })) }
console.log('problems:', bad); await br.close(); srv.close()
