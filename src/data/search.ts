/** Searching the worlds of other stars, by their own names as well as by those of their stars, however they are spelled. */
type Host = readonly [string, ...unknown[]]
const GREEK: Record<string, string> = { alpha: 'alf', beta: 'bet', gamma: 'gam', epsilon: 'eps', iota: 'iot', kappa: 'kap', omicron: 'omi', upsilon: 'ups', omega: 'ome' }
const OF: Record<string, string> = { andromedae: 'and', aquarii: 'aqr', aquilae: 'aql', arietis: 'ari', bootis: 'boo', cancri: 'cnc', centauri: 'cen', cephei: 'cep', ceti: 'cet', cygni: 'cyg', draconis: 'dra', eridani: 'eri', geminorum: 'gem', herculis: 'her', leonis: 'leo', librae: 'lib', lupi: 'lup', lyncis: 'lyn', ophiuchi: 'oph', pegasi: 'peg', pictoris: 'pic', piscium: 'psc', scorpii: 'sco', serpentis: 'ser', tauri: 'tau', virginis: 'vir' }
/** "51 Pegasi b", "KELT 9b" and "kelt-9 b" all come down to the spelling of the catalogue, without spaces and hyphens. */
export const plain = (s: string) => s.toLowerCase().replace(/ursae majoris/, 'uma').replace(/ursae minoris/, 'umi').replace(/coronae borealis/, 'crb').split(/\s+/).map(w => GREEK[w] ?? (w.length > 3 ? Object.entries(OF).find(([n]) => n.startsWith(w))?.[1] : undefined) ?? w).join('').replace(/[-–\s]/g, '')
/** What a world is called, as on its card. */
export const worldName = (host: string, p: string) => p === '90 i' ? 'Kepler-90 i' : p[0] === '.' ? host + p : /^\d{6,} [a-z]$/.test(p) ? `${host} ${p.slice(-1)}` : /^([a-z]|\d+|[A-D] [a-z])$/.test(p) ? `${host.replace(/ [A-D]$/, x => /^[A-D] /.test(p) ? '' : x)} ${p}` : p
const made = new WeakMap<readonly Host[], { hosts: string[]; worlds: [string, number, number][] }>()
const index = (sys: readonly Host[]) => { let m = made.get(sys); if (!m) { const bare = (s: string) => s.toLowerCase().replace(/[-–\s]/g, ''); made.set(sys, m = { hosts: sys.map(s => bare(s[0])), worlds: sys.flatMap((s, k) => (s[7] as [string][]).map((p, i) => [bare(worldName(s[0], p[0])), k, i] as [string, number, number])) }) } return m }
/** Stars whose name holds what was typed, and worlds: those asked for by name, or all those of the few stars found. exact: the first world is just the one typed. */
export function findWorlds(sys: readonly Host[], typed: string, n: number): { hosts: number[]; worlds: [number, number][]; exact: boolean } {
  const q = plain(typed); if (q.length < 2) return { hosts: [], worlds: [], exact: false }; const { hosts, worlds } = index(sys), rank = (s: string) => s === q ? 0 : s.startsWith(q) ? 1 : 2
  const h = hosts.flatMap((s, i) => s.includes(q) ? [[rank(s), i]] : []).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[1]), few = h.length <= 3 ? new Set(h) : new Set(h.filter(i => hosts[i] === q)), w = worlds.filter(([s, k]) => few.has(k) || s.includes(q) && !hosts[k].includes(q)).sort((a, b) => rank(a[0]) - rank(b[0]))
  return { hosts: h.slice(0, n), worlds: w.slice(0, n).map(([, k, i]) => [k, i]), exact: w.length > 0 && w[0][0] === q }
}
