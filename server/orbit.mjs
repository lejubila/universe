// The orbits of the Chinese space station Tiangong and of the Hubble telescope. CelesTrak answers each address once every two hours, so the second device of a home would be refused: this service asks for everybody, only when somebody needs it, and keeps the answer.
import { readFileSync, writeFileSync } from 'node:fs'
const MIN = 6e4, FRESH = 180 * MIN, REST = 30 * MIN /* after a refusal */, TIANGONG = 48274, NUM = ['MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR']
/** Only the numbers the app needs, and only if they are numbers of that satellite. */
export function clean(text, cat = TIANGONG) { let m; try { m = JSON.parse(text)[0] } catch { return null } return m?.NORAD_CAT_ID === cat && /^\d{4}-\d\d-\d\dT[\d:.]+$/.test(m.EPOCH) && NUM.every(k => Number.isFinite(m[k])) ? { EPOCH: m.EPOCH, ...Object.fromEntries(NUM.map(k => [k, m[k]])) } : null }
export class Orbit {
  kept = null; tried = 0; going = null
  constructor(file, { send = fetch, cat = TIANGONG } = {}) { this.file = file; this.cat = cat; this.send = send; try { const s = JSON.parse(readFileSync(file, 'utf8')); if (Number.isFinite(s.t) && s.el) this.kept = s } catch { /* first start */ } }
  /** The latest there is; null when CelesTrak has never answered. */
  async get(now = Date.now()) { if (!this.going && !(this.kept && now - this.kept.t < FRESH) && now - this.tried >= REST) this.going = this.ask(now).finally(() => { this.going = null }); if (this.going) await this.going; return this.kept?.el ?? null }
  async ask(now) {
    this.tried = now; try { const r = await this.send(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${this.cat}&FORMAT=json`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'universe-app' } }), el = r.ok ? clean(await r.text(), this.cat) : null; if (!el) throw new Error(r.ok ? 'unexpected data' : 'answer ' + r.status); this.kept = { t: now, el }; try { writeFileSync(this.file, JSON.stringify(this.kept)) } catch (x) { console.error('orbit:', x.message) } }
    catch (x) { console.log('orbit: not renewed,', x.message) } }
}
