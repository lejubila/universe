/** Use without network: a copy of the program and of its lighter data, kept on request. public/sw.js answers from it when the network does not. */
const newer = (a: string, b: string) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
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
const print = async (b: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10)
/** Downloads the copy, or only what changed since the last one. The old one stays in use until the new one is whole. Interrupted (the app closed, or stopped by the system), it goes on from there the next time. Every file is checked against its fingerprint: a page opened from an old copy could be given an old file. lanes: downloads at the same time. */
async function fill(lanes: number): Promise<Manifest> {
  const m = await manifest(), old = await current(); if (old?.m.version === m.version && old.m.files.length === m.files.length && await caches.has(old.cache) && old.m.files.every((f, i) => f[2] === m.files[i][2])) return m
  const name = PRE + m.version + '-' + await print(new TextEncoder().encode(JSON.stringify(m.files)).buffer as ArrayBuffer); for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== name && k !== old?.cache) await caches.delete(k) // left by interrupted downloads
  const to = await caches.open(name), was = old && old.cache !== name && await caches.has(old.cache) ? await caches.open(old.cache) : null, had = new Map(old?.m.files.map(f => [f[0], f[2]])), total = m.files.reduce((a, f) => a + f[1], 0), got = new Set((await to.keys()).map(r => r.url)); let done = 0
  const good = async (r: Response | undefined, f: Manifest['files'][0]) => !!r && await print(await r.clone().arrayBuffer()) === f[2]
  const todo = [...m.files], one = async () => { for (let f = todo.shift(); f; f = todo.shift()) { const url = base + f[0]; if (!got.has(url)) { let r = was && had.get(f[0]) === f[2] ? await was.match(url) : undefined; if (!await good(r, f)) { r = await fetch(url + '?fresh', { cache: 'reload' }); if (!r.ok) throw new Error(f[0] + ' ' + r.status); if (!await good(r, f)) throw new Error(f[0] + ' is not the one expected') } await to.put(url, r!) } done += f[1]; set({ part: done / total }) } }
  await Promise.all(Array.from({ length: lanes }, one)); if ((await manifest()).version !== m.version) throw new Error('a new version came out meanwhile')
  await (await caches.open(KEEP)).put('copy', new Response(JSON.stringify({ cache: name, m })))
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== name) await caches.delete(k); return m
}
const scrap = async () => { const c = await current(); for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== c?.cache) await caches.delete(k) }, noRoom = (e: unknown) => (e as Error)?.name === 'QuotaExceededError'
async function worker() { const r = await navigator.serviceWorker.register(workerUrl()); await navigator.serviceWorker.ready; for (const w of [r.active, r.waiting, r.installing]) w?.postMessage('copy') }
/** Switches it on: downloads everything, then lets the worker answer. */
export async function keep() {
  if (busy) return; busy = true; set({ state: 'loading', part: 0 }); try { void navigator.storage?.persist?.().catch(() => {}); const m = await fill(5); flag(true); await worker(); set({ state: 'ready', part: 1, size: m.files.reduce((a, f) => a + f[1], 0) }) }
  catch (e) { console.warn('copy', e); await scrap().catch(() => {}); set({ state: noRoom(e) ? 'full' : 'failed' }) } finally { busy = false }
}
/** Deletes the copy. The worker stays only if notices need it. */
export async function drop(notices: boolean) { flag(false); set({ state: 'off', part: 0 }); if (notices) await navigator.serviceWorker.register(workerUrl()); else await (await navigator.serviceWorker.getRegistration(base))?.unregister(); for (const k of await caches.keys()) if (k === KEEP || k.startsWith(PRE)) await caches.delete(k) }
/** At every start, at once: what there is. */
export async function showCopy() { if (!flag() || busy) return; const c = await current(); if (c && await caches.has(c.cache) && now.state === 'off') set({ state: 'ready', part: 1, size: c.m.files.reduce((a, f) => a + f[1], 0) }) }
/** A little later: checks that it is still there and, with the network, brings the copy up to date in the background. */
export async function renewCopy() {
  if (!flag() || busy) return; const box = await caches.open(KEEP), seen = await box.match('seen').then(r => r?.text()); if (!seen || newer(__VERSION__, seen)) await box.put('seen', new Response(__VERSION__)) // the worker then knows when the copy is an old one
  const old = await current(); if (!old || !await caches.has(old.cache)) { if (navigator.onLine) await keep(); return } // the system may have cleared it to make room
  await showCopy(); await worker(); busy = true; try { const m = await fill(2).catch(async e => { if (!noRoom(e)) throw e; await caches.delete(old.cache); await box.delete('copy'); await worker(); return fill(2) /* no room for both: the old one goes first */ }); if (m.version !== old.m.version) { await worker(); set({ size: m.files.reduce((a, f) => a + f[1], 0) }) } } catch (e) { console.warn('copy', e) /* no network: next time it goes on from there */ } finally { busy = false; set({ part: 1 }) }
}
