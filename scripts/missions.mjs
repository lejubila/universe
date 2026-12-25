// Real paths of space probes, from the JPL Horizons service, and Apollo 11, rebuilt by apollo.mjs: public/missions/<id>.bin. node scripts/missions.mjs [ids…] (needs the network; answers are kept in raw/missions)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { gzipSync } from 'zlib'
import { apollo11 } from './apollo.mjs'
const RAW = 'raw/missions/', only = process.argv.slice(2); mkdirSync(RAW, { recursive: true }); mkdirSync('public/missions', { recursive: true })
const CENTRE = { sun: '500@10', venus: '500@299', earth: '500@399', moon: '500@301', mars: '500@499', jupiter: '500@599', saturn: '500@699', uranus: '500@799', neptune: '500@899', pluto: '500@999', vesta: '500@2000004', ceres: '500@2000001', '67p': '500@1000012', arrokoth: '500@2486958', bennu: '500@2101955' }
/** Each leg: centre, from, to, step. The first is always round the Sun and spans the whole mission; the others follow the probe close to a body, where kilometres matter. '' = first or last instant available. */
const M = {
  voyager1: [-31, ['sun', '', '2035-01-01', '6h'], ['earth', '', '1977-09-12', '3m'], ['jupiter', '1979-01-20', '1979-04-20', '10m'], ['saturn', '1980-10-15', '1980-12-15', '10m']],
  voyager2: [-32, ['sun', '', '2035-01-01', '6h'], ['earth', '', '1977-08-26', '3m'], ['jupiter', '1979-05-20', '1979-08-25', '10m'], ['saturn', '1981-08-01', '1981-09-25', '10m'], ['uranus', '1986-01-05', '1986-02-15', '10m'], ['neptune', '1989-08-05', '1989-09-15', '10m']],
  pioneer10: [-23, ['sun', '', '2035-01-01', '6h'], ['earth', '', '1972-03-08', '3m'], ['jupiter', '1973-11-05', '1974-01-05', '10m']],
  cassini: [-82, ['sun', '', '', '6h'], ['earth', '', '1997-10-20', '3m'], ['venus', '1998-04-22', '1998-05-01', '4m'], ['earth', '1999-08-13', '1999-08-23', '4m'], ['jupiter', '2000-12-01', '2001-02-01', '20m'], ['saturn', '2004-05-10', '', '15m']],
  newhorizons: [-98, ['sun', '', '2035-01-01', '6h'], ['earth', '', '2006-01-23', '3m'], ['jupiter', '2007-02-05', '2007-03-25', '10m'], ['pluto', '2015-07-05', '2015-07-24', '3m'], ['arrokoth', '2018-12-27', '2019-01-06', '2m']],
  rosetta: [-226, ['sun', '', '', '6h'], ['earth', '', '2004-03-07', '4m'], ['earth', '2005-02-28', '2005-03-10', '4m'], ['mars', '2007-02-20', '2007-03-02', '4m'], ['67p', '2014-07-25', '', '1h']],
  dawn: [-203, ['sun', '', '2018-11-01', '6h'], ['earth', '', '2007-10-02', '4m'], ['mars', '2009-02-13', '2009-02-23', '4m'], ['vesta', '2011-07-01', '2011-11-01', '20m'], ['ceres', '2015-02-15', '2015-07-01', '30m']],
  juno: [-61, ['sun', '', '2024-01-01', '6h'], ['earth', '', '2011-08-10', '4m'], ['earth', '2013-10-04', '2013-10-14', '4m'], ['jupiter', '2016-06-10', '2024-01-01', '15m']],
  parker: [-96, ['sun', '', '2027-01-01', '1h'], ['earth', '', '2018-08-17', '4m']],
  galileo: [-77, ['sun', '', '2003-09-21T18:57Z', '6h'], ['earth', '', '1989-10-25', '4m'], ['venus', '1990-02-06', '1990-02-14', '4m'], ['earth', '1990-12-04', '1990-12-13', '4m'], ['earth', '1992-12-04', '1992-12-13', '4m'], ['jupiter', '1995-11-20', '2003-09-21T18:57Z', '15m']],
  osirisrex: [-64, ['sun', '', '2027-01-01', '6h'], ['earth', '', '2016-09-14', '4m'], ['earth', '2017-09-18', '2017-09-27', '4m'], ['bennu', '2018-11-20', '2021-06-01', '20m'], ['bennu', '2020-10-20T18:00Z', '2020-10-21T04:00Z', '1m'], ['earth', '2023-09-20', '2023-09-28', '4m']],
  hayabusa2: [-37, ['sun', '', '2027-01-01', '6h'], ['earth', '', '2014-12-09', '4m'], ['earth', '2015-11-29', '2015-12-08', '4m'], ['ryugu'], ['earth', '2020-12-01', '2020-12-10', '4m']],
  webb: [-170, ['sun', '', '2027-01-01', '6h'], ['earth', '', '2027-01-01', '1h']],
  apollo11: [0],
  artemis2: [-1024, ['sun', '', '', '1h'], ['earth', '', '', '1m'], ['moon', '2026-04-05', '2026-04-09', '1m']],
}
const sleep = ms => new Promise(f => setTimeout(f, ms)), UTC = d => d / 864e5 - 10957.5
async function ask(p) { const u = new URL('https://ssd.jpl.nasa.gov/api/horizons.api'); for (const [k, v] of Object.entries({ format: 'text', OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", VEC_TABLE: "'2'", CSV_FORMAT: "'YES'", REF_PLANE: "'FRAME'", OUT_UNITS: "'KM-S'", ...p })) u.searchParams.set(k, v)
  for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: { 'User-Agent': 'trajectory-prep/1.0' } }).catch(() => null); if (r?.ok) return r.text(); await sleep(4000 * (i + 1)) } throw new Error('Horizons does not answer') }
const stamp = d => new Date(d).toISOString().slice(0, 19).replace('T', ' ')
/** First and last instant covered, moved inside by a minute. */
async function span(id) { const f = RAW + `span${id}.json`; if (existsSync(f)) return JSON.parse(readFileSync(f)); const o = []; for (const [a, b, s] of [['1950-01-01', '1950-01-02', 60], ['2190-01-01', '2190-01-02', -60]]) { const t = await ask({ COMMAND: `'${id}'`, CENTER: "'500@399'", START_TIME: `'${a}'`, STOP_TIME: `'${b}'`, STEP_SIZE: "'1d'" }), m = t.match(/(?:prior to|after) A\.D\. (\d+)-(\w+)-(\d+) (\S+)/); o.push(Date.parse(`${m[3]} ${m[2]} ${m[1]} ${m[4].slice(0, 8)} UTC`) + s * 1000) } writeFileSync(f, JSON.stringify(o)); return o }
/** Seconds between the clock of Horizons (TDB) and universal time: 32.184 plus the leap seconds then in force. */
const LEAP = [[1972, 10], [1973, 12], [1974, 13], [1975, 14], [1976, 15], [1977, 16], [1978, 17], [1979, 18], [1980, 19], [1981.5, 20], [1982.5, 21], [1983.5, 22], [1985.5, 23], [1988, 24], [1990, 25], [1991, 26], [1992.5, 27], [1993.5, 28], [1994.5, 29], [1996, 30], [1997.5, 31], [1999, 32], [2006, 33], [2009, 34], [2012.5, 35], [2015.5, 36], [2017, 37]], tdb = day => { const y = 2000 + day / 365.25; let l = 10; for (const [a, b] of LEAP) if (y >= a) l = b; return (32.184 + l) / 86400 }
const EPS = 23.4392911 * Math.PI / 180, CE = Math.cos(EPS), SE = Math.sin(EPS), world = (x, y, z) => [x, -SE * y + CE * z, -(CE * y + SE * z)]
/** Hayabusa2 round Ryugu comes from JAXA's files, see hayabusa2.py. They stop for a day or two at each descent: the two touchdowns are added, at the places given by JAXA, and joined to the rest. */
async function jaxa() {
  const S = readFileSync('raw/hyb2/path.txt', 'utf8').trim().split('\n').map(l => { const q = l.split(','), d = +q[0] - 2451545; return { t: d - tdb(d), p: world(+q[2], +q[3], +q[4]), v: world(+q[5], +q[6], +q[7]) } }), R = Math.PI / 180, ra = 96.43112 * R, de = -66.38741 * R, n = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], q = [-Math.sin(ra), Math.cos(ra), 0], e = [n[1] * q[2] - n[2] * q[1], n[2] * q[0] - n[0] * q[2], n[0] * q[1] - n[1] * q[0]]
  const V = readFileSync('raw/small/ryugu.obj', 'utf8').split('\n').filter(l => l.startsWith('v ')).map(l => l.trim().split(/\s+/).slice(1).map(Number)), ground = (a, o) => { const u = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]; let b = -1, r = 0; for (const v of V) { const m = Math.hypot(...v), k = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / m; if (k > b) { b = k; r = m } } return r }
  for (const [when, lat, lon] of [['2019-02-21T22:29:10Z', 4.3, 206.47], ['2019-07-11T01:06:20Z', 10.06, 300.6]]) for (const m of [-40, 0, 40]) { const t = Date.parse(when) / 864e5 - 10957.5 + m / 1440, w = (274.16225 + 1131.98280286 * t) % 360 * R, a = lat * R, r = m ? 1.1 : ground(a, lon * R) + .001, o = w + lon * R, p = [0, 1, 2].map(i => r * (Math.cos(a) * (q[i] * Math.cos(o) + e[i] * Math.sin(o)) + n[i] * Math.sin(a))), at = m && S.filter(s => Math.abs(s.t - t) < .001).length; if (!at) S.push({ t, p: world(...p), v: [0, 0, 0] }) }
  return S.sort((a, b) => a.t - b.t) }
async function leg(id, [c, from, to, step], [t0, t1]) {
  if (c === 'ryugu') return jaxa()
  const n = +step.slice(0, -1) * { m: 60, h: 3600 }[step.slice(-1)] * 1000, a = from ? Math.max(t0, Date.parse(from)) : t0, b = to ? Math.min(t1, Date.parse(to)) : t1, S = []
  for (let s = a; s < b; s += n * 60000) { const e = Math.min(b, s + n * 60000), k = Math.max(1, Math.round((e - s) / n)), f = `${RAW}${id}_${c}_${Math.round(s / 6e4)}_${Math.round(e / 6e4)}_${step}.txt`; if (!existsSync(f)) { const t = await ask({ COMMAND: `'${id}'`, CENTER: `'${CENTRE[c]}'`, START_TIME: `'${stamp(s)}'`, STOP_TIME: `'${stamp(e)}'`, STEP_SIZE: `'${k}'` }), m = t.match(/\$\$SOE\n([\s\S]*?)\$\$EOE/); if (!m) throw new Error(t.slice(-700)); writeFileSync(f, m[1]); await sleep(500) }
    for (const l of readFileSync(f, 'utf8').trim().split('\n')) { const q = l.split(','), d = +q[0] - 2451545, t = d - tdb(d); if (S.length && t <= S.at(-1).t + 1e-7) continue; S.push({ t, p: world(+q[2], +q[3], +q[4]), v: world(+q[5], +q[6], +q[7]) }) } }
  return S }
/** Position between two samples from places and speeds at the ends. */
const between = (a, b, t) => { const T = (b.t - a.t) * 86400, u = (t - a.t) / (b.t - a.t), u2 = u * u, u3 = u2 * u; return [0, 1, 2].map(i => (2 * u3 - 3 * u2 + 1) * a.p[i] + (u3 - 2 * u2 + u) * T * a.v[i] + (3 * u2 - 2 * u3) * b.p[i] + (u3 - u2) * T * b.v[i]) }
/** Keeps only the samples needed to redraw the path within a thousandth of its distance from the centre (a ten-thousandth round the Sun). */
function thin(S, tol) { const K = [0]; while (K.at(-1) < S.length - 1) { const i = K.at(-1), ok = j => { const m = Math.min(24, j - i - 1); for (let q = 1; q <= m; q++) { const s = S[i + Math.round(q * (j - i) / (m + 1))], p = between(S[i], S[j], s.t); if (Math.hypot(...p.map((x, k) => x - s.p[k])) > tol * Math.hypot(...s.p)) return false } return true }
  let lo = 1, hi = 2; while (i + hi < S.length && ok(i + hi)) { lo = hi; hi *= 2 } hi = Math.min(hi, S.length - i); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (i + m < S.length && ok(i + m)) lo = m; else hi = m } K.push(i + lo) } return K.map(k => S[k]) }
let sum = 0; for (const [name, [id, ...legs]] of Object.entries(M)) { if (only.length && !only.includes(name)) continue; const sp = id && await span(id), segs = [], parts = []
  for (const l of id ? legs : apollo11()) { const S = id ? await leg(id, l, sp) : l[1], K = thin(S, l[0] === 'sun' ? 1e-4 : 1e-3); let near = S[0]; for (const s of S) if (Math.hypot(...s.p) < Math.hypot(...near.p)) near = s; console.log(name, l[0], stamp((K[0].t + 10957.5) * 864e5), '->', stamp((K.at(-1).t + 10957.5) * 864e5), S.length, '->', K.length, '| nearest', Math.round(Math.hypot(...near.p)), 'km', stamp((near.t + 10957.5) * 864e5), 'speed', Math.hypot(...near.v).toFixed(2))
    segs.push([l[0], K.length]); parts.push(Buffer.from(Float64Array.from(K, k => k.t).buffer), Buffer.from(Float32Array.from(K.flatMap(k => [...k.p, ...k.v])).buffer)) }
  const h = Buffer.from(JSON.stringify(segs).padEnd(Math.ceil((JSON.stringify(segs).length + 4) / 8) * 8 - 4)), n = Buffer.alloc(4); n.writeUInt32LE(h.length); const z = gzipSync(Buffer.concat([n, h, ...parts]), { level: 9 }); writeFileSync(`public/missions/${name}.bin`, z); sum += z.length; console.log(name, Math.round(z.length / 1024), 'KB') }
console.log('total', Math.round(sum / 1024), 'KB'); void UTC
