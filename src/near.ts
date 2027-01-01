import big from './data/near.json'
/** An asteroid passing close to the Earth: see server/near.mjs. */
export interface Visit { n: string; /** days since 2000 */ t: number; /** from the centre of the Earth */ km: number; v: number; h: number; /** diameter in km, when measured */ d?: number }
export const MOON = 384400, LARGE = big as Visit[]
/** Diameter in km between which it lies, from its brightness alone: it could be as pale as rock (.25) or as dark as coal (.05). */
export const girth = (h: number): [number, number] => [.25, .05].map(p => 1329 / Math.sqrt(p) * 10 ** (-h / 5)) as [number, number]
/** Those of the next two months, from our own server, which asks NASA once a day for everybody. Null when it does not answer. */
export async function visits(): Promise<{ t: number; l: Visit[] } | null> {
  const stop = new AbortController(), h = setTimeout(() => stop.abort(), 12000)
  try { const r = await fetch(import.meta.env.BASE_URL + 'api/near', { signal: stop.signal, credentials: 'omit' }); if (!r.ok) throw new Error('near ' + r.status); const x = await r.json(); return x?.t && Array.isArray(x.l) ? x : null } catch (x) { console.info('near', x); return null } finally { clearTimeout(h) }
}
