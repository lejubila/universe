import { clamp, smooth } from './units'
/** Flat Lambda-CDM (Planck 2018). Times in Gyr; scale factor a = 1 today. */
export const H0 = 67.66, OM = .3111, OL = 1 - OM, AGE = 13.787
const HG = H0 / 977.792 // 1/Gyr
export const YG = 365.25e9 // days per Gyr
export const scaleAt = (age: number) => (OM / OL) ** (1 / 3) * Math.sinh(1.5 * Math.sqrt(OL) * HG * Math.max(age, 0)) ** (2 / 3)
export const ageAt = (a: number) => Math.asinh(Math.sqrt(OL / OM) * a ** 1.5) / (1.5 * Math.sqrt(OL) * HG)
const NOW = scaleAt(AGE)
/** Scale factor relative to today, for a day count from J2000. */
export const scaleOfDay = (day: number) => Math.abs(day) < 1e6 * 365.25 ? 1 : scaleAt(ageOfDay(day)) / NOW
export const ageOfDay = (day: number) => AGE + day / YG
export function comoving(z: number) { const n = 400, h = z / n, f = (x: number) => 1 / Math.sqrt(OM * (1 + x) ** 3 + OL); let s = 0; for (let i = 0; i < n; i++) s += h / 6 * (f(i * h) + 4 * f((i + .5) * h) + f((i + 1) * h)); return 299792.458 / H0 * s } // Mpc
export function zOf(mpc: number) { let lo = 0, hi = 30; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (comoving(m) < mpc) lo = m; else hi = m } return lo }
export const lookback = (z: number) => ageAt(1) - ageAt(1 / (1 + z))
export const DAY_MIN = (3.8e-4 - AGE) * YG, DAY_MAX = 100 * YG

/** Sun through time (Gyr from now): radius in present radii, temperature K. Standard evolution tracks, simplified. */
const SUN: [number, number, number][] = [[-4.567, .9, 5600], [-3, .92, 5650], [0, 1, 5772], [3, 1.2, 5800], [5, 1.45, 5680], [6.4, 2.3, 4900], [7.2, 6, 4500], [7.5, 40, 3700], [7.585, 235, 2650], [7.595, 11, 4700], [7.7, 12, 4600], [7.715, 190, 3000], [7.72, .0125, 95000], [8.2, .0125, 22000], [12, .0125, 6800], [30, .0125, 3800], [110, .0125, 2000]]
export function sunAt(g: number) {
  if (Math.abs(g) < .01) return { R: 1, K: 5772, L: 1, stage: 'main' as const }
  const i = clamp(SUN.findIndex(s => s[0] >= g), 1, SUN.length - 1) || 1, e = g > 110 ? SUN.length - 1 : i, [t0, r0, k0] = SUN[e - 1], [t1, r1, k1] = SUN[e], f = clamp((g - t0) / (t1 - t0), 0, 1)
  const R = Math.exp(Math.log(r0) + (Math.log(r1) - Math.log(r0)) * f), K = Math.exp(Math.log(k0) + (Math.log(k1) - Math.log(k0)) * f)
  return { R, K, L: R * R * (K / 5772) ** 4, stage: g < -4.567 ? 'none' as const : g < 5.6 ? 'main' as const : g < 7.716 ? 'giant' as const : 'dwarf' as const }
}
/** Which bodies exist: the planets form with the Sun; the red giant swallows the innermost (Earth's fate is debated). */
export function exists(id: string, parent: string | undefined, g: number) {
  if (g < -4.567) return false; if (id === 'sun') return true; if (g < -4.54) return false
  if (id === 'mercury') return g < 7.5; if (id === 'venus') return g < 7.56; if (id === 'earth' || parent === 'earth') return g < 7.583
  return true
}
/** Earth's look: magma, ocean, plant cover, city lights, global ice. */
export function earthAt(g: number, year: number) {
  return { lava: Math.max(1 - smooth(-4.46, -4.2, g), smooth(6.8, 7.4, g)), ocean: smooth(-4.3, -4, g) * (1 - smooth(1.1, 1.6, g)), life: smooth(-.47, -.38, g) * (1 - smooth(.6, 1, g)), city: smooth(1885, 1990, year) * (year < 2300 ? 1 : 0), ice: smooth(-.72, -.71, g) * (1 - smooth(-.64, -.63, g)) }
}
/** Andromeda's separation as a fraction of today's. One plausible scenario: a merger within 10 Gyr has odds of about one in two. */
export const andromeda = (g: number) => g <= 0 ? 1 : g < 7 ? 1 - .93 * (g / 7) ** 1.6 : g < 9 ? Math.abs(Math.cos((g - 7) * Math.PI * 1.25)) * .16 * (9 - g) / 2 + .02 * (9 - g) / 2 : 0
export const merged = (g: number) => smooth(7.6, 9.2, g)
export const galaxyGrowth = (age: number) => smooth(.15, 1.2, age)
