import { JOURNEYS } from '../data/journeys'
import { cabins, pieces, vesselAbout, vesselName } from '../data/cabins'
import type { Engine, View } from '../engine/engine'
import { Lang, t } from '../i18n'
import { Answer } from './keys'
import { Mark, Sheet, Sizes } from './sheet'
/** The card of a ship of the Moon missions: its parts to look at from outside, its rooms to go into. */
export function Vessel({ e, v, lang, open, setOpen, eras, mission, enter }: { enter: (craft: string, room: string) => void; mission: (id: string) => void; e: Engine; v: View; lang: Lang; open: boolean; setOpen: (x: boolean) => void; eras: boolean }) {
  const id = v.vessel, j = JOURNEYS.find(x => x.id === id)!, P = pieces(id), part = P.find(p => p.id === e.issPart), i = part ? P.indexOf(part) : -1, name = vesselName(id)[lang], about = vesselAbout(id), go = (x: string) => { e.visit(x); if (innerWidth <= 760) setOpen(true) }
  if (!open) return <div className={'panel mini' + (eras ? ' under' : '')}><b>{part ? part.name[lang] : name}</b><button className="btn" aria-expanded={false} onClick={() => setOpen(true)}>{t(lang, 'showInfo')}</button><button className="go" onClick={() => go(P[(i + 1) % P.length].id)}>{t(lang, part ? 'issNext' : 'vesVisit')}</button></div>
  const title = part ? part.name[lang] : name, top = <header><Sizes k="card" lang={lang} hide={() => setOpen(false)} /><p>{part ? `${j.name[lang]}. ${part.when[lang]}` : `${j.name[lang]}, ${j.years}`}</p><h1 className={title.length > 15 ? 'long' : ''}>{title}</h1></header>
  if (part) return <Sheet cls={' iss' + (eras ? ' under' : '')}>{top}<div className="scroll" key={part.id} tabIndex={0}><p className="lead">{part.text[lang]}</p><p className="note">{t(lang, 'vesHot')}</p></div>{part.room && <button className="btn on" onClick={() => enter(id, part.room!)}>{t(lang, 'insGo')}</button>}<div className="acts"><button className="btn" onClick={() => e.visit('')}>{t(lang, 'issWhole')}</button><Answer back={() => go(P[(i + P.length - 1) % P.length].id)} next={() => go(P[(i + 1) % P.length].id)} /><button className="btn sign step wide" aria-label={t(lang, 'back')} title={t(lang, 'back') + ' (←)'} data-stay onClick={() => go(P[(i + P.length - 1) % P.length].id)}><Mark k="back" /></button><button className="go" data-stay onClick={() => go(P[(i + 1) % P.length].id)}>{t(lang, 'issNext')}</button></div></Sheet>
  return <Sheet cls={' iss' + (eras ? ' under' : '')}>{top}<div className="scroll" key="all" tabIndex={0}><p className="lead">{about.text[lang]}</p><p className="note">{about.when[lang]}</p>
    <section><h2>{t(lang, 'vesInside')}</h2><ul className="places">{cabins(id).map(r => <li key={r.id}><button onClick={() => enter(id, r.id)}><b>{r.name[lang]}</b><small>{r.when[lang]}</small></button></li>)}</ul></section>
    <section><h2>{t(lang, 'vesOutside')}</h2><ul className="places">{P.map(p => <li key={p.id}><button onClick={() => go(p.id)}><b>{p.name[lang]}</b><small>{p.when[lang]}</small></button></li>)}</ul></section>
    <p className="note">{t(lang, 'vesNote')}</p><p className="kids"><button className="btn" onClick={() => mission(id)}>{t(lang, 'seeMission')}: {j.name[lang]}</button></p></div><button className="go" onClick={() => go(P[0].id)}>{t(lang, 'vesVisit')}</button></Sheet>
}
/** Outline of a joined ship from the side: which way it is long, its closed parts, its rooms. One unit is a metre. */
const APOLLO = { box: '-9.6 -4.3 20.2 7.6', back: ['M-7.2 -1.95H0V1.95H-7.2Z', 'M-7.2 -.5L-9.2 -1.25V1.25L-7.2 .5Z', 'M6.1 -2.1H8.3V2.1H6.1Z', 'M7 -2.1L9.9 -3.6M7 2.1L9.9 3M9.9 -4.1V-3.1M9.9 2.5V3.1', 'M8.3 -.6L9 -.9V.9L8.3 .6Z'], cm: { d: 'M.1 -1.95L2.7 -.6V.6L.1 1.95Z', at: [2.7, 2.95, 'end'] }, lm: { d: 'M3.1 -.9L3.7 -1.5H5.4L6 -1.9V1.6L5.3 1.9H3.7L3.1 1Z', at: [3.3, 2.95, 'start'] } }
/** Apollo 8 flew without the lunar module. */
const ALONE = { ...APOLLO, box: '-9.6 -2.9 13.4 6.4', back: APOLLO.back.slice(0, 2), cm: { ...APOLLO.cm, at: [3.4, 2.95, 'end'] } }
const ORION = { box: '-9.2 -5.2 18.4 9', back: ['M-3 -1.9H0V1.9H-3Z', 'M-3 -.4L-3.9 -.8V.8L-3 .4Z', 'M-2.4 -1.9L-3.1 -5H-2.3L-1.6 -1.9M-2.4 1.9L-3.1 3.6H-2.3L-1.6 1.9'], orion: { d: 'M.1 -2.5L2.6 -.75V.75L.1 2.5Z', at: [4.6, .5, 'start'] } }
const SOYUZ = { box: '-6 -3.6 12.8 6.6', back: ['M-2.4 -1.1H0V1.1H-2.4Z', 'M-1.6 -1.1V-3.1H-.6V-1.1M-1.6 1.1V2.6H-.6V1.1'], sa: { d: 'M.1 -1.05Q1.2 -1 2 -.4V.4Q1.2 1 .1 1.05Z', at: [-.2, 2.55, 'start'] }, bo: { d: 'M2.1 -.4Q2.5 -1.1 3.2 -1.1T4.4 -.35V.35Q4 1.1 3.2 1.1T2.1 .4Z', at: [6.5, -1.75, 'end'] } }
const DRAGON = { box: '-6.4 -3.1 12.8 7', back: ['M-3.6 -1.85H0V1.85H-3.6Z', 'M-3.6 -1.85L-3.4 -2.6H-2.4L-1.9 -1.85M-3.6 1.85L-3.4 2.6H-2.4L-1.9 1.85'], cabin: { d: 'M.1 -1.95L2.8 -1V1L.1 1.95Z', at: [3.6, 3.35, 'end'] } }
/** Where a point of a room falls on the plan, and which way one looks there. */
export function spotOn(room: string, p: readonly number[], yaw: number, pitch: number): string {
  const c = Math.cos(pitch), z = Math.cos(yaw) * c, y = Math.sin(pitch), [x, h, a, b] = room === 'lm' ? [5.15 - p[1], -p[2] * .9 - .2, -y, -z] : room === 'bo' ? [2.15 + p[2], -p[1], z, -y] : [.15 + p[2], -p[1], z, -y]; return `translate(${x.toFixed(2)},${h.toFixed(2)}) rotate(${Math.round(Math.atan2(b, a) * 180 / Math.PI - 90)}) scale(.3)`
}
/** The plan of the ship one is in. */
export function VesselPlan({ id, room, lang, go, dot }: { id: string; room: string; lang: Lang; go: (room: string) => void; dot: React.RefObject<SVGGElement | null> }) {
  const R0 = cabins(id), S = id === 'artemis2' ? ORION : id === 'soyuz' ? SOYUZ : id === 'dragon' ? DRAGON : R0.length < 2 ? ALONE : APOLLO, R = cabins(id), of = (r: string) => (S as unknown as Record<string, { d: string; at: [number, number, 'start' | 'end'] }>)[r]
  return <svg className="deck ship" viewBox={S.box} role="group" aria-label={t(lang, 'vesPlan')}>{S.back.map(d => <path key={d} className="shut" d={d} />)}{R.map(r => { const n = r.name[lang].split(',')[0]; return <g key={r.id} role="button" tabIndex={0} aria-label={t(lang, 'insTo', n)} aria-current={r.id === room || undefined} className={r.id === room ? 'on' : ''} onClick={() => go(r.id)} onKeyDown={y => { if (y.key === 'Enter' || y.key === ' ') { y.preventDefault(); go(r.id) } }}><path d={of(r.id).d} /></g> })}<g ref={dot} className="me"><path d="M0 0L-1.3 2.6A3 3 0 0 0 1.3 2.6Z" /><circle r={.55} /></g>{R.map(r => { const [x, y, a] = of(r.id).at; return <text key={r.id} x={x} y={y} textAnchor={a} aria-hidden>{r.name[lang].split(',')[0]}</text> })}</svg>
}
