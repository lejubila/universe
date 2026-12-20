import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Engine, Quality, RATES, View } from '../engine/engine'
import { BODIES, BodyDef } from '../data/bodies'
import { DEEP, DEEP_DETAILS, EVENTS, Ev, RS_SUN } from '../data/deep'
import { DAY_MAX, DAY_MIN, YG, lookback, zOf } from '../sim/cosmos'
import { CONSTELLATIONS, DETAILS, STAR_NOTES, starType } from '../data/details'
import { derive, lightTime } from '../data/physics'
import type { ShipId } from '../sim/voyage'
import { Key, Lang, big, fmtDate, fmtDist, fmtDur, fmtMass, fmtSpeed, num, t } from '../i18n'

const store = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } } }
const q = new URLSearchParams(location.search)
const SHIPS: { id: ShipId; name: string; tag: Key; d: [string, string] }[] = [
  { id: 'probe', name: 'Pioniera', tag: 'real', d: ['Sonda robotica a 17 km/s, come Voyager 1. Nessuno a bordo, solo pazienza.', 'A robotic probe at 17 km/s, like Voyager 1. Nobody on board, just patience.'] },
  { id: 'sail', name: 'Brezza', tag: 'theory', d: ['Vela di pochi grammi spinta da un laser a terra, un quinto della velocità della luce. In realtà non avrebbe modo di frenare: l’arrivo è una licenza.', 'A sail of a few grams pushed by a laser on the ground, at a fifth of light speed. In reality it could not brake: the arrival is a liberty.'] },
  { id: 'fusion', name: 'Dedalo', tag: 'theory', d: ['Fusione a impulsi: accelera per quasi due anni, poi procede a un decimo della velocità della luce. Per frenare si gira.', 'Pulsed fusion: it accelerates for almost two years, then coasts at a tenth of light speed. It turns around to brake.'] },
  { id: 'torch', name: 'Aurora', tag: 'theory', d: ['Propulsione ad antimateria, sempre a 1 g: accelera fino a metà strada, si gira e frena.', 'Antimatter drive at a constant 1 g: it accelerates to the midpoint, flips, and brakes.'] },
  { id: 'warp', name: 'Meridiana', tag: 'fantasy', d: ['Nave a curvatura, 1.000 volte la velocità della luce. Pura immaginazione.', 'A warp ship at 1,000 times the speed of light. Pure imagination.'] },
  { id: 'worm', name: 'Soglia', tag: 'fantasy', d: ['Apre un wormhole ed esce altrove in un minuto, a qualsiasi distanza. Pura immaginazione.', 'It opens a wormhole and emerges elsewhere in a minute, at any distance. Pure imagination.'] } ]
const FILMS = [30, 60, 120, 300]
const nm = (e: Engine, id: string, l: Lang) => e.bodies.get(id)?.def.name[l] ?? ''

export function App() {
  const cv = useRef<HTMLCanvasElement>(null), lb = useRef<HTMLDivElement>(null), [eng, setEng] = useState<Engine | null>(null), [err, setErr] = useState<Key | null>(null)
  const [lang, setLang] = useState<Lang>(() => (q.get('lang') ?? store.get('lang') ?? (navigator.language.startsWith('it') ? 'it' : 'en')) === 'it' ? 'it' : 'en')
  useEffect(() => {
    let e: Engine, dead = false; const qual = (q.get('q') ?? store.get('quality') ?? (matchMedia('(pointer:coarse)').matches ? 'low' : 'med')) as Quality
    try { e = new Engine(cv.current!, lb.current!, ['low', 'med', 'high'].includes(qual) ? qual : 'med') } catch (x) { console.error(x); setErr('noGl'); return }
    e.sound.on = store.get('sound') !== '0'; e.lang = lang; e.load().then(() => { if (dead) return; (window as any).__universe = e; setEng(e); e.deep.load().then(() => { (window as any).__deep = true }, x => console.error('deep-sky catalogues', x)) }).catch(x => { console.error(x); setErr('loadFail') })
    return () => { dead = true; e.dispose() }
  }, [])
  useEffect(() => { document.documentElement.lang = lang; store.set('lang', lang); eng?.set({ lang }) }, [lang, eng])
  return <main><canvas ref={cv} /><div ref={lb} className="labels" aria-hidden />
    {err ? <p className="boot" role="alert">{t(lang, err)}</p> : eng ? <Hud e={eng} lang={lang} setLang={setLang} /> : <p className="boot">{t(lang, 'loading')}</p>}</main>
}

function Hud({ e, lang, setLang }: { e: Engine; lang: Lang; setLang: (l: Lang) => void }) {
  const v = useSyncExternalStore(e.subscribe, e.getView), [trip, setTrip] = useState<string | null>(null), [menu, setMenu] = useState(false), [credits, setCredits] = useState(false), [eras, setEras] = useState(false)
  const [info, setInfo] = useState(() => (store.get('info') ?? (innerWidth <= 760 ? '0' : '1')) === '1'), showInfo = (x: boolean) => { setInfo(x); store.set('info', x ? '1' : '0') }
  const flying = v.voyage?.state === 'flying', arrived = v.voyage?.state === 'arrived'
  const go = (id: string) => { setTrip(null); e.flyTo(id) }
  const piloting = !!v.pilot, startPilot = () => { setTrip(null); e.sound.unlock(); e.pilot() }, sound = (x: boolean) => { store.set('sound', x ? '1' : '0'); e.setSound(x) }
  e.onPick = id => { if (!flying) { if (trip !== null) setTrip(id); else go(id) } }
  const planning = trip !== null && !v.voyage, inFlight = !!v.voyage && !!v.ship || piloting
  useEffect(() => { const f = () => { const m = innerWidth <= 760; if (m) e.frame(0, planning ? -.28 : inFlight ? -.1 : eras ? -.19 : info ? -.24 : -.04); else e.frame(planning ? .13 : inFlight || !info ? 0 : -.08, piloting ? -.17 : inFlight ? -.1 : eras ? -.14 : 0) }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [planning, inFlight, piloting, info, eras, e])
  const openTrip = (dest: string) => { e.sound.unlock(); setTrip(dest === v.focus ? (v.focus === 'proxima' ? 'sun' : 'proxima') : dest); e.park(e.ship?.id ?? 'torch') }
  const closeTrip = () => { setTrip(null); e.leaveShip() }
  useEffect(() => { const k = (x: KeyboardEvent) => { if (piloting) { if (x.key === 'Escape') { setMenu(false); setCredits(false) } return } if ((x.target as HTMLElement).closest('input,select,button')) { if (x.key !== 'Escape') return } if (x.key === ' ') { x.preventDefault(); if (flying) e.togglePause(); else e.set({ rate: v.rate ? 0 : 1 }) } if (x.key === 'Escape') { setMenu(false); setCredits(false); setEras(false); if (trip !== null) closeTrip() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  return <>
    {!flying && !piloting && trip === null && <Finder e={e} v={v} lang={lang} go={go} />}
    {v.gone && !v.voyage && <p className="panel gone" role="status">{t(lang, 'gone', nm(e, v.focus, lang))}</p>}
    <div className="tools">
      <div className="seg" role="group" aria-label={t(lang, 'language')}>{(['it', 'en'] as Lang[]).map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>
      <button className="btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>{t(lang, 'settings')}</button>
      {menu && <div className="panel menu">
        <label><input type="checkbox" checked={v.labels} onChange={x => e.set({ labels: x.target.checked })} />{t(lang, 'labels')}</label>
        <label><input type="checkbox" checked={v.orbits} onChange={x => e.set({ orbits: x.target.checked })} />{t(lang, 'orbits')}</label>
        <label><input type="checkbox" checked={v.sound} onChange={x => sound(x.target.checked)} />{t(lang, 'sound')}</label>
        <div className="row"><span>{t(lang, 'quality')}</span><div className="seg">{(['low', 'med', 'high'] as Quality[]).map(k => <button key={k} aria-pressed={v.quality === k} onClick={() => { store.set('quality', k); e.set({ quality: k }) }}>{t(lang, k)}</button>)}</div></div>
        <p>{t(lang, 'help')}.</p><button className="link" onClick={() => { setCredits(true); setMenu(false) }}>{t(lang, 'credits')}</button></div>}
    </div>
    {trip !== null && !v.voyage && <Planner e={e} v={v} lang={lang} dest={trip} setDest={setTrip} close={closeTrip} launched={() => setTrip(null)} pilot={startPilot} />}
    {v.pilot && <Pilot e={e} v={v} lang={lang} auto={() => openTrip(v.pilot!.aim ?? v.focus)} />}
    {v.voyage && (flying || arrived && v.ship) && <Flight e={e} v={v} lang={lang} go={go} pilot={startPilot} />}
    {!v.ship && trip === null && <Card key="card" eras={eras} e={e} v={v} lang={lang} travel={openTrip} open={info} setOpen={showInfo} />}
    {!flying && trip === null && !v.ship && <Time e={e} v={v} lang={lang} open={eras} setOpen={setEras} />}
    {credits && <Credits lang={lang} close={() => setCredits(false)} />}
  </>
}

const AUk = 149597870.7, LYk = 9.4607304725808e12, PCk = 3.0856775814913673e13
const SCALES: [Key, string, number][] = [['sc0', 'sun', 75 * AUk], ['sc1', 'sun', 45 * LYk], ['sc2', 'milkyway', 1.25e5 * LYk], ['sc3', 'milkyway', 2.3e6 * LYk], ['sc4', 'milkyway', 1.3e11 * LYk]]
const pickAny = (e: Engine) => { const D = e.deep, r = Math.random(), any = (n: number) => Math.floor(Math.random() * n); return r < .35 && D.sys.length ? D.ensureSystem(any(D.sys.length)) : r < .65 && D.gal ? D.ensureGalaxy(any(D.gal.n)) : r < .75 && D.qso ? D.ensureQuasar(any(D.qso.n)) : DEEP[any(DEEP.length)].id }
const low = new WeakMap<string[], string[]>()
/** Case-insensitive search in a catalogue's name list. */
const find = (names: string[] | undefined, k: string, n: number) => { if (!names || k.length < 2) return []; let l = low.get(names); if (!l) low.set(names, l = names.map(s => s.toLowerCase())); const out: number[] = []; for (let i = 0; i < l.length && out.length < n; i++) if (l[i].includes(k)) out.push(i); return out }
function Finder({ e, v, lang, go }: { e: Engine; v: View; lang: Lang; go: (id: string) => void }) {
  const [s, setS] = useState(''), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => { const f = (x: PointerEvent) => { if (!box.current?.contains(x.target as Node)) setOpen(false) }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f) }, [])
  const pick = (id: string) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); go(id) }, k = s.trim().toLowerCase()
  const bodies = BODIES.filter(b => !k || b.name.it.toLowerCase().includes(k) || b.name.en.toLowerCase().includes(k)), deep = DEEP.filter(b => !k || b.name.it.toLowerCase().includes(k) || b.name.en.toLowerCase().includes(k) || b.kind === 'hole' && 'buco nero black hole'.includes(k)), of = (x: string) => deep.filter(b => b.kind === x)
  const D = e.deep, sysNames = useMemo(() => D.sys.map(s => s[0]), [v.cat]), sys = k ? find(sysNames, k, 10) : ['TRAPPIST-1', 'Kepler-90', 'TOI-700', '55 Cnc', 'HR 8799', 'Kepler-186', 'WASP-12'].map(n => sysNames.indexOf(n)).filter(i => i >= 0), gals = find(D.gal?.names, k, 10), qsos = k.length > 3 ? find(D.qso?.names, k.replace(/^sdss ?j?/, ''), 6) : [], hm = /^hip ?(\d+)$/.exec(k), hip = hm && D.hip ? D.hip.indexOf(+hm[1]) : -1
  const stars = e.stars.filter(x => x.n !== 'Proxima Centauri' && (k ? x.n.toLowerCase().includes(k) : x.m < .6)).sort((a, b) => a.m - b.m).slice(0, 14)
  const group = (title: Key, l: typeof BODIES) => l.length > 0 && <section><h3>{t(lang, title)}</h3>{l.map(b => <button key={b.id} className={b.parent && b.parent !== 'proxima' ? 'sub' : ''} onClick={() => pick(b.id)}><span>{b.name[lang]}</span><small>{t(lang, b.kind)}</small></button>)}</section>
  const px = (b: { id: string }) => b.id.startsWith('proxima')
  return <div className="finder" ref={box} onKeyDown={x => { if (x.key === 'Escape') setOpen(false); if (x.key === 'Enter' && (x.target as HTMLElement).tagName === 'INPUT' && k) { if (bodies[0]) pick(bodies[0].id); else if (deep[0]) pick(deep[0].id); else if (stars[0]) pick(e.ensureStar(stars[0])); else if (hip > 0) pick(e.ensureStar(e.starRec(hip))); else if (sys[0] !== undefined) pick(D.ensureSystem(sys[0])); else if (gals[0] !== undefined) pick(D.ensureGalaxy(gals[0])); else if (qsos[0] !== undefined) pick(D.ensureQuasar(qsos[0])) } }}>
    <input type="search" value={s} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} onFocus={() => setOpen(true)} onChange={x => { setS(x.target.value); setOpen(true) }} />
    <div className="scales" role="group" aria-label={t(lang, 'scales')}>{SCALES.map(([n, id, d]) => <button key={n} className="btn" onClick={() => { setOpen(false); e.flyTo(id, d) }}>{t(lang, n)}</button>)}<button className="btn" disabled={!v.cat} onClick={() => { setOpen(false); go(pickAny(e)) }}>{t(lang, 'surprise')}</button></div>
    {open && <div className="panel list">{group('holes', of('hole'))}{group('galaxies', of('galaxy'))}{group('nebulae', of('nebula'))}{group('solar', bodies.filter(b => !px(b)))}{group('proximaSys', bodies.filter(px))}
      {(stars.length > 0 || hip > 0) && <section><h3>{t(lang, 'nearStars')}</h3>{stars.map(x => <button key={x.i} onClick={() => pick(e.ensureStar(x))}><span>{x.n}</span><small>{fmtDist(lang, Math.hypot(...x.p) * 3.0856775814913673e13)}</small></button>)}{hip > 0 && <button onClick={() => pick(e.ensureStar(e.starRec(hip)))}><span>HIP {hm![1]}</span><small>{t(lang, 'star')}</small></button>}</section>}
      {sys.length > 0 && <section><h3>{t(lang, 'worlds')}</h3>{sys.map(i => <button key={i} onClick={() => pick(D.ensureSystem(i))}><span>{D.sys[i][0]}</span><small>{D.sys[i][7].length} {t(lang, D.sys[i][7].length === 1 ? 'exo' : 'exos').toLowerCase()}</small></button>)}</section>}
      {gals.length + qsos.length > 0 && <section><h3>{t(lang, 'catalog')}</h3>{gals.map(i => <button key={i} onClick={() => pick(D.ensureGalaxy(i))}><span>{D.gal!.names[i]}</span><small>{t(lang, 'galaxy')}</small></button>)}{qsos.map(i => <button key={'q' + i} onClick={() => pick(D.ensureQuasar(i))}><span>J{D.qso!.names[i]}</span><small>{t(lang, 'quasar')}</small></button>)}</section>}
      {!bodies.length && !stars.length && !deep.length && !sys.length && !gals.length && !qsos.length && hip < 1 && <p>{t(lang, 'noResults')}</p>}</div>}</div>
}

function Card({ e, v, lang, travel, open, setOpen, eras }: { eras: boolean; e: Engine; v: View; lang: Lang; travel: (id: string) => void; open: boolean; setOpen: (x: boolean) => void }) {
  const b = e.bodies.get(v.focus)!, d = b.def, rows: [Key, React.ReactNode][] = [], own = !!b.fixed, [tab, setTab] = useState(0)
  if (!open) return <div className={'panel mini' + (eras ? ' under' : '')}><b>{d.name[lang]}</b><button className="btn" aria-expanded={false} onClick={() => setOpen(true)}>{t(lang, 'showInfo')}</button><button className="go" disabled={v.gone} onClick={() => travel(d.id)}>{t(lang, 'travel')}</button></div>
  const x = DETAILS[d.id] ?? DEEP_DETAILS[d.id], dp = d.deep, host = d.parent ? e.bodies.get(d.parent)!.def : undefined, p = derive(d, host), sysId = d.kind === 'star' ? b.star ? e.deep.sysByStar.get(b.star.i) : d.id.startsWith('sys') ? +d.id.slice(3) : undefined : undefined, star = d.kind === 'star', exo = d.kind === 'exo', deg = (n: number) => `${num(lang, n)} °C`, est = own ? ` (${t(lang, 'estimated')})` : exo ? ` (${t(lang, 'assumed')})` : '', ch = (s: string) => lang === 'it' ? s : s.replace(/(\d),(\d)/g, '$1.$2')
  const groups: [Key, typeof rows][] = [[dp?.hole ? 'gHole' : dp?.gal ? 'gGal' : dp?.neb ? 'gNeb' : 'gPhys', []], ['gOrbit', []], ['gEnv', []], ['gObs', []]], [phys, orb, env, obs] = groups.map(g => g[1])
  if (dp) {
    const g = dp.gal, M = d.R / RS_SUN, z = dp.z ?? (dp.far ? zOf(dp.ly / 3.26156e6) : 0)
    if (dp.hole) { const T = 6.17e-8 / M, ev = Math.log10(2.1e67) + 3 * Math.log10(M); phys.push(['mass', t(lang, 'sunMass', big(lang, M)[0]) + (dp.est ? ` (${t(lang, 'assumed')})` : '')], ['horizon', fmtDist(lang, d.R * 2)], ['photon', fmtDist(lang, d.R * 1.5)], ['isco', fmtDist(lang, d.R * 3)], ['hawking', <>{num(lang, T / 10 ** Math.floor(Math.log10(T)))} × 10<sup>{num(lang, Math.floor(Math.log10(T)))}</sup> K</>], ['evap', <>~10<sup>{Math.round(ev)}</sup> {t(lang, 'years')}</>]); if (v.hr > 1) orb.push(['horizons', num(lang, v.hr)], ['slow', `${num(lang, (1 - Math.sqrt(1 - 1 / v.hr)) * 100, 2)}%`]) }
    else phys.push(['diameter', fmtDist(lang, d.R * 2)])
    if (g) phys.push(['shape', t(lang, g.type ? `gt${g.type}` as Key : g.bar > .25 ? 'gtb' : 'gt0')])
    if (dp.far) { obs.push(['lookback', t(lang, 'ago', fmtDur(lang, lookback(z) * 1e9 * 31557600))]); if (dp.ly > 3e7) obs.push(['recession', fmtSpeed(lang, 67.66 * dp.ly / 3.26156e6)], ['redshift', num(lang, z)]) }
  } else phys.push(['radius', fmtDist(lang, d.R) + (exo && d.exo && !d.exo.rEst ? '' : est)])
  if (d.exo) obs.push(['foundIn', String(d.exo.year)], ['method', method(lang, d.exo.how)])
  if (d.mass && !dp?.hole) { const m = fmtMass(lang, d.mass); phys.push([d.exo ? 'massBest' : exo ? 'minMass' : 'mass', <>{m.m} × 10<sup>{m.e}</sup> kg</>]) }
  if (p.density) phys.push(['density', `${num(lang, p.density)} kg/m³`]); if (d.g) phys.push(['gravity', `${num(lang, d.g)} m/s² (${num(lang, p.earthG!, 2)} g)`]); if (p.vesc) phys.push(['vesc', `${num(lang, p.vesc)} km/s`]); if (p.lum) phys.push(['luminosity', t(lang, 'ofSun', num(lang, p.lum, 2)) + est])
  if (d.day) orb.push(['day', fmtDur(lang, d.day * 3600) + (d.id === 'venus' || d.id === 'uranus' || d.id === 'pluto' ? ` (${t(lang, 'retro')})` : '')]); if (d.year) orb.push(['year', fmtDur(lang, d.year * 86400)]); if (d.dist) orb.push(['orbit', fmtDist(lang, d.dist)])
  if (p.vorb) orb.push(['vorb', `${num(lang, p.vorb)} km/s`]); if (x?.ecc !== undefined) orb.push(['ecc', num(lang, x.ecc, 2)]); if (x?.tilt !== undefined) orb.push(['tilt', `${num(lang, x.tilt)}°`]); if (x?.moons !== undefined) orb.push(['moons', num(lang, x.moons)])
  if (d.temp !== undefined) env.push([star ? 'surface' : 'temp', deg(star ? +d.temp.toPrecision(2) : d.temp) + (own ? est : '')]); if (x?.min !== undefined && x.max !== undefined) env.push(['range', `${num(lang, x.min)} / ${num(lang, x.max, 4)} °C`]); if (x?.air) env.push(['air', ch(x.air)]); if (x?.bar) env.push(['pressure', x.bar < .001 ? `${num(lang, x.bar * 1e5)} Pa` : `${num(lang, x.bar)} bar`]); if (p.light && d.id !== 'earth') env.push(['sunlight', t(lang, 'ofEarth', num(lang, p.light, 2))]); if (!star && !exo && !dp) env.push(['albedo', `${num(lang, d.albedo * 100, 2)}%`])
  if (b.star) { if (CONSTELLATIONS[b.star.c]) obs.push(['constellation', CONSTELLATIONS[b.star.c]]); obs.push(['magnitude', num(lang, b.star.m)], ['absMag', num(lang, b.star.M)]); if (b.star.s) obs.push(['spectral', b.star.s]) }
  if (d.id !== 'earth') obs.push(['fromEarth', fmtDist(lang, v.earth)], ...(dp?.far ? [] : [['lightTime', fmtDur(lang, lightTime(v.earth))]] as typeof rows)); obs.push(['altitude', fmtDist(lang, v.alt)])
  const texts: [Key, string][] = x ? (['made', 'notable', 'explored'] as const).filter(k => k !== 'made' || !dp).map(k => [k, x[k][lang]]) : []
  if (dp?.hole) texts.unshift(['whatHole', t(lang, dp.hole.disc ? 'holeText' : 'darkHole')])
  if (star && host) texts.push(['kindOf', starType(d.kelvin!, d.R / 695700).map(s => s[lang]).join(' ')], ['lookBack', t(lang, 'lookText', fmtDur(lang, lightTime(Math.hypot(...host.deep!.pos))))])
  if (own) { const n = b.star && STAR_NOTES[b.star.n]; if (n) texts.push(['story', n[lang]]); texts.push(['kindOf', starType(d.kelvin!, d.R / 695700).map(s => s[lang]).join(' ')], ['lookBack', t(lang, 'lookText', fmtDur(lang, lightTime(Math.hypot(...b.fixed!))))]) }
  const lead = d.desc[lang] || t(lang, dp?.gal ? 'genGal' : dp?.hole ? 'genQso' : d.exo ? 'genExo' : sysId !== undefined && !b.star ? 'genSys' : 'starDesc')
  const kids = [...e.bodies.values()].filter(o => o.def.parent === d.id && (d.kind === 'star' && d.id !== 'sun' || d.kind === 'hole')), core: Record<string, string> = { milkyway: 'sgra', m87: 'm87bh', sgra: 'milkyway', m87bh: 'm87' }
  return <article className={'panel card' + (eras ? ' under' : '')}><header><button className="btn hide" aria-expanded onClick={() => setOpen(false)}>{t(lang, 'hideInfo')}</button><h1 className={d.name[lang].length > 18 ? 'long' : ''}>{d.name[lang]}</h1><p>{t(lang, d.kind)}{d.hypo && <em>{t(lang, 'hypo')}</em>}</p></header>
    <div className="seg tabs" role="group">{(['tabInfo', 'tabData'] as const).map((k, i) => <button key={k} aria-pressed={tab === i} onClick={() => setTab(i)}>{t(lang, k)}</button>)}</div>
    <div className="scroll" key={d.id + tab} tabIndex={0}>{tab === 0 ? <><p className="lead">{lead}</p>{(kids.length > 0 || core[d.id]) && <section><h2>{t(lang, kids.length && d.kind === 'star' ? 'planetsOf' : 'goTo')}</h2><div className="kids">{(core[d.id] ? [e.bodies.get(core[d.id])!] : kids).map(o => <button key={o.def.id} className="btn" onClick={() => e.flyTo(o.def.id)}>{o.def.name[lang]}</button>)}</div></section>}{host && host.id !== 'sun' && host.kind !== 'planet' && <p className="kids"><button className="btn" onClick={() => e.flyTo(host.id)}>{host.name[lang]}</button></p>}{texts.map(([k, s]) => <section key={k}><h2>{t(lang, k)}</h2><p>{s}</p></section>)}</>
      : groups.filter(g => g[1].length).map(([k, r]) => <section key={k}><h2>{t(lang, k)}</h2><dl>{r.map(([n, c]) => <div key={n}><dt>{t(lang, n)}</dt><dd>{c}</dd></div>)}</dl></section>)}</div>
    <button className="go" disabled={v.gone} onClick={() => travel(d.id)}>{t(lang, 'travel')}</button></article>
}

const METHODS: Record<string, string> = { Transit: 'Transito', 'Radial Velocity': 'Velocità radiale', Imaging: 'Immagine diretta', Microlensing: 'Microlente gravitazionale', 'Transit Timing Variations': 'Variazioni dei transiti', Astrometry: 'Astrometria' }
const method = (l: Lang, m: string) => l === 'it' ? METHODS[m] ?? m : m
const NOW = () => (Date.now() - 946728000000) / 864e5, P = (d: number) => Math.asinh((d - NOW()) / 365.25), P0 = P(DAY_MIN), P1 = P(DAY_MAX)
function Eras({ e, v, lang, close }: { e: Engine; v: View; lang: Lang; close: () => void }) {
  const [ev, setEv] = useState<Ev | null>(null), y = 2000 + v.day / 365.25, box = useRef<HTMLDivElement>(null), when = (x: Ev) => x.id === 'now' ? '' : fmtDate(lang, x.gyr !== undefined ? x.gyr * YG : x.day!).date
  useEffect(() => { const c = box.current, b = c?.querySelector<HTMLElement>('[data-id=now]'); if (c && b) c.scrollLeft = b.offsetLeft - c.offsetLeft - c.clientWidth / 2 }, [])
  const iso = y > 1 && y < 9999 ? new Date(946728000000 + v.day * 864e5).toISOString().slice(0, 10) : ''
  return <section className="panel eras"><header><h2>{t(lang, 'travelTime')}</h2><label className="pick">{t(lang, 'pickDate')}<input type="date" min="0001-01-01" max="9998-12-31" value={iso} onChange={x => { const d = Date.parse(x.target.value + 'T12:00:00Z'); if (Number.isFinite(d)) { setEv(null); e.goTo((d - 946728000000) / 864e5, 1) } }} /></label><button className="btn" onClick={close}>{t(lang, 'close')}</button></header>
    <input type="range" min={P0} max={P1} step={.01} value={P(v.day)} aria-label={t(lang, 'cosmicTime')} aria-valuetext={fmtDate(lang, v.day).date} onChange={x => { setEv(null); const p = +x.target.value; e.setDay(Math.abs(p) < .12 ? NOW() : NOW() + Math.sinh(p) * 365.25) }} />
    <div className="events" ref={box}>{EVENTS.map(x => <button key={x.id} data-id={x.id} className="btn" aria-pressed={ev?.id === x.id} onClick={b => { setEv(x); e.event(x); const c = box.current!, o = b.currentTarget; c.scrollTo({ left: o.offsetLeft - c.offsetLeft - (c.clientWidth - o.offsetWidth) / 2, behavior: 'smooth' }) }}><b>{x.name[lang]}</b><small>{when(x)}</small></button>)}</div>
    {ev && <p>{ev.text[lang]}</p>}</section>
}
function Time({ e, v, lang, open, setOpen }: { e: Engine; v: View; lang: Lang; open: boolean; setOpen: (x: boolean) => void }) {
  const i = RATES.indexOf(v.rate), d = fmtDate(lang, v.day), a = Math.abs(v.rate), u: [Key, number] = a >= 31557600 ? ['year_', a / 31557600] : a >= 2592000 ? ['month', a / 2592000] : a >= 86400 ? ['dayU', a / 86400] : a >= 3600 ? ['hour', a / 3600] : ['minute', a / 60]
  const txt = v.rate === 0 ? t(lang, 'paused') : v.rate === 1 ? t(lang, 'realtime') : `${v.rate < 0 ? '−' : ''}${u[1] > 1.5 ? fmtDur(lang, a) : `1 ${t(lang, u[0])}`} ${t(lang, 'perSec')}`
  return <>{open && <Eras e={e} v={v} lang={lang} close={() => setOpen(false)} />}<div className="time panel"><div className="date"><b>{d.date}</b><span>{d.time}</span></div><input type="range" min={0} max={RATES.length - 1} value={i} aria-label={t(lang, 'timeSpeed')} aria-valuetext={txt} onChange={x => e.set({ rate: RATES[+x.target.value] })} /><span className="rate">{txt}</span><button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>{t(lang, 'eras')}</button><button className="btn" onClick={() => e.now()}>{t(lang, 'now')}</button></div></>
}

function Planner({ e, v, lang, dest, setDest, close, launched, pilot }: { pilot: () => void; e: Engine; v: View; lang: Lang; dest: string; setDest: (s: string) => void; close: () => void; launched: () => void }) {
  const [film, setFilm] = useState(60), ship = v.ship ?? 'torch', est = useMemo(() => Object.fromEntries(SHIPS.map(s => [s.id, e.estimate(dest, s.id)])) as Record<ShipId, ReturnType<Engine['estimate']>>, [dest, v.focus, v.ship]), c = est[ship]
  const near = useMemo(() => [...e.stars].filter(s => s.n !== 'Proxima Centauri').sort((a, b) => a.n.localeCompare(b.n)), [e])
  const choose = (x: string) => setDest(x.startsWith('*') ? e.ensureStar(near.find(s => s.i === +x.slice(1))!) : x), val = dest.startsWith('hyg') ? near.some(s => 'hyg' + s.i === dest) ? '*' + dest.slice(3) : dest : dest, long = c.t > 1e9 * 31557600, dd = e.bodies.get(dest)!.def, extra = !BODIES.includes(dd) && !DEEP.includes(dd) && !val.startsWith('*')
  const opts = (f: (b: BodyDef) => boolean, L = BODIES) => L.filter(b => b.id !== v.focus && !e.bodies.get(b.id)!.gone && f(b)).map(b => <option key={b.id} value={b.id}>{b.name[lang]}</option>)
  return <aside className="panel plan"><header><h2>{t(lang, 'hangar')}</h2><button className="btn" onClick={pilot}>{t(lang, 'pilot')}</button><button className="btn" onClick={close}>{t(lang, 'close')}</button></header>
    <div className="ships">{SHIPS.map(s => <button key={s.id} aria-pressed={ship === s.id} onClick={() => e.park(s.id)}><b>{s.name}</b><small>{t(lang, s.tag)}</small><strong>{fmtDur(lang, est[s.id].t)}</strong>{ship === s.id && <span>{c.chase ? <i className="warn">{t(lang, 'chase', nm(e, dest, lang))}</i> : s.d[lang === 'it' ? 0 : 1]}</span>}</button>)}</div>
    {c.chase && <p className="warn phone">{t(lang, 'chase', nm(e, dest, lang))}</p>}
    <label className="field">{t(lang, 'destination')}<select value={val} onChange={x => choose(x.target.value)}>{extra && <option value={dest}>{dd.name[lang]}</option>}<optgroup label={t(lang, 'holes')}>{opts(b => b.kind === 'hole', DEEP)}</optgroup><optgroup label={t(lang, 'galaxies')}>{opts(b => b.kind === 'galaxy', DEEP)}</optgroup><optgroup label={t(lang, 'nebulae')}>{opts(b => b.kind === 'nebula', DEEP)}</optgroup><optgroup label={t(lang, 'proximaSys')}>{opts(b => b.id.startsWith('proxima'))}</optgroup><optgroup label={t(lang, 'solar')}>{opts(b => !b.id.startsWith('proxima'))}</optgroup><optgroup label={t(lang, 'nearStars')}>{near.filter(s => 'hyg' + s.i !== v.focus).map(s => <option key={s.i} value={'*' + s.i}>{s.n}</option>)}</optgroup></select></label>
    {ship !== 'worm' && <div className="row"><span>{t(lang, 'film')}</span><div className="seg">{FILMS.map(f => <button key={f} aria-pressed={film === f} onClick={() => setFilm(f)}>{f < 60 ? `${f} s` : `${f / 60} min`}</button>)}</div></div>}
    <dl className="grid"><div><dt>{t(lang, 'distance')}</dt><dd>{fmtDist(lang, c.D)}</dd></div><div><dt>{t(lang, 'topSpeed')}</dt><dd>{ship === 'worm' ? t(lang, 'jump') : fmtSpeed(lang, c.vmax)}</dd></div><div><dt>{t(lang, 'earthTime')}</dt><dd>{fmtDur(lang, c.t)}</dd></div><div><dt>{t(lang, 'shipTime')}</dt><dd>{fmtDur(lang, c.tau)}</dd></div></dl>
    {long && <p className="warn" role="status">{t(lang, 'tooLong')}</p>}<button className="go" disabled={long} onClick={() => { e.start(dest, film); launched() }}>{t(lang, 'launch', nm(e, dest, lang))}</button></aside>
}

const Views = ({ e, v, lang }: { e: Engine; v: View; lang: Lang }) => <div className="seg" role="group" aria-label={t(lang, 'view')}>{[false, true].map(x => <button key={+x} aria-pressed={v.inside === x} onClick={() => e.setInside(x)}>{t(lang, x ? v.crew ? 'cabin' : 'camera_' : 'outside')}</button>)}</div>
function Pilot({ e, v, lang, auto }: { e: Engine; v: View; lang: Lang; auto: () => void }) {
  const p = v.pilot!, ship = SHIPS.find(s => s.id === v.ship)!, dt = fmtDate(lang, v.day), [hint, setHint] = useState(true); useEffect(() => { const h = setTimeout(() => setHint(false), 12000); return () => clearTimeout(h) }, [])
  return <section className="flight pilot panel"><header><h2>{ship.name}</h2><p>{p.aim ? t(lang, 'aimed', nm(e, p.aim, lang)) : dt.date}</p></header>
    <div className="clocks"><div><dt>{t(lang, 'speed')}</dt><dd>{fmtSpeed(lang, p.v)}</dd></div><div><dt>{t(lang, 'near', nm(e, p.near, lang))}</dt><dd>{fmtDist(lang, p.alt)}</dd></div>{p.rate > 1.5 && <div><dt>{t(lang, 'timeX')}</dt><dd>{fmtDur(lang, p.rate)} {t(lang, 'perSec')}</dd></div>}</div>
    <div className="row throttle"><span>{t(lang, 'throttle')}</span><input type="range" min={0} max={1} step={.01} value={p.throttle} aria-label={t(lang, 'throttle')} aria-valuetext={`${Math.round(p.throttle * 100)}%`} onChange={x => e.throttle(+x.target.value)} /><button className="btn" onClick={() => e.throttle(0)}>{t(lang, 'stop')}</button></div>
    {hint && <p className="hint">{t(lang, e.phone ? 'hintTouch' : 'hintKeys')}</p>}
    <div className="acts"><Views e={e} v={v} lang={lang} /><button className="btn" onClick={auto}>{t(lang, 'autopilot')}</button><button className="btn" onClick={() => e.leaveShip()}>{t(lang, 'leave')}</button></div></section>
}
function Flight({ e, v, lang, go, pilot }: { pilot: () => void; e: Engine; v: View; lang: Lang; go: (id: string) => void }) {
  const y = v.voyage!, to = nm(e, y.dest, lang), done = y.state === 'arrived', dt = fmtDate(lang, v.day)
  return <section className={'flight panel' + (done ? ' done' : '')}>
    <header><h2>{done ? t(lang, 'arrived', to) : `${nm(e, y.origin, lang)} → ${to}`}</h2><p>{done ? `${dt.date}${dt.time ? ', ' + dt.time : ''}` : t(lang, y.turn === 1 ? 'turning' : y.phase === 'acc' ? 'accelerating' : y.phase === 'brake' ? 'braking' : y.phase === 'cruise' ? 'cruising' : y.phase)}</p></header>
    <div className="clocks"><div><dt>{t(lang, 'shipTime')}</dt><dd>{fmtDur(lang, y.tau)}</dd></div><div><dt>{t(lang, 'earthTime')}</dt><dd>{fmtDur(lang, y.t)}</dd></div>{!done && <><div><dt>{t(lang, 'speed')}</dt><dd>{y.ship === 'worm' ? t(lang, 'jump') : fmtSpeed(lang, y.v)}</dd></div><div><dt>{t(lang, 'remaining')}</dt><dd>{fmtDist(lang, y.rem)}</dd></div>{y.gamma > 1.005 && <div><dt>{t(lang, 'dilation')}</dt><dd>{num(lang, y.gamma)}×</dd></div>}</>}</div>
    {!done && <progress value={y.w} max={1} aria-label={to} />}
    {y.turn > 0 && <p className="hint">{t(lang, v.inside ? 'turnedIn' : 'turned', to)}</p>}
    <div className="acts">{done ? <><button className="go" onClick={() => go(y.dest)}>{t(lang, 'explore', to)}</button><button className="btn" onClick={pilot}>{t(lang, 'pilot')}</button></> : <><Views e={e} v={v} lang={lang} /><button className="btn" onClick={() => e.togglePause()}>{t(lang, y.paused ? 'resume' : 'pause')}</button><button className="btn" onClick={() => e.abort()}>{t(lang, 'abort')}</button></>}</div></section>
}

function Credits({ lang, close }: { lang: Lang; close: () => void }) {
  const it = lang === 'it', ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  const A = ({ h, c }: { h: string; c: string }) => <a href={h} target="_blank" rel="noreferrer">{c}</a>
  return <dialog ref={ref} className="panel credits" onClose={close}><h2>{t(lang, 'credits')}</h2><ul>
    <li><A h="https://www.solarsystemscope.com/textures/" c="Solar System Scope" />, CC BY 4.0: {it ? 'mappe di Sole, pianeti, Luna, pianeti nani, anelli e Via Lattea (convertite e, per la Via Lattea, elaborate)' : 'maps of the Sun, planets, Moon, dwarf planets, rings and Milky Way (converted and, for the Milky Way, processed)'}</li>
    <li><A h="https://github.com/astronexus/HYG-Database" c="HYG Database 4.1" />, David Nash, CC BY-SA 4.0: {it ? '119.626 stelle' : '119,626 stars'}</li>
    <li><A h="https://tdc-www.harvard.edu/2mrs/" c="2MASS Redshift Survey" />, Huchra et al. 2012: {it ? '43.412 galassie' : '43,412 galaxies'}</li>
    <li><A h="https://www.sdss.org/dr16/algorithms/qso_catalog/" c="SDSS DR16Q" />, Lyke et al. 2020: {it ? '40.584 quasar (un campione del catalogo)' : '40,584 quasars (a sample of the catalogue)'}</li>
    <li><A h="https://exoplanetarchive.ipac.caltech.edu" c="NASA Exoplanet Archive" />: {it ? '6.451 pianeti in 4.842 sistemi' : '6,451 planets in 4,842 systems'}</li>
    <li>{it ? 'Galassie, nebulose e buchi neri sono disegnati da calcoli in tempo reale, non da fotografie. La sfera ai confini dell’universo osservabile è illustrativa.' : 'Galaxies, nebulae and black holes are drawn by real-time computation, not photographs. The sphere at the edge of the observable universe is illustrative.'}</li>
    <li>NASA / JPL / USGS / LPI / JHUAPL / SwRI, {it ? 'pubblico dominio: Io, Europa, Encelado, Rea, Giapeto, Tritone, Plutone, Caronte (zone mai fotografate riempite)' : 'public domain: Io, Europa, Enceladus, Rhea, Iapetus, Triton, Pluto, Charon (never-imaged areas filled in)'}</li>
    <li>{it ? 'Ganimede' : 'Ganymede'}: <A h="https://commons.wikimedia.org/wiki/File:Map_of_Ganymede_by_Bj%C3%B6rn_J%C3%B3nsson.jpg" c="Björn Jónsson" /></li>
    <li>{it ? 'Callisto' : 'Callisto'}: <A h="https://commons.wikimedia.org/wiki/File:Callisto_map_by_Askaniy.png" c="Askaniy" />, CC BY-SA 3.0</li>
    <li><A h="https://github.com/cosinekitty/astronomy" c="Astronomy Engine" /> (MIT), <A h="https://threejs.org" c="Three.js" /> (MIT), Archivo (OFL)</li></ul><p>{t(lang, 'exposure')}</p><button className="btn" onClick={() => ref.current?.close()}>{t(lang, 'close')}</button></dialog>
}
