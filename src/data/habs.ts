import type { L } from './bodies'
import { CRAFTS, Craft } from '../sim/station'
import { PARTS, Part, STATION } from './station'
import { TIANGONG, TIANGONG_PARTS } from './tiangong'
/** The two stations people live on, by the names of their bodies in the app. */
export type Hab = Craft
export const isHab = (id: string): id is Hab => id in CRAFTS
export interface HabInfo { info: { name: L; kind: L; about: L; model: L; sheet: [L, L][] }; parts: Part[]; /** titles are keys of the dictionary */ more: ['issLife' | 'issFall' | 'issWhy' | 'issEnd', L][] }
export const HABS: Record<Hab, HabInfo> = {
  iss: { info: STATION, parts: PARTS, more: [['issLife', STATION.life], ['issFall', STATION.fall], ['issEnd', STATION.end]] },
  css: { info: TIANGONG, parts: TIANGONG_PARTS, more: [['issLife', TIANGONG.life], ['issWhy', TIANGONG.why], ['issEnd', TIANGONG.end]] } }
