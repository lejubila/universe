/** How evenly the ground runs under the Apollo landings and take-offs: node scripts/flow.mjs <url> <out> [ids] */
import { chromium } from 'playwright'
const [,, url, , only] = process.argv, ids = only ? only.split(',') : ['apollo10', 'apollo11', 'apollo12', 'apollo14', 'apollo15', 'apollo16', 'apollo17']
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), cx = await br.newContext({ locale: 'it-IT', viewport: { width: 412, height: 823 }, isMobile: true, hasTouch: true }), pg = await cx.newPage(); pg.setDefaultTimeout(180000); let bad = 0
for (const id of ids) {
  await pg.goto(url + '/it/?mission=' + id); await pg.waitForFunction(id => window.__universe?.film?.s.body === id, id); await pg.waitForTimeout(3000)
  const out = await pg.evaluate(async () => { const e = window.__universe; cancelAnimationFrame(e.raf); e.loop = () => {}; const S = e.film.s.steps, out = [], real = e.composer.render.bind(e.composer), V = e.cam.position.constructor
    const it = S.map((s, i) => i).filter(i => S[i].scene.at === 'probe' && S[i].scene.look === 'moon' && (S[i].scene.flow || Math.abs(S[i].scene.ease ?? 1) !== 1))
    for (const i of it) { e.chapter(i); e.composer.render = () => {}; for (let k = 0; k < 400 && !e.bodies.get('moon').dem; k++) { e.tick(1e-4); await new Promise(r => setTimeout(r, 50)) } e.chapter(i); const P = []; const n = Math.floor(S[i].sec * 60) - 3
      for (let k = 0; k < n; k++) { e.tick(1 / 60); const m = e.bodies.get('moon'), q = m.q.clone().invert(), o = new V(-m.rel[0], -m.rel[1], -m.rel[2]).applyQuaternion(q), R = m.def.R; const h = o.length() - R - e.groundAt(m, [-m.rel[0], -m.rel[1], -m.rel[2]], 0), l = o.length(), c = o.normalize(), v = new V(...m.rel).applyQuaternion(e.cam.quaternion.clone().invert()); P.push([c.x * R, c.y * R, c.z * R, h, v.x, v.y, v.z, l]) }
      const st = [], jr = [], up = [], turn = []; for (let k = 4; k < P.length; k++) { const d = j => P[k][j] - P[k - 1][j], g = Math.max(P[k][3], .02); st.push(Math.hypot(d(0), d(1), d(2)) / g); jr.push(Math.hypot(...[0, 1, 2].map(j => P[k][j] - 2 * P[k - 1][j] + P[k - 2][j])) / g); up.push(Math.abs(P[k][7] - 2 * P[k - 1][7] + P[k - 2][7]) / g); turn.push(Math.hypot(...[4, 5, 6].map(j => P[k][j] / P[k][7] - 2 * P[k - 1][j] / P[k - 1][7] + P[k - 2][j] / P[k - 2][7]))) }
      const at = f => { const k = Math.floor((P.length - 1) * f); return [+P[k][3].toFixed(3), +((st[Math.min(k, st.length - 1)]) * 60).toFixed(2)] }
      out.push({ step: i + 1, sec: S[i].sec, dem: !!e.bodies.get('moon').dem, radps: +(Math.max(...st) * 60).toFixed(2), jerk: +Math.max(...jr).toFixed(4), bounce: +Math.max(...up).toFixed(4), turn: +(Math.max(...turn) * 57.3).toFixed(3), 'alt,rad/s': [0, .1, .25, .5, .75, .9, 1].map(at) }) }
    e.composer.render = real; return out })
  for (const o of out) { const wrong = !o.dem || o.radps > 2.5 || o.jerk > .006 || o.bounce > .006 || o.turn > .05; if (wrong) bad++; console.log(id, wrong ? 'BAD' : 'ok', JSON.stringify(o)) }
}
console.log('problems', bad); await br.close()
