import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Engine } from '../engine/engine'
import { tell } from '../data/events'
import { Pass, passes } from '../sim/station'
import { LAST, Orbit } from '../station'
import { Lang, t } from '../i18n'
import { hourOf, inWords } from './Almanac'
import { Bell } from './Bell'
import { Save } from './Save'
const T0 = 946728000000, DAYS = 10
/** The next passes of the Space Station that can be seen from the chosen place; a tap opens the sky of that moment. */
export function Station({ e, lang, close }: { e: Engine; lang: Lang; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), N = e.sky.night, [s, setS] = useState<{ o: Orbit | null; l: Pass[] } | null>(null), hour = hourOf(lang), now = (Date.now() - T0) / 864e5
  useEffect(() => { ref.current?.showModal(); let on = true; void N.loadOrbit().then(x => { if (!on) return; const o = x && Math.abs(now - x.day) < LAST ? x : null; try { setS({ o, l: o ? passes(N.lat, N.lon, o.el, now - 6 / 1440, DAYS).filter(p => p.to > now) : [] }) } catch (x) { console.error(x); setS({ o: null, l: [] }) } }); return () => { on = false } }, [])
  const f = (o: Intl.DateTimeFormatOptions, d: number) => new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', o).format(new Date(T0 + d * 864e5)), age = s?.o ? now - s.o.day : 0; let day = ''
  return createPortal(<dialog ref={ref} className="panel credits news tours almanac station" onClose={close}><header><h2>{t(lang, 'station')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{inWords(t(lang, 'passNote', N.place))}</p><Bell e={e} lang={lang} kinds={['pass']} />
    {!s ? <p role="status">{t(lang, 'passWait')}</p> : !s.o ? <p role="status">{t(lang, 'passLost')}</p> : !s.l.length ? <p role="status">{inWords(t(lang, 'passNone', N.place))}</p> : s.l.map(v => { const d = f({ weekday: 'long', day: 'numeric', month: 'long' }, v.from), head = d !== day; day = d; const x = tell(v, lang, () => undefined, hour); return <div key={v.id} className="item">{head && <h3>{d}</h3>}<button className="tour pass" onClick={() => { e.sky.show(v); ref.current?.close() }}><b><i aria-hidden>✦</i> {hour(v.from)}</b><small>{t(lang, v.alt >= 50 ? 'passHigh' : v.alt >= 25 ? 'passMid' : 'passLow')}</small><span>{x.text}</span></button><Save e={e} v={v} lang={lang} title={x.title} text={x.text} /></div> })}
    {s?.o && <p className="note">{age > 3 ? t(lang, 'passOld', String(Math.round(age))) + ' ' : ''}{t(lang, 'passTrust')}</p>}</dialog>, document.body)
}
