// Notices before what happens in the sky. The device works out everything, place included, and keeps the words for itself; here there are only the address its browser gave for notices and the times to ring at.
// The ring carries nothing: the worker of the app (public/sw.js) wakes and finds on the device what to say. When there is nothing left to ring for, or the address no longer exists, it is deleted.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

const MIN = 6e4, DAY = 1440 * MIN, AHEAD = 400 * DAY, MOST = 300 /* times for one device */, DEVICES = 20000, b64 = x => Buffer.from(x).toString('base64url')
/** Only the services of the browsers: nobody can use this program to knock at other doors. */
const HOSTS = /^(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/
export function allowed(s) { if (typeof s !== 'string' || s.length > 1000) return false; try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && !u.password && HOSTS.test(u.hostname) } catch { return false } }
/** What a device asks for: its address and pairs of seconds, when to ring and until when it makes sense; now: a ring at once, whatever its clock says. Anything unexpected and the whole is refused. */
export function readAsk(text, now = Date.now()) {
  let m; try { m = JSON.parse(text) } catch { return null } if (!m || !allowed(m.url) || !Array.isArray(m.at) || m.at.length > MOST) return null
  const at = []; for (const x of m.at) { if (!Array.isArray(x) || x.length !== 2 || !x.every(Number.isInteger)) return null; const [a, b] = x.map(s => s * 1000); if (b > a && b > now && a < now + AHEAD && b < a + 3 * DAY) at.push([a, b]) }
  if (m.now === true) at.push([now, now + 10 * MIN]); return { url: m.url, at: at.sort((a, b) => a[0] - b[0]) }
}

export class Notices {
  busy = false; passes = new Map()
  /** site: how the services of the browsers can find who rings, as their standard (RFC 8292) asks. */
  constructor(file, { send = fetch, site = 'https://universe.4allis.it' } = {}) {
    this.send = send; this.site = site; this.db = new DatabaseSync(file); this.db.exec('PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS ring(url TEXT PRIMARY KEY, next INTEGER, at TEXT) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS soon ON ring(next); CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)')
    let k = this.db.prepare(`SELECT v FROM meta WHERE k='key'`).get()?.v; if (!k) { k = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }); this.db.prepare(`INSERT INTO meta VALUES('key',?)`).run(k) }
    this.priv = createPrivateKey(k); const j = createPublicKey(this.priv).export({ format: 'jwk' }); /** the public half, which browsers want before giving an address */ this.key = b64(Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')]))
  }
  count() { return this.db.prepare('SELECT COUNT(*) n FROM ring').get().n }
  of(url) { const r = this.db.prepare('SELECT at FROM ring WHERE url=?').get(url); return r ? JSON.parse(r.at) : null }
  /** A new list from the device takes the place of the old one, but for what is ringing in these very minutes; an empty one deletes the device. */
  take({ url, at }, now = Date.now()) { const going = at.length ? (this.of(url) ?? []).filter(x => x[0] !== x[1] && x[0] <= now + 3 * MIN && x[1] > now && !at.some(y => y[1] === x[1])) : []; return this.put({ url, at: [...going, ...at].sort((a, b) => a[0] - b[0]) }) }
  put({ url, at }) {
    if (!at.length) { this.db.prepare('DELETE FROM ring WHERE url=?').run(url); return true } if (this.of(url) === null && this.count() >= DEVICES) return false
    this.db.prepare('INSERT INTO ring VALUES(?,?,?) ON CONFLICT DO UPDATE SET next=excluded.next, at=excluded.at').run(url, at[0][0], JSON.stringify(at)); return true
  }
  /** The signed pass for one service, good for half a day. */
  pass(origin, now) {
    const had = this.passes.get(origin); if (had && had.exp > now + 36e5) return had.t; const exp = now + 12 * 36e5, body = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: origin, exp: Math.floor(exp / 1000), sub: this.site })), t = `vapid t=${body}.${b64(sign('sha256', Buffer.from(body), { key: this.priv, dsaEncoding: 'ieee-p1363' }))}, k=${this.key}`
    if (this.passes.size > 200) this.passes.clear(); this.passes.set(origin, { exp, t }); return t }
  /** Rings every device whose time has come. The times leave the list first: better one notice lost than two. */
  async ring(now = Date.now()) {
    if (this.busy) return 0; this.busy = true; this.fine = 0; this.odd = new Map(); /* answers other than yes, for the log: no addresses */ let n = 0
    try { const l = this.db.prepare('SELECT url, at FROM ring WHERE next<=? ORDER BY next LIMIT 2000').all(now).map(r => { const at = JSON.parse(r.at), due = at.filter(x => x[0] <= now); return { url: r.url, rest: at.filter(x => x[0] > now), until: Math.max(...due.map(x => x[1])) } }); for (const x of l) if (x.rest.length || x.until > now) this.put({ url: x.url, at: x.rest.length ? x.rest : [[x.until, x.until]] }); else this.put({ url: x.url, at: [] })
      const one = async () => { for (let x = l.shift(); x; x = l.shift()) if (x.until > now) { n++; await this.call(x, now) } }; await Promise.all(Array.from({ length: 20 }, one)); if (n) console.log(`notices: ${n} rung, ${this.fine} accepted${this.odd.size ? '; ' + [...this.odd].map(([k, v]) => `${k}: ${v}`).join(', ') : ''}`) } finally { this.busy = false } return n
  }
  async call({ url, until }, now) {
    let s = 0; try { const r = await this.send(url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(1e4), headers: { TTL: String(Math.min(172800, Math.round((until - now) / 1000))), Urgency: 'high', Authorization: this.pass(new URL(url).origin, now) } }); s = r.status; await r.body?.cancel() } catch { /* no answer: again in two minutes */ }
    if (s >= 200 && s < 300) this.fine++; else { const k = s === 404 || s === 410 ? 'gone' : s ? 'answer ' + s : 'no answer'; this.odd.set(k, (this.odd.get(k) ?? 0) + 1) }
    const at = this.of(url); if (at === null) return; const rest = at.filter(x => x[0] !== x[1]) // the last ring leaves a mark, so that the device is still there to be tried again
    if (s === 404 || s === 410) return this.put({ url, at: [] }) // notices switched off, or the app removed
    if (!s || s === 429 || s >= 500) { const again = now + 2 * MIN; return this.put({ url, at: again < until ? [[again, until], ...rest].sort((a, b) => a[0] - b[0]) : rest }) }
    if (rest.length !== at.length) this.put({ url, at: rest })
  }
}

/** Answers /api/notices: the key to whoever asks for it, and the lists of the devices. */
export function door(notices) {
  let sec = 0, n = 0
  return async (q, say, body) => {
    if (q.method === 'GET') return say(200, notices.key, { 'Content-Type': 'text/plain' }); if (q.method !== 'POST') return say(405)
    const s = Math.floor(Date.now() / 1000); if (s !== sec) { sec = s; n = 0 } if (++n > 20) return say(429); if ((q.headers['sec-fetch-site'] ?? 'same-origin') !== 'same-origin') return say(403)
    const m = readAsk(await body(q, 16000)); if (!m) return say(400); if (!notices.take(m)) return say(503); say(204); if (m.at[0]?.[0] <= Date.now()) void notices.ring().catch(x => console.error('notices:', x.message)) }
}
