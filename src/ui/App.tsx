import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Engine, Quality, RATES, View } from '../engine/engine'
import { BODIES } from '../data/bodies'
import type { ShipId } from '../sim/voyage'
import { Key, Lang, fmtDate, fmtDist, fmtDur, fmtMass, fmtSpeed, num, t } from '../i18n'

const store = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } } }
const q = new URLSearchParams(location.search)
const SHIPS: { id: ShipId; name: string; tag: Key; d: [string, string] }[] = [
  { id: 'probe', name: 'Pioniera', tag: 'real', d: ['Sonda robotica a 17 km/s, come Voyager 1. Nessuno a bordo, solo pazienza.', 'A robotic probe at 17 km/s, like Voyager 1. Nobody on board, just patience.'] },
  { id: 'torch', name: 'Aurora', tag: 'theory', d: ['Propulsione ad antimateria, sempre a 1 g: accelera fino a metà strada, si gira e frena.', 'Antimatter drive at a constant 1 g: it accelerates to the midpoint, flips, and brakes.'] },
  { id: 'warp', name: 'Meridiana', tag: 'fantasy', d: ['Nave a curvatura, 1.000 volte la velocità della luce. Pura immaginazione.', 'A warp ship at 1,000 times the speed of light. Pure imagination.'] } ]
const FILMS = [30, 60, 120, 300]
const nm = (e: Engine, id: string, l: Lang) => e.bodies.get(id)?.def.name[l] ?? ''

export function App() {
  const cv = useRef<HTMLCanvasElement>(null), lb = useRef<HTMLDivElement>(null), [eng, setEng] = useState<Engine | null>(null), [err, setErr] = useState<Key | null>(null)
  const [lang, setLang] = useState<Lang>(() => (q.get('lang') ?? store.get('lang') ?? (navigator.language.startsWith('it') ? 'it' : 'en')) === 'it' ? 'it' : 'en')
  useEffect(() => {
    let e: Engine, dead = false; const qual = (q.get('q') ?? store.get('quality') ?? (matchMedia('(pointer:coarse)').matches ? 'low' : 'med')) as Quality
    try { e = new Engine(cv.current!, lb.current!, ['low', 'med', 'high'].includes(qual) ? qual : 'med') } catch (x) { console.error(x); setErr('noGl'); return }
    e.lang = lang; e.load().then(() => { if (!dead) { (window as any).__universe = e; setEng(e) } }).catch(x => { console.error(x); setErr('loadFail') })
    return () => { dead = true; e.dispose() }
  }, [])
  useEffect(() => { document.documentElement.lang = lang; store.set('lang', lang); eng?.set({ lang }) }, [lang, eng])
  return <main><canvas ref={cv} /><div ref={lb} className="labels" aria-hidden />
    {err ? <p className="boot" role="alert">{t(lang, err)}</p> : eng ? <Hud e={eng} lang={lang} setLang={setLang} /> : <p className="boot">{t(lang, 'loading')}</p>}</main>
}

function Hud({ e, lang, setLang }: { e: Engine; lang: Lang; setLang: (l: Lang) => void }) {
  const v = useSyncExternalStore(e.subscribe, e.getView), [trip, setTrip] = useState<string | null>(null), [menu, setMenu] = useState(false), [credits, setCredits] = useState(false)
  const flying = v.voyage?.state === 'flying', arrived = v.voyage?.state === 'arrived'
  const go = (id: string) => { setTrip(null); e.flyTo(id) }
  e.onPick = id => { if (!flying) { if (trip !== null) setTrip(id); else go(id) } }
  const planning = trip !== null && !v.voyage, inFlight = !!v.voyage && !!v.ship
  useEffect(() => { const f = () => { const m = innerWidth <= 760; if (m) e.frame(0, planning ? -.28 : inFlight ? -.1 : -.17); else e.frame(planning ? .13 : inFlight ? 0 : -.08, inFlight ? -.1 : 0) }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [planning, inFlight, e])
  const openTrip = (dest: string) => { setTrip(dest === v.focus ? (v.focus === 'proxima' ? 'sun' : 'proxima') : dest); e.park(e.ship?.id ?? 'torch') }
  const closeTrip = () => { setTrip(null); e.leaveShip() }
  useEffect(() => { const k = (x: KeyboardEvent) => { if ((x.target as HTMLElement).closest('input,select,button')) { if (x.key !== 'Escape') return } if (x.key === ' ') { x.preventDefault(); if (flying) e.togglePause(); else e.set({ rate: v.rate ? 0 : 1 }) } if (x.key === 'Escape') { setMenu(false); setCredits(false); if (trip !== null) closeTrip() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  return <>
    {!flying && trip === null && <Finder e={e} lang={lang} go={go} />}
    <div className="tools">
      <div className="seg" role="group" aria-label={t(lang, 'language')}>{(['it', 'en'] as Lang[]).map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>
      <button className="btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>{t(lang, 'settings')}</button>
      {menu && <div className="panel menu">
        <label><input type="checkbox" checked={v.labels} onChange={x => e.set({ labels: x.target.checked })} />{t(lang, 'labels')}</label>
        <label><input type="checkbox" checked={v.orbits} onChange={x => e.set({ orbits: x.target.checked })} />{t(lang, 'orbits')}</label>
        <div className="row"><span>{t(lang, 'quality')}</span><div className="seg">{(['low', 'med', 'high'] as Quality[]).map(k => <button key={k} aria-pressed={v.quality === k} onClick={() => { store.set('quality', k); e.set({ quality: k }) }}>{t(lang, k)}</button>)}</div></div>
        <p>{t(lang, 'help')}.</p><button className="link" onClick={() => { setCredits(true); setMenu(false) }}>{t(lang, 'credits')}</button></div>}
    </div>
    {trip !== null && !v.voyage && <Planner e={e} v={v} lang={lang} dest={trip} setDest={setTrip} close={closeTrip} launched={() => setTrip(null)} />}
    {v.voyage && (flying || arrived && v.ship) && <Flight e={e} v={v} lang={lang} go={go} />}
    {!v.ship && trip === null && <Card e={e} v={v} lang={lang} travel={openTrip} />}
    {!flying && trip === null && !v.ship && <Time e={e} v={v} lang={lang} />}
    {credits && <Credits lang={lang} close={() => setCredits(false)} />}
  </>
}

function Finder({ e, lang, go }: { e: Engine; lang: Lang; go: (id: string) => void }) {
  const [s, setS] = useState(''), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => { const f = (x: PointerEvent) => { if (!box.current?.contains(x.target as Node)) setOpen(false) }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f) }, [])
  const pick = (id: string) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); go(id) }, k = s.trim().toLowerCase()
  const bodies = BODIES.filter(b => !k || b.name.it.toLowerCase().includes(k) || b.name.en.toLowerCase().includes(k)), stars = e.stars.filter(x => x.n !== 'Proxima Centauri' && (k ? x.n.toLowerCase().includes(k) : x.m < .6)).sort((a, b) => a.m - b.m).slice(0, 14)
  const group = (title: Key, l: typeof BODIES) => l.length > 0 && <section><h3>{t(lang, title)}</h3>{l.map(b => <button key={b.id} className={b.parent && b.parent !== 'proxima' ? 'sub' : ''} onClick={() => pick(b.id)}><span>{b.name[lang]}</span><small>{t(lang, b.kind)}</small></button>)}</section>
  const px = (b: { id: string }) => b.id.startsWith('proxima')
  return <div className="finder" ref={box} onKeyDown={x => { if (x.key === 'Escape') setOpen(false); if (x.key === 'Enter' && (x.target as HTMLElement).tagName === 'INPUT' && k) { if (bodies[0]) pick(bodies[0].id); else if (stars[0]) pick(e.ensureStar(stars[0])) } }}>
    <input type="search" value={s} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} onFocus={() => setOpen(true)} onChange={x => { setS(x.target.value); setOpen(true) }} />
    {open && <div className="panel list">{group('solar', bodies.filter(b => !px(b)))}{group('proximaSys', bodies.filter(px))}
      {stars.length > 0 && <section><h3>{t(lang, 'nearStars')}</h3>{stars.map(x => <button key={x.i} onClick={() => pick(e.ensureStar(x))}><span>{x.n}</span><small>{fmtDist(lang, Math.hypot(...x.p) * 3.0856775814913673e13)}</small></button>)}</section>}
      {!bodies.length && !stars.length && <p>{t(lang, 'noResults')}</p>}</div>}</div>
}

function Card({ e, v, lang, travel }: { e: Engine; v: View; lang: Lang; travel: (id: string) => void }) {
  const b = e.bodies.get(v.focus)!, d = b.def, rows: [Key, React.ReactNode][] = [], own = !!b.fixed
  rows.push(['radius', `${fmtDist(lang, d.R)}${own ? ` (${t(lang, 'estimated')})` : ''}`])
  if (d.mass) { const m = fmtMass(lang, d.mass); rows.push(['mass', <>{m.m} × 10<sup>{m.e}</sup> kg</>]) }
  if (d.g) rows.push(['gravity', `${num(lang, d.g)} m/s²`]); if (d.day) rows.push(['day', fmtDur(lang, d.day * 3600) + (d.id === 'venus' || d.id === 'uranus' ? ` (${t(lang, 'retro')})` : '')]); if (d.year) rows.push(['year', fmtDur(lang, d.year * 86400)])
  if (d.temp !== undefined) rows.push([d.kind === 'star' ? 'surface' : 'temp', `${num(lang, d.temp, d.temp > 1000 ? 2 : 3)} °C`]); if (d.dist) rows.push(['orbit', fmtDist(lang, d.dist)])
  if (b.star) { rows.push(['magnitude', num(lang, b.star.m)]); if (b.star.s) rows.push(['spectral', b.star.s]) } if (d.id !== 'earth') rows.push(['fromEarth', fmtDist(lang, v.earth)])
  return <article className="panel card"><header><h1>{d.name[lang]}</h1><p>{t(lang, d.kind)}{d.hypo && <em>{t(lang, 'hypo')}</em>}</p></header><p className="desc">{d.desc[lang] || t(lang, 'starDesc')}</p>
    <dl>{rows.map(([k, x]) => <div key={k}><dt>{t(lang, k)}</dt><dd>{x}</dd></div>)}<div className="alt"><dt>{t(lang, 'altitude')}</dt><dd>{fmtDist(lang, v.alt)}</dd></div></dl>
    <button className="go" onClick={() => travel(d.id)}>{t(lang, 'travel')}</button></article>
}

function Time({ e, v, lang }: { e: Engine; v: View; lang: Lang }) {
  const i = RATES.indexOf(v.rate), d = fmtDate(lang, v.day), a = Math.abs(v.rate), u: [Key, number] = a >= 31536000 ? ['year_', a / 31536000] : a >= 2592000 ? ['month', a / 2592000] : a >= 86400 ? ['dayU', a / 86400] : a >= 3600 ? ['hour', a / 3600] : ['minute', a / 60]
  const txt = v.rate === 0 ? t(lang, 'paused') : v.rate === 1 ? t(lang, 'realtime') : `${v.rate < 0 ? '−' : ''}1 ${t(lang, u[0])} ${t(lang, 'perSec')}`
  return <div className="time panel"><div className="date"><b>{d.date}</b><span>{d.time}</span></div><input type="range" min={0} max={RATES.length - 1} value={i} aria-label={t(lang, 'timeSpeed')} aria-valuetext={txt} onChange={x => e.set({ rate: RATES[+x.target.value] })} /><span className="rate">{txt}</span><button className="btn" onClick={() => e.now()}>{t(lang, 'now')}</button></div>
}

function Planner({ e, v, lang, dest, setDest, close, launched }: { e: Engine; v: View; lang: Lang; dest: string; setDest: (s: string) => void; close: () => void; launched: () => void }) {
  const [film, setFilm] = useState(60), ship = v.ship ?? 'torch', est = useMemo(() => Object.fromEntries(SHIPS.map(s => [s.id, e.estimate(dest, s.id)])) as Record<ShipId, ReturnType<Engine['estimate']>>, [dest, v.focus, v.ship]), c = est[ship]
  const near = useMemo(() => [...e.stars].filter(s => s.n !== 'Proxima Centauri').sort((a, b) => a.n.localeCompare(b.n)), [e])
  const choose = (x: string) => setDest(x.startsWith('*') ? e.ensureStar(near.find(s => s.i === +x.slice(1))!) : x), val = dest.startsWith('hyg') ? '*' + dest.slice(3) : dest
  const opts = (f: (b: typeof BODIES[0]) => boolean) => BODIES.filter(b => b.id !== v.focus && f(b)).map(b => <option key={b.id} value={b.id}>{b.name[lang]}</option>)
  return <aside className="panel plan"><header><h2>{t(lang, 'hangar')}</h2><button className="btn" onClick={close}>{t(lang, 'close')}</button></header>
    <div className="ships">{SHIPS.map(s => <button key={s.id} aria-pressed={ship === s.id} onClick={() => e.park(s.id)}><b>{s.name}</b><small className={s.tag}>{t(lang, s.tag)}</small><span>{s.d[lang === 'it' ? 0 : 1]}</span><strong>{fmtDur(lang, est[s.id].t)}</strong></button>)}</div>
    <label className="field">{t(lang, 'destination')}<select value={val} onChange={x => choose(x.target.value)}><optgroup label={t(lang, 'proximaSys')}>{opts(b => b.id.startsWith('proxima'))}</optgroup><optgroup label={t(lang, 'solar')}>{opts(b => !b.id.startsWith('proxima'))}</optgroup><optgroup label={t(lang, 'nearStars')}>{near.filter(s => 'hyg' + s.i !== v.focus).map(s => <option key={s.i} value={'*' + s.i}>{s.n}</option>)}</optgroup></select></label>
    <div className="row"><span>{t(lang, 'film')}</span><div className="seg">{FILMS.map(f => <button key={f} aria-pressed={film === f} onClick={() => setFilm(f)}>{f < 60 ? `${f} s` : `${f / 60} min`}</button>)}</div></div>
    <dl className="grid"><div><dt>{t(lang, 'distance')}</dt><dd>{fmtDist(lang, c.D)}</dd></div><div><dt>{t(lang, 'topSpeed')}</dt><dd>{fmtSpeed(lang, c.vmax)}</dd></div><div><dt>{t(lang, 'earthTime')}</dt><dd>{fmtDur(lang, c.t)}</dd></div><div><dt>{t(lang, 'shipTime')}</dt><dd>{fmtDur(lang, c.tau)}</dd></div></dl>
    <button className="go" onClick={() => { e.start(dest, film); launched() }}>{t(lang, 'launch', nm(e, dest, lang))}</button></aside>
}

function Flight({ e, v, lang, go }: { e: Engine; v: View; lang: Lang; go: (id: string) => void }) {
  const y = v.voyage!, to = nm(e, y.dest, lang), done = y.state === 'arrived', dt = fmtDate(lang, v.day)
  return <section className={'flight panel' + (done ? ' done' : '')}>
    <header><h2>{done ? t(lang, 'arrived', to) : `${nm(e, y.origin, lang)} → ${to}`}</h2><p>{done ? `${dt.date}${dt.time ? ', ' + dt.time : ''}` : t(lang, y.phase === 'acc' ? 'accelerating' : y.phase === 'brake' ? 'braking' : 'cruising')}</p></header>
    <div className="clocks"><div><dt>{t(lang, 'shipTime')}</dt><dd>{fmtDur(lang, y.tau)}</dd></div><div><dt>{t(lang, 'earthTime')}</dt><dd>{fmtDur(lang, y.t)}</dd></div>{!done && <><div><dt>{t(lang, 'speed')}</dt><dd>{fmtSpeed(lang, y.v)}</dd></div><div><dt>{t(lang, 'remaining')}</dt><dd>{fmtDist(lang, y.rem)}</dd></div>{y.ship === 'torch' && <div><dt>{t(lang, 'dilation')}</dt><dd>{num(lang, y.gamma)}×</dd></div>}</>}</div>
    {!done && <progress value={y.w} max={1} aria-label={to} />}
    <div className="acts">{done ? <button className="go" onClick={() => go(y.dest)}>{t(lang, 'explore', to)}</button> : <><button className="btn" onClick={() => e.togglePause()}>{t(lang, y.paused ? 'resume' : 'pause')}</button><button className="btn" onClick={() => e.abort()}>{t(lang, 'abort')}</button></>}</div></section>
}

function Credits({ lang, close }: { lang: Lang; close: () => void }) {
  const it = lang === 'it', ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  const A = ({ h, c }: { h: string; c: string }) => <a href={h} target="_blank" rel="noreferrer">{c}</a>
  return <dialog ref={ref} className="panel credits" onClose={close}><h2>{t(lang, 'credits')}</h2><ul>
    <li><A h="https://www.solarsystemscope.com/textures/" c="Solar System Scope" />, CC BY 4.0: {it ? 'mappe di Sole, pianeti, Luna, pianeti nani, anelli e Via Lattea (convertite e, per la Via Lattea, elaborate)' : 'maps of the Sun, planets, Moon, dwarf planets, rings and Milky Way (converted and, for the Milky Way, processed)'}</li>
    <li><A h="https://github.com/astronexus/HYG-Database" c="HYG Database 4.1" />, David Nash, CC BY-SA 4.0: {it ? '119.626 stelle' : '119,626 stars'}</li>
    <li>NASA / JPL / USGS / LPI / JHUAPL / SwRI, {it ? 'pubblico dominio: Io, Europa, Encelado, Rea, Giapeto, Tritone, Plutone, Caronte (zone mai fotografate riempite)' : 'public domain: Io, Europa, Enceladus, Rhea, Iapetus, Triton, Pluto, Charon (never-imaged areas filled in)'}</li>
    <li>{it ? 'Ganimede' : 'Ganymede'}: <A h="https://commons.wikimedia.org/wiki/File:Map_of_Ganymede_by_Bj%C3%B6rn_J%C3%B3nsson.jpg" c="Björn Jónsson" /></li>
    <li>{it ? 'Callisto' : 'Callisto'}: <A h="https://commons.wikimedia.org/wiki/File:Callisto_map_by_Askaniy.png" c="Askaniy" />, CC BY-SA 3.0</li>
    <li><A h="https://github.com/cosinekitty/astronomy" c="Astronomy Engine" /> (MIT), <A h="https://threejs.org" c="Three.js" /> (MIT), Archivo (OFL)</li></ul><p>{t(lang, 'exposure')}</p><button className="btn" onClick={() => ref.current?.close()}>{t(lang, 'close')}</button></dialog>
}
