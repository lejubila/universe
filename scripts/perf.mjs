// Relative frame cost on an emulated phone (software GPU: compare runs, don't read as real fps): node scripts/perf.mjs <url>
import { chromium } from 'playwright'
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const q of ['low', 'med', 'high']) {
  const cx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), pg = await cx.newPage(); pg.on('pageerror', e => console.log('ERR', e.message))
  await pg.goto(`${process.argv[2]}/?lang=it&q=${q}`); await pg.waitForFunction(() => window.__universe && window.__deep, null, { timeout: 60000 })
  console.log(q, JSON.stringify(await pg.evaluate(async () => { const e = window.__universe; e.adaptive = false; e.loop = () => {}; const gl = e.renderer.getContext(), px = new Uint8Array(4), out = { canvas: e.canvas.width + 'x' + e.canvas.height, samples: e.composer.renderTarget1.samples }
    for (const [n, id, z] of [['terra', 'earth', 0], ['lunaVicina', 'moon', 1.1], ['sgrA', 'sgra', 0], ['andromeda', 'andromeda', 0], ['orione', 'orion', 0]]) { const r = e.composer.render; e.composer.render = () => {}; e.flyTo(id); for (let i = 0; i < 160; i++) e.tick(.05); if (z) e.gDist = e.bodies.get(id).def.R * z; for (let i = 0; i < 60; i++) e.tick(.05); e.composer.render = r
      for (let i = 0; i < 8; i++) { e.tick(.001); await Promise.allSettled([...e.tex.values()]) } const f = () => { e.tick(.001); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }; f(); f(); const t = performance.now(); for (let i = 0; i < 5; i++) f(); out[n + '_ms'] = Math.round((performance.now() - t) / 5) }
    out.mappa = e.bodies.get('moon').level.uMap + 'k'; return out }))); await cx.close() }
await br.close()
