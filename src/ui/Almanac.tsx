import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Engine } from '../engine/engine'
import { tell } from '../data/events'
import type { Kind, SkyEvent } from '../sim/events'
import { Lang, t } from '../i18n'
import { Save } from './Save'
type Year = { events: SkyEvent[]; moon: { q: number; day: number }[] }
const T0 = 946728000000, loc = (l: Lang) => l === 'it' ? 'it-IT' : 'en-GB', MOONS = ['🌑', '🌓', '🌕', '🌗'], ICON: Record<Kind, string> = { solar: '◐', lunar: '◑', meet: '⚬', shower: '☄', opposition: '●', elongation: '●', season: '☀', pass: '✦' }
export const hourOf = (lang: Lang) => (d: number) => new Intl.DateTimeFormat(loc(lang), { hour: '2-digit', minute: '2-digit' }).format(new Date(T0 + d * 864e5))
/** The place of the person inside a sentence: "dalla tua posizione", not "da La tua posizione". */
export const inWords = (s: string) => s.replace('da La tua posizione', 'dalla tua posizione').replace('from Your location', 'from your location')
let kept: { key: string; y: Promise<Year> } | null = null
/** The year ahead from a place, worked out once a day in the background. */
function yearFor(lat: number, lon: number): Promise<Year> {
  const from = (Date.now() - T0) / 864e5, key = `${lat}|${lon}|${Math.floor(from)}`; if (kept?.key === key) return kept.y
  const here = () => import('../sim/events').then(m => ({ events: m.skyEvents(lat, lon, from), moon: m.phases(from) })), y = new Promise<Year>((ok, no) => { try { const w = new Worker(new URL('../sim/events.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => { ok(e.data); w.terminate() }; w.onerror = () => { w.terminate(); here().then(ok, no) }; w.postMessage({ lat, lon, from }) } catch { here().then(ok, no) } }); kept = { key, y }; y.catch(() => { kept = null }); return y
}
/** What can be seen from here in the months ahead; a tap opens the sky of that moment. */
export function Almanac({ e, lang, close }: { e: Engine; lang: Lang; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), N = e.sky.night, [y, setY] = useState<Year | null>(null), [bad, setBad] = useState(false), hour = hourOf(lang), name = (id: string) => e.bodies.get(id)?.def.name[lang]
  useEffect(() => { ref.current?.showModal(); let on = true; yearFor(N.lat, N.lon).then(x => { if (on) setY(x) }, x => { console.error(x); if (on) setBad(true) }); return () => { on = false } }, [])
  const f = (o: Intl.DateTimeFormatOptions, d: number) => new Intl.DateTimeFormat(loc(lang), o).format(new Date(T0 + d * 864e5)); let month = ''
  return createPortal(<dialog ref={ref} className="panel credits news tours almanac" onClose={close}><header><h2>{t(lang, 'almanac')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{inWords(t(lang, 'almanacNote', N.place))}</p>
    {!y && <p role="status">{t(lang, bad ? 'almanacBad' : 'almanacWait')}</p>}{y && <><div className="moons" role="group" aria-label={t(lang, 'moonPhases')}>{y.moon.map(m => <div key={m.day}><span aria-hidden>{MOONS[m.q]}</span><b>{t(lang, (['moonNew', 'moonFirst', 'moonFull', 'moonLast'] as const)[m.q])}</b><small>{f({ day: 'numeric', month: 'short' }, m.day)}</small></div>)}</div>
      {y.events.map(v => { const m = f({ month: 'long', year: 'numeric' }, v.day), head = m !== month; month = m; const s = tell(v, lang, name, hour); return <div key={v.id} className="item">{head && <h3>{m}</h3>}<button className={'tour ' + v.kind} onClick={() => { e.sky.show(v); ref.current?.close() }}><b><i aria-hidden>{ICON[v.kind]}</i> {s.title}</b><small>{f({ weekday: 'short', day: 'numeric' }, v.day)}, {hour(v.day)}</small><span>{s.text}</span></button><Save e={e} v={v} lang={lang} title={s.title} text={s.text} /></div> })}</>}</dialog>, document.body) // outside the panel that opens it, whose styles would reach in here
}
