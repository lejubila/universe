import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Engine } from '../engine/engine'
import { tell } from '../data/events'
import { SEEN, Eye, Pass, passes, reach } from '../sim/station'
import { LAST, Orbit } from '../station'
import { Lang, t } from '../i18n'
import { hourOf, inWords } from './Almanac'
import { Bell } from './Bell'
import { Save } from './Save'
const T0 = 946728000000, DAYS = 10, NAME = { iss: 'station', css: 'tiangong', hst: 'hubbleSky' } as const
interface Found { o: Orbit | null; l: Pass[] }
/** The next passes of the space stations that can be seen from the chosen place, together or one station alone; a tap opens the sky of that moment. */
export function Station({ e, lang, close }: { e: Engine; lang: Lang; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), N = e.sky.night, [s, setS] = useState<Partial<Record<Eye, Found>>>({}), [only, setOnly] = useState<Eye | null>(null), hour = hourOf(lang), now = (Date.now() - T0) / 864e5, on = only ? [only] : SEEN
  useEffect(() => { ref.current?.showModal(); let live = true; for (const c of SEEN) void N.loadOrbit(c).then(x => { if (!live) return; let f: Found = { o: null, l: [] }; try { const o = x && Math.abs(now - x.day) < LAST ? x : null; f = { o, l: o ? passes(N.lat, N.lon, o.el, now - 6 / 1440, DAYS, c).filter(p => p.to > now) : [] } } catch (x) { console.error(x) } setS(s => ({ ...s, [c]: f })) }); return () => { live = false } }, [])
  const f = (o: Intl.DateTimeFormatOptions, d: number) => new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', o).format(new Date(T0 + d * 864e5)), l = on.flatMap(c => s[c]?.l ?? []).sort((a, b) => a.from - b.from), age = Math.max(0, ...on.map(c => s[c]?.o ? now - s[c]!.o!.day : 0)); let day = ''
  return createPortal(<dialog ref={ref} className="panel credits news tours almanac station" onClose={close}><header><h2>{t(lang, 'stations')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{inWords(t(lang, 'passNote', N.place))}</p><Bell e={e} lang={lang} kinds={['pass', 'tiangong', 'hubble']} />
    <div className="seg which" role="group" aria-label={t(lang, 'stations')}>{([null, ...SEEN] as const).map(c => <button key={c ?? 'all'} data-craft={c ?? 'all'} aria-pressed={only === c} onClick={() => setOnly(c)}>{c === 'hst' ? 'Hubble' : t(lang, c ? NAME[c] : 'passBoth')}</button>)}</div>
    {on.map(c => { const x = s[c], name = t(lang, NAME[c]); return x?.l.length ? null : <p key={c} role="status"><b>{name}</b>. {!x ? t(lang, 'passWait') : Math.abs(N.lat) > reach(c) ? inWords(t(lang, 'passFar', N.place)) : !x.o ? t(lang, 'passLost') : inWords(t(lang, 'passNone', N.place))}</p> })}
    {l.map(v => { const d = f({ weekday: 'long', day: 'numeric', month: 'long' }, v.from), head = d !== day; day = d; const x = tell(v, lang, () => undefined, hour); return <div key={v.id} className="item">{head && <h3>{d}</h3>}<button className={'tour pass ' + v.craft} onClick={() => { e.sky.show(v); ref.current?.close() }}><b><i aria-hidden>✦</i> {hour(v.from)} <span className="who">{t(lang, NAME[v.craft])}</span></b><small>{t(lang, v.alt >= 50 ? 'passHigh' : v.alt >= 25 ? 'passMid' : 'passLow')}</small><span>{x.text}</span></button><Save e={e} v={v} lang={lang} title={x.title} text={x.text} /></div> })}
    {on.some(c => s[c]?.o) && <p className="note">{age > 3 ? t(lang, 'passOld', String(Math.round(age))) + ' ' : ''}{t(lang, 'passTrust')}</p>}</dialog>, document.body)
}
