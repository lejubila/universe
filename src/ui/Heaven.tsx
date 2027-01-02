import { useEffect, useMemo, useRef } from 'react'
import type { Engine, View } from '../engine/engine'
import type { SkyMode } from '../engine/sky'
import { CONS, Maker, NICK, ZODIAC } from '../data/constellations'
import { DEEP_CON, FAR } from '../data/figures'
import { DEEP } from '../data/deep'
import { SIGNS, sunStays } from '../sim/borders'
import { SPAN, eveningDay, seenFrom } from '../sim/sky'
import { Night, firstPlace } from './Night'
import { Answer } from './keys'
import { Bar, Icon, Mark, Sheet, Sizes, setSize, useFull } from './sheet'
import { Key, Lang, fmtDate, num, rough, t } from '../i18n'

const MODES: [SkyMode, Key][] = [['earth', 'skyEarth'], ['side', 'skySide'], ['time', 'skyTime'], ['sun', 'skySun'], ['night', 'skyNight']], MAKERS: Record<Maker, Key> = { P: 'byP', K: 'byK', V: 'byV', H: 'byH', L: 'byL', C: 'byC' }
/** Controls of the view of the constellations: which one, seen how, and the slider of the ages. */
export function Heaven({ e, v, lang, open, setOpen, close }: { e: Engine; v: View; lang: Lang; open: boolean; setOpen: (x: boolean) => void; close: () => void }) {
  const s = v.sky!, c = CONS.find(x => x.id === s.id)!, f = e.sky.build().get(s.id)!, box = useRef<HTMLElement>(null), size = useFull('film')
  useEffect(() => { const el = box.current!, f = () => requestAnimationFrame(() => { if (!el.isConnected) return; const small = innerWidth <= 760, top = small ? .15 : .06, p = Math.max(.3, el.getBoundingClientRect().top / innerHeight || .5); e.frame(open && !small ? -.13 : 0, (p + top) / 2 - .5, (p - top) / 2) }), o = new ResizeObserver(f); o.observe(el); addEventListener('resize', f); f(); return () => { o.disconnect(); removeEventListener('resize', f) } }, [e, open])
  const y = s.year, when = Math.abs(y) < 50 ? t(lang, 'skyToday') : t(lang, y > 0 ? 'skyIn' : 'skyAgo', num(lang, Math.abs(y), Math.abs(y) < 1e4 ? 2 : 3))
  return <section ref={box} className={'panel flight film heaven' + (open ? ' under' : '') + (size === 'bar' ? ' bar' : '')} aria-label={t(lang, 'cons')}>{size === 'bar' ? <Bar lang={lang} name={c.name[lang]} back={() => e.sky.step(-1)} next={() => e.sky.step(1)} close={close} /> : <><header><h2>{c.name[lang]}</h2><p>{lang === 'it' ? c.latin : NICK[c.id]}</p><button className="btn sheet" aria-pressed={open} onClick={() => setOpen(!open)}>{t(lang, 'conCard')}</button><button className="btn icon" title={t(lang, 'hideInfo')} aria-label={t(lang, 'hideInfo')} onClick={() => setSize('film', 'bar')}><Icon d="M6 12h12" /></button></header>
    <div className="seg" role="group" aria-label={t(lang, 'view')}>{MODES.map(([m, k]) => <button key={m} aria-pressed={s.mode === m} onClick={() => { if (m === 'night') firstPlace(e, lang).finally(() => e.sky.setMode(m)); else e.sky.setMode(m) }}>{t(lang, k)}</button>)}</div>
    {s.night ? <Night e={e} v={v} lang={lang} /> : <p className="tale" aria-live="polite">{s.mode === 'earth' ? t(lang, 'skyEarthText') : s.mode === 'side' ? t(lang, 'skySideText', rough(lang, f.near)).replace('{y}', rough(lang, f.far)) : t(lang, s.mode === 'sun' ? 'skySunText' : 'skyTimeText')}</p>}
    {s.mode === 'time' && <div className="ages"><button className="btn sign" onClick={() => e.sky.play()}><Mark k={s.playing ? 'pause' : 'resume'} />{t(lang, s.playing ? 'pause' : 'play')}</button><input type="range" min={-SPAN} max={SPAN} step={500} value={y} aria-label={t(lang, 'skyYears')} aria-valuetext={when} onChange={x => { e.sky.setYear(+x.target.value); e.emit() }} /><b>{when}</b><button className="btn" disabled={!y} onClick={() => { e.sky.setYear(0); e.emit() }}>{t(lang, 'skyToday')}</button></div>}
    {s.mode === 'sun' && <div className="ages"><button className="btn sign" onClick={() => e.sky.play()}><Mark k={s.playing ? 'pause' : 'resume'} />{t(lang, s.playing ? 'pause' : 'play')}</button><input type="range" min={0} max={365} step={1} value={s.off} aria-label={t(lang, 'skyDays')} aria-valuetext={fmtDate(lang, v.day).date} onChange={x => { e.sky.setDay(+x.target.value); e.emit() }} /><b>{fmtDate(lang, v.day).date}</b></div>}
    <div className="acts"><label className="check"><input type="checkbox" checked={s.borders} disabled={s.mode === 'side' || s.mode === 'time'} onChange={x => { e.sky.borders = x.target.checked; try { localStorage.setItem('borders', x.target.checked ? '1' : '0') } catch { /* private mode */ } e.wake(); e.emit() }} />{t(lang, 'borders')}</label><Answer back={() => e.sky.step(-1)} next={() => e.sky.step(1)} /><button className="btn sign step wide" aria-label={t(lang, 'prevCon')} title={t(lang, 'prevCon') + ' (←)'} onClick={() => e.sky.step(-1)}><Mark k="back" /><span>{t(lang, 'back')}</span></button><button className="btn sign step wide" aria-label={t(lang, 'nextCon')} title={t(lang, 'nextCon') + ' (→)'} onClick={() => e.sky.step(1)}><span>{t(lang, 'forward')}</span><Mark k="forward" /></button><button className="btn" onClick={close}>{t(lang, 'close')}</button></div></>}</section>
}
/** What there is to know about the chosen constellation. */
export function HeavenCard({ e, v, lang, setOpen, go }: { e: Engine; v: View; lang: Lang; setOpen: (x: boolean) => void; go: (id: string) => void }) {
  const c = CONS.find(x => x.id === v.sky!.id)!, f = e.sky.build().get(c.id)!, stars = e.stars.filter(s => s.c === c.id && s.m < 5.5).sort((a, b) => a.m - b.m).slice(0, 8), deep = DEEP.filter(b => DEEP_CON[b.id] === c.id), [a, b] = seenFrom(f), lat = (x: number) => `${num(lang, Math.abs(Math.round(x)))}° ${x >= 0 ? 'N' : 'S'}`
  const month = new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2025, 0, 1) + eveningDay(f.ra) * 864e5)), some = f.stars.some(i => FAR[i])
  const stays = useMemo(() => sunStays((Date.UTC(new Date().getUTCFullYear(), 0, 1) - 946728000000) / 864e5), []), stay = stays.get(c.id), sign = SIGNS[c.id], dm = (d: Date) => new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d), md = (m: number, d: number) => dm(new Date(Date.UTC(2025, m - 1, d))), sd = (x: number) => dm(new Date(946728000000 + x * 864e5))
  return <Sheet cls=" heavencard"><header><Sizes k="card" lang={lang} hide={() => setOpen(false)} /><h1 className={c.name[lang].length > 18 ? 'long' : ''}>{c.name[lang]}</h1><p>{t(lang, ZODIAC.has(c.id) ? 'conZodiac' : 'con')}</p></header><div className="scroll" key={c.id} tabIndex={0}><p className="lead">{c.text[lang]}</p>
    <section><h2>{t(lang, 'conWho')}</h2><p>{t(lang, MAKERS[c.by])}</p></section>
    <section><h2>{t(lang, 'conSee')}</h2><dl><div><dt>{t(lang, 'conMonth')}</dt><dd>{month}</dd></div><div><dt>{t(lang, 'conLat')}</dt><dd>{lat(b)} / {lat(a)}</dd></div><div><dt>{t(lang, 'conNear')}</dt><dd>{rough(lang, f.near)}</dd></div><div><dt>{t(lang, 'conFar')}</dt><dd>{rough(lang, f.far, some)}</dd></div></dl></section>
    {stay && <section><h2>{t(lang, 'conSun')}</h2><dl><div><dt>{t(lang, 'conSunHere')}</dt><dd>{sd(stay[0])} – {sd(stay[1])}</dd></div>{sign && <div><dt>{t(lang, 'conSign')}</dt><dd>{md(sign[0], sign[1])} – {md(sign[2], sign[3])}</dd></div>}</dl><p className="note">{t(lang, sign ? 'conSunNote' : 'conOphNote')}</p></section>}
    {stars.length > 0 && <section><h2>{t(lang, 'conStars')}</h2><ul className="places">{stars.map(s => <li key={s.i}><button onClick={() => go(e.ensureStar(s))}><b>{s.n}</b><small>{rough(lang, Math.hypot(...s.p))}</small></button></li>)}</ul></section>}
    {deep.length > 0 && <section><h2>{t(lang, 'conDeep')}</h2><ul className="places">{deep.map(d => <li key={d.id}><button onClick={() => go(d.id)}><b>{d.name[lang]}</b><small>{t(lang, d.kind)}</small></button></li>)}</ul></section>}
    <p className="note">{t(lang, 'conNote')}</p></div></Sheet>
}
