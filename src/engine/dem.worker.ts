import { decodeDem } from './dem'
/** Decodes height maps away from the main thread, which would freeze for seconds on a phone. */
const w = self as unknown as { onmessage: (e: MessageEvent<{ url: string; max: number }>) => void; postMessage: (m: unknown, t?: Transferable[]) => void }
w.onmessage = e => { decodeDem(e.data.url, e.data.max).then(d => w.postMessage(d, d ? [d.km.buffer, d.half.buffer] : []), () => w.postMessage(null)) }
