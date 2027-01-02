// Installed only on request, for one of three things. Notices: Chrome wakes it now and then, even with the app closed, to compare the version on the site with the one last opened.
// Notices about the sky: the server rings without a word (server/notices.mjs), and what to say is found in the list the app left on this device (src/notices.ts).
// Use without network (sw.js?offline): it answers with the copy kept by src/offline.ts when the network does not. With the network, pages always come from the site: an old copy never hides a new version.
const BOX = 'universe-news', KEY = 'state', KEEP = 'universe-keep', ROOT = self.registration.scope
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
async function check() {
  const box = await caches.open(BOX), was = await box.match(KEY); if (!was) return; const s = await was.json(), r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) return
  const { version } = await r.json(); if (!newer(version, s.seen) || s.told && !newer(version, s.told)) return
  if ((await self.clients.matchAll({ type: 'window' })).some(c => c.visibilityState === 'visible')) return // whoever is looking at the app is told there
  await self.registration.showNotification('Universe ' + version, { body: s.lang === 'it' ? 'È uscita una nuova versione. Tocca per aprirla.' : 'A new version is out. Tap to open it.', icon: 'icons/192.png', tag: 'version', lang: s.lang })
  await box.put(KEY, new Response(JSON.stringify({ ...s, told: version })))
}
// ---- notices about the sky
async function bell() {
  const box = await caches.open('universe-sky'), r = await box.match('list'), l = r ? await r.json() : [], now = Date.now(), due = l.filter(x => !x.told && x.at <= now + 6e4 && x.until > now - 6e4), it = /^it/.test(self.navigator.language)
  for (const x of due.slice(-3)) await self.registration.showNotification(x.title, { body: x.body, icon: 'icons/192.png', tag: x.link, data: x.link }); if (due.length) { await box.put('list', new Response(JSON.stringify(l.filter(x => x.until > now - 36e5).map(x => due.includes(x) ? { ...x, told: true } : x)))); return }
  await self.registration.showNotification('Universe', { body: it ? 'Guarda che cosa si vede in cielo nei prossimi giorni.' : 'See what is in the sky over the next few days.', icon: 'icons/192.png', tag: 'sky', data: '?calendar' }) // browsers want something shown at every ring
  if (!r) { const s = await self.registration.pushManager.getSubscription(); if (s) await s.unsubscribe() } // the list was cleared from this device: no more rings
}
self.addEventListener('push', e => e.waitUntil(bell()))
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('periodicsync', e => { if (e.tag === 'version') e.waitUntil(check()) })
self.addEventListener('notificationclick', e => { const to = ROOT + (e.notification.data || ''); e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].navigate(to).then(c => c && c.focus(), () => l[0].focus()) : self.clients.openWindow(to))) })

// ---- without network
let kept = null // { cache, local }: the copy in use; local: the page now open came from it, so its other files must too
const load = () => kept || (kept = caches.open(KEEP).then(async k => { const s = await k.match('copy'); if (!s) return null; const c = await s.json(); return { cache: c.cache, version: c.m.version, local: !!await k.match('local') } }))
async function setLocal(s, on) { if (s.local === on) return; s.local = on; const k = await caches.open(KEEP); if (on) await k.put('local', new Response('1')); else await k.delete('local') }
const within = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); p.then(r => { clearTimeout(t); ok(r) }, e => { clearTimeout(t); no(e) }) })
/** The file itself or, for a map kept only in a smaller size, the largest there is. */
async function copyOf(c, path) {
  const r = await c.match(ROOT + path, { ignoreVary: true }); if (r) return r; const m = /^textures\/(.+)_(8|4)k\.webp$/.exec(path); if (!m) return undefined
  return m[2] === '8' && await c.match(`${ROOT}textures/${m[1]}_4k.webp`) || c.match(`${ROOT}textures/${m[1]}_2k.webp`)
}
/** Safari asks for sound a piece at a time, and wants a piece back. */
async function piece(req, r) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || ''); if (!m || !r || r.status !== 200) return r; const b = await r.blob(), a = +m[1], z = m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1; if (a > z) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } })
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': z + 1 - a, 'Content-Range': `bytes ${a}-${z}/${b.size}`, 'Accept-Ranges': 'bytes' } })
}
async function serve(req, path) {
  const s = await load(); if (!s) return fetch(req); const c = await caches.open(s.cache)
  if (req.mode === 'navigate') { if (/^(it|en)\/(index\.html)?$/.test(path)) return fetch(req).catch(() => Response.redirect(ROOT)); if (path && path !== 'index.html') return fetch(req)
    if (self.navigator.onLine !== false) try { const seen = await caches.open(KEEP).then(k => k.match('seen')).then(r => r ? r.text() : ''), old = !!seen && newer(seen, s.version), r = await within(fetch(req).catch(e => { if (!old) throw e; return new Promise(ok => setTimeout(ok, 1500)).then(() => fetch(req)) }), old ? 30000 : 6000) /* a copy older than the version last opened is the very last resort */; if (r.ok) { await setLocal(s, false); return r } } catch (e) { /* no network, or too slow: the copy */ }
    const r = await c.match(ROOT + 'index.html', { ignoreVary: true }); if (!r) return fetch(req); await setLocal(s, true); return r }
  if (path.startsWith('assets/') || s.local) return await piece(req, await copyOf(c, path)) || fetch(req) // the names of the program's files change with their content
  try { return await fetch(req) } catch (e) { const r = await piece(req, await copyOf(c, path)); if (r) return r; throw e }
}
if (self.location.search === '?offline') {
  self.addEventListener('message', e => { if (e.data === 'copy') kept = null })
  self.addEventListener('fetch', e => { const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(ROOT)) return; const path = r.url.slice(ROOT.length).split(/[?#]/)[0]; if (/^(version|offline)\.json$|^sw\.js$/.test(path) || r.url.endsWith('?fresh')) return; e.respondWith(serve(r, path)) })
}
