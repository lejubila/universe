import { phases, skyEvents } from './events'
import { Craft, Elements, passes } from './station'
/** A year of events takes a phone a few seconds: not on the main thread. With an orbit, the passes of a station instead. */
const w = self as unknown as { onmessage: (e: MessageEvent<{ lat: number; lon: number; from: number; el?: Elements; craft?: Craft }>) => void; postMessage: (m: unknown) => void }
w.onmessage = ({ data: d }) => w.postMessage(d.el ? passes(d.lat, d.lon, d.el, d.from, 10, d.craft) : { events: skyEvents(d.lat, d.lon, d.from), moon: phases(d.from) })
