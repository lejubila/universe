import { BODIES } from './data/bodies'
import { GROUPS, Group, Notice, plan } from './data/notices'
import type { Lang } from './i18n'
import { wantsCopy, workerUrl } from './offline'
import type { Eye } from './sim/station'
import { LAST, stationOrbit } from './station'
import { note } from './stats'
import { passesFor, yearFor } from './year'
/** Notices before what happens in the sky, with the app closed. This device works them out and keeps them; the server (server/notices.mjs) gets only the address the browser gives for notices and the times to ring at. */
const base = import.meta.env.BASE_URL, KEY = 'sky-notices', BOX = 'universe-sky', DAY = 864e5, T0 = 946728000000
interface Want { kinds: Group[]; lat: number; lon: number; lang: Lang; /** when the list was last worked out */ made: number }
export type Trouble = '' | 'denied' | 'failed'
export interface Bells { kinds: Group[]; busy: boolean; trouble: Trouble; /** the next one, in milliseconds */ next: number }
const read = (): Want | null => { try { const w = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return w && Array.isArray(w.kinds) && isFinite(w.lat) && isFinite(w.lon) && isFinite(w.made) ? { ...w, kinds: GROUPS.filter(g => w.kinds.includes(g)) } : null } catch { return null } }
const write = (w: Want | null) => { try { if (w) localStorage.setItem(KEY, JSON.stringify(w)); else localStorage.removeItem(KEY) } catch { /* private mode */ } }
let now: Bells = { kinds: read()?.kinds ?? [], busy: false, trouble: '', next: 0 }; const subs = new Set<() => void>(), set = (x: Partial<Bells>) => { now = { ...now, ...x }; subs.forEach(f => f()) }
export const bells = () => now
export const onBells = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** Whether the worker is needed for these notices. */
export const wantsSky = () => !!read()?.kinds.length
/** What stops this device: the address without https; an iPhone or iPad that needs the app on its Home Screen; a browser without notices. */
export function lacking(): '' | 'https' | 'home' | 'none' {
  if (!isSecureContext) return 'https'; if ('serviceWorker' in navigator && 'caches' in window && 'PushManager' in window && 'Notification' in window) return ''
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform); return apple && !(navigator as { standalone?: boolean }).standalone ? 'home' : 'none'
}
const list = async (): Promise<Notice[]> => { const r = await (await caches.open(BOX)).match(base + 'list'); return r ? r.json() : [] }
const keep = async (l: Notice[]) => { await (await caches.open(BOX)).put(base + 'list', new Response(JSON.stringify(l))); set({ next: l.find(x => x.at > Date.now())?.at ?? 0 }) }
const post = async (url: string, l: Notice[], now = false) => { const s = (t: number) => Math.round(t / 1000), r = await fetch(base + 'api/notices', { method: 'POST', body: JSON.stringify({ url, ...now && { now }, at: l.map(x => [s(x.at), Math.max(s(x.at) + 60, s(x.until))]) }) }); if (!r.ok) throw new Error('notices ' + r.status) }
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
/** The address of this device: a new one if there is none, or if the server changed its key. */
async function address() {
  const g = await navigator.serviceWorker.register(workerUrl()); await g.update().catch(() => {}); const w = g.installing ?? g.waiting // an older worker, from before these notices, would not hear the ring: the new one first
  if (w && w.state !== 'activated') await new Promise<void>(ok => { const h = setTimeout(ok, 15000); w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(h); ok() } }) })
  const r = await navigator.serviceWorker.ready, a = await fetch(base + 'api/notices', { cache: 'no-store' }), key = a.ok ? (await a.text()).trim() : ''; if (!/^[\w-]{87}$/.test(key)) throw new Error('notices: no key')
  const k = bytes(key), had = await r.pushManager.getSubscription(), was = had?.options.applicationServerKey; if (had && was && new Uint8Array(was).join() === k.join()) return had; await had?.unsubscribe(); return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k })
}
/** Everything to be told, for a place. Without a fresh orbit the passes wait for the next time. */
async function gather(w: Want): Promise<Notice[]> {
  const over = async (g: Group, c: Eye) => { const o = w.kinds.includes(g) ? await stationOrbit(c) : null; return o && Math.abs((Date.now() - T0) / DAY - o.day) < LAST ? passesFor(w.lat, w.lon, o.el, c) : [] }
  const [y, p, q, h] = await Promise.all([w.kinds.some(k => k !== 'pass' && k !== 'tiangong' && k !== 'hubble') ? yearFor(w.lat, w.lon).then(y => y.events) : [], over('pass', 'iss'), over('tiangong', 'css'), over('hubble', 'hst')]); return plan([...y, ...p, ...q, ...h], w.kinds, w.lang, Date.now(), id => BODIES.find(b => b.id === id)?.name[w.lang])
}
const HELLO: Record<Lang, [string, string, string]> = { it: ['Avvisi accesi', 'Ti avviseremo così. Il prossimo: ', 'Ti avviseremo così, al primo evento in arrivo.'], en: ['Notices are on', 'This is how you will be told. The next one: ', 'This is how you will be told, before the next event.'] }
async function apply(w: Want, first: boolean) {
  const sub = await address(), t = Date.now(), old = first ? [] : (await list().catch(() => [])).filter(x => x.at <= t && x.at > t - 6e5 && x.until > t) /* perhaps ringing right now */, l = await gather(w), h = HELLO[w.lang], was = await list().catch(() => [])
  const all = [...l]; if (first) all.unshift({ at: t, until: t + 6e5, title: h[0], body: l[0] ? `${h[1]}${new Intl.DateTimeFormat(w.lang === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(l[0].at)}, ${w.lang === 'it' ? 'per' : 'for'}: ${l[0].link.startsWith('?event=tiangong') ? 'Tiangong' : l[0].link.startsWith('?event=hubble') ? 'Hubble' : l[0].link.startsWith('?event=pass') ? w.lang === 'it' ? 'Stazione Spaziale' : 'Space Station' : l[0].title.replace(/^[^:]+: /, '')}.` : h[2], link: '?calendar' })
  await keep([...old, ...all]); try { await post(sub.endpoint, l, first) } catch (e) { await keep(was); throw e } write({ ...w, made: Date.now() })
}
/** Deletes the address here and the list on the server; if the server does not answer, it finds the address dead at the first ring and deletes it then. */
async function off() {
  write(null); set({ next: 0 }); const r = await navigator.serviceWorker.getRegistration(base), s = await r?.pushManager.getSubscription(); if (s) { await post(s.endpoint, []).catch(() => {}); await s.unsubscribe() } await caches.delete(BOX)
  let news = false; try { news = localStorage.getItem('tell') === '1' } catch { /* private mode */ } if (r && !news && !wantsCopy()) await r.unregister()
}
let line = Promise.resolve(); const queue = (f: () => Promise<void>) => line = line.then(f, f)
/** Switches one kind on or off. Must be called by a tap: browsers ask for the permission only then. */
export function ring(g: Group, on: boolean, at: { lat: number; lon: number }, lang: Lang) {
  const before = now.kinds, kinds = GROUPS.filter(k => k === g ? on : before.includes(k)), ask = on ? Notification.requestPermission() : null; set({ kinds, busy: true, trouble: '' }); if (on) note('use', 'notices')
  return queue(async () => { try { if (ask && await ask !== 'granted') { set({ kinds: before, trouble: 'denied' }); return } if (!kinds.length) await off(); else await apply({ kinds, lat: at.lat, lon: at.lon, lang, made: 0 }, !before.length) } catch (e) { console.warn('notices', e); set({ kinds: read()?.kinds ?? [], trouble: 'failed' }) } finally { set({ busy: false }) } })
}
/** A notice at once, to see that they get here. */
export function tryOut(lang: Lang) { const w = read(); if (!w) return; set({ busy: true, trouble: '' }); return queue(async () => { try { await apply({ ...w, lang }, true) } catch (e) { console.warn('notices', e); set({ trouble: 'failed' }) } finally { set({ busy: false }) } }) }
/** The place of the sky changed: the notices follow it. */
export function follow(lat: number, lon: number) { const w = read(); if (!w?.kinds.length || lacking() || Math.hypot(lat - w.lat, lon - w.lon) < .2) return; void queue(async () => { set({ busy: true }); try { await apply({ ...w, lat, lon }, false) } catch (e) { console.warn('notices', e); write({ ...w, lat, lon, made: 0 }) } finally { set({ busy: false }) } }) }
/** A little after every start: brings the list up to date, once a day. The permission may have been taken away meanwhile. */
export function renewSky(lang: Lang) {
  const w = read(); if (!w?.kinds.length || lacking()) return; void queue(async () => { try {
    if (Notification.permission !== 'granted') { await off(); set({ kinds: [] }); return } const r = await navigator.serviceWorker.getRegistration(base), s = await r?.pushManager.getSubscription(), l = await list(); set({ next: l.find(x => x.at > Date.now())?.at ?? 0 })
    if (!s || !l.length || w.lang !== lang || Math.abs(Date.now() - w.made) > .8 * DAY) await apply({ ...w, lang }, false) } catch (e) { console.warn('notices', e) } })
}
