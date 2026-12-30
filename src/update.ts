import { wantsSky } from './notices'
import { wantsCopy, workerUrl } from './offline'
/** New versions: the app looks for one when the person comes back to it after a while, or when one of its files has gone from the server; a small worker can do it with the app closed. */
const base = import.meta.env.BASE_URL, BOX = 'universe-news', PAUSE = 6e5; let found: string | null = null, last = Date.now(); const subs = new Set<() => void>()
export const newer = (a: string, b: string) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
export const latest = () => found
export const onUpdate = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export async function look() { last = Date.now(); try { const r = await fetch(base + 'version.json', { cache: 'no-store' }); if (!r.ok) return; const { version } = await r.json(); if (typeof version === 'string' && newer(version, __VERSION__) && version !== found) { found = version; subs.forEach(f => f()) } } catch { /* no network: next time */ } }
const back = () => { if (document.visibilityState === 'visible' && Date.now() - last > PAUSE) void look() }
document.addEventListener('visibilitychange', back); addEventListener('focus', back); addEventListener('pageshow', e => { if (e.persisted) back() })
addEventListener('vite:preloadError', () => { void look() })
/** Loads the new version, then goes back to the same body and date. */
export function refresh(focus: string, day: number) { try { sessionStorage.setItem('back', JSON.stringify({ focus, day })) } catch { /* private mode */ } location.reload() }
export function comeBack(): { focus: string; day: number } | null { try { const s = sessionStorage.getItem('back'); sessionStorage.removeItem('back'); const b = s && JSON.parse(s); return b && typeof b.focus === 'string' && isFinite(b.day) ? b : null } catch { return null } }

interface Sync { register(tag: string, o: { minInterval: number }): Promise<void>; unregister(tag: string): Promise<void> }
const syncOf = (r: ServiceWorkerRegistration) => (r as unknown as { periodicSync: Sync }).periodicSync
/** Only Chrome and its relatives can wake a closed app without a server of ours. */
export const canTell = () => isSecureContext && 'serviceWorker' in navigator && 'caches' in window && 'Notification' in window && typeof ServiceWorkerRegistration !== 'undefined' && 'periodicSync' in ServiceWorkerRegistration.prototype
const remember = async (lang: string) => { const c = await caches.open(BOX); await c.put(base + 'state', new Response(JSON.stringify({ seen: __VERSION__, lang }))) }
export type Tell = 'on' | 'off' | 'install' | 'denied' | 'failed'
/** Asks for permission, which only a tap can do, then has the worker woken about twice a day at most. */
export async function tellMe(lang: string): Promise<Tell> {
  try {
    const p = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName }); if (p.state !== 'granted') return 'install'
    if (await Notification.requestPermission() !== 'granted') return 'denied'
    await remember(lang); await navigator.serviceWorker.register(workerUrl()); await syncOf(await navigator.serviceWorker.ready).register('version', { minInterval: 12 * 3600e3 }); return 'on'
  } catch (e) { console.warn('notices', e); return 'failed' }
}
export async function hush() { const r = await navigator.serviceWorker.getRegistration(base); if (r) { await syncOf(r).unregister('version').catch(() => {}); if (!wantsCopy() && !wantsSky()) await r.unregister() } await caches.delete(BOX) }
/** At every start: the version now open is the one to compare with. The switch goes back to off if the permission was taken away meanwhile. */
export async function settle(lang: string): Promise<boolean> { if (Notification.permission !== 'granted' || !await navigator.serviceWorker.getRegistration(base)) { await hush().catch(() => {}); return false } await remember(lang); return true }
