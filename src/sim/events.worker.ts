import { phases, skyEvents } from './events'
import { Elements, passes } from './station'
/** A year of events takes a phone a few seconds: not on the main thread. With an orbit, the passes of the Station instead. */
const w = self as unknown as { onmessage: (e: MessageEvent<{ lat: number; lon: number; from: number; el?: Elements }>) => void; postMessage: (m: unknown) => void }
w.onmessage = ({ data: d }) => w.postMessage(d.el ? passes(d.lat, d.lon, d.el, d.from) : { events: skyEvents(d.lat, d.lon, d.from), moon: phases(d.from) })
