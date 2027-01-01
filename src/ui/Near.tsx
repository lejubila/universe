import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Engine } from '../engine/engine'
import { EVENTS } from '../data/deep'
import { LARGE, MOON, Visit, girth, visits } from '../near'
import { Lang, num, t } from '../i18n'
const T0 = 946728000000, size = (lang: Lang, km: number) => km < .0095 ? `${num(lang, km * 1000, 1)} m` : km < 1 ? `${num(lang, +(km * 1000).toPrecision(km < .1 ? 1 : 2))} m` : `${num(lang, km, 2)} km`
/** Asteroids about to pass close to the Earth, and the large ones of the coming years, each against the distance of the Moon. */
export function Near({ e, lang, close }: { e: Engine; lang: Lang; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [s, setS] = useState<{ t: number; l: Visit[] } | null | undefined>(), now = (Date.now() - T0) / 864e5, f = (o: Intl.DateTimeFormatOptions, d: number) => new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', o).format(new Date(T0 + d * 864e5))
  useEffect(() => { ref.current?.showModal(); let on = true; void visits().then(x => { if (on) setS(x) }); return () => { on = false } }, [])
  const row = (v: Visit, year: boolean) => { const far = v.km / MOON, [a, b] = girth(v.h), star = /Apophis/.test(v.n), top = year ? 20 : 10; return <li key={v.n + v.t} className={'visit' + (far < 1 ? ' inside' : '')}><b>{v.n.replace(/^(\d+) ([A-Z][a-z]+)( \(.+\))?$/, '$2')}</b><small>{f(year ? { day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, v.t)}</small>
    <span className="lane" aria-hidden><i style={{ left: `${Math.min(100, far / top * 100)}%` }} /><em style={{ left: `${100 / top}%` }} /></span>
    <span>{(Math.abs(far - 1) < .05 ? t(lang, 'nearSame') : t(lang, 'nearFar', num(lang, far, 2))).replace('{y}', num(lang, Math.round(v.km / 1000) * 1000, 9))} {v.d ? t(lang, 'nearSize', size(lang, v.d)) : t(lang, 'nearGuess', size(lang, a)).replace('{y}', size(lang, b))} {t(lang, 'nearFast', num(lang, v.v, 2))}</span>
    {star && <button className="btn" onClick={() => { ref.current?.close(); e.event(EVENTS.find(x => x.id === 'apophis')!) }}>{t(lang, 'nearSee')}</button>}</li> }
  const soon = s?.l.filter(v => v.t > now - .5) ?? []
  return createPortal(<dialog ref={ref} className="panel credits news tours almanac near" onClose={close}><header><h2>{t(lang, 'neo')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{t(lang, 'nearNote')}</p><p className="note key"><em aria-hidden /> {t(lang, 'nearKey')}</p>
    <h3>{t(lang, 'nearSoon')}</h3>{s === undefined ? <p role="status">{t(lang, 'nearWait')}</p> : !s ? <p role="status">{t(lang, 'nearLost')}</p> : soon.length ? <ul>{soon.map(v => row(v, false))}</ul> : <p>{t(lang, 'nearNone')}</p>}{!!s && <p className="note">{t(lang, 'nearNew')}</p>}
    <h3>{t(lang, 'nearBig')}</h3><ul>{LARGE.filter(v => v.t > now - 1).map(v => row(v, true))}</ul><p className="note">{t(lang, 'nearTrust')}</p></dialog>, document.body)
}
