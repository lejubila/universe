import type { Craft, Elements, Pass } from './sim/station'
import type { SkyEvent } from './sim/events'
export type Year = { events: SkyEvent[]; moon: { q: number; day: number }[] }
type Ask = { lat: number; lon: number; from: number; el?: Elements; craft?: Craft }
const T0 = 946728000000
/** In the background where possible, else here. */
const work = <T,>(ask: Ask, here: () => Promise<T>) => new Promise<T>((ok, no) => { try { const w = new Worker(new URL('./sim/events.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => { ok(e.data); w.terminate() }; w.onerror = () => { w.terminate(); here().then(ok, no) }; w.postMessage(ask) } catch { here().then(ok, no) } })
let kept: { key: string; y: Promise<Year> } | null = null
/** The year ahead from a place, worked out once a day in the background. */
export function yearFor(lat: number, lon: number): Promise<Year> {
  const from = (Date.now() - T0) / 864e5, key = `${lat}|${lon}|${Math.floor(from)}`; if (kept?.key === key) return kept.y
  const y = work<Year>({ lat, lon, from }, () => import('./sim/events').then(m => ({ events: m.skyEvents(lat, lon, from), moon: m.phases(from) }))); kept = { key, y }; y.catch(() => { kept = null }); return y
}
/** The passes of a station over the next ten days, worked out in the background too. */
export const passesFor = (lat: number, lon: number, el: Elements, craft: Craft) => { const from = (Date.now() - T0) / 864e5; return work<Pass[]>({ lat, lon, from, el, craft }, () => import('./sim/station').then(m => m.passes(lat, lon, el, from, 10, craft))) }
