import { Elements, epochOf, orbit, valid } from './sim/station'
/** Fresh orbit of the Space Station from CelesTrak, which allows reading it from a page and asks not to be called more than once every two hours. Nothing about the person goes with the request. */
const SRC = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json', KEY = 'iss', FRESH = 3 * 36e5
export interface Orbit { el: Elements; at: (day: number) => [number, number, number]; /** day of the measurements */ day: number }
/** Beyond this many days from its measurements an orbit says little: the station is pushed up now and then, and the air is never the same. */
export const LAST = 14
const make = (el: Elements): Orbit => ({ el, at: orbit(el), day: epochOf(el) })
const kept = (): { t: number; el: Elements } | null => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return s && valid(s.el) && isFinite(s.t) ? s : null } catch { return null } }
let going: Promise<Orbit | null> | null = null
/** The orbit, from this device if recent enough, else from the network; without network, the last one known, if it is still of use. */
export function stationOrbit(): Promise<Orbit | null> {
  const s = kept(), old = s && Math.abs(Date.now() - s.t) < FRESH; if (old) return Promise.resolve(make(s.el))
  return going ??= (async () => {
    const stop = new AbortController(), h = setTimeout(() => stop.abort(), 12000)
    try { const r = await fetch(SRC, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('station ' + r.status); const [el] = await r.json(); if (!valid(el)) throw new Error('station: unexpected data'); try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), el })) } catch { /* private mode */ } return make(el) }
    catch (x) { console.info('station', x); const o = s && make(s.el); return o && Math.abs((Date.now() - 946728000000) / 864e5 - o.day) < LAST ? o : null }
    finally { clearTimeout(h); going = null }
  })()
}
