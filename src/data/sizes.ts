import { BODIES, type L } from './bodies'
import { DEEP } from './deep'
import { LY } from '../sim/units'
const l = (it: string, en: string): L => ({ it, en }), RS = 695700
/** One of the bodies in the row of sizes: r is half its height in km, wide half its width when different; size: its measure in words, when it is not simply twice the radius. */
export interface Item { id: string; kind: 'rock' | 'planet' | 'star' | 'hole' | 'orbit' | 'photo'; r: number; wide?: number; name: L; size?: L; tex?: string; K?: number; /** a star shown in another colour than its own: the Sun is white, but nobody would know it */ tint?: [number, number, number]; color?: [number, number, number]; flat?: number; ring?: [number, number]; rim?: [number, number, number]; est?: boolean; /** a picture made by scripts/sizepics.mjs: half its sides, in light years */ box?: [number, number] }
const of = (id: string, kind: Item['kind'], more: Partial<Item> = {}): Item => { const b = [...BODIES, ...DEEP].find(x => x.id === id)!; return { id, kind, r: b.R, name: b.name, tex: b.tex, K: b.kelvin, color: b.color, ...more } }, star = (id: string, name: L, R: number, K: number, est = false): Item => ({ id, kind: 'star', r: R * RS, K, name, est })
const cloud = (id: string, r: number, wide: number, box: [number, number], est: boolean) => of(id, 'photo', { r: r * LY, wide: wide * LY, box, est, tex: undefined })
/** From the smallest to the largest. Radii of planets and near stars are those of the cards; the red giants and the black holes are estimates (docs/TECNICHE.md). */
export const ROW: Item[] = [
  of('bennu', 'rock', { size: l('490 m', '490 m') }),
  of('67p', 'rock', { r: 1.65, wide: 2.3, size: l('4,3 km', '4.3 km') }),
  of('eros', 'rock', { r: 6, wide: 17, size: l('34 km', '34 km') }),
  of('vesta', 'rock', { size: l('525 km', '525 km') }), of('ceres', 'planet'), of('pluto', 'planet'), of('moon', 'planet'), of('mercury', 'planet'), of('ganymede', 'planet'),
  of('mars', 'planet', { rim: [.5, .3, .18] }), of('venus', 'planet', { rim: [.7, .6, .35] }), of('earth', 'planet', { rim: [.25, .5, 1] }),
  of('neptune', 'planet', { rim: [.2, .35, .8], flat: .983 }), of('uranus', 'planet', { rim: [.35, .6, .65], flat: .977 }), of('saturn', 'planet', { flat: .902, ring: [74500 / 58232, 140220 / 58232], wide: 140220 }), of('jupiter', 'planet', { flat: .935 }),
  of('proxima', 'star', { K: 2992 }), of('sun', 'star', { K: 5772, tint: [1, .88, .66] }),
  star('sirius', l('Sirio', 'Sirius'), 1.711, 9940), star('pollux', l('Polluce', 'Pollux'), 9, 4666), of('sgra', 'hole', { est: true }),
  star('arcturus', l('Arturo', 'Arcturus'), 25.4, 4286), star('aldebaran', l('Aldebaran', 'Aldebaran'), 45, 3900), star('rigel', l('Rigel', 'Rigel'), 74, 12100), star('deneb', l('Deneb', 'Deneb'), 203, 8525, true),
  star('betelgeuse', l('Betelgeuse', 'Betelgeuse'), 764, 3600, true), star('vycma', l('VY Canis Majoris', 'VY Canis Majoris'), 1420, 3490, true),
  { id: 'system', kind: 'orbit', r: 4.495e9, name: l('Orbita di Nettuno', 'Neptune’s orbit') }, of('m87bh', 'hole', { est: true }), of('ton618', 'hole', { est: true }),
  cloud('ring', .44, .575, [.785, .785], true), cloud('crab', 4.9, 5.5, [6.05, 6.05], true), cloud('orion', 12, 12, [16, 16], true), cloud('lmc', 5600, 8000, [10950, 12230], true), cloud('milkyway', 52000, 52000, [62400, 62400], true), cloud('andromeda', 36000, 76000, [91200, 91200], true), cloud('ic1101', 275000, 275000, [330000, 330000], true) ]
/** Width in words: metres to light years. */
export function measure(x: Item, g: 'it' | 'en') {
  if (x.size) return x.size[g]; const d = 2 * (x.kind === 'photo' ? x.wide! : x.r), f = (v: number, n = 0) => { const s = v.toFixed(n).replace(/\.0$/, '').split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+$)/g, g === 'it' ? '.' : ','); return s.join(g === 'it' ? ',' : '.') }, about = x.est ? (g === 'it' ? 'circa ' : 'about ') : ''
  if (d >= .1 * LY) { const y = d / LY; return about + (y < 10 ? f(y, 1) : f(+y.toPrecision(3))) + (g === 'it' ? ' anni luce' : ' light years') }
  if (d >= 1e9) return about + f(d / 1e9, d < 1e10 ? 1 : 0) + (g === 'it' ? ' miliardi di km' : ' billion km'); if (d >= 1e6) return about + f(d / 1e6, d < 1e7 ? 2 : 0) + (g === 'it' ? ' milioni di km' : ' million km'); return about + f(d >= 1e4 ? Math.round(d / 10) * 10 : d) + ' km'
}
