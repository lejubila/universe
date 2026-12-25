import { describe, it, expect } from 'vitest'
// @ts-expect-error node modules, only in tests
import { readFileSync } from 'fs'
// @ts-expect-error same
import { gunzipSync } from 'zlib'
import { JOURNEYS } from '../data/journeys'
import { CRAFT } from '../data/craft'
import { PICS } from '../data/missions'
import { TRACKS, decodeTrack, moments, nearLeg, probePos, probeSpeed } from './probes'
import { bodyPos, rotation } from './ephemeris'
import { AU, dot, len, sub } from './units'
const d = (iso: string) => (Date.parse(iso) - 946728000000) / 864e5, YG = 365.25e9
for (const j of JOURNEYS) { const b = gunzipSync(readFileSync(`public/missions/${j.id}.bin`)); TRACKS.set(j.id, decodeTrack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)) }
const gap = (id: string, c: string, t: number) => len(sub(probePos(id, t)!, bodyPos(c, t)))
describe('real missions', () => {
  it('known encounters are met', () => {
    expect(gap('voyager1', 'jupiter', d('1979-03-05T12:05Z')) / 348900).toBeCloseTo(1, 2); expect(gap('voyager2', 'neptune', d('1989-08-25T03:56Z')) / 29240).toBeCloseTo(1, 1); expect(gap('newhorizons', 'pluto', d('2015-07-14T11:49Z'))).toBeLessThan(13900); expect(gap('newhorizons', 'arrokoth', d('2019-01-01T05:33Z'))).toBeLessThan(3700)
    expect(gap('artemis2', 'moon', d('2026-04-06T23:01Z'))).toBeLessThan(8400); expect(len(probePos('parker', d('2024-12-24T11:53Z'))!)).toBeLessThan(6.95e6); expect(len(probePos('voyager1', d('2026-12-25T00:00Z'))!) / AU).toBeGreaterThan(165) })
  it('Apollo 11, rebuilt, lands at Tranquility Base and passes where the report says', () => { const at = (iso: string) => { const t = d(iso), p = sub(probePos('apollo11', t)!, bodyPos('moon', t)), { north, prime } = rotation('moon', t), r = len(p), e = [north[1] * prime[2] - north[2] * prime[1], north[2] * prime[0] - north[0] * prime[2], north[0] * prime[1] - north[1] * prime[0]] as [number, number, number]; return [Math.asin(dot(p, north) / r) * 57.29578, Math.atan2(dot(p, e), dot(p, prime)) * 57.29578, r - 1735.47] }
    for (const iso of ['1969-07-20T20:18:00Z', '1969-07-21T10:00:00Z']) { const [la, lo, h] = at(iso); expect(la).toBeCloseTo(.674, 1); expect(lo).toBeCloseTo(23.473, 1); expect(Math.abs(h)).toBeLessThan(.5) } expect(at('1969-07-20T18:00:00Z')[2]).toBeGreaterThan(80); expect(at('1969-07-20T18:00:00Z')[2]).toBeLessThan(130); expect(gap('apollo11', 'earth', d('1969-07-16T16:22:13Z')) - 6378).toBeCloseTo(334, -1.5) })
  it('Hayabusa2 and OSIRIS-REx touch their asteroids', () => { expect(gap('hayabusa2', 'ryugu', d('2019-02-21T22:29:10Z'))).toBeLessThan(.55); expect(gap('hayabusa2', 'ryugu', d('2018-07-18T00:00Z'))).toBeGreaterThan(5); expect(gap('osirisrex', 'bennu', d('2020-10-20T21:50Z'))).toBeLessThan(.35) })
  it('every mission has its technical data and photographs', () => { for (const j of JOURNEYS) { expect(CRAFT[j.id], j.id).toBeTruthy(); expect(j.pics.length, j.id).toBeGreaterThan(0); for (const [id, i] of j.pics) { expect(PICS.some(p => p.id === id), id).toBe(true); expect(j.steps[i], id + i).toBeTruthy() } } })
  it('Earth faces the right way before and after 2000', () => { for (const [iso, lon] of [['1969-07-16T12:00Z', 0], ['1985-03-20T12:00Z', 0], ['2026-06-21T12:00Z', 0], ['2026-06-21T00:00Z', 180]] as [string, number][]) { const t = d(iso), s = bodyPos('earth', t), { north, prime } = rotation('earth', t), e = [north[1] * prime[2] - north[2] * prime[1], north[2] * prime[0] - north[0] * prime[2], north[0] * prime[1] - north[1] * prime[0]] as [number, number, number], a = Math.atan2(-dot(s, e), -dot(s, prime)) * 57.29578; expect(Math.cos((a - lon) / 57.29578), iso).toBeGreaterThan(.998) } })
  it('every chapter runs inside the known path, long enough to be read, in both languages', () => { for (const j of JOURNEYS) for (const s of j.steps) { const c = s.scene!, a = s.g * YG, n = j.id + ' ' + s.name.en; expect(c.to, n).toBeGreaterThan(a); for (const k of [0, .5, 1]) expect(probePos(j.id, a + (c.to - a) * k), n + k).toBeTruthy(); expect(s.sec, n).toBeGreaterThan(s.text.it.length / 25); expect(s.text.en.length).toBeGreaterThan(40); if (c.at !== 'sun' && c.at !== 'probe') expect(nearLeg(j.id, c.at, (a + c.to) / 2), n).toBeTruthy(); if (c.at === 'probe') expect(c.look, n).toBeTruthy() } })
  it('paths are continuous where one stretch hands over to another', () => { for (const j of JOURNEYS) { const T = TRACKS.get(j.id)!, M = moments(T.sun, T.t0, T.t1, 3000); let v = 0; for (let i = 1; i < M.length; i++) { const h = M[i] - M[i - 1], a = probePos(j.id, M[i - 1])!, b = probePos(j.id, M[i])!; if (h > .01) v = Math.max(v, len(sub(b, a)) / h / 86400) } expect(v, j.id).toBeLessThan(200) } })
  it('speeds are those of the mission reports', () => { expect(probeSpeed('voyager1', d('2020-01-01T00:00Z'))).toBeCloseTo(17, 0); expect(probeSpeed('parker', d('2024-12-24T11:53Z'))).toBeGreaterThan(188) })
})
