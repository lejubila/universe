// The large asteroids that will pass close to the Earth in the years ahead: src/data/near.json, from the close-approach tables of NASA's Jet Propulsion Laboratory. node scripts/near.mjs (needs the network); once a year is enough, or when a passage is much refined
import { writeFileSync } from 'fs'
import { clean } from '../server/near.mjs'
const Y = new Date().getUTCFullYear(), r = await fetch(`https://ssd-api.jpl.nasa.gov/cad.api?date-min=${Y}-01-01&date-max=${Y + 10}-01-01&dist-max=0.05&h-max=22&sort=date&diameter=true&fullname=true`, { headers: { 'User-Agent': 'data-prep/1.0' } }), text = await r.text(), F = JSON.parse(text).fields, far = JSON.parse(text).data, unsure = new Set(far.filter(x => x[F.indexOf('dist_max')] / x[F.indexOf('dist')] > 1.5).map(x => x[F.indexOf('des')] + x[F.indexOf('cd')]))
/** Those well known, and either close (8 times the Moon) or very large. */
const L = clean(text, 400).filter((x, i) => !unsure.has(far[i][0] + far[i][F.indexOf('cd')]) && (x.km < 3.1e6 || x.h < 18.5)); writeFileSync('src/data/near.json', JSON.stringify(L)); console.log(L.length, 'passages', JSON.stringify(L).length, 'bytes')
