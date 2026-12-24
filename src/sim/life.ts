import { clamp, smooth } from './units'
/** Birth and end of every body as pure functions of time (Gyr from now), so the timeline, the films and the cards always agree.
 * Dates of the solar system follow meteorite chronology; ages of stars are published estimates, or typical values when unknown. */
const MYR = 1e-3, YR = 1e-9, DAYS = 1 / 365.25e9, AU = 149597870.7
export const SUN_BORN = -4.5677, SUN_END = 7.7155, IMPACT = -4.51, RINGS = -.16, TRITON_END = 3.6
const mix = (a: number, b: number, f: number) => a + (b - a) * f, lmix = (a: number, b: number, f: number) => Math.exp(mix(Math.log(a), Math.log(b), clamp(f, 0, 1)))
export function track(T: number[][], g: number): [number, number] { if (g <= T[0][0]) return [T[0][1], T[0][2]]; const i = T.findIndex(s => s[0] >= g); if (i < 0) { const l = T[T.length - 1]; return [l[1], l[2]] } const a = T[i - 1], b = T[i], f = (g - a[0]) / (b[0] - a[0]); return [lmix(a[1], b[1], f), lmix(a[2], b[2], f)] }

/** Contraction towards the main sequence: fraction of the way, radius and temperature relative to the settled star. */
const PRE = [[0, 4.6, .48], [.03, 2.9, .72], [.12, 1.9, .75], [.4, 1.35, .78], [1, 1, 1]]
/** White dwarf: Gyr after the envelope is lost, radius (Suns), K. */
const DWARF = [[0, 215, 2800], [.003 * MYR, 40, 6500], [.008 * MYR, .4, 45000], [.012 * MYR, .03, 110000], [.1 * MYR, .0125, 95000], [.48, .0125, 22000], [4.3, .0125, 6800], [22, .0125, 3800], [102, .0125, 2000]]
export interface StarLife { born: number; end: number; fate: 'wd' | 'sn' | 'bh'; M: number; est?: boolean; giant?: boolean }
export interface StarState { gone: boolean; R: number; K: number; cloud: number; cloudR: number; disc: number; gap: number; hole: number; jet: number; shell: number; shellR: number; sn: boolean; stage: 'cloud' | 'proto' | 'young' | 'main' | 'giant' | 'blast' | 'dwarf' | 'neutron' | 'hole' }
/** Young stars evolve faster the heavier they are. */
const pace = (M: number) => clamp(1 / M, .06, 1)
export const settle = (l: StarLife) => l.born + 40 * MYR * pace(l.M) ** 2
/** R in Suns, K in kelvin; R0 and K0 are today's values. */
export function starAt(l: StarLife, g: number, R0: number, K0: number, main?: (g: number) => [number, number]): StarState {
  const q = pace(l.M), u = (g - l.born) / MYR / q, after = g - l.end, o: StarState = { gone: u < -1, R: R0, K: K0, cloud: 0, cloudR: 0, disc: 0, gap: 0, hole: 0, jet: 0, shell: 0, shellR: 0, sn: false, stage: 'main' }; if (o.gone) return o
  if (after >= 0) {
    const y = after / YR
    if (l.fate === 'wd') { [o.R, o.K] = track(DWARF, after); o.stage = after < .003 * MYR ? 'giant' : 'dwarf'; o.shellR = AU * 4 + 20 * 31557600 * y; o.shell = smooth(150, 2500, y) * (1 - smooth(2e4, 6e4, y)) }
    else { // photosphere of the explosion, then the remnant: a neutron star 12 km across, or a black hole
      const days = after / DAYS; if (days < 420) { o.stage = 'blast'; o.sn = true; o.R = mix(R0, 5000 * 86400 * Math.min(days, 110) / 695700, smooth(0, 6, days)) * (1 - smooth(180, 420, days) * .999); o.K = mix(16000, 5200, smooth(0, 60, days)) } else if (l.fate === 'bh') { o.stage = 'hole'; o.R = holeKm(l.M) / 695700; o.K = 3000 } else { o.stage = 'neutron'; o.R = 12 / 695700; o.K = 110000 }
      o.sn = true; o.shellR = 5000 * 31557600 * (y < 300 ? y : 300 * (y / 300) ** .45); o.shell = smooth(.25, 1.2, y) * (1 - smooth(1.5e4, 6e4, y)) }
    return o
  }
  if (main && g > settle(l)) { [o.R, o.K] = main(g); o.stage = o.R > 2.2 ? 'giant' : 'main'; return o }
  const span = l.end - l.born, msR = Math.max(.1, l.M ** .7 * 1.1), msK = clamp(5772 * l.M ** .5, 2700, 33000), adult = (t: number): [number, number] => {
    if (main) return main(t); let R = R0, K = K0; if (l.giant) { const f = smooth(-.1 * span, -.012 * span, t); R = lmix(msR, R0, f); K = lmix(msK, K0, f) }
    const w = Math.min(.1 * span, l.end * .9), f = w > 0 ? smooth(l.end - w, l.end, t) ** 2 : 0; return l.fate === 'wd' ? [lmix(R, Math.max(R0, 215), f), lmix(K, 2800, f)] : [lmix(R, Math.max(R0, 600), f), lmix(K, 3500, f)] }
  const [aR, aK] = adult(Math.max(g, settle(l))), x = (g - l.born) / (settle(l) - l.born), [pr, pk] = track(PRE, x); o.R = aR * pr; o.K = aK * pk
  o.stage = u < 0 ? 'cloud' : u < .6 ? 'proto' : x < 1 ? 'young' : o.R > R0 * 1.8 && g > 0 || l.giant && g > -.05 * span ? 'giant' : 'main'
  if (u < 0) o.R *= .02 + .98 * smooth(-.12, 0, u)
  if (u < 6.1) { o.cloud = smooth(-1, -.75, u) * (1 - smooth(.12, .6, u)); o.cloudR = AU * lmix(14000, 900, smooth(-.8, .1, u)); o.disc = smooth(-.1, .12, u) * (1 - smooth(4, 6, u)); o.gap = smooth(.8, 2.4, u); o.hole = smooth(2.8, 5.4, u); o.jet = smooth(0, .12, u) * (1 - smooth(.7, 1.6, u)) }
  return o
}
/** When a swelling star reaches a planet at distance a (km); Infinity if it never does. */
export function swallowed(a: number, R: (g: number) => number, from: number, to: number) { const r = a / 695700; if (R(to) < r) return Infinity; let lo = from, hi = to; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (R(m) < r) lo = m; else hi = m } return hi }

export interface Birth { t0: number; t1: number; cool: number; gas?: boolean; small?: boolean; est?: boolean; /** how long before t0 dust is visible, as a fraction of the growth */ lead?: number }
const B = (t0: number, t1: number, cool: number, o: Partial<Birth> = {}): Birth => ({ t0, t1, cool: cool * MYR, lead: Math.min(.3, (t0 - SUN_BORN) * .95 / (t1 - t0)), ...o }), sm = { small: true }, gas = { gas: true }
export const MOON: Birth = { t0: IMPACT + 30 * DAYS, t1: IMPACT + 100 * YR, cool: .12, lead: 0 }
export const BIRTHS: Record<string, Birth> = {
  jupiter: B(-4.5668, -4.564, 3, gas), saturn: B(-4.5665, -4.5632, 3, gas), uranus: B(-4.566, -4.5628, 3, gas), neptune: B(-4.5659, -4.5626, 3, gas),
  mars: B(-4.5655, -4.561, 20), mercury: B(-4.565, -4.545, 25), venus: B(-4.565, -4.535, 40), earth: B(-4.565, -4.525, 60), moon: MOON,
  ceres: B(-4.5655, -4.562, 4, sm), pluto: B(-4.565, -4.555, 4, sm), eris: B(-4.5649, -4.5549, 4, sm), haumea: B(-4.5648, -4.5548, 4, sm), makemake: B(-4.5647, -4.5547, 4, sm), triton: B(-4.5646, -4.5556, 4, sm), charon: { t0: -4.5, t1: -4.5 + 200 * YR, cool: .002, small: true, lead: 0 },
  io: B(-4.5646, -4.5634, 6), europa: B(-4.5645, -4.5633, 5, sm), ganymede: B(-4.5644, -4.5631, 5, sm), callisto: B(-4.5643, -4.562, 4, sm),
  titan: B(-4.5638, -4.5622, 5, sm), rhea: B(-4.5637, -4.5623, 4, sm), iapetus: B(-4.5636, -4.5622, 4, sm), enceladus: B(-4.5635, -4.5623, 4, sm),
}
export const exoBirth = (star: StarLife, gasy: boolean): Birth => { const q = pace(star.M) * MYR; return { t0: star.born + 1 * q, t1: star.born + (gasy ? 4 : 22) * q, cool: (gasy ? 3 : 25) * q, gas: gasy, est: true, lead: gasy ? .3 : .045 } }
export interface PlanetState { gone: boolean; size: number; lump: number; molten: number; bare: number; air: number; dust: number; swarm: number; disc: number }
export const GROWN: PlanetState = { gone: false, size: 1, lump: 0, molten: 0, bare: 0, air: 1, dust: 0, swarm: 0, disc: 0 }
export function planetAt(b: Birth, g: number): PlanetState {
  const w = b.t1 - b.t0, x = (g - b.t0) / w, L = b.lead || 1e-3, c = (g - b.t1) / b.cool; if (x < -(b.lead ?? .3)) return { ...GROWN, gone: true, size: .02 }; if (x > 1.7 && c > 1) return GROWN
  const dust = smooth(-L, -.27 * L, x) * (1 - smooth(.35, .9, x)), swarm = smooth(-.83 * L, 0, x) * (1 - smooth(.85, 1.12, x)), p = clamp(x, 0, 1)
  if (b.gas) return { gone: false, size: x < .4 ? .015 + .17 * (p / .4) ** .6 : x < .85 ? lmix(.185, 1.22, (x - .4) / .45) : 1 + .22 * (1 - smooth(.85, 1.6, x)), lump: 1 - smooth(.04, .2, x), molten: smooth(.06, .25, x) * (1 - smooth(.42, .6, x)), bare: 1 - smooth(.42, .68, x), air: smooth(.5, .8, x), dust: dust * .8, swarm: swarm * (1 - .5 * smooth(.5, .8, x)), disc: smooth(.3, .5, x) * (1 - smooth(1.05, 1.55, x)) }
  return { gone: false, size: .015 + .985 * (p * p * (3 - 2 * p) * .35 + .65 * p ** .7), lump: 1 - smooth(.06, .32, x), molten: smooth(.1, .34, x) * (1 - smooth(0, .8, c)) * (b.small ? .14 : 1), bare: 1 - smooth(.35, 1, c), air: smooth(.15, .9, c), dust, swarm, disc: 0 }
}
/** The Moon forms close to Earth and drifts away ever more slowly because of the tides; today's distance = 1. */
export const moonOrbit = (g: number) => g > -.01 ? 1 : clamp(((g - IMPACT) / -IMPACT) ** (2 / 13) || .065, .065, 1)
/** Triton spirals in, until Neptune's tides break it up. */
export const tritonOrbit = (g: number) => g < .01 ? 1 : .17 + .83 * (1 - clamp(g / TRITON_END, 0, 1)) ** .28
export const tritonRing = (g: number) => smooth(TRITON_END, TRITON_END + .02, g) * (1 - smooth(4.2, 5.5, g))
/** Saturn's rings: the age is debated (here the lost-moon hypothesis); they rain onto the planet within some hundred million years. */
export const saturnRing = (g: number) => smooth(RINGS + .0004, RINGS + .004, g) * (1 - smooth(.04, .25, g))
export const saturnDebris = (g: number) => smooth(RINGS, RINGS + .0005, g) * (1 - smooth(RINGS + .0015, RINGS + .006, g))
/** The giant impact: distance of Theia in Earth radii (null when absent), flash, debris disc. */
export function theiaAt(g: number) { const h = (g - IMPACT) / DAYS * 24; return { r: h > -60 && h < 0 ? 1.25 - h * 1.15 : null, flash: h < 0 ? 0 : Math.exp(-h / 7) * smooth(0, .4, h), disc: h < 0 ? 0 : smooth(1, 40, h) * (1 - smooth(MOON.t0 + (MOON.t1 - MOON.t0) * .5, MOON.t1, g)), blast: h < 0 ? 0 : smooth(0, 3, h) * (1 - smooth(30, 400, h)) } }
/** Size of the two young nebulae relative to today: they grow at a steady speed from the date of the event. */
export const NEB_BORN: Record<string, number> = { crab: 1054.5, ring: -5000 }
export const nebSize = (id: string, year: number) => NEB_BORN[id] === undefined ? 1 : clamp((year - NEB_BORN[id]) / (2026 - NEB_BORN[id]), 0, 3)
/** Galaxies grow by merging and by pulling in gas. */
export const galaxySize = (age: number) => age > 13 ? 1 : .22 + .78 * smooth(.2, 7, age)

/** Published ages and expected ends (Gyr from now); error bars are often large. */
export const STAR_LIFE: Record<string, StarLife> = {
  'Proxima Centauri': { born: -4.85, end: 4000, fate: 'wd', M: .12 }, 'Rigil Kentaurus': { born: -5.3, end: 4, fate: 'wd', M: 1.08 }, Toliman: { born: -5.3, end: 14, fate: 'wd', M: .91 }, "Barnard's Star": { born: -10, end: 4000, fate: 'wd', M: .16 },
  Sirius: { born: -.24, end: .9, fate: 'wd', M: 2.06 }, Procyon: { born: -2.7, end: .3, fate: 'wd', M: 1.48 }, Vega: { born: -.45, end: .6, fate: 'wd', M: 2.14 }, Altair: { born: -.1, end: 1.1, fate: 'wd', M: 1.86 },
  Betelgeuse: { born: -.01, end: 1e-4, fate: 'sn', M: 17, giant: true }, Antares: { born: -.015, end: 1e-3, fate: 'sn', M: 14, giant: true }, Rigel: { born: -.008, end: 2e-3, fate: 'bh', M: 21, giant: true }, Spica: { born: -.0125, end: 6e-3, fate: 'sn', M: 11.4 }, Deneb: { born: -.01, end: 3e-3, fate: 'sn', M: 19, giant: true },
  Polaris: { born: -.05, end: .01, fate: 'wd', M: 5.4, giant: true }, Canopus: { born: -.025, end: .004, fate: 'sn', M: 9.8, giant: true }, Aldebaran: { born: -6.4, end: .2, fate: 'wd', M: 1.16, giant: true }, Arcturus: { born: -7.1, end: .15, fate: 'wd', M: 1.08, giant: true }, Capella: { born: -.62, end: .06, fate: 'wd', M: 2.5, giant: true }, Pollux: { born: -1.2, end: .3, fate: 'wd', M: 1.9, giant: true },
}
/** Typical life for a star of unknown age, from its size and light. */
export function guessLife(R: number, K: number): StarLife {
  const L = R * R * (K / 5772) ** 4; if (R < .05) return { born: -3, end: -1, fate: 'wd', M: 1, est: true, giant: false } // already a white dwarf
  const giant = R > 6 && K < 7500 || R > 25, M = giant ? L > 2e4 ? 12 : L > 2000 ? 5 : 1.5 : clamp(L ** (1 / 3.6), .09, 40), life = clamp(10.5 * M ** -2.5, .004, 20000)
  return { born: -(giant ? .93 * life : Math.min(.5 * life, 5)), end: giant ? .07 * life : life - Math.min(.5 * life, 5), fate: M >= BH_MASS ? 'bh' : M > 8 ? 'sn' : 'wd', M, est: true, giant } }

// ---------------------------------------------------------------- black holes
/** Above about this initial mass (Suns) the core is expected to collapse into a black hole; the boundary is uncertain. */
export const BH_MASS = 20
/** Horizon radius (km) of the hole left by a star of initial mass M: the remnant keeps roughly 40% of it. */
export const holeKm = (M: number) => 2.953 * clamp(M * .4, 5, 25)
/** Cygnus X-1 collapsed "in the dark", with almost no explosion: date estimated from its birth cluster, Cyg OB3. */
export const CYGX1 = -5 * MYR, SGRA_SEED = -13.4, FERMI = -3.5 * MYR
export interface HoleState { /** how much of it shows: it comes out of the glow of the collapse */ seen?: number; born: boolean; mass: number; disc: number; star: number; flash: number }
/** mass and disc relative to today's; star: the progenitor still shining; flash: the faint glow of the collapse. */
const SGRA = [[SGRA_SEED, .023, 1], [-12.6, .09, 1], [-11, .35, 1], [-9, .72, 1], [-6, .93, 1], [0, 1, 1]]
export function holeAt(id: string, g: number): HoleState {
  if (id === 'cygx1') { const y = (g - CYGX1) / YR; return { born: y >= 0, seen: y >= 0 ? 1 : 0, mass: 1, star: y < 0 ? 1 : 0, flash: y < -.6 ? 0 : y < 0 ? smooth(-.6, 0, y) * .6 : Math.exp(-y / .25) * .6, disc: smooth(40, 3e6, y) } }
  if (id === 'sgra') { const seen = smooth(SGRA_SEED - .013, SGRA_SEED - .004, g), lit = smooth(SGRA_SEED - .007, SGRA_SEED + .001, g); if (g < SGRA_SEED) return { born: false, seen, mass: SGRA[0][1], disc: lit * 2.1, star: 0, flash: 0 }
    const [m] = track(SGRA, g), early = 1 - smooth(-10, -7, g), fermi = Math.exp(-(((g - FERMI) / (.6 * MYR)) ** 2))
    return { born: true, mass: m, disc: lit * (1 + early * 1.1 + fermi * 1.2), star: 0, flash: 0 } }
  return { born: true, mass: 1, disc: 1, star: 0, flash: 0 }
}
