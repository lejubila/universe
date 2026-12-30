import { span } from './ics'
import { tell } from './events'
import type { SkyEvent } from '../sim/events'
import type { Lang } from '../i18n'
/** Which notices to send before what happens in the sky, and when: worked out on the device, for its place and its clock. */
export type Group = 'eclipse' | 'shower' | 'planet' | 'pass'
export const GROUPS: Group[] = ['eclipse', 'shower', 'planet', 'pass']
/** at: when to ring; until: when it is too late; both in milliseconds. link: what a tap opens. */
export interface Notice { at: number; until: number; title: string; body: string; link: string; told?: boolean }
const T0 = 946728000000, H = 36e5, LONG = 390 * 24 * H, MOST = 250
export const groupOf = (v: SkyEvent): Group | null => v.kind === 'solar' || v.kind === 'lunar' ? 'eclipse' : v.kind === 'shower' ? 'shower' : v.kind === 'pass' ? 'pass' : v.kind === 'season' ? null : 'planet'
/** Down to five minutes: the server needs no more, and learns less. */
const five = (t: number) => Math.floor(t / 3e5) * 3e5, asleep = (t: number) => new Date(t).getHours() < 6
/** Six in the evening of the day before. */
const eve = (t: number) => { const d = new Date(t); d.setDate(d.getDate() - 1); d.setHours(18, 0, 0, 0); return d.getTime() }
/** An address that opens the sky of an event. */
export const linkTo = (v: SkyEvent) => `?event=${v.kind}-${Math.round(v.day * 1440)}`
/** Eclipses and shooting stars: the evening before and an hour before. Planets: an hour before. Passes of the Station, the high ones only: ten to fifteen minutes before. Never between midnight and six: what happens then is told the evening before. */
export function plan(events: SkyEvent[], want: Group[], lang: Lang, now: number, name: (id: string) => string | undefined): Notice[] {
  const it = lang === 'it', f = (o: Intl.DateTimeFormatOptions) => (t: number) => new Intl.DateTimeFormat(it ? 'it-IT' : 'en-GB', o).format(new Date(t)), clock = f({ hour: '2-digit', minute: '2-digit' }), date = f({ weekday: 'long', day: 'numeric', month: 'long' }), out: Notice[] = []; let last: Notice | null = null
  for (const v of events) {
    const g = groupOf(v); if (!g || !want.includes(g)) continue; const start = T0 + span(v)[0] * 864e5, s = tell(v, lang, name, d => clock(T0 + d * 864e5)), link = linkTo(v), timed = g === 'eclipse' || g === 'pass', add = (at: number, title: string, body: string) => { if (at <= now || at > now + LONG) return null; const n = { at, until: start, title, body, link }; out.push(n); return n }
    if (g === 'pass') { if (v.alt >= 25 && !asleep(start)) last = add(five(start - H / 6), it ? 'Tra poco passa la Stazione Spaziale' : 'The Space Station is about to pass', s.text) ?? last; continue }
    const near = five(start - H), late = asleep(near) || asleep(start); if (g !== 'planet' || late) { const d = date(start); add(eve(start), `${asleep(start) ? it ? 'Stanotte' : 'Tonight' : it ? 'Domani' : 'Tomorrow'}: ${s.title}`, `${d[0].toUpperCase()}${d.slice(1)}, ${it ? 'ore ' : ''}${clock(start)}. ${s.text}`) }
    if (!late) add(near, `${it ? 'Tra un’ora' : 'In an hour'}: ${s.title}`, timed ? s.text : `${it ? 'Alle' : 'At'} ${clock(start)}. ${s.text}`)
  }
  if (last) last.body += it ? ' È l’ultimo passaggio calcolato: apri l’app per i prossimi.' : ' This is the last pass worked out: open the app for the next ones.'
  return out.sort((a, b) => a.at - b.at).slice(0, MOST)
}
