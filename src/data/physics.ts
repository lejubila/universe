import { BODIES, BodyDef } from './bodies'
import { AU, C } from '../sim/units'
/** Quantities derived from the basic data, so they always agree with it. */
export function derive(d: BodyDef, host?: BodyDef): { density?: number; vesc?: number; vorb?: number; light?: number; lum?: number; earthG?: number } {
  const out: { density?: number; vesc?: number; vorb?: number; light?: number; lum?: number; earthG?: number } = {}
  const shape = d.id === 'haumea' ? d.flat!.reduce((a, b) => a * b, 1) : 1
  if (d.mass && d.kind !== 'exo' && !d.deep) { const r = d.R * 1000; out.density = d.mass / (4 / 3 * Math.PI * r ** 3 * shape); if (d.id !== 'haumea') out.vesc = Math.sqrt(2 * 6.6743e-11 * d.mass / r) / 1000 }
  if (d.g) out.earthG = d.g / 9.80665
  if (d.dist && d.year) out.vorb = 2 * Math.PI * d.dist / (d.year * 86400)
  if (d.kind === 'star' && d.kelvin) out.lum = (d.R / 695700) ** 2 * (d.kelvin / 5772) ** 4
  else { if (d.deep) return {}; const p = d.kind !== 'exo' && d.parent ? BODIES.find(b => b.id === d.parent)! : d, a = d.kind === 'exo' ? d.dist : p.dist; if (a) out.light = (d.kind === 'exo' ? derive(host ?? BODIES.find(b => b.id === 'proxima')!).lum! : 1) / (a / AU) ** 2 }
  return out
}
export const lightTime = (km: number) => km / C
