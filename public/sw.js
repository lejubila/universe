// Installed only when the person asks to be told about new versions. Chrome wakes it now and then, even with the app closed:
// it compares the version on the site with the one last opened and, if there is a newer one, says so once. It touches nothing else: no pages or files are kept.
const BOX = 'universe-news', KEY = 'state'
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
async function check() {
  const box = await caches.open(BOX), was = await box.match(KEY); if (!was) return; const s = await was.json(), r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) return
  const { version } = await r.json(); if (!newer(version, s.seen) || s.told && !newer(version, s.told)) return
  if ((await self.clients.matchAll({ type: 'window' })).some(c => c.visibilityState === 'visible')) return // whoever is looking at the app is told there
  await self.registration.showNotification('Universe ' + version, { body: s.lang === 'it' ? 'È uscita una nuova versione. Tocca per aprirla.' : 'A new version is out. Tap to open it.', icon: 'icons/192.png', tag: 'version', lang: s.lang })
  await box.put(KEY, new Response(JSON.stringify({ ...s, told: version })))
}
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('periodicsync', e => { if (e.tag === 'version') e.waitUntil(check()) })
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].navigate(self.registration.scope).then(c => c && c.focus(), () => l[0].focus()) : self.clients.openWindow(self.registration.scope))) })
