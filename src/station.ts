import { Eye, Elements, Pass, epochOf, fromTle, orbit, passes, useOrbit, valid } from './sim/station'
/** Fresh orbit of the Space Station, from three public sources that allow reading it from a page, one after the other: the radio amateurs of ARISS; CelesTrak, which answers each address once every two hours, so that the second device of a home may be refused; Where the ISS at. Nothing about the person goes with the request.
 * Those of Tiangong and of the Hubble telescope: our own server, which asks CelesTrak for everybody every few hours (server/orbit.mjs), then CelesTrak itself. */
const first = (s: string) => JSON.parse(s)[0], SRC: Record<Eye, [string, (s: string) => unknown][]> = { iss: [['https://live.ariss.org/iss.txt', s => fromTle(s)], ['https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json', first], ['https://api.wheretheiss.at/v1/satellites/25544/tles', s => { const x = JSON.parse(s); return fromTle(`${x.line1}\n${x.line2}`) }]],
  css: [[import.meta.env.BASE_URL + 'api/orbit', first], ['https://celestrak.org/NORAD/elements/gp.php?CATNR=48274&FORMAT=json', first]],
  hst: [[import.meta.env.BASE_URL + 'api/orbit?of=hst', first], ['https://celestrak.org/NORAD/elements/gp.php?CATNR=20580&FORMAT=json', first]] }, FRESH = 3 * 36e5
export interface Orbit { el: Elements; at: (day: number) => [number, number, number]; /** day of the measurements */ day: number }
/** Beyond this many days from its measurements an orbit says little: a station is pushed up now and then, and the air is never the same. */
export const LAST = 14
/** The pass under way, or the next one that can be seen from a place in the coming ten days. */
export function nextPass(o: Orbit, lat: number, lon: number, c: Eye): Pass | null { const now = (Date.now() - 946728000000) / 864e5; if (Math.abs(now - o.day) > LAST) return null; return passes(lat, lon, o.el, now - 6 / 1440, 10, c).find(p => p.to > now) ?? null }
const make = (el: Elements, c: Eye): Orbit => { const o = { el, at: orbit(el), day: epochOf(el) }; useOrbit(o, c); return o }
const kept = (c: Eye): { t: number; el: Elements } | null => { try { const s = JSON.parse(localStorage.getItem(c) ?? 'null'); return s && valid(s.el, c) && isFinite(s.t) ? s : null } catch { return null } }
const going: Partial<Record<Eye, Promise<Orbit | null> | null>> = {}
/** The orbit, from this device if recent enough, else from the network; without network, the last one known, if it is still of use. */
export function stationOrbit(c: Eye = 'iss'): Promise<Orbit | null> {
  const s = kept(c), old = s && Math.abs(Date.now() - s.t) < FRESH; if (old) return Promise.resolve(make(s.el, c))
  return going[c] ??= (async () => {
    let best: Elements | null = null; for (const [url, read] of SRC[c]) {
      const stop = new AbortController(), h = setTimeout(() => stop.abort(), 8000)
      try { const r = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('station ' + r.status); const el = read(await r.text()); if (!valid(el as Elements, c)) throw new Error('station: unexpected data'); if (!best || epochOf(el as Elements) > epochOf(best)) best = el as Elements; if (Math.abs(Date.now() / 864e5 - 10957.5 - epochOf(best)) < 3) break /* recent enough: no need to ask the others */ }
      catch (x) { console.info('orbit', url, x) } finally { clearTimeout(h) }
      if (navigator.onLine === false) break
    }
    going[c] = null; if (best && (!s || epochOf(best) >= epochOf(s.el))) { try { localStorage.setItem(c, JSON.stringify({ t: Date.now(), el: best })) } catch { /* private mode */ } return make(best, c) }
    const o = s && make(s.el, c); return o && Math.abs((Date.now() - 946728000000) / 864e5 - o.day) < LAST ? o : null
  })()
}
