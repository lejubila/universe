import { phases, skyEvents } from './events'
/** A year of events takes a phone a few seconds: not on the main thread. */
const w = self as unknown as { onmessage: (e: MessageEvent<{ lat: number; lon: number; from: number }>) => void; postMessage: (m: unknown) => void }
w.onmessage = ({ data: d }) => w.postMessage({ events: skyEvents(d.lat, d.lon, d.from), moon: phases(d.from) })
