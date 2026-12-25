import { gunzip } from '../gunzip'
/** Towns of the world, largest first (scripts/cities.py, from GeoNames): name, Italian name, country, province or state, latitude, longitude. */
export interface City { n: string; it: string; cc: string; adm: string; lat: number; lon: number; /** both names, without accents, for the search */ k: string }
/** Lower case, without accents, any apostrophe or hyphen as a space. */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`´ʻ-]/g, ' ')
export const parseCities = (s: string): City[] => s.split('\n').map(l => { const [n, it, cc, adm, a, o] = l.split('\t'); return { n, it: it || n, cc, adm, lat: +a, lon: +o, k: '|' + plain(n) + (it ? '|' + plain(it) : '') } })
let got: Promise<City[]> | null = null
export const loadCities = () => { if (!got) { got = fetch(`${import.meta.env.BASE_URL}names/cities.bin`).then(r => { if (!r.ok) throw new Error('cities ' + r.status); return gunzip(r) }).then(b => parseCities(new TextDecoder().decode(b))); got.catch(() => { got = null }) } return got }
/** The whole name first, then names that start like that, then those with a word that does, then those that hold every word typed, the province included (san giovanni ct); the largest first in each group. */
export function findCities(l: City[], q: string, n = 6): City[] {
  const k = plain(q.trim()); if (!k) return []; const W = k.split(/[\s,]+/).map(w => ' ' + w), out: City[][] = [[], [], [], []]; for (const c of l) { const i = c.k.indexOf('|' + k); if (i >= 0) { const end = c.k[i + 1 + k.length]; (end === undefined || end === '|' ? out[0] : out[1]).push(c) } else if (c.k.includes(' ' + k)) out[2].push(c); else if (W.length > 1 && c.k.includes(W[0].slice(1))) { const all = (c.k + ' ' + c.adm.toLowerCase()).replace(/\|/g, ' '); if (W.every(w => all.includes(w))) out[3].push(c) } } return out.flat().slice(0, n)
}
