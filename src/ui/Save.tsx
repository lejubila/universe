import type { Engine } from '../engine/engine'
import type { SkyEvent } from '../sim/events'
import { hand, toGoogle, toIcs } from '../data/ics'
import { Lang, t } from '../i18n'
/** Puts an event of the sky in the calendar of the device. full: with words, and with Google Calendar where it is the usual one. */
export function Save({ e, v, lang, title, text, full }: { e: Engine; v: SkyEvent; lang: Lang; title: string; text: string; full?: boolean }) {
  const N = e.sky.night, w = { name: N.place, lat: N.lat, lon: N.lon }, save = () => { void hand(toIcs(v, title, text, w, lang, `https://universe.4allis.it/${lang}/`), `${v.id}.ics`) }
  const icon = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 2.500v4M16 2.500v4M3.500 9.500h17M5.500 4.500h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM12 12.500v5M9.500 15h5" /></svg>
  return full ? <span className="save"><button className="btn" onClick={save}>{icon} {t(lang, 'toCalendar')}</button>{/Android/.test(navigator.userAgent) && <a className="btn" href={toGoogle(v, title, text, w)} target="_blank" rel="noreferrer">Google Calendar</a>}</span> : <button className="btn icon" aria-label={`${t(lang, 'toCalendar')}: ${title}`} title={t(lang, 'toCalendar')} onClick={save}>{icon}</button>
}
