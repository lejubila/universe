import { useEffect, useState } from 'react'
import { HABS } from '../data/habs'
import { sagasOf } from '../data/sagas'
import type { Engine, View } from '../engine/engine'
import { roomOf } from '../data/inside'
import { roomsOf } from '../data/halls'
import { Answer } from './keys'
import { Mark, Sheet, Sizes } from './sheet'
import { Lang, fmtSpeed, num, t } from '../i18n'
/** Height, speed, the point below and the light, as they are now. */
export function IssNow({ e, lang }: { e: Engine; lang: Lang }) { const n = e.stationNow(), deg = (x: number, a: string, b: string) => `${num(lang, Math.abs(x), 3)}° ${x >= 0 ? a : b}`; return n && <dl className="tele">{([['issHigh', `${num(lang, Math.round(n.km), 4)} km`], ['probeSpeed', fmtSpeed(lang, n.v)], ['issOver', `${deg(n.lat, 'N', 'S')}, ${deg(n.lon, 'E', lang === 'it' ? 'O' : 'W')}`], ['issLight', t(lang, n.lit > .5 ? 'issSun' : 'issDark')]] as const).map(([k, x]) => <div key={k}><dt>{t(lang, k)}</dt><dd>{x}</dd></div>)}</dl> }
/** The card of a space station: where it is at this moment, its parts to visit, life on board, figures. */
export function IssCard({ e, v, lang, open, setOpen, eras, passes, mission, enter }: { enter: (room?: string) => void; mission: (id: string) => void; e: Engine; v: View; lang: Lang; open: boolean; setOpen: (x: boolean) => void; eras: boolean; passes: () => void }) {
  const [, tick] = useState(0); useEffect(() => { const h = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(h) }, [])
  const c = v.focus === 'css' ? 'css' : 'iss', { info: STATION, parts: PARTS, more } = HABS[c], n = e.stationNow(), part = PARTS.find(p => p.id === e.issPart), i = part ? PARTS.indexOf(part) : -1, go = (id: string) => { e.visit(id); if (innerWidth <= 760) setOpen(true) }
  if (!open) return <div className={'panel mini' + (eras ? ' under' : '')}><b>{part ? part.name[lang] : STATION.name[lang]}</b><button className="btn" aria-expanded={false} onClick={() => setOpen(true)}>{t(lang, 'showInfo')}</button><button className="go" onClick={() => go(PARTS[(i + 1) % PARTS.length].id)}>{t(lang, part ? 'issNext' : 'issVisit')}</button></div>
  const top = <header><Sizes k="card" lang={lang} hide={() => setOpen(false)} /><p>{part ? `${STATION.name[lang]}, ${part.when[lang]}` : STATION.kind[lang]}</p><h1 className={part && part.name[lang].length > 18 ? 'long' : ''}>{part ? part.name[lang] : STATION.name[lang]}</h1></header>
  if (part) return <Sheet cls={' iss' + (eras ? ' under' : '')}>{top}<div className="scroll" key={part.id} tabIndex={0}><p className="lead">{part.text[lang]}</p><p className="note">{t(lang, 'issThen', new Date(part.on * 864e5 + 946728000000).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }))}</p></div>{roomOf(part.id, roomsOf(c)) && <button className="btn on" onClick={() => enter(part.id)}>{t(lang, 'insEnter')}</button>}<div className="acts"><button className="btn" onClick={() => e.visit('')}>{t(lang, 'issWhole')}</button><Answer back={() => go(PARTS[(i + PARTS.length - 1) % PARTS.length].id)} next={() => go(PARTS[(i + 1) % PARTS.length].id)} /><button className="btn sign step wide" aria-label={t(lang, 'back')} title={t(lang, 'back') + ' (←)'} data-stay onClick={() => go(PARTS[(i + PARTS.length - 1) % PARTS.length].id)}><Mark k="back" /></button><button className="go" data-stay onClick={() => go(PARTS[(i + 1) % PARTS.length].id)}>{t(lang, 'issNext')}</button></div></Sheet>
  return <Sheet cls={' iss' + (eras ? ' under' : '')}>{top}<div className="scroll" key="all" tabIndex={0}><p className="lead">{STATION.about[lang]}</p>
    {n ? <><IssNow e={e} lang={lang} />{!n.known && <p className="note">{t(lang, 'issGuess')}</p>}</> : <p className="note">{t(lang, 'issNever')}</p>}
    <p className="kids"><button className="btn on" onClick={() => enter(roomsOf(c)[0].id)}>{t(lang, 'insEnter')}</button><button className="btn" onClick={passes}>{t(lang, 'issPasses')}</button><button className="btn" onClick={() => e.flyTo('earth')}>{e.bodies.get('earth')!.def.name[lang]}</button></p>
    <section><h2>{t(lang, 'issTales')}</h2><ul className="places">{sagasOf(c).map(s => <li key={s.id}><button onClick={() => mission(s.id)}><b>{s.name[lang]}</b><small>{s.years}</small></button></li>)}</ul></section>
    <section><h2>{t(lang, 'issParts')}</h2><ul className="places">{PARTS.map(p => <li key={p.id}><button onClick={() => go(p.id)}><b>{p.name[lang]}</b><small>{p.when[lang]}</small></button></li>)}</ul></section>
    {more.map(([k, x]) => <section key={k}><h2>{t(lang, k)}</h2><p>{x[lang]}</p></section>)}
    <section><h2>{t(lang, 'issSheet')}</h2><dl>{STATION.sheet.map(([a, b]) => <div key={a.en}><dt>{a[lang]}</dt><dd>{b[lang]}</dd></div>)}</dl><p className="note">{STATION.model[lang]}</p></section></div><button className="go" onClick={() => go(PARTS[0].id)}>{t(lang, 'issVisit')}</button></Sheet>
}
