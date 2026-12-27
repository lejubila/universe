/** Anonymous statistics. A visit gets a random code that lives in memory and dies with the page. The browser keeps for itself how many visits it made and when the last one was, and tells only the group it falls in: nobody can be followed from one visit to the next. Off for whoever asks browsers not to be tracked, or from Settings. The other half is server/stats.mjs. */
import { BODIES } from './data/bodies'
import { DEEP } from './data/deep'
import type { Engine, View } from './engine/engine'
import type { Lang } from './i18n'
const KEY = 'visits', OFF = 'stats', H = 36e5, PAUSE = H / 2, YEAR = 390 * 24 * H
/** n visits, the first at a, the last seen alive at t. */
export interface Past { n: number; a: number; t: number }
/** w: visits so far, in groups; g: time since the last one, in groups; u: first of the day, of the month; a: the same visit, after the page was loaded again. */
export interface Hello { w: string; g?: string; u?: string; a?: 1 }
export function arrive(p: Past | null, now: number): { keep: Past; hello: Hello } {
  if (!p || !(p.n > 0) || !(p.a <= p.t) || p.t > now + H || now - p.a > YEAR) return { keep: { n: 1, a: now, t: now }, hello: { w: '1', u: 'dm' } }
  const go = now - p.t < PAUSE, n = go ? p.n : p.n + 1, w = n === 1 ? '1' : n < 6 ? '2' : n < 21 ? '6' : '21', keep = { n, a: p.a, t: now }; if (go) return { keep, hello: { w, a: 1 } }
  const A = new Date(p.t), B = new Date(now), m = A.getFullYear() !== B.getFullYear() || A.getMonth() !== B.getMonth(), d = m || A.getDate() !== B.getDate(), days = (now - p.t) / H / 24
  return { keep, hello: { w, g: !d ? 'd' : days < 7 ? 'w' : days < 31 ? 'm' : 'y', ...d && { u: m ? 'dm' : 'd' } } }
}
const get = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* private mode */ } }
const asked = () => { const n = navigator as { globalPrivacyControl?: boolean; doNotTrack?: string | null }; return n.globalPrivacyControl === true || n.doNotTrack === '1' }
/** Whether visits are counted: a choice made here wins over the one of the browser. */
export const counted = () => { const s = get(OFF); return s === '1' || s !== '0' && !asked() }
export function setCounted(x: boolean) { put(OFF, x ? '1' : '0'); if (!x) { put(KEY, null); code = '' } }

let code = '', hello: Hello = { w: '1' }, sec = 0, sent = -1, news = new Map<string, [string, string, number?]>(), known = new Set<string>()
/** Something was opened or used; once a visit is enough. at: the chapter reached, -1 for the end. */
export function note(kind: string, id: string, at?: number) { const k = `${kind} ${id} ${at ?? ''}`; if (known.has(k)) return; known.add(k); news.set(`${kind} ${id}`, at === undefined ? [kind, id] : [kind, id, at]) }
const NAMED = new Set([...BODIES, ...DEEP].map(b => b.id)), plain = (e: Engine, id: string) => { const k = e.bodies.get(id)?.def.kind; return NAMED.has(id) || k === 'probe' ? id : k === 'star' ? 'star' : 'world' } // the thousands of stars of the catalogue count as one
/** Something looked at for four seconds. What is there from the start does not count, until one leaves it. */
class Look { private id = ''; private n = 0; private moved = false; at(kind: string, id: string) { if (id !== this.id) { this.moved ||= !!this.id; this.id = id; this.n = 0 } if (++this.n === 4 && this.moved && id) note(kind, id) } }

/** Follows a visit until the page closes. */
export function follow(e: Engine, lang: () => Lang) {
  if (navigator.webdriver && !(window as { __stats?: boolean }).__stats) return () => {} // automatic tests are not visitors
  let touch = Date.now(), alive = touch, body = new Look(), con = new Look(), flying = ''; const from = (() => { try { const r = document.referrer && new URL(document.referrer); return r ? r.host === location.host ? 'pages' : r.host.replace(/^www\./, '') : '' } catch { return '' } })(), coarse = matchMedia('(pointer:coarse)').matches, dev = !coarse ? 'pc' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet', alone = matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches
  const begin = () => { const now = Date.now(); let p: Past | null = null; try { p = JSON.parse(get(KEY) ?? 'null') } catch { /* unreadable: a first visit */ } const r = arrive(p, now); put(KEY, JSON.stringify(r.keep)); hello = r.hello; code = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join(''); sec = 0; sent = -1; news.clear(); known = new Set(); body = new Look(); con = new Look(); flying = '' }
  const send = () => { if (!code || !counted() || sec === sent && !news.size) return; const p = JSON.stringify({ c: code, ...hello, s: sec, l: lang(), d: dev, ...from && { r: from }, ...alone && { i: 1 }, e: [...news.values()] }); try { if (!navigator.sendBeacon(new URL('api/visit', document.baseURI).href, p)) return } catch { return } sent = sec; news.clear(); try { const x = JSON.parse(get(KEY) ?? 'null'); if (x) put(KEY, JSON.stringify({ ...x, t: Date.now() })) } catch { /* nothing kept */ } }
  const watch = (v: View) => {
    if (v.tour) { note('tour', v.tour.id, v.tour.done ? -1 : v.tour.i); return } if (v.film) { if (v.film.kind === 'mission') note('mission', v.film.body, v.film.done ? -1 : v.film.step); else note('film', NAMED.has(v.film.body) ? v.film.id : 'star'); return }
    if (v.voyage) { const k = v.voyage.ship + v.voyage.dest; if (v.voyage.state === 'flying' && k !== flying) { flying = k; note('ship', v.voyage.ship); note('trip', plain(e, v.voyage.dest)) } if (v.voyage.state === 'flying') return } else flying = ''
    if (v.pilot) note('use', 'pilot'); if (v.room) { note('room', v.room.room); return } if (v.belt) note('belt', v.belt.id)
    if (v.sky) { const k = v.sky; note('use', k.mode === 'night' ? 'night' : k.mode === 'sun' ? 'zodiac' : 'sky'); if (k.night && ['on', 'loose'].includes(k.night.feel)) note('use', 'point'); con.at('con', k.id); return } body.at('body', plain(e, v.focus)) }
  let n = 0; const tick = () => {
    if (document.hidden || !counted()) return; const now = Date.now(), v = e.getView(), busy = !!(v.tour && !v.tour.paused && !v.tour.done || v.film && !v.film.paused && !v.film.done || v.voyage?.state === 'flying' && !v.voyage.paused); if (!busy && now - touch > 3e5) return // nobody there
    if (!code || now - alive > PAUSE) begin(); alive = now; sec++; watch(v); if (sec === 3 || ++n % 60 === 0 || news.size && n % 20 === 0) send() }
  const here = () => { touch = Date.now() }, hide = () => { if (document.hidden) send() }, on = ['pointerdown', 'keydown', 'wheel'], h = setInterval(tick, 1000); for (const x of on) addEventListener(x, here, { passive: true, capture: true }); document.addEventListener('visibilitychange', hide); addEventListener('pagehide', send)
  return () => { clearInterval(h); for (const x of on) removeEventListener(x, here, { capture: true }); document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', send) }
}
