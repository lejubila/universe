import { useEffect, useMemo, useState } from 'react'
import type { Engine, View } from '../engine/engine'
import { HUES } from '../engine/belts'
import { BELTS, GROUP_NAMES, HONEST, ONE } from '../data/belts'
import { GROUPS, histogram, resonance } from '../sim/belts'
import { Lang, fmtDist, fmtDur, num, t } from '../i18n'
const AU = 149597870.7
/** How many objects at each mean distance: the gaps and crowds made by the nearest giant planet. */
function Gaps({ e, id, lang }: { e: Engine; id: 'main' | 'kuiper'; lang: Lang }) {
  const c = BELTS.find(b => b.id === id)!.chart, r = e.belts.rocks!, h = useMemo(() => histogram(r, c.groups, c.from, c.to, c.bins), [r, id]), top = Math.max(...h), [at, setAt] = useState(-1), W = 300, B = 116, T = 18, x = (a: number) => (a - c.from) / (c.to - c.from) * W, w = W / c.bins, au = lang === 'it' ? 'UA' : 'AU', step = (c.to - c.from) / c.bins, ticks = id === 'main' ? [2, 2.5, 3, 3.5] : [35, 40, 45, 50]
  const over = (p: React.PointerEvent<SVGSVGElement>) => { const b = p.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(c.bins - 1, Math.floor((p.clientX - b.left) / b.width * c.bins)))) }
  return <section><h2>{t(lang, 'beltGaps')}</h2><svg className="gaps" viewBox={`0 0 ${W} ${B + 18}`} role="img" aria-label={`${t(lang, 'beltChart')} ${c.note[lang]}`} onPointerMove={over} onPointerDown={over} onPointerLeave={() => setAt(-1)}>
    <rect width={W} height={B + 18} fill="transparent" />{h.map((n, i) => n > 0 && <rect key={i} className={i === at ? 'on' : ''} x={i * w + .5} width={w - 1} y={B - n / top * (B - T)} height={n / top * (B - T)} rx={1} />)}
    {c.marks.map(([p, q]) => { const a = x(resonance(c.a, p, q)); return <g key={p + ':' + q}><line x1={a} x2={a} y1={T - 4} y2={B} /><text x={a} y={T - 7} textAnchor="middle">{p}:{q}</text></g> })}
    <line className="axis" x1={0} x2={W} y1={B} y2={B} />{ticks.map(a => <text key={a} x={x(a)} y={B + 13} textAnchor={a === c.from ? 'start' : 'middle'}>{num(lang, a)}</text>)}</svg>
    <p className="note" aria-live="off">{at < 0 ? t(lang, 'beltChart') : `${num(lang, c.from + at * step, 4)}–${num(lang, c.from + (at + 1) * step, 4)} ${au}: ${num(lang, h[at], 5)}`}</p><p>{c.note[lang]}</p></section>
}
/** Card of a belt, and of the object chosen in it. */
export function BeltCard({ e, v, lang, open, setOpen, eras }: { e: Engine; v: View; lang: Lang; open: boolean; setOpen: (x: boolean) => void; eras: boolean }) {
  const b = BELTS.find(x => x.id === v.belt!.id)!, k = v.belt!.rock, loose = !!k && /^\d{4} [A-Z]{2}\d*$/.test(k.name) /* a name made of year and letters, still without a number */, title = k ? (loose ? k.name : k.name.replace(/^\d+ (?=\D)/, '')) || '…' : b.name[lang], sub = k ? ONE[k.group][lang] : b.kind[lang], r = e.belts.rocks, turning = v.rate === b.pace * 86400
  const [bad, setBad] = useState(false); useEffect(() => { e.belts.load().then(() => { setBad(false); e.emit() }, () => setBad(true)) }, [e, b.id])
  const count = useMemo(() => { const c = new Array(7).fill(0); if (r) for (const g of r.g) c[g]++; return c as number[] }, [r]), kids = b.bodies.map(id => e.bodies.get(id)!.def), run = <button className="btn" aria-pressed={turning} onClick={() => e.set({ rate: turning ? 1 : b.pace * 86400 })}>{t(lang, turning ? 'beltStop' : 'beltTurn')}</button>, whole = <button className="btn" onClick={() => e.showBelt(b.id)}>{t(lang, 'beltWhole')}</button>
  if (!open) return <div className={'panel mini' + (eras ? ' under' : '')}><b>{title}</b>{k && <small className="era">{sub}</small>}<button className="btn" aria-expanded={false} onClick={() => setOpen(true)}>{t(lang, 'showInfo')}</button>{k ? whole : run}</div>
  const no = k && !loose && /^(\d+) \D/.exec(k.name)?.[1], rows: [string, string][] = k ? [[t(lang, 'diameter'), `${k.known ? num(lang, k.km) : `${num(lang, k.km, 2)}–${num(lang, k.to, 2)}`} km (${t(lang, k.known ? 'beltSeen' : 'beltGuess')})`], [t(lang, 'orbit'), fmtDist(lang, k.a * AU)], [t(lang, 'beltNow'), fmtDist(lang, k.r * AU)], [t(lang, 'fromEarth'), fmtDist(lang, k.earth * AU)], [t(lang, 'year'), fmtDur(lang, k.days * 86400)], [t(lang, 'beltSpan'), `${num(lang, k.a * (1 - k.e))}–${num(lang, k.a * (1 + k.e))} ${lang === 'it' ? 'UA' : 'AU'}`], [t(lang, 'beltTilt'), `${num(lang, k.i)}°`], ...(no ? [[t(lang, 'beltNo'), no] as [string, string]] : [])] : b.facts.map(([a, c]) => [a[lang], c[lang]])
  return <article className={'panel card' + (eras ? ' under' : '')}><header><button className="btn hide" aria-expanded onClick={() => setOpen(false)}>{t(lang, 'hideInfo')}</button><h1 className={title.length > 18 ? 'long' : ''}>{title}</h1><p>{sub}</p></header>
    <div className="scroll" key={b.id + (k?.k ?? '')} tabIndex={0}>{!k && <p className="lead">{b.lead[lang]}</p>}{bad && <p role="alert">{t(lang, 'beltBad')}</p>}
      <section><dl>{rows.map(([a, c]) => <div key={a}><dt>{a}</dt><dd>{c}</dd></div>)}</dl></section>
      {k ? <p className="note">{t(lang, 'beltDot')}</p> : <>{r && <section><h2>{t(lang, 'beltHere')}</h2><ul className="legend">{GROUPS[b.id].map(g => <li key={g}><i style={{ background: HUES[g] }} />{GROUP_NAMES[g][lang]}<b>{num(lang, count[g], 5)}</b></li>)}</ul><p className="note">{t(lang, 'beltTap')}</p></section>}
        {b.texts.map(([h, s]) => <section key={h.en}><h2>{h[lang]}</h2><p>{s[lang]}</p></section>)}{r && <Gaps e={e} id={b.id} lang={lang} />}
        <section><h2>{t(lang, 'goTo')}</h2><div className="kids">{kids.map(d => <button key={d.id} className="btn" onClick={() => e.flyTo(d.id)}>{d.name[lang]}</button>)}<button className="btn" onClick={() => e.showBelt(b.id === 'main' ? 'kuiper' : 'main')}>{BELTS.find(x => x.id !== b.id)!.name[lang]}</button></div></section></>}
      <p className="note">{HONEST[lang]}</p></div>
    <div className="acts">{k && whole}{run}</div></article>
}
