// The asteroids about to pass close to the Earth, from the tables of NASA's Jet Propulsion Laboratory. Browsers may not read them directly: this service asks once a day for everybody, only when somebody needs it, and keeps the answer.
import { readFileSync, writeFileSync } from 'node:fs'
const MIN = 6e4, FRESH = 12 * 60 * MIN, REST = 30 * MIN /* after a refusal */, AU = 149597870.7, iso = t => new Date(t).toISOString().slice(0, 10)
/** n: name; t: day from 2000, when closest; km: from the centre of the Earth; v: speed, km/s; h: absolute magnitude; d: diameter in km, when measured. In the order they come. */
export function clean(text, most = 80) {
  let j; try { j = JSON.parse(text) } catch { return null } if (!Array.isArray(j?.fields) || !(Array.isArray(j.data) || Number(j.count) === 0)) return null; const at = k => j.fields.indexOf(k); if (j.data?.length && ['jd', 'dist', 'v_rel', 'h', 'fullname'].some(k => at(k) < 0)) return null
  const num = (v, n) => v === null || v === undefined || v === '' ? NaN : +Number(v).toPrecision(n), out = []; for (const r of (j.data ?? []).slice(0, most)) { const n = String(r[at('fullname')]).replace(/\s+/g, ' ').trim().replace(/^\((.+)\)$/, '$1'), x = { n, t: +(num(r[at('jd')], 12) - 2451545).toFixed(3), km: num(r[at('dist')] * AU, 5), v: num(r[at('v_rel')], 3), h: num(r[at('h')], 4) }, d = num(r[at('diameter')], 3); if (!/^[\p{L}\d ()/'’.-]{3,60}$/u.test(n) || ![x.t, x.km, x.v, x.h].every(Number.isFinite)) continue; if (Number.isFinite(d)) x.d = d; out.push(x) } return out }
export class Near {
  kept = null; tried = 0; going = null
  constructor(file, { send = fetch } = {}) { this.file = file; this.send = send; try { const s = JSON.parse(readFileSync(file, 'utf8')); if (Number.isFinite(s.t) && Array.isArray(s.l)) this.kept = s } catch { /* first start */ } }
  /** The latest there is, with its date; null when NASA has never answered. */
  async get(now = Date.now()) { if (!this.going && !(this.kept && now - this.kept.t < FRESH) && now - this.tried >= REST) this.going = this.ask(now).finally(() => { this.going = null }); if (this.going) await this.going; return this.kept }
  async ask(now) {
    this.tried = now; try { const r = await this.send(`https://ssd-api.jpl.nasa.gov/cad.api?date-min=${iso(now - 864e5)}&date-max=${iso(now + 60 * 864e5)}&dist-max=10LD&sort=date&diameter=true&fullname=true`, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'universe-app' } }), l = r.ok ? clean(await r.text()) : null; if (!l) throw new Error(r.ok ? 'unexpected data' : 'answer ' + r.status); this.kept = { t: now, l }; try { writeFileSync(this.file, JSON.stringify(this.kept)) } catch (x) { console.error('near:', x.message) } }
    catch (x) { console.log('near: not renewed,', x.message) } }
}
