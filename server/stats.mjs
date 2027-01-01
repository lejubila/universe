// Anonymous statistics: receives what a visit explored, adds it to the totals of the day and forgets the visit. No address, no browser name and no code of a visit is ever written: the visits still open live in memory only.
// The same service also rings for the notices about the sky: see notices.mjs, which keeps its own archive, never joined to the totals. And it fetches the orbits of Tiangong and Hubble for all visitors: see orbit.mjs; and the asteroids about to pass close to the Earth: near.mjs.
// ADMIN_USER ("admin" when missing) and ADMIN_PASSWORD open the panel at /admin; without the password the panel stays shut. Data in DATA/stats.db.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { Notices, door as bell } from './notices.mjs'
import { Orbit } from './orbit.mjs'
import { Near } from './near.mjs'

const MIN = 6e4, IDLE = process.env.QUICK ? 65000 : 40 * MIN /* longer than the pause that ends a visit in the browser */, KEEP = 25 /* months */, KINDS = ['body', 'tour', 'mission', 'film', 'trip', 'ship', 'con', 'room', 'belt', 'use', 'photo']
const ID = /^[\w+.*-]{1,48}$/, HOST = /^[a-z0-9.-]{3,80}$/, PAGE = /^(it\/scopri|en\/explore)\/([a-z0-9-]{1,80}\/)?$/, BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|monitor/i
const among = (x, l) => l.includes(x) ? x : undefined, dayOf = t => new Date(t).toLocaleDateString('sv-SE')
const back = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10) }
const monthsAgo = (day, n) => { const [y, m] = day.split('-').map(Number), k = y * 12 + m - 1 - n; return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}-01` }

/** What is known about a visit, checked one field at a time: anything unexpected is dropped, never stored. */
export function read(text) {
  let m; try { m = JSON.parse(text) } catch { return null } if (!m || typeof m !== 'object') return null
  const from = typeof m.r === 'string' && HOST.test(m.r) ? m.r : ''
  if (m.p !== undefined) return typeof m.p === 'string' && PAGE.test(m.p) ? { page: m.p, from } : null
  if (typeof m.c !== 'string' || !/^[0-9a-f]{16}$/.test(m.c)) return null
  const seen = []; for (const x of Array.isArray(m.e) ? m.e.slice(0, 200) : []) if (Array.isArray(x) && KINDS.includes(x[0]) && typeof x[1] === 'string' && ID.test(x[1])) seen.push([x[0], x[1], Number.isInteger(x[2]) && x[2] >= -1 && x[2] < 100 ? x[2] : undefined])
  return { code: m.c, from, sec: Math.min(14400, Math.max(0, Math.round(Number(m.s) || 0))), times: among(m.w, ['1', '2', '6', '21']) ?? '1', gap: among(m.g, ['d', 'w', 'm', 'y']), first: among(m.u, ['d', 'dm']) ?? '', again: m.a === 1, lang: among(m.l, ['it', 'en']) ?? 'en', dev: among(m.d, ['phone', 'tablet', 'pc']) ?? 'pc', app: m.i === 1, seen }
}

export class Stats {
  open = new Map(); last = ''
  constructor(file) {
    this.db = new DatabaseSync(file); this.db.exec(`PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS tot(day TEXT, back INTEGER, kind TEXT, key TEXT, n INTEGER, PRIMARY KEY(day, kind, key, back)) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)`)
    this.put = this.db.prepare('INSERT INTO tot VALUES(?,?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n'); this.many = this.db.prepare('SELECT COUNT(*) n FROM tot WHERE day=? AND kind=?'); this.has = this.db.prepare('SELECT 1 FROM tot WHERE day=? AND kind=? AND key=?')
  }
  /** Whoever sends invented names cannot fill the disk: at most 400 different ones a day for each kind. */
  add(day, who, kind, key, n = 1) { if (n > 0 && (this.has.get(day, kind, key) || this.many.get(day, kind).n < 400)) this.put.run(day, who, kind, key, n) }
  take(m, now = Date.now()) {
    if (m.page) { const d = dayOf(now); this.add(d, 0, 'page', m.page); if (m.from) this.add(d, 0, 'pageref', m.from); return }
    let v = this.open.get(m.code); if (!v) { if (this.open.size >= 5000) return; const { seen, code, ...rest } = m; v = { ...rest, day: dayOf(now), hour: new Date(now).getHours(), seen: new Map() }; this.open.set(code, v) }
    v.t = now; v.sec = Math.max(v.sec, m.sec); for (const [k, id, at] of m.seen) { const key = k + ' ' + id, was = v.seen.get(key); if (was === undefined && v.seen.size >= 400) break; v.seen.set(key, at === undefined ? was ?? null : at === -1 || was === -1 ? -1 : Math.max(was ?? 0, at)) }
  }
  /** Visits that ended become numbers in the totals, and are gone. */
  fold(now = Date.now(), all = false) {
    const done = [...this.open].filter(([, v]) => all || now - v.t > IDLE); if (done.length) { this.db.exec('BEGIN'); try {
      for (const [, v] of done) { const who = v.times === '1' ? 0 : 1, a = (k, key, n) => this.add(v.day, who, k, key, n)
        a('sec', '', v.sec); for (const [k, at] of v.seen) { const [kind, id] = k.split(' '); if (!v.again || at === null) a(kind, id); if (at !== null) a(kind + 'at', id + '|' + (at === -1 ? 'end' : at)) }
        if (v.again) continue // the same visit going on after the page was loaded again
        a('visit', ''); a('long', v.sec < 10 ? '0' : v.sec < 60 ? '1' : v.sec < 300 ? '2' : v.sec < 900 ? '3' : '4'); if (v.first) a('day', ''); if (v.first === 'dm') a('month', ''); a('times', v.times); if (who && v.gap) a('gap', v.gap); a('lang', v.lang); a('dev', v.dev); if (v.app) a('app', ''); a('ref', v.from || '-'); a('hour', String(v.hour).padStart(2, '0')) }
      this.db.exec('COMMIT') } catch (x) { this.db.exec('ROLLBACK'); throw x } for (const [c] of done) this.open.delete(c) }
    const d = dayOf(now); if (d !== this.last) { this.last = d; this.db.prepare('DELETE FROM tot WHERE day<?').run(monthsAgo(d, KEEP)) }
  }
  report(days, now = Date.now()) {
    const to = dayOf(now), from = back(to, days - 1), was = back(from, days), q = (s, ...a) => this.db.prepare(s).all(...a), kinds = {}
    for (const r of q('SELECT kind, key, back, SUM(n) n FROM tot WHERE day>=? AND day<=? GROUP BY kind, key, back', from, to)) { const k = kinds[r.kind] ??= {}, x = k[r.key] ??= [0, 0]; x[r.back] = r.n }
    const by = {}; for (const r of q(`SELECT day, back, n FROM tot WHERE kind='visit' AND day>=? AND day<=?`, from, to)) (by[r.day] ??= [0, 0])[r.back] = r.n
    const prev = {}; for (const r of q(`SELECT kind, back, SUM(n) n FROM tot WHERE kind IN('visit','sec','day') AND day>=? AND day<? GROUP BY kind, back`, was, from)) (prev[r.kind] ??= [0, 0])[r.back] = r.n
    const since = q('SELECT MIN(day) d FROM tot')[0].d ?? to, months = q(`SELECT substr(day,1,7) m, SUM(CASE kind WHEN 'month' THEN n ELSE 0 END) people, SUM(CASE kind WHEN 'visit' THEN n ELSE 0 END) visits FROM tot WHERE kind IN('month','visit') GROUP BY m ORDER BY m DESC LIMIT 25`)
    let here = 0; for (const v of this.open.values()) if (now - v.t < 6 * MIN) here++
    return { from, to, since, whole: since <= was, days: Array.from({ length: days }, (_, i) => { const d = back(to, days - 1 - i); return [d, ...(by[d] ?? [0, 0])] }), kinds, prev, months, here, pending: this.open.size }
  }
  meta(k, make) { const r = this.db.prepare('SELECT v FROM meta WHERE k=?').get(k); if (r) return r.v; const v = make(); this.db.prepare('INSERT INTO meta VALUES(?,?)').run(k, v); return v }
}

/** The key made from user name and password together: signs the owner's own pass to the panel, and changes with either. Capitals and outer spaces in the user name do not count: phones add them. */
export function door(stats, user, password) {
  if (!password || password.length < 10) return null; const salt = stats.meta('salt', () => randomBytes(16).toString('hex')), mix = (u, p) => scryptSync(JSON.stringify([String(u).trim().toLowerCase().slice(0, 100), String(p).slice(0, 200)]), salt, 32), key = mix(user?.trim() || 'admin', password), sign = x => createHmac('sha256', key).update(x).digest('base64url')
  return { check: (u, p) => timingSafeEqual(mix(u, p), key), pass: now => { const e = String(now + 30 * 864e5); return e + '.' + sign(e) }, ok(c, now) { const [e, s = ''] = String(c ?? '').split('.'), w = Buffer.from(sign(e)), g = Buffer.from(s); return Number(e) > now && w.length === g.length && timingSafeEqual(w, g) } }
}

const body = (q, max) => new Promise((ok, no) => { let n = 0; const b = []; q.on('data', c => { if ((n += c.length) > max) { no(new Error('big')); q.destroy() } else b.push(c) }); q.on('end', () => ok(Buffer.concat(b).toString())); q.on('error', no) })
export function serve(stats, user, password, port, notices, orbit, near) {
  const ring = notices && bell(notices), gate = door(stats, user, password), page = readFileSync(new URL('./admin.html', import.meta.url)), plain = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }
  let sec = 0, count = 0, waiting = 0, line = Promise.resolve()
  const srv = createServer(async (q, r) => { const say = (code, x = '', h = {}) => { r.writeHead(code, { ...plain, ...h }); r.end(x) }, json = (code, x, h) => say(code, JSON.stringify(x), { 'Content-Type': 'application/json', ...h })
    try { const u = new URL(q.url, 'http://x'), now = Date.now()
      if (u.pathname === '/api/visit') { if (q.method !== 'POST') return say(405); const s = Math.floor(now / 1000); if (s !== sec) { sec = s; count = 0 } if (++count > 100) return say(429); const text = await body(q, 8192); if ((q.headers['sec-fetch-site'] ?? 'same-origin') === 'same-origin' && !BOT.test(q.headers['user-agent'] ?? 'bot')) { const m = read(text); if (m) stats.take(m, now) } return say(204) }
      if (ring && u.pathname === '/api/notices') return await ring(q, say, body)
      if (orbit && u.pathname === '/api/orbit') { if (q.method !== 'GET') return say(405); const o = u.searchParams.get('of') === 'hst' ? orbit.hst : orbit.css, el = o ? await o.get(now) : null; return json(200, el ? [el] : []) }
      if (near && u.pathname === '/api/near') { if (q.method !== 'GET') return say(405); return json(200, await near.get(now) ?? { t: 0, l: [] }) }
      if (u.pathname === '/admin') return say(302, '', { Location: 'admin/' })
      if (u.pathname === '/admin/') return say(200, page, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" })
      if (u.pathname === '/admin/login' && q.method === 'POST') { if (!gate) return json(503, { error: 'nopassword' }); if (waiting > 10) return json(429, { error: 'busy' }); let m; try { m = JSON.parse(await body(q, 2048)) } catch (x) { if (x.message === 'big') throw x } if (typeof m?.user !== 'string' || typeof m.password !== 'string') return json(400, { error: 'form' }); waiting++
        const turn = line.then(async () => { const ok = gate.check(m.user, m.password); if (!ok) await new Promise(f => setTimeout(f, 1000)); return ok }); line = turn.catch(() => {}); const ok = await turn.finally(() => waiting--) // one at a time, a second for every mistake: guessing is hopeless
        return ok ? json(200, {}, { 'Set-Cookie': `universe_admin=${gate.pass(now)}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Strict${/^https:/.test(q.headers.origin ?? '') ? '; Secure' : ''}` }) : json(403, { error: 'wrong' }) }
      if (u.pathname === '/admin/logout' && q.method === 'POST') return json(200, {}, { 'Set-Cookie': 'universe_admin=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict' })
      if (u.pathname === '/admin/data') { if (!gate) return json(503, { error: 'nopassword' }); if (!gate.ok(/(?:^|;\s*)universe_admin=([^;]+)/.exec(q.headers.cookie ?? '')?.[1], now)) return json(401, { error: 'login' }); const d = Number(u.searchParams.get('days')); return json(200, stats.report([7, 30, 90, 365].includes(d) ? d : 30, now)) }
      if (u.pathname === '/health') return say(200, 'ok'); say(404)
    } catch (x) { if (x.message !== 'big') console.error(x.message); if (!r.headersSent) say(x.message === 'big' ? 413 : 500) } })
  srv.requestTimeout = 1e4; srv.listen(port); return srv
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const dir = process.env.DATA ?? '/data'; mkdirSync(dir, { recursive: true }); const stats = new Stats(dir + '/stats.db'), notices = new Notices(dir + '/notices.db'), srv = serve(stats, process.env.ADMIN_USER, process.env.ADMIN_PASSWORD, Number(process.env.PORT ?? 8080), notices, { css: new Orbit(dir + '/orbit.json'), hst: new Orbit(dir + '/orbit-hst.json', { cat: 20580 }) }, new Near(dir + '/near.json')); setInterval(() => { notices.ring().catch(x => console.error('notices:', x.message)) }, 15000); setInterval(() => { try { stats.fold() } catch (x) { console.error(x.message) } }, process.env.QUICK ? 1000 : 5 * MIN)
  console.log('statistics ready' + ((process.env.ADMIN_PASSWORD ?? '').length < 10 ? '; panel shut: set ADMIN_PASSWORD, at least 10 characters' : '')); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { stats.fold(Date.now(), true); srv.close(); process.exit(0) })
}
