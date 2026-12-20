export type Lang = 'it' | 'en'
const T = {
  search: ['Cerca un pianeta, una luna, una stella…', 'Search a planet, moon or star…'], noResults: ['Nessun corpo con questo nome', 'No body with that name'],
  star: ['Stella', 'Star'], planet: ['Pianeta', 'Planet'], dwarf: ['Pianeta nano', 'Dwarf planet'], moon: ['Luna', 'Moon'], exo: ['Esopianeta', 'Exoplanet'],
  hypo: ['Aspetto ipotetico', 'Hypothetical appearance'], radius: ['Raggio', 'Radius'], mass: ['Massa', 'Mass'], gravity: ['Gravità', 'Gravity'], day: ['Rotazione', 'Rotation'], year: ['Orbita', 'Orbit'],
  temp: ['Temperatura media', 'Mean temperature'], orbit: ['Distanza media', 'Mean distance'], fromEarth: ['Distanza dalla Terra', 'Distance from Earth'], altitude: ['Quota', 'Altitude'],
  magnitude: ['Magnitudine', 'Magnitude'], spectral: ['Classe spettrale', 'Spectral class'], surface: ['Temperatura', 'Temperature'], estimated: ['stimato', 'estimated'],
  starDesc: ['Posizione, colore e luminosità vengono dal catalogo HYG. Raggio e temperatura sono stimati; i dettagli della superficie sono illustrativi.', 'Position, colour and brightness come from the HYG catalogue. Radius and temperature are estimates; surface detail is illustrative.'],
  travel: ['Viaggia', 'Travel'], travelTo: ['Viaggia verso {x}', 'Travel to {x}'], hangar: ['Scegli l’astronave', 'Choose your ship'], destination: ['Destinazione', 'Destination'], film: ['Durata a schermo', 'On-screen length'],
  launch: ['Parti per {x}', 'Depart for {x}'], distance: ['Distanza', 'Distance'], earthTime: ['Tempo sulla Terra', 'Time on Earth'], shipTime: ['Tempo a bordo', 'Time on board'], topSpeed: ['Velocità massima', 'Top speed'], speed: ['Velocità', 'Speed'],
  remaining: ['Mancano', 'Remaining'], dilation: ['Dilatazione del tempo', 'Time dilation'], fantasy: ['Fantasia', 'Fiction'], real: ['Tecnologia reale', 'Real technology'], theory: ['Teoricamente possibile', 'Theoretically possible'],
  abort: ['Interrompi il viaggio', 'Abort the trip'], arrived: ['Sei arrivato: {x}', 'You have arrived: {x}'], explore: ['Esplora {x}', 'Explore {x}'], pause: ['Pausa', 'Pause'], resume: ['Riprendi', 'Resume'], braking: ['In frenata', 'Braking'], cruising: ['In viaggio', 'Under way'], accelerating: ['In accelerazione', 'Accelerating'],
  now: ['Adesso', 'Now'], realtime: ['Tempo reale', 'Real time'], timeSpeed: ['Velocità del tempo', 'Time speed'], paused: ['In pausa', 'Paused'], perSec: ['al secondo', 'per second'],
  labels: ['Nomi', 'Labels'], orbits: ['Orbite', 'Orbits'], quality: ['Qualità', 'Quality'], low: ['Bassa', 'Low'], med: ['Media', 'Medium'], high: ['Alta', 'High'], credits: ['Crediti', 'Credits'], close: ['Chiudi', 'Close'], settings: ['Impostazioni', 'Settings'], language: ['Lingua', 'Language'],
  solar: ['Sistema solare', 'Solar system'], proximaSys: ['Sistema di Proxima', 'Proxima system'], nearStars: ['Stelle', 'Stars'], bodies: ['Corpi', 'Bodies'],
  help: ['Trascina per ruotare, rotella per avvicinarti, tasto destro per guardarti intorno', 'Drag to orbit, scroll to zoom, right-drag to look around'], loading: ['Carico il catalogo stellare…', 'Loading the star catalogue…'],
  noGl: ['Questo browser non riesce ad avviare WebGL2. Prova ad attivare l’accelerazione hardware o a usare un altro browser.', 'This browser could not start WebGL2. Try enabling hardware acceleration or using another browser.'],
  loadFail: ['Non riesco a caricare il catalogo stellare. Controlla la connessione e ricarica la pagina.', 'Could not load the star catalogue. Check your connection and reload the page.'],
  exposure: ['L’esposizione si adatta come in una fotocamera: nella realtà i pianeti lontani sarebbero molto più bui. Le lune minori seguono orbite medie semplificate.', 'Exposure adapts like a camera: in reality distant planets would be far darker. Minor moons follow simplified mean orbits.'],
  year_: ['anno', 'year'], s: ['secondi', 'seconds'], years: ['anni', 'years'], days: ['giorni', 'days'], hours: ['ore', 'hours'], minutes: ['minuti', 'minutes'], ly: ['anni luce', 'light-years'], month: ['mese', 'month'], hour: ['ora', 'hour'], minute: ['minuto', 'minute'], dayU: ['giorno', 'day'], retro: ['retrograda', 'retrograde'],
} as const
export type Key = keyof typeof T
export const t = (l: Lang, k: Key, x = '') => T[k][l === 'it' ? 0 : 1].replace('{x}', x)
const loc = (l: Lang) => l === 'it' ? 'it-IT' : 'en-GB'
export const num = (l: Lang, v: number, sig = 3) => new Intl.NumberFormat(loc(l), { maximumSignificantDigits: sig, useGrouping: 'always' as any }).format(v).replace('-', '−')
const AU = 149597870.7, LY = 9.4607304725808e12
export const fmtDist = (l: Lang, km: number) => km >= .05 * LY ? `${num(l, km / LY)} ${t(l, 'ly')}` : km >= .1 * AU ? `${num(l, km / AU)} ${l === 'it' ? 'UA' : 'AU'}` : km >= 1 ? `${num(l, km, 4)} km` : `${num(l, km * 1000)} m`
export function fmtDur(l: Lang, s: number) {
  if (s < 1) return s > 0 ? `< 1 ${l === 'it' ? 'secondo' : 'second'}` : `0 ${t(l, 's')}`
  const [k, v, one]: [Key, number, Key] = s >= 2 * 365.25 * 86400 ? ['years', s / 31557600, 'year_'] : s >= 2 * 86400 ? ['days', s / 86400, 'dayU'] : s >= 7200 ? ['hours', s / 3600, 'hour'] : s >= 120 ? ['minutes', s / 60, 'minute'] : ['s', s, 's']
  const n = num(l, v, v >= 1000 ? 4 : 3); return `${n} ${t(l, n === '1' ? one : k)}`
}
export const fmtSpeed = (l: Lang, v: number) => v >= 299.79 ? `${num(l, v / 299792.458)} c` : `${num(l, v)} km/s`
export function fmtMass(l: Lang, kg: number) { const e = Math.floor(Math.log10(kg)); return { m: num(l, kg / 10 ** e), e } }
export function fmtDate(l: Lang, days: number) { // days since J2000 (2000-01-01 12:00 UT)
  const y = 2000 + days / 365.25
  if (y > 9999 || y < 1) return { date: `${t(l, 'year_')} ${num(l, Math.floor(y), 12)}`, time: '' }
  const d = new Date(946728000000 + days * 864e5)
  return { date: new Intl.DateTimeFormat(loc(l), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d), time: new Intl.DateTimeFormat(loc(l), { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(d) + ' UTC' }
}
