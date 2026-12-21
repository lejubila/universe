import type { L } from './bodies'
/** Named places on a surface (scripts/names.py): name, type, lat, lon east (degrees), size km, dedication in English; on Earth also the Italian name and a height (m) or population. */
export type Place = [string, string, number, number, number, string, string?, number?]
/** Bodies with a list of places: IAU nomenclature, and Natural Earth for Earth. */
export const PLACE_BODIES = new Set(['mercury', 'venus', 'earth', 'moon', 'mars', 'ceres', 'io', 'europa', 'ganymede', 'callisto', 'enceladus', 'rhea', 'titan', 'iapetus', 'triton', 'pluto', 'charon'])
/** Bodies whose surface is hidden by clouds or haze: their places were mapped by radar or in the infrared. */
export const VEILED = new Set(['venus', 'titan'])
const got = new Map<string, Promise<Place[]>>()
export const loadPlaces = (id: string): Promise<Place[]> => { let p = got.get(id); if (!p) { p = fetch(`${import.meta.env.BASE_URL}names/${id}.json`).then(r => { if (!r.ok) throw new Error('names ' + r.status); return r.json() }); p.catch(() => got.delete(id)); got.set(id, p) } return p }
export const placeName = (p: Place, l: 'it' | 'en') => l === 'it' && p[6] ? p[6] : p[0]
/** Unit vector of a surface point in the body's own frame (the frame of its texture). */
export const placeDir = (lat: number, lon: number): [number, number, number] => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return [Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)] }
/** Earth places have no measured size: show height or population instead. */
export const isEarthly = (p: Place) => p[1] === p[1].toLowerCase()

const T = (it: string, en: string): L => ({ it, en })
export const PLACE_TYPES: Record<string, L> = {
  AA: T('Cratere', 'Crater'), AL: T('Zona chiara o scura', 'Albedo feature'), AR: T('Arco', 'Arc'), CA: T('Catena di crateri', 'Crater chain'), CB: T('Cavità', 'Hollow'), CH: T('Terreno caotico', 'Chaos terrain'),
  CM: T('Canyon', 'Canyon'), CO: T('Colline', 'Hills'), CR: T('Corona', 'Corona'), DO: T('Dorsale', 'Ridge'), ER: T('Centro eruttivo', 'Eruptive centre'), FA: T('Macchia chiara', 'Bright spot'),
  FE: T('Cresta ad archi', 'Scalloped ridge'), FL: T('Colata', 'Flow'), FM: T('Canale', 'Channel'), FO: T('Fossa', 'Trough'), FR: T('Cupola a focaccia', 'Pancake dome'), FT: T('Stretto', 'Strait'),
  IN: T('Isola', 'Island'), LA: T('Frana', 'Landslide'), LB: T('Labirinto di valli', 'Labyrinth'), LC: T('Lago', 'Lake'), LF: T('Luogo dell’allunaggio', 'Landing-site feature'), LG: T('Grande struttura ad anelli', 'Large ringed feature'),
  LI: T('Linea', 'Lineament'), LN: T('Altopiano a lingua', 'Tongue-shaped plateau'), LU: T('Depressione', 'Depression'), MA: T('Macchia scura', 'Dark spot'), ME: T('Mare', 'Mare'), MN: T('Mesa', 'Mesa'),
  MO: T('Monte', 'Mountain'), OC: T('Oceano', 'Ocean'), PA: T('Palude', 'Marsh'), PE: T('Cratere vulcanico', 'Volcanic crater'), PL: T('Pianura', 'Plain'), PM: T('Altopiano', 'Plateau'),
  PR: T('Promontorio', 'Cape'), PU: T('Pennacchio', 'Plume'), RE: T('Regione', 'Region'), RI: T('Solco', 'Rille'), RU: T('Scarpata', 'Scarp'), SC: T('Scarpata lobata', 'Lobate scarp'),
  SE: T('Struttura sinuosa', 'Sinuous feature'), SI: T('Baia', 'Bay'), ST: T('Luogo di atterraggio', 'Landing site'), SU: T('Solchi', 'Grooves'), TA: T('Terra alta', 'Highland'), TE: T('Tessera', 'Tessera'),
  TH: T('Cupola', 'Dome'), UN: T('Dune', 'Dunes'), VA: T('Valle', 'Valley'), VI: T('Striscia', 'Streak'), VS: T('Bassopiano', 'Lowland'),
  oc: T('Oceano', 'Ocean'), se: T('Mare', 'Sea'), gu: T('Golfo o baia', 'Gulf or bay'), st: T('Stretto', 'Strait'), la: T('Lago', 'Lake'), mt: T('Catena montuosa', 'Mountain range'), pk: T('Vetta', 'Peak'),
  dp: T('Depressione', 'Depression'), de: T('Deserto', 'Desert'), pl: T('Pianura o altopiano', 'Plain or plateau'), ba: T('Bacino', 'Basin'), pe: T('Penisola', 'Peninsula'), is: T('Isola', 'Island'),
  co: T('Continente', 'Continent'), dl: T('Delta', 'Delta'), va: T('Valle', 'Valley'), rg: T('Regione', 'Region'), cc: T('Capitale', 'Capital'), ci: T('Città', 'City'), sb: T('Base scientifica', 'Research station'),
}
