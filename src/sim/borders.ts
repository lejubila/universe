import { BORDERS } from '../data/borders'
import { bodyPos } from './ephemeris'
import { raDec, toRaDec } from './sky'
import { V3, norm, mul, sub } from './units'
/** The axes of the sky drift: turns directions of 1875, in which the borders were drawn, into those of 2000 (IAU 1976 precession). */
const S = Math.PI / 648000, T = -1.25, ZE = (2306.2181 * T + .30188 * T * T) * S, ZZ = (2306.2181 * T + 1.09468 * T * T) * S, TH = (2004.3109 * T - .42665 * T * T) * S
const c = Math.cos, s = Math.sin, M = [[c(ZE) * c(TH) * c(ZZ) - s(ZE) * s(ZZ), -s(ZE) * c(TH) * c(ZZ) - c(ZE) * s(ZZ), -s(TH) * c(ZZ)], [c(ZE) * c(TH) * s(ZZ) + s(ZE) * c(ZZ), -s(ZE) * c(TH) * s(ZZ) + c(ZE) * c(ZZ), -s(TH) * s(ZZ)], [c(ZE) * s(TH), -s(ZE) * s(TH), c(TH)]] // from 2000 to 1875
const cart = (ra: number, de: number): V3 => [c(ra) * c(de), s(ra) * c(de), s(de)], polar = (v: V3): [number, number] => [Math.atan2(v[1], v[0]), Math.asin(Math.max(-1, Math.min(1, v[2])))]
const to1875 = (v: V3): V3 => [0, 1, 2].map(i => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]) as V3, from1875 = (v: V3): V3 => [0, 1, 2].map(i => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]) as V3
/** The constellation a direction falls in: that south of the first border met going north. */
export function conAt(d: V3): string { const [ra, de] = polar(to1875(cart(...toRaDec(d)))), h = ((ra * 12 / Math.PI) % 24 + 24) % 24, e = de * 180 / Math.PI; let best = 91, id = 'UMi'; for (const [a, y, b, y2, sth] of BORDERS) if (y === y2 && y >= e && y < best && (h >= a && h < b || h + 24 >= a && h + 24 < b)) { best = y; id = sth } return id }
/** Short straight pieces that follow the borders, as directions in the render frame. */
export function borderLines(): { a: V3; b: V3; of: [string, string] }[] {
  return BORDERS.flatMap(([a, y, b, y2, p, q]) => { const n = Math.max(1, Math.ceil(Math.max((b - a) * 15 * c(y * Math.PI / 180), y2 - y) / 2.5)), P = Array.from({ length: n + 1 }, (_, i) => raDec(...polar(from1875(cart((a + (b - a) * i / n) * Math.PI / 12, (y + (y2 - y) * i / n) * Math.PI / 180))))); return P.slice(1).map((x, i) => ({ a: P[i], b: x, of: [p, q] as [string, string] })) })
}
/** Direction of the Sun, or of a planet, seen from Earth. */
export const seen = (id: string, day: number): V3 => norm(id === 'sun' ? mul(bodyPos('earth', day), -1) : sub(bodyPos(id, day), bodyPos('earth', day)))
/** First and last day the Sun spends in each constellation it crosses, in the year that starts on the given day (days since 2000). */
export function sunStays(day: number): Map<string, [number, number]> {
  const at = (t: number) => conAt(seen('sun', t)), out = new Map<string, [number, number]>(); let was = at(day), from = NaN, first: [string, number] | null = null
  for (let t = day + 1; t < day + 400; t++) { const now = at(t); if (now === was) continue; let a = t - 1, b = t; while (b - a > .01) { const m = (a + b) / 2; if (at(m) === was) a = m; else b = m } if (first && !out.has(was)) out.set(was, [from, b]); first ??= [was, b]; was = now; from = b }
  return out
}
/** Days the sign of the same name lasts in the horoscopes: month and day it starts and ends. */
export const SIGNS: Record<string, [number, number, number, number]> = { Ari: [3, 21, 4, 19], Tau: [4, 20, 5, 20], Gem: [5, 21, 6, 20], Cnc: [6, 21, 7, 22], Leo: [7, 23, 8, 22], Vir: [8, 23, 9, 22], Lib: [9, 23, 10, 22], Sco: [10, 23, 11, 21], Sgr: [11, 22, 12, 21], Cap: [12, 22, 1, 19], Aqr: [1, 20, 2, 18], Psc: [2, 19, 3, 20] }
