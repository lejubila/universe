/** Use without network: a copy of the program and of its lighter data, kept on request. public/sw.js answers from it when the network does not. */
const base = new URL(import.meta.env.BASE_URL, document.baseURI).href, KEEP = 'universe-keep', PRE = 'universe-copy-'
export interface Manifest { version: string; files: [string, number, string][] }
export interface Kept { state: 'off' | 'loading' | 'ready' | 'failed' | 'full'; /** 0 to 1 */ part: number; size: number }
let now: Kept = { state: 'off', part: 0, size: 0 }, busy = false; const subs = new Set<() => void>(), set = (x: Partial<Kept>) => { now = { ...now, ...x }; subs.forEach(f => f()) }
export const kept = () => now
export const onKept = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const canKeep = () => isSecureContext && 'serviceWorker' in navigator && 'caches' in window
const flag = (x?: boolean) => { try { if (x === undefined) return localStorage.getItem('offline') === '1'; localStorage.setItem('offline', x ? '1' : '0'); return x } catch { return false } }
export const wantsCopy = () => flag()
/** The worker for what is switched on: notices alone do not need it to answer requests. */
export const workerUrl = () => base + 'sw.js' + (flag() ? '?offline' : '')
const manifest = async (): Promise<Manifest> => { const r = await fetch(base + 'offline.json', { cache: 'no-store' }); if (!r.ok) throw new Error('offline.json ' + r.status); return r.json() }
const current = async (): Promise<{ cache: string; m: Manifest } | null> => { const r = await (await caches.open(KEEP)).match('copy'); return r ? r.json() : null }
/** Size of the copy in bytes, before downloading it. */
export const copySize = () => manifest().then(m => m.files.reduce((a, f) => a + f[1], 0), () => 0)
/** Downloads the copy, or only what changed since the last one. The old one stays in use until the new one is whole. */
async function fill() {
  const m = await manifest(), old = await current(); if (old?.m.version === m.version && old.m.files.length === m.files.length && await caches.has(old.cache)) return m
  const name = PRE + m.version + '-' + Date.now(), to = await caches.open(name), was = old && await caches.has(old.cache) ? await caches.open(old.cache) : null, had = new Map(old?.m.files.map(f => [f[0], f[2]])), total = m.files.reduce((a, f) => a + f[1], 0); let done = 0
  try {
    const todo = [...m.files], one = async () => { for (let f = todo.shift(); f; f = todo.shift()) { const url = base + f[0]; let r = was && had.get(f[0]) === f[2] ? await was.match(url) : undefined; if (!r) { r = await fetch(url, { cache: 'reload' }); if (!r.ok) throw new Error(f[0] + ' ' + r.status) } await to.put(url, r); done += f[1]; set({ part: done / total }) } }
    await Promise.all([one(), one(), one(), one(), one()]); if ((await manifest()).version !== m.version) throw new Error('a new version came out meanwhile')
    await (await caches.open(KEEP)).put('copy', new Response(JSON.stringify({ cache: name, m })))
  } catch (e) { await caches.delete(name); throw e }
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== name) await caches.delete(k); return m
}
async function worker() { const r = await navigator.serviceWorker.register(workerUrl()); await navigator.serviceWorker.ready; for (const w of [r.active, r.waiting, r.installing]) w?.postMessage('copy') }
/** Switches it on: downloads everything, then lets the worker answer. */
export async function keep() {
  if (busy) return; busy = true; set({ state: 'loading', part: 0 }); try { void navigator.storage?.persist?.().catch(() => {}); const m = await fill(); flag(true); await worker(); set({ state: 'ready', part: 1, size: m.files.reduce((a, f) => a + f[1], 0) }) }
  catch (e) { console.warn('copy', e); set({ state: (e as Error)?.name === 'QuotaExceededError' ? 'full' : 'failed' }) } finally { busy = false }
}
/** Deletes the copy. The worker stays only if notices need it. */
export async function drop(notices: boolean) { flag(false); set({ state: 'off', part: 0 }); if (notices) await navigator.serviceWorker.register(workerUrl()); else await (await navigator.serviceWorker.getRegistration(base))?.unregister(); for (const k of await caches.keys()) if (k === KEEP || k.startsWith(PRE)) await caches.delete(k) }
/** At every start, at once: what there is. */
export async function showCopy() { if (!flag() || busy) return; const c = await current(); if (c && await caches.has(c.cache) && now.state === 'off') set({ state: 'ready', part: 1, size: c.m.files.reduce((a, f) => a + f[1], 0) }) }
/** A little later: checks that it is still there and, with the network, brings the copy up to date in the background. */
export async function renewCopy() {
  if (!flag() || busy) return; const old = await current(); if (!old || !await caches.has(old.cache)) { if (navigator.onLine) await keep(); return } // the system may have cleared it to make room
  await showCopy(); await worker(); busy = true; try { const m = await fill(); if (m.version !== old.m.version) { await worker(); set({ size: m.files.reduce((a, f) => a + f[1], 0) }) } } catch { /* no network: next time */ } finally { busy = false; set({ part: 1 }) }
}
