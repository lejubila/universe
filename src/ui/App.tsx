import { BeltCard } from './Belt'
import { BELTS, IT_NAMES } from '../data/belts'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useCallback, type RefObject, type ReactNode, type PointerEvent as PE } from 'react'
import { Engine, Quality, RATES, View } from '../engine/engine'
import { BODIES, BodyDef } from '../data/bodies'
import { canInstall, install, onInstall } from '../install'
import { canKeep, copySize, drop, keep, kept, onKept, renewCopy, showCopy } from '../offline'
import { Tell, canTell, comeBack, hush, latest, onUpdate, refresh, settle, tellMe } from '../update'
import { DEEP, DEEP_DETAILS, EVENTS, Ev, RS_SUN } from '../data/deep'
import { DAY_MAX, DAY_MIN, YG, lookback, zOf } from '../sim/cosmos'
import { CONSTELLATIONS, DETAILS, STAR_NOTES, starType } from '../data/details'
import { Entry, Story, entries } from '../data/stories'
import { TOURS } from '../data/tours'
import { JOURNEYS } from '../data/journeys'
import { derive, lightTime } from '../data/physics'
import { Era, ageOf, eraOf } from '../data/epochs'
import { DEM_BODIES } from '../engine/terrain'
import { SHOTS } from '../data/ground'
import { PHOTOS, PICS, thumbUrl } from '../data/missions'
import { CRAFT } from '../data/craft'
import type { L } from '../data/bodies'
import { Pano, shotDate } from './Pano'
import { Heaven, HeavenCard } from './Heaven'
import { Pointing, firstPlace } from './Night'
import { alone, useCanBack, useStep } from './nav'
import { useScenes } from './scene'
import { useAwake } from './awake'
import { CONS, NICK } from '../data/constellations'
import { FLIGHTS } from '../data/flights'
import { PLACE_BODIES, PLACE_TYPES, Place, VEILED, isEarthly, loadPlaces, placeName } from '../data/places'
import type { ShipId } from '../sim/voyage'
import { Key, Lang, big, fmtDate, fmtDist, fmtDur, fmtMass, fmtSpeed, num, t } from '../i18n'

/** The version seen at the last visit: a newer one marks Settings until its changes are opened. A first visit has nothing to catch up on. */
const SEEN = (() => { const k = 'version', s = localStorage.getItem(k); if (!s) try { localStorage.setItem(k, __VERSION__) } catch { /* private mode */ } return s ?? __VERSION__ })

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

let listed: Entry[] | null = null
const allStories = (e: Engine) => listed ??= entries(BODIES, id => e.bodies.get(id)!.R0!)
const storyOf = (e: Engine, x: Entry): Story | undefined => { const rec = x.star && e.stars.find(s => s.n === x.star), id = rec ? e.ensureStar(rec) : x.body, all = e.stories(id); return all.find(s => s.id === x.id) ?? all.find(s => s.kind === x.kind) }
const playEntry = (e: Engine, x: Entry) => { const s = storyOf(e, x); if (s) e.play(s) }
/** The next birth or end after a date; past the last one it starts over. */
const nextOf = (e: Engine, kind: Entry['kind'], after: number, not = '') => { const a = allStories(e).filter(x => x.kind === kind && x.id !== not); return a.find(x => x.at > after) ?? a[0] }

export function App() {
  const cv = useRef<HTMLCanvasElement>(null), lb = useRef<HTMLDivElement>(null), [eng, setEng] = useState<Engine | null>(null), [err, setErr] = useState<Key | null>(null)
  const [lang, setLang] = useState<Lang>(() => (q.get('lang') ?? /\/(it|en)\/(?:index\.html)?$/.exec(location.pathname)?.[1] ?? store.get('lang') ?? (navigator.language.startsWith('it') ? 'it' : 'en')) === 'it' ? 'it' : 'en')
  useEffect(() => {
    let e: Engine, dead = false; const qual = (q.get('q') ?? store.get('quality') ?? (matchMedia('(pointer:coarse)').matches ? 'low' : 'med')) as Quality
    try { e = new Engine(cv.current!, lb.current!, ['low', 'med', 'high'].includes(qual) ? qual : 'med') } catch (x) { console.error(x); setErr('noGl'); return }
    e.sound.on = store.get('sound') !== '0'; e.lang = lang; e.follow = store.get('follow') !== '0'; e.names = store.get('names') !== '0'; e.sky.lines = store.get('lines') === '1'; e.sky.borders = store.get('borders') === '1'; e.belts.shown = store.get('belts') !== '0'; e.pics = store.get('tourPics') !== '0'; e.adaptive = store.get('adaptive') !== '0'; e.cap30 = store.get('cap30') === '1'; e.autoQ = !q.get('q') && !store.get('quality'); e.chain = store.get('chain') === '1'; e.load().then(() => { if (dead) return; (window as any).__universe = e; setEng(e); const b = comeBack(); e.deep.load().then(() => { (window as any).__deep = true; if (!b) return; const s = /^hyg(\d+)$/.exec(b.focus), id = s ? e.ensureStar(e.starRec(+s[1])) : b.focus; if (Math.abs(b.day - (Date.now() - 946728000000) / 864e5) > 1) e.setDay(b.day); if (id !== 'earth' && e.bodies.has(id) && e.bodies.get(id)!.def.kind !== 'probe') e.flyTo(id) }, x => console.error('deep-sky catalogues', x)) }).catch(x => { console.error(x); setErr('loadFail') })
    return () => { dead = true; e.dispose() }
  }, [])
  useEffect(() => { document.documentElement.lang = lang; document.title = lang === 'it' ? 'Universe: esplora l’universo in 3D' : 'Universe: explore the universe in 3D'; store.set('lang', lang); eng?.set({ lang }) }, [lang, eng])
  return <main><canvas ref={cv} /><div ref={lb} className="labels" aria-hidden />
    {err ? <p className="boot" role="alert">{t(lang, err)}</p> : eng ? <Hud e={eng} lang={lang} setLang={setLang} /> : <p className="boot">{t(lang, 'loading')}</p>}</main>
}

function Hud({ e, lang, setLang }: { e: Engine; lang: Lang; setLang: (l: Lang) => void }) {
  const v = useSyncExternalStore(e.subscribe, e.getView), inst = useSyncExternalStore(onInstall, canInstall), next = useSyncExternalStore(onUpdate, latest), [later, setLater] = useState<string | null>(null), [tell, setTell] = useState<Tell>('off'), copy = useSyncExternalStore(onKept, kept), [size, setSize] = useState(0), [trip, setTrip] = useState<string | null>(null), [menu, setMenu] = useState(false), [credits, setCredits] = useState(false), [news, setNews] = useState(false), [fresh, setFresh] = useState(() => { try { return SEEN() !== __VERSION__ } catch { return false } }), [eras, setEras] = useState(false), [tours, setTours] = useState(false), [miss, setMiss] = useState(false), [bad, setBad] = useState(false), [shot, setShot] = useState<string | null>(null), held0 = useRef(false), closeShot = useCallback(() => { setShot(null); if (held0.current) { held0.current = false; const f = e.getView().film; if (f?.paused && !f.done) e.pauseFilm() } }, [e]), pano = v.tour ? v.tour.shot : shot ?? undefined, sky = !!v.sky && !v.tour, film = !!v.film || !!v.tour || sky
  // in a tour a photograph fades away, over the next scene already on its way; while it covers everything the scene is not drawn
  const [held, setHeld] = useState<string>(), bye = v.tour && !pano ? held : undefined
  useEffect(() => { e.photo = false; const h = setTimeout(() => { setHeld(pano); e.photo = !!pano }, 700); if (pano) setHeld(pano); return () => { clearTimeout(h); e.photo = false } }, [pano, e])
  const [info, setInfo] = useState(() => (store.get('info') ?? (innerWidth <= 760 ? '0' : '1')) === '1'), showInfo = (x: boolean) => { setInfo(x); store.set('info', x ? '1' : '0'); if (x) openPad(false) }
  const [padBtn, setPadBtn] = useState(() => (store.get('padBtn') ?? (matchMedia('(pointer:coarse)').matches ? '1' : '0')) === '1'), [pad, setPad] = useState(() => store.get('pad') === '1'), openPad = (x: boolean) => { setPad(x); store.set('pad', x ? '1' : '0'); if (x && info) { setInfo(false); store.set('info', '0') } }
  const [star, setStar] = useState(false), heaven = (id?: string) => { setTrip(null); setEras(false); setMenu(false); setStar(innerWidth > 760); e.sky.open(id) }, tonight = () => { heaven(); setStar(false); firstPlace(e, lang).finally(() => e.sky.setMode('night')) }, pointing = !!v.sky?.night && ['wait', 'on', 'loose'].includes(v.sky.night.feel)
  const flying = v.voyage?.state === 'flying', arrived = v.voyage?.state === 'arrived'
  const go = (id: string) => { setTrip(null); e.flyTo(id) }, renew = () => refresh(v.focus, v.day)
  useEffect(() => { if (!canKeep()) return; showCopy().catch(() => {}); const h = setTimeout(() => { renewCopy().catch(x => console.warn('copy', x)) }, 8000); return () => clearTimeout(h) }, []); useEffect(() => { if (menu && canKeep() && !size && copy.state === 'off') copySize().then(setSize) }, [menu])
  useEffect(() => { if (canTell() && store.get('tell') === '1') settle(lang).then(x => { setTell(x ? 'on' : 'off'); if (!x) store.set('tell', '0') }, () => {}) }, [lang])
  const mission = (id: string) => { setTrip(null); setMiss(false); setTours(false); setEras(false); setMenu(false); setBad(false); e.mission(id).catch(x => { console.error(x); setBad(true); setTimeout(() => setBad(false), 6000) }) }
  const piloting = !!v.pilot, startPilot = () => { setTrip(null); e.sound.unlock(); e.pilot() }, sound = (x: boolean) => { store.set('sound', x ? '1' : '0'); e.setSound(x) }
  e.onShot = id => { const f = e.getView().film; if (f && !f.paused && !f.done && !v.tour) { held0.current = true; e.pauseFilm() } setShot(id) } // the story waits while a photograph is open
  const mine = JOURNEYS.find(j => j.id === (v.film?.kind === 'mission' ? v.film.body : v.focus))?.pics.map(p => p[0])
  e.onPick = id => { if (!flying) { if (trip !== null) setTrip(id); else go(id) } }
  useScenes(e, v); const back = useCanBack() && alone(), small = innerWidth <= 760
  useStep(credits, () => setCredits(false)); useStep(news, () => setNews(false)); useStep(tours, () => setTours(false)); useStep(miss, () => setMiss(false)); useStep(menu, () => setMenu(false)); useStep(eras, () => setEras(false)); useStep(!!shot && !v.tour, closeShot); useStep(info && small && !film && !flying && !piloting, () => showInfo(false)); useStep(star && small && sky, () => setStar(false)); useStep(pointing, () => { e.sky.night.sensors.stop(); e.sky.night.target = null; e.emit() })
  useEffect(() => { // addresses that open something: see docs/TECNICHE.md, section 13
    const g = q.get('go') ?? q.get('story') ?? q.get('trip') ?? q.get('fly'), m = q.get('mission'), c = q.get('con'), tr = q.get('tour'), night = (then?: () => void) => { heaven(); setStar(false); firstPlace(e, lang).finally(() => { e.sky.setMode('night'); then?.() }) }
    if (g) { let n = 0; const h = setInterval(() => { if (!e.bodies.has(g)) { if (n++ > 60) clearInterval(h); return } clearInterval(h); if (q.has('story')) { const s = e.stories(g), f = s.find(x => x.id === q.get('film')) ?? s[0]; if (f) e.play(f) } else if (q.has('trip')) openTrip(g); else if (q.has('fly') && FLIGHTS[g]) e.flyLow(g, FLIGHTS[g][Number(q.get('n')) || 0] ?? FLIGHTS[g][0]); else if (g !== e.getView().focus) e.flyTo(g) }, 250); return () => clearInterval(h) }
    if (m && JOURNEYS.some(j => j.id === m)) mission(m); else if (tr && TOURS.some(x => x.id === tr)) { const h = setInterval(() => { if (e.deep.hip) { clearInterval(h); e.playTour(tr) } }, 250); return () => clearInterval(h) } else if (q.has('tours')) setTours(true); else if (BELTS.some(b => b.id === q.get('belt'))) { const r = q.get('rock'); if (r) e.belts.loadNames().then(l => { const k = l.findIndex(x => x === r || x.startsWith(r + ' ')); return k < 0 ? e.showBelt(q.get('belt') as 'main' | 'kuiper') : e.showRock(k) }).catch(x => console.warn('belts', x)); else e.showBelt(q.get('belt') as 'main' | 'kuiper') }
    else if (c && CONS.some(x => x.id === c)) heaven(c); else if (q.has('sky')) heaven(); else if (q.has('zodiac')) { heaven(); e.sky.setMode('sun') } else if (q.has('night')) night(); else if (q.has('calendar')) night(() => setTimeout(() => (document.querySelector('.almanacbtn') as HTMLElement | null)?.click(), 400))
    else if (q.has('eclipse')) night(() => { const d = (Date.parse(q.get('eclipse')!) - 946728000000) / 864e5; if (isFinite(d)) import('../sim/events').then(x => { const v = x.skyEvents(e.sky.night.lat, e.sky.night.lon, d, 1).find(y => (y.kind === 'solar' || y.kind === 'lunar') && y.day < d + 1.5); if (v) e.sky.show(v); else { e.sky.night.time(d + .5); e.emit() } }, x => console.error(x)) }) }, [])
  const planning = trip !== null && !v.voyage, inFlight = !!v.voyage && !!v.ship || piloting
  useEffect(() => { if (sky) return; const f = () => { const m = innerWidth <= 760; if (v.sky) e.frame(0, m ? -.17 : -.15, m ? .19 : .25); else if (m) e.frame(0, film ? -.2 : planning ? -.28 : inFlight ? -.1 : eras ? -.19 : info ? -.24 : -.04); else e.frame(planning ? .13 : inFlight || film || !info ? 0 : -.08, piloting ? -.17 : inFlight || film ? -.1 : eras ? -.14 : 0) }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [planning, inFlight, piloting, info, eras, e, film, sky, !!v.sky])
  const openTrip = (dest: string) => { e.sound.unlock(); setTrip(dest === v.focus ? (v.focus === 'proxima' ? 'sun' : 'proxima') : dest); e.park(e.ship?.id ?? 'torch') }
  const closeTrip = () => { setTrip(null); e.leaveShip() }; useStep(trip !== null && !flying, closeTrip)
  useEffect(() => { const k = (x: KeyboardEvent) => { if (piloting) { if (x.key === 'Escape') { setMenu(false); setCredits(false) } return } if ((x.target as HTMLElement).closest('input,select,button')) { if (x.key !== 'Escape') return } if (x.key === ' ') { x.preventDefault(); if (flying) e.togglePause(); else if (sky) e.sky.play(); else if (v.tour) e.pauseTour(); else if (v.film) e.pauseFilm(); else e.toggleTime() } if (x.key === 'Escape') { setMenu(false); setCredits(false); setEras(false); if (v.sky) e.closeSky(); else if (film) e.stopFilm(); if (trip !== null) closeTrip() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  const arrow = back && trip === null && !(pano ?? bye)
  return <>
    {padBtn && pad && !info && !eras && !piloting && trip === null && !v.voyage && !film && <Pad e={e} lang={lang} />}
    {!flying && !piloting && !pointing && trip === null && <Finder e={e} v={v} lang={lang} go={go} tours={() => setTours(true)} missions={() => setMiss(true)} mission={mission} heaven={heaven} tonight={tonight} shift={arrow} />}
    {bad && <div className="panel gone" role="alert"><p>{t(lang, 'missionBad')}</p></div>}
    {v.gone && !v.voyage && !sky && <div className="panel gone" role="status"><p>{t(lang, 'gone', nm(e, v.focus, lang))}</p><Tales e={e} id={v.focus} lang={lang} /></div>}
    {arrow && <button className="btn backbtn" aria-label={t(lang, 'goBack')} title={t(lang, 'goBack')} onClick={() => history.back()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg></button>}
    <div className="tools">
      {!(arrow && small) && <div className="seg" role="group" aria-label={t(lang, 'language')}>{(['it', 'en'] as Lang[]).map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>}
      {padBtn && !piloting && trip === null && !v.voyage && !film && <button className="btn icon" aria-pressed={pad && !info} title={t(lang, 'pad')} aria-label={t(lang, 'pad')} onClick={() => openPad(!(pad && !info))}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M9.8 4.7 12 2.5l2.2 2.2M9.8 19.3l2.2 2.2 2.2-2.2M4.7 9.8 2.5 12l2.2 2.2M19.3 9.8l2.2 2.2-2.2 2.2" /></svg></button>}
      <button className={'btn' + (fresh ? ' fresh' : '')} aria-expanded={menu} onClick={() => setMenu(!menu)}>{t(lang, 'settings')}</button>
      {menu && <div className="panel menu">
        <label><input type="checkbox" checked={v.labels} onChange={x => e.set({ labels: x.target.checked })} />{t(lang, 'labels')}</label>
        <label><input type="checkbox" checked={v.orbits} onChange={x => e.set({ orbits: x.target.checked })} />{t(lang, 'orbits')}</label>
        <label><input type="checkbox" checked={v.belts} onChange={x => { store.set('belts', x.target.checked ? '1' : '0'); e.belts.shown = x.target.checked; e.set({}) }} />{t(lang, 'belts')}</label>
        <label><input type="checkbox" checked={v.names} onChange={x => { store.set('names', x.target.checked ? '1' : '0'); e.set({ names: x.target.checked }) }} />{t(lang, 'names')}</label>
        <label><input type="checkbox" checked={v.lines} onChange={x => { store.set('lines', x.target.checked ? '1' : '0'); e.sky.lines = x.target.checked; e.set({}) }} />{t(lang, 'conLines')}</label>
        <label><input type="checkbox" checked={v.sound} onChange={x => sound(x.target.checked)} />{t(lang, 'sound')}</label>
        <label><input type="checkbox" checked={v.follow} onChange={x => { store.set('follow', x.target.checked ? '1' : '0'); e.set({ follow: x.target.checked }) }} />{t(lang, 'follow')}</label>
        <div className="row"><span>{t(lang, 'quality')}</span><div className="seg">{(['low', 'med', 'high'] as Quality[]).map(k => <button key={k} aria-pressed={v.quality === k} onClick={() => { store.set('quality', k); e.set({ quality: k }) }}>{t(lang, k)}</button>)}</div></div>
        <label title={t(lang, 'adaptiveTip')}><input type="checkbox" checked={v.adaptive} onChange={x => { store.set('adaptive', x.target.checked ? '1' : '0'); e.set({ adaptive: x.target.checked }) }} />{t(lang, 'adaptive')}</label>
        <label title={t(lang, v.capAuto && !v.cap ? 'capAuto' : 'capTip')}><input type="checkbox" checked={v.cap || v.capAuto} onChange={x => { store.set('cap30', x.target.checked ? '1' : '0'); e.set({ cap30: x.target.checked }) }} />{t(lang, 'cap')}</label>
        <label title={t(lang, 'padTip')}><input type="checkbox" checked={padBtn} onChange={x => { store.set('padBtn', x.target.checked ? '1' : '0'); setPadBtn(x.target.checked); if (!x.target.checked) openPad(false) }} />{t(lang, 'pad')}</label>
        {canKeep() && <label title={t(lang, 'offTip')}><input type="checkbox" checked={copy.state === 'ready' || copy.state === 'loading'} disabled={copy.state === 'loading'} onChange={x => { if (x.target.checked) void keep(); else drop(tell === 'on').catch(y => console.warn('copy', y)) }} />{t(lang, 'off')}{copy.state === 'off' && size > 0 ? ` (${Math.round(size / 1e6)} MB)` : ''}</label>}{copy.state === 'loading' ? <><progress value={copy.part} max={1} aria-label={t(lang, 'offLoading')} /><p>{t(lang, 'offLoading')} {Math.round(copy.part * 100)}%</p></> : copy.state !== 'off' && <p>{t(lang, copy.state === 'ready' ? 'offReady' : copy.state === 'full' ? 'offFull' : 'offFailed')}</p>}
        {canTell() && <label title={t(lang, 'tellTip')}><input type="checkbox" checked={tell === 'on'} onChange={x => { if (x.target.checked) tellMe(lang).then(r => { setTell(r); store.set('tell', r === 'on' ? '1' : '0') }); else { setTell('off'); store.set('tell', '0'); hush().catch(() => {}) } }} />{t(lang, 'tell')}</label>}{tell !== 'off' && <p>{t(lang, tell === 'on' ? 'tellTip' : tell === 'install' ? 'tellInstall' : tell === 'denied' ? 'tellDenied' : 'tellFailed')}</p>}
        {next && <div className="row"><button className="btn" onClick={renew}>{t(lang, 'updateTo', next)}</button></div>}
        {inst && <div className="row"><button className="btn" onClick={() => { install(); setMenu(false) }}>{t(lang, 'install')}</button></div>}<p>{t(lang, 'drawn', e.drawn.join(' × '))}</p><p>{t(lang, 'help')}.</p><div className="row ver"><span>{t(lang, 'version', __VERSION__)}</span><button className={'link' + (fresh ? ' fresh' : '')} onClick={() => { setNews(true); setMenu(false); setFresh(false); store.set('version', __VERSION__) }}>{t(lang, 'news')}</button><button className="link" onClick={() => { setCredits(true); setMenu(false) }}>{t(lang, 'credits')}</button></div></div>}
    </div>
    {trip !== null && !v.voyage && <Planner e={e} v={v} lang={lang} dest={trip} setDest={setTrip} close={closeTrip} launched={() => setTrip(null)} pilot={startPilot} />}
    {v.pilot && <Pilot e={e} v={v} lang={lang} auto={() => openTrip(v.pilot!.aim ?? v.focus)} />}
    {v.voyage && (flying || arrived && v.ship) && <Flight e={e} v={v} lang={lang} go={go} pilot={startPilot} />}
    {(pano ?? bye) && <Pano id={(pano ?? bye)!} bye={!pano} lang={lang} tour={!!v.tour} close={closeShot} show={setShot} list={mine} />}
    {v.tour ? <Guide e={e} v={v} lang={lang} more={() => setTours(true)} /> : v.film && (v.film.kind === 'mission' ? <Mission e={e} v={v} lang={lang} more={() => setMiss(true)} /> : <Film e={e} v={v} lang={lang} />)}
    {sky && pointing && <Pointing e={e} v={v} lang={lang} />}{sky && !pointing && <Heaven e={e} v={v} lang={lang} open={star} setOpen={setStar} close={() => e.closeSky()} />}{sky && star && !pointing && <HeavenCard e={e} v={v} lang={lang} setOpen={setStar} go={go} />}
    {!film && !v.ship && trip === null && (e.bodies.get(v.focus)?.def.kind === 'probe' ? <Probe e={e} v={v} lang={lang} play={() => mission(v.focus)} jump={i => { const id = v.focus; let n = 0; const go = () => { if (e.getView().film?.body === id) e.chapter(i); else if (n++ < 100) setTimeout(go, 50) }; go() }} open={info} setOpen={showInfo} eras={eras} /> : v.belt ? <BeltCard e={e} v={v} lang={lang} open={info} setOpen={showInfo} eras={eras} /> : <Card key="card" heaven={heaven} eras={eras} e={e} v={v} lang={lang} travel={openTrip} open={info} setOpen={showInfo} />)}
    {!film && !flying && trip === null && !v.ship && <Time e={e} v={v} lang={lang} open={eras} setOpen={setEras} />}
    {next && later !== next && !film && !sky && !flying && !piloting && trip === null && !pano && !menu && !eras && <div className="panel update" role="status"><p>{t(lang, 'updateOut', next)}</p><button className="go" onClick={renew}>{t(lang, 'update')}</button><button className="btn" onClick={() => setLater(next)}>{t(lang, 'later')}</button></div>}
    {credits && <Credits lang={lang} close={() => setCredits(false)} />}
    {tours && <Tours e={e} lang={lang} close={() => setTours(false)} play={id => { setTours(false); setEras(false); setMenu(false); e.playTour(id) }} />}
    {miss && <Missions lang={lang} close={() => setMiss(false)} play={mission} />}
    {news && <News lang={lang} close={() => setNews(false)} />}
  </>
}

const AUk = 149597870.7, LYk = 9.4607304725808e12, PCk = 3.0856775814913673e13
const SCALES: [Key, string, number][] = [['sc0', 'sun', 75 * AUk], ['sc1', 'sun', 45 * LYk], ['sc2', 'milkyway', 1.25e5 * LYk], ['sc3', 'milkyway', 2.3e6 * LYk], ['sc4', 'milkyway', 1.3e11 * LYk]]
const pickAny = (e: Engine) => { const D = e.deep, r = Math.random(), any = (n: number) => Math.floor(Math.random() * n); return r < .35 && D.sys.length ? D.ensureSystem(any(D.sys.length)) : r < .65 && D.gal ? D.ensureGalaxy(any(D.gal.n)) : r < .75 && D.qso ? D.ensureQuasar(any(D.qso.n)) : DEEP[any(DEEP.length)].id }
const low = new WeakMap<string[], string[]>()
/** Case-insensitive search in a catalogue's name list. */
const find = (names: string[] | undefined, k: string, n: number) => { if (!names || k.length < 2) return []; let l = low.get(names); if (!l) low.set(names, l = names.map(s => s.toLowerCase())); const out: number[] = []; for (let i = 0; i < l.length && out.length < n; i++) if (l[i].includes(k)) out.push(i); return out }
const KINDS: [string, Key][] = [['all', 'allKinds'], ['planet', 'kPlanets'], ['moon', 'kMoons'], ['dwarf', 'kDwarfs'], ['small', 'small'], ['star', 'nearStars'], ['exo', 'worlds'], ['nebula', 'nebulae'], ['galaxy', 'galaxies'], ['hole', 'holes'], ['con', 'cons'], ['mission', 'missions'], ['place', 'places']]
function Finder({ e, v, lang, go, tours, missions, mission, heaven, tonight, shift }: { shift: boolean; tonight: () => void; heaven: (id?: string) => void; missions: () => void; mission: (id: string) => void; tours: () => void; e: Engine; v: View; lang: Lang; go: (id: string) => void }) {
  const [s, setS] = useState(''), [only, setOnly] = useState('all'), strip = useRef<HTMLDivElement>(null), is = (...x: string[]) => only === 'all' || x.includes(only), one = only !== 'all', [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => { const f = (x: PointerEvent) => { if (!box.current?.contains(x.target as Node)) setOpen(false) }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f) }, [])
  const pick = (id: string) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); go(id) }, k = s.trim().toLowerCase()
  const [all, setAll] = useState<[string, Place][] | null>(null), long = k.length >= 3, goPlace = (id: string, p: Place) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); e.visitPlace(p, id) }
  useEffect(() => { if (!(long || only === 'place') || all) return; let on = true; Promise.all([...PLACE_BODIES].map(id => loadPlaces(id).then(l => l.map(p => [id, p] as [string, Place]), () => []))).then(x => { if (on) setAll(x.flat()) }); return () => { on = false } }, [long, only])
  const spots = is('place') && (long || only === 'place') && all ? all.filter(([, p]) => !k || p[0].toLowerCase().includes(k) || !!p[6] && p[6].toLowerCase().includes(k)).map(x => ({ x, s: (placeName(x[1], lang).toLowerCase().startsWith(k) ? 1e9 : 0) + x[1][4] })).sort((a, b) => b.s - a.s).slice(0, one ? 60 : 8).map(o => o.x) : []
  const bodies = BODIES.filter(b => is(b.reach ? 'small' : b.kind)).filter(b => !k || b.name.it.toLowerCase().includes(k) || b.name.en.toLowerCase().includes(k)), deep = DEEP.filter(b => is(b.kind)).filter(b => !k || b.name.it.toLowerCase().includes(k) || b.name.en.toLowerCase().includes(k) || b.kind === 'hole' && 'buco nero black hole'.includes(k)), of = (x: string) => deep.filter(b => b.kind === x)
  const D = e.deep, sysNames = useMemo(() => D.sys.map(s => s[0]), [v.cat]), sys = !is('exo') ? [] : k ? find(sysNames, k, one ? 60 : 10) : one ? sysNames.map((_, i) => i).slice(0, 80) : ['TRAPPIST-1', 'Kepler-90', 'TOI-700', '55 Cnc', 'HR 8799', 'Kepler-186', 'WASP-12'].map(n => sysNames.indexOf(n)).filter(i => i >= 0), gals = is('galaxy') ? find(D.gal?.names, k, one ? 60 : 10) : [], qsos = is('galaxy', 'hole') && k.length > 3 ? find(D.qso?.names, k.replace(/^sdss ?j?/, ''), 6) : [], hm = /^hip ?(\d+)$/.exec(k), hip = is('star') && hm && D.hip ? D.hip.indexOf(+hm[1]) : -1
  const stars = !is('star') ? [] : e.stars.filter(x => x.n !== 'Proxima Centauri' && (k ? x.n.toLowerCase().includes(k) : one || x.m < .6)).sort((a, b) => a.m - b.m).slice(0, one ? 80 : 14), jour = is('mission') ? JOURNEYS.filter(j => !k || (j.name.it + j.name.en + ' missioni missions sonde probes').toLowerCase().includes(k)) : []
  const cons = is('con') && (k ? k.length > 1 : one) ? CONS.filter(c => !k || (c.name.it + '|' + c.latin + '|' + NICK[c.id]).toLowerCase().includes(k)).sort((a, b) => a.name[lang].localeCompare(b.name[lang])) : [], sky = (id: string) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); heaven(id) }
  const belts = is('small') ? BELTS.filter(b => !k || (b.name.it + '|' + b.name.en + '|' + b.alt).toLowerCase().includes(k)) : [], seek = is('small') && (k.length > 2 || /^\d+$/.test(k)); useEffect(() => { if (seek) e.belts.loadNames().then(() => e.emit(), x => console.warn('belts', x)) }, [seek]); const rocks = seek && e.belts.names ? [...new Set([...Object.entries(IT_NAMES).filter(([n]) => n.startsWith(k)).flatMap(([, n]) => e.belts.names!.findIndex(x => x.endsWith(' ' + n))).filter(i => i >= 0), ...find(e.belts.names, k, one ? 60 : 6)])] : [], leave = (f: () => void) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); f() }, rock = (i: number) => leave(() => { e.showRock(i).catch(x => console.warn('belts', x)) })
  const fly = (id: string) => { setOpen(false); setS(''); (document.activeElement as HTMLElement)?.blur(); mission(id) }
  const group = (title: Key, l: typeof BODIES) => l.length > 0 && <section><h3>{t(lang, title)}</h3>{l.map(b => <button key={b.id} className={b.parent && b.parent !== 'proxima' ? 'sub' : ''} onClick={() => pick(b.id)}><span>{b.name[lang]}</span><small>{t(lang, b.kind)}</small></button>)}</section>
  const px = (b: { id: string }) => b.id.startsWith('proxima')
  return <div className={'finder' + (shift ? ' shift' : '')} ref={box} onKeyDown={x => { if (x.key === 'Escape') setOpen(false); if (x.key === 'Enter' && (x.target as HTMLElement).tagName === 'INPUT' && k) { if (bodies[0]) pick(bodies[0].id); else if (deep[0]) pick(deep[0].id); else if (stars[0]) pick(e.ensureStar(stars[0])); else if (hip > 0) pick(e.ensureStar(e.starRec(hip))); else if (sys[0] !== undefined) pick(D.ensureSystem(sys[0])); else if (gals[0] !== undefined) pick(D.ensureGalaxy(gals[0])); else if (qsos[0] !== undefined) pick(D.ensureQuasar(qsos[0])); else if (cons[0]) sky(cons[0].id); else if (jour[0]) fly(jour[0].id); else if (belts[0]) leave(() => e.showBelt(belts[0].id)); else if (rocks[0] !== undefined) rock(rocks[0]); else if (spots[0]) goPlace(...spots[0]) } }}>
    <input type="search" value={s} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} onFocus={() => setOpen(true)} onChange={x => { setS(x.target.value); setOpen(true) }} />
    <div className="scales" role="group" aria-label={t(lang, 'scales')}><button className="btn tourbtn" onClick={() => { setOpen(false); tours() }}>{t(lang, 'tours')}</button><button className="btn tourbtn" onClick={() => { setOpen(false); missions() }}>{t(lang, 'missions')}</button><button className="btn tourbtn" onClick={() => { setOpen(false); heaven() }}>{t(lang, 'cons')}</button><button className="btn tourbtn" onClick={() => { setOpen(false); tonight() }}>{t(lang, 'nightSky')}</button>{SCALES.map(([n, id, d]) => <button key={n} className="btn" onClick={() => { setOpen(false); e.flyTo(id, d) }}>{t(lang, n)}</button>)}<button className="btn" disabled={!v.cat} onClick={() => { setOpen(false); go(pickAny(e)) }}>{t(lang, 'surprise')}</button></div>
    {open && <div className="panel list"><Strip box={strip} cls="kinds" label={t(lang, 'filter')}>{KINDS.map(([id, n]) => <button key={id} aria-pressed={only === id} onClick={() => setOnly(id)}>{t(lang, n)}</button>)}</Strip>{group('holes', of('hole'))}{group('galaxies', of('galaxy'))}{group('nebulae', of('nebula'))}{group('solar', bodies.filter(b => !px(b) && !b.reach))}{group('small', bodies.filter(b => !!b.reach))}{belts.length + rocks.length > 0 && <section><h3>{t(lang, 'belts')}</h3>{belts.map(b => <button key={b.id} onClick={() => leave(() => e.showBelt(b.id))}><span>{b.name[lang]}</span><small>{b.kind[lang]}</small></button>)}{rocks.map(i => <button key={'r' + i} className="sub" onClick={() => rock(i)}><span>{e.belts.names![i]}</span><small>{t(lang, 'beltObj')}</small></button>)}</section>}{group('proximaSys', bodies.filter(px))}
      {(stars.length > 0 || hip > 0) && <section><h3>{t(lang, 'nearStars')}</h3>{stars.map(x => <button key={x.i} onClick={() => pick(e.ensureStar(x))}><span>{x.n}</span><small>{fmtDist(lang, Math.hypot(...x.p) * 3.0856775814913673e13)}</small></button>)}{hip > 0 && <button onClick={() => pick(e.ensureStar(e.starRec(hip)))}><span>HIP {hm![1]}</span><small>{t(lang, 'star')}</small></button>}</section>}
      {sys.length > 0 && <section><h3>{t(lang, 'worlds')}</h3>{sys.map(i => <button key={i} onClick={() => pick(D.ensureSystem(i))}><span>{D.sys[i][0]}</span><small>{D.sys[i][7].length} {t(lang, D.sys[i][7].length === 1 ? 'exo' : 'exos').toLowerCase()}</small></button>)}</section>}
      {gals.length + qsos.length > 0 && <section><h3>{t(lang, 'catalog')}</h3>{gals.map(i => <button key={i} onClick={() => pick(D.ensureGalaxy(i))}><span>{D.gal!.names[i]}</span><small>{t(lang, 'galaxy')}</small></button>)}{qsos.map(i => <button key={'q' + i} onClick={() => pick(D.ensureQuasar(i))}><span>J{D.qso!.names[i]}</span><small>{t(lang, 'quasar')}</small></button>)}</section>}
      {cons.length > 0 && <section><h3>{t(lang, 'cons')}</h3>{cons.map(c => <button key={c.id} onClick={() => sky(c.id)}><span>{c.name[lang]}</span><small>{lang === 'it' ? c.latin : NICK[c.id]}</small></button>)}</section>}
      {jour.length > 0 && <section><h3>{t(lang, 'missions')}</h3>{jour.map(j => <button key={j.id} onClick={() => fly(j.id)}><span>{j.name[lang]}</span><small>{j.years}</small></button>)}</section>}
      {only === 'place' && !k && <p>{t(lang, 'typePlace')}</p>}{spots.length > 0 && <section><h3>{t(lang, 'places')}</h3>{spots.map(([id, p]) => <button key={id + p[0] + p[2]} onClick={() => goPlace(id, p)}><span>{placeName(p, lang)}</span><small>{PLACE_TYPES[p[1]]?.[lang] ?? p[1]} · {nm(e, id, lang)}</small></button>)}</section>}
      {!bodies.length && !stars.length && !deep.length && !sys.length && !gals.length && !qsos.length && hip < 1 && !spots.length && !jour.length && !cons.length && !(only === 'place' && !k && all) && <p>{(long || only === 'place') && !all ? t(lang, 'loadingPlaces') : t(lang, 'noResults')}</p>}</div>}</div>
}

/** Mouse wheel on an element. React's own handler cannot stop the page from reacting, hence the direct listener. */
function useWheel<T extends HTMLElement>(f: (d: number, x: WheelEvent, el: T) => void) {
  const fn = useRef(f); fn.current = f
  return useCallback((el: T | null) => { if (!el) return; const h = (x: WheelEvent) => { if (x.ctrlKey) return; const k = x.deltaMode === 1 ? 33 : x.deltaMode === 2 ? 400 : 1; fn.current((Math.abs(x.deltaX) > Math.abs(x.deltaY) ? x.deltaX : x.deltaY) * k, x, el) }; el.addEventListener('wheel', h, { passive: false }); return () => el.removeEventListener('wheel', h) }, [])
}
/** Wheel as steps: one per notch, whatever the mouse; small touchpad movements add up. Up is +1. */
function useSteps<T extends HTMLElement>(f: (n: number) => void) {
  const acc = useRef(0), last = useRef(0)
  return useWheel<T>((d, x) => { x.preventDefault(); if (x.timeStamp - last.current > 400 || acc.current * d < 0) acc.current = 0; last.current = x.timeStamp; acc.current += Math.max(-60, Math.min(60, d)); if (Math.abs(acc.current) >= 50) { const n = -Math.sign(acc.current); acc.current = 0; f(n) } })
}
/** A row of buttons that the wheel scrolls sideways. */
function Strip({ box, children, cls = 'events', label }: { box: RefObject<HTMLDivElement | null>; children: ReactNode; cls?: string; label?: string }) {
  const to = useRef(0), at = useRef(-1e9), w = useWheel<HTMLDivElement>((d, x, el) => { const max = el.scrollWidth - el.clientWidth; if (max <= 0) return; x.preventDefault(); if (x.timeStamp - at.current > 350) to.current = el.scrollLeft; at.current = x.timeStamp; to.current = Math.max(0, Math.min(max, to.current + d * 1.6)); el.scrollTo({ left: to.current, behavior: Math.abs(d) < 40 ? 'instant' : 'smooth' }) })
  return <div className={cls} role={label && 'group'} aria-label={label} ref={useCallback((el: HTMLDivElement | null) => { box.current = el; const off = w(el); return () => { off?.(); box.current = null } }, [box, w])}>{children}</div>
}
function Card({ e, v, lang, travel, open, setOpen, eras, heaven }: { heaven: (id: string) => void; eras: boolean; e: Engine; v: View; lang: Lang; travel: (id: string) => void; open: boolean; setOpen: (x: boolean) => void }) {
  const b = e.bodies.get(v.focus)!, d = b.def, rows: [Key, React.ReactNode][] = [], own = !!b.fixed, [tab, setTab] = useState(0), { era, age } = eraNow(e, v.focus, v.day / YG), stage = b.form?.star?.stage, dead = stage === 'blast' || stage === 'neutron' || stage === 'hole' || stage === 'dwarf', places = PLACE_BODIES.has(d.id), tb = tab === 2 && !places ? 0 : tab
  if (!open) return <div className={'panel mini' + (eras ? ' under' : '')}><b>{d.name[lang]}</b>{era && <small className="era">{era.name[lang]}</small>}<button className="btn" aria-expanded={false} onClick={() => setOpen(true)}>{t(lang, 'showInfo')}</button><button className="go" disabled={v.gone} onClick={() => travel(d.id)}>{t(lang, 'travel')}</button>{!v.gone && <Tales e={e} id={d.id} lang={lang} />}</div>
  const x = DETAILS[d.id] ?? DEEP_DETAILS[d.id], dp = d.deep, host = d.parent ? e.bodies.get(d.parent)!.def : undefined, grown = d.kind === 'star' || dp ? 1 : d.R / b.R0!, p = derive(grown === 1 ? d : { ...d, mass: d.mass && d.mass * grown ** 3, g: d.g && d.g * grown }, host), sysId = d.kind === 'star' ? b.star ? e.deep.sysByStar.get(b.star.i) : d.id.startsWith('sys') ? +d.id.slice(3) : undefined : undefined, star = d.kind === 'star', exo = d.kind === 'exo', deg = (n: number) => `${num(lang, n)} °C`, est = own ? ` (${t(lang, 'estimated')})` : exo ? ` (${t(lang, 'assumed')})` : '', ch = (s: string) => lang === 'it' ? s : s.replace(/(\d),(\d)/g, '$1.$2')
  const groups: [Key, typeof rows][] = [[dp?.hole ? 'gHole' : dp?.gal ? 'gGal' : dp?.neb ? 'gNeb' : 'gPhys', []], ['gOrbit', []], ['gEnv', []], ['gObs', []]], [phys, orb, env, obs] = groups.map(g => g[1])
  if (dp) {
    const g = dp.gal, M = d.R / RS_SUN, z = dp.z ?? (dp.far ? zOf(dp.ly / 3.26156e6) : 0)
    if (dp.hole) { const T = 6.17e-8 / M, ev = Math.log10(2.1e67) + 3 * Math.log10(M); phys.push(['mass', t(lang, 'sunMass', big(lang, M)[0]) + (dp.est ? ` (${t(lang, 'assumed')})` : '')], ['horizon', fmtDist(lang, d.R * 2)], ['photon', fmtDist(lang, d.R * 1.5)], ['isco', fmtDist(lang, d.R * 3)], ['hawking', <>{num(lang, T / 10 ** Math.floor(Math.log10(T)))} × 10<sup>{num(lang, Math.floor(Math.log10(T)))}</sup> K</>], ['evap', <>~10<sup>{Math.round(ev)}</sup> {t(lang, 'years')}</>]); if (v.hr > 1) orb.push(['horizons', num(lang, v.hr)], ['slow', `${num(lang, (1 - Math.sqrt(1 - 1 / v.hr)) * 100, 2)}%`]) }
    else phys.push(['diameter', fmtDist(lang, d.R * 2)])
    if (g) phys.push(['shape', t(lang, g.type ? `gt${g.type}` as Key : g.bar > .25 ? 'gtb' : 'gt0')])
    if (dp.far) { obs.push(['lookback', t(lang, 'ago', fmtDur(lang, lookback(z) * 1e9 * 31557600))]); if (dp.ly > 3e7) obs.push(['recession', fmtSpeed(lang, 67.66 * dp.ly / 3.26156e6)], ['redshift', num(lang, z)]) }
  } else phys.push(['radius', fmtDist(lang, d.R) + (exo && d.exo && !d.exo.rEst ? '' : est)])
  if (d.exo) obs.push(['foundIn', String(d.exo.year)], ['method', method(lang, d.exo.how)])
  if (d.mass && !dp?.hole) { const m = fmtMass(lang, d.mass * grown ** 3); phys.push([d.exo ? 'massBest' : exo ? 'minMass' : 'mass', <>{m.m} × 10<sup>{m.e}</sup> kg{era && star && (dead || stage === 'giant') ? ` (${t(lang, 'today')})` : ''}</>]) }
  if (p.density) phys.push(['density', `${num(lang, p.density)} kg/m³`]); if (d.g) phys.push(['gravity', `${num(lang, d.g * grown)} m/s² (${num(lang, p.earthG!, 2)} g)`]); if (p.vesc) phys.push(['vesc', `${num(lang, p.vesc)} km/s`]); if (p.lum) phys.push(['luminosity', t(lang, 'ofSun', num(lang, p.lum, 2)) + est])
  const today = era && !star && !dp ? ` (${t(lang, 'today')})` : ''
  if (age !== undefined) phys.unshift(['ageNow', <>{fmtDur(lang, age * 1e9 * 31557600)}{(star ? b.life?.est : g0(d)) ? ` (${t(lang, 'estimated')})` : ''}</>])
  if (d.day) orb.push(['day', fmtDur(lang, d.day * 3600) + today + (d.id === 'venus' || d.id === 'uranus' || d.id === 'pluto' ? ` (${t(lang, 'retro')})` : '')]); if (d.year) orb.push(['year', fmtDur(lang, d.year * 86400)]); if (d.dist) orb.push(['orbit', fmtDist(lang, d.dist)])
  if (p.vorb) orb.push(['vorb', `${num(lang, p.vorb)} km/s`]); if (x?.ecc !== undefined) orb.push(['ecc', num(lang, x.ecc, 2)]); if (x?.tilt !== undefined) orb.push(['tilt', `${num(lang, x.tilt)}°`]); if (x?.moons !== undefined) orb.push(['moons', num(lang, x.moons) + today])
  const lit = p.light && p.light * hostLum(e, d)
  if (d.temp !== undefined) env.push([star ? 'surface' : 'temp', deg(star ? +d.temp.toPrecision(2) : d.temp) + (own ? est : today)]); if (x?.min !== undefined && x.max !== undefined) env.push(['range', `${num(lang, x.min)} / ${num(lang, x.max, 4)} °C` + today]); if (x?.air) env.push(['air', ch(x.air) + today]); if (x?.bar) env.push(['pressure', (x.bar < .001 ? `${num(lang, x.bar * 1e5)} Pa` : `${num(lang, x.bar)} bar`) + today]); if (lit && (d.id !== 'earth' || today)) env.push(['sunlight', t(lang, 'ofEarth', num(lang, lit, 2))]); if (!star && !exo && !dp) env.push(['albedo', `${num(lang, d.albedo * 100, 2)}%` + today])
  if (b.star) { if (CONSTELLATIONS[b.star.c]) { const id = b.star.c; obs.push(['constellation', <button className="link" onClick={() => heaven(id)}>{CONS.find(c => c.id === id)!.name[lang]}</button>]) }; obs.push(['magnitude', num(lang, b.star.m)], ['absMag', num(lang, b.star.M)]); if (b.star.s) obs.push(['spectral', b.star.s]) }
  if (d.id !== 'earth') obs.push(['fromEarth', fmtDist(lang, v.earth)], ...(dp?.far ? [] : [['lightTime', fmtDur(lang, lightTime(v.earth))]] as typeof rows)); obs.push(['altitude', fmtDist(lang, v.alt)])
  const texts: [Key, string][] = x ? (['made', 'notable', 'explored'] as const).filter(k => k !== 'made' || !dp).map(k => [k, x[k][lang]]) : []
  if (d.id === 'sun') texts.splice(Math.max(0, texts.length - 1), 0, ['sunColour', t(lang, 'sunColourText')])
  if (dp?.gal && d.id !== 'milkyway') texts.push(['within', t(lang, 'withinText')])
  if (DEM_BODIES.has(d.id)) texts.push(['lowFly', t(lang, d.id === 'mars' ? 'lowFlyMars' : d.id === 'mercury' ? 'lowFlyMercury' : d.id === 'earth' ? 'lowFlyEarth' : 'lowFlyText')])
  if (dp?.hole) texts.unshift(['whatHole', t(lang, dp.hole.disc ? 'holeText' : 'darkHole')])
  if (star && host) texts.push(...(dead ? [] : [['kindOf', starType(d.kelvin!, d.R / 695700).map(s => s[lang]).join(' ')]] as [Key, string][]), ['lookBack', t(lang, 'lookText', fmtDur(lang, lightTime(Math.hypot(...host.deep!.pos))))])
  if (own) { const n = b.star && STAR_NOTES[b.star.n]; if (n) texts.push(['story', n[lang]]); texts.push(...(dead ? [] : [['kindOf', starType(d.kelvin!, d.R / 695700).map(s => s[lang]).join(' ')]] as [Key, string][]), ['lookBack', t(lang, 'lookText', fmtDur(lang, lightTime(Math.hypot(...b.fixed!))))]) }
  const lead = d.desc[lang] || t(lang, dp?.gal ? 'genGal' : dp?.hole ? 'genQso' : d.exo ? 'genExo' : sysId !== undefined && !b.star ? 'genSys' : 'starDesc')
  const kids = [...e.bodies.values()].filter(o => o.def.parent === d.id && (d.kind === 'star' && d.id !== 'sun' || d.kind === 'hole')), core: Record<string, string> = { milkyway: 'sgra', m87: 'm87bh', sgra: 'milkyway', m87bh: 'm87' }
  return <article className={'panel card' + (eras ? ' under' : '')}><header><button className="btn hide" aria-expanded onClick={() => setOpen(false)}>{t(lang, 'hideInfo')}</button><h1 className={d.name[lang].length > 18 ? 'long' : ''}>{d.name[lang]}</h1><p>{t(lang, d.kind)}{d.hypo && <em>{t(lang, 'hypo')}</em>}</p></header>
    <div className="seg tabs" role="group">{(['tabInfo', 'tabData', 'tabPlaces'] as const).slice(0, places ? 3 : 2).map((k, i) => <button key={k} aria-pressed={tb === i} onClick={() => setTab(i)}>{t(lang, k)}</button>)}</div>
    <div className="scroll" key={d.id + tb} tabIndex={0}>{tb === 2 ? <Places e={e} id={d.id} lang={lang} off={v.gone} /> : tb === 0 ? <>{era && <EraNote era={era} lang={lang} />}<p className="lead">{lead}</p>{PHOTOS.some(p => p.body === d.id) && <section><h2>{t(lang, 'photos')}</h2><div className="thumbs">{PHOTOS.filter(p => p.body === d.id).map(p => <button key={p.id} onClick={() => e.onShot(p.id)}><img src={thumbUrl(p)} alt="" width="112" height="75" loading="lazy" /><span>{p.name[lang]}</span></button>)}</div></section>}{(kids.length > 0 || core[d.id]) && <section><h2>{t(lang, kids.length && d.kind === 'star' ? 'planetsOf' : 'goTo')}</h2><div className="kids">{(core[d.id] ? [e.bodies.get(core[d.id])!] : kids).map(o => <button key={o.def.id} className="btn" onClick={() => e.flyTo(o.def.id)}>{o.def.name[lang]}</button>)}</div></section>}{BELTS.some(b => b.bodies.includes(d.id) || d.id === 'sun') && !v.gone && <section><h2>{t(lang, 'belts')}</h2><div className="kids">{BELTS.filter(b => b.bodies.includes(d.id) || d.id === 'sun').map(b => <button key={b.id} className="btn" onClick={() => e.showBelt(b.id)}>{b.name[lang]}</button>)}</div></section>}{host && host.id !== 'sun' && host.kind !== 'planet' && <p className="kids"><button className="btn" onClick={() => e.flyTo(host.id)}>{host.name[lang]}</button></p>}{texts.map(([k, s]) => <section key={k}><h2>{t(lang, k)}</h2><p>{s}</p></section>)}{FLIGHTS[d.id] && <section><h2>{t(lang, 'flights')}</h2><p className="note">{t(lang, 'flightsNote')}</p><ul className="places">{FLIGHTS[d.id].map(f => <li key={f.name.en}><button disabled={v.gone} onClick={() => e.flyLow(d.id, f)}><b>{f.name[lang]}</b><small>{f.text[lang]}</small></button></li>)}</ul></section>}{SHOTS.some(s => s.body === d.id) && <section><h2>{t(lang, 'shots')}</h2><p className="note">{t(lang, 'shotsNote')}</p><ul className="places">{SHOTS.filter(s => s.body === d.id).map(s => <li key={s.id}><button disabled={v.gone} onClick={() => e.visitShot(s)}><b>{s.mission[lang]}</b><small>{s.name[lang]}<br />{shotDate(s, lang)}</small></button></li>)}</ul></section>}</>
      : groups.filter(g => g[1].length).map(([k, r]) => <section key={k}><h2>{t(lang, k)}</h2><dl>{r.map(([n, c]) => <div key={n}><dt>{t(lang, n)}</dt><dd>{c}</dd></div>)}</dl></section>)}</div>
    {!v.gone && <Tales e={e} id={d.id} lang={lang} />}<button className="go" disabled={v.gone} onClick={() => travel(d.id)}>{t(lang, 'travel')}</button></article>
}

/** Size of a place as text: diameter for IAU names, height or population on Earth. */
function placeSize(p: Place, lang: Lang) { if (!isEarthly(p)) return `${num(lang, p[4], p[4] < 10 ? 2 : 3)} km`; const x = p[7] ?? 0; return p[1] === 'pk' || p[1] === 'dp' ? (x ? `${num(lang, x, 4)} m` : '') : (p[1] === 'cc' || p[1] === 'ci') && x > 1e4 ? t(lang, 'people', big(lang, x, 2)[0]) : '' }
/** The named places of a body: search, filter by type, a tap flies there. */
function Places({ e, id, lang, off }: { e: Engine; id: string; lang: Lang; off: boolean }) {
  const [list, setList] = useState<Place[] | null>(null), [q, setQ] = useState(''), [type, setType] = useState(''), [open, setOpen] = useState(''), [n, setN] = useState(50)
  useEffect(() => { let on = true; setList(null); loadPlaces(id).then(p => { if (on) setList(p) }, () => { if (on) setList([]) }); return () => { on = false } }, [id])
  const types = useMemo(() => { const c = new Map<string, number>(); for (const p of list ?? []) c.set(p[1], (c.get(p[1]) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1]) }, [list])
  if (!list) return <p>{t(lang, 'loadingPlaces')}</p>
  const k = q.trim().toLowerCase(), shown = list.filter(p => (!type || p[1] === type) && (!k || p[0].toLowerCase().includes(k) || !!p[6] && p[6].toLowerCase().includes(k)))
  return <>
    <p className="note">{t(lang, id === 'earth' ? 'placesEarth' : 'placesIau', num(lang, list.length, 5))}{VEILED.has(id) ? ' ' + t(lang, 'veiled') : ''}{e.bodies.get(id)?.def.hypo ? ' ' + t(lang, 'hypoPlaces') : ''}</p>
    <div className="pfind"><input type="search" value={q} placeholder={t(lang, 'findPlace')} aria-label={t(lang, 'findPlace')} onChange={x => { setQ(x.target.value); setN(50) }} />
      <select value={type} aria-label={t(lang, 'placeType')} onChange={x => { setType(x.target.value); setN(50) }}><option value="">{t(lang, 'allTypes')}</option>{types.map(([c, m]) => <option key={c} value={c}>{PLACE_TYPES[c]?.[lang] ?? c} ({num(lang, m, 5)})</option>)}</select></div>
    {shown.length ? <ul className="places">{shown.slice(0, n).map(p => { const key = p[0] + p[2] + p[3], sz = placeSize(p, lang); return <li key={key}><button disabled={off} onClick={() => { e.visitPlace(p); setOpen(key) }}><b>{placeName(p, lang)}</b><small>{PLACE_TYPES[p[1]]?.[lang] ?? p[1]}{sz ? ' · ' + sz : ''}</small></button>
      {open === key && p[5] && <p className="origin">{t(lang, 'nameFrom')}: {p[5]}</p>}</li> })}</ul> : <p>{t(lang, 'noResults')}</p>}
    {shown.length > n && <button className="btn" onClick={() => setN(n + 100)}>{t(lang, 'more', num(lang, shown.length - n, 5))}</button>}
  </>
}
/** The phase a body is in at time g (Gyr from now), and its age then. */
function eraNow(e: Engine, id: string, g: number): { era: Era | null; age?: number } {
  const b = e.bodies.get(id)!, d = b.def, h = d.kind === 'star' || d.deep ? undefined : e.bodies.get(e.starOf(id))!, solar = h?.def.id === 'sun'
  const a = b.orb?.a ?? (solar ? e.bodies.get(d.parent ?? id)!.def.dist : d.dist), x = { id, kind: d.kind, g, form: b.form, life: b.life, t0: b.birth?.t0, a, host: h && { stage: h.form?.star?.stage, L: (h.def.R / 695700) ** 2 * (h.def.kelvin! / 5772) ** 4, sun: solar } }
  return { era: b.gone ? null : eraOf(x), age: ageOf(x) }
}
/** Light of a body's star relative to its value today, which the catalogue figures assume. */
const hostLum = (e: Engine, d: BodyDef) => { const h = e.bodies.get(e.starOf(d.id))!; return h.def.kind === 'star' && h.K0 ? (h.def.R / h.R0!) ** 2 * (h.def.kelvin! / h.K0) ** 4 : 1 }
/** Exoplanet ages follow their star's, which is usually a guess. */
const g0 = (d: BodyDef) => d.kind === 'exo'
function EraNote({ era, lang }: { era: Era; lang: Lang }) {
  return <section className="era"><h2>{t(lang, 'thisEra')}: {era.name[lang]}{era.est && <em>{t(lang, 'eraEst')}</em>}</h2><p>{era.text[lang]}</p><p className="note">{t(lang, 'eraNote')}</p></section>
}

/** Buttons that replay what is known about the beginning and end of a body. */
function Tales({ e, id, lang }: { e: Engine; id: string; lang: Lang }) {
  const l = e.stories(id); return l.length ? <div className="kids tales"><span>{t(lang, 'watch')}</span>{l.map(s => <button key={s.id} className="btn" onClick={() => e.play(s)}>{s.name.en === nm(e, id, 'en') ? '' : s.name[lang] + ': '}{s.kind === 'pass' ? s.title[lang] : t(lang, s.kind === 'birth' ? 'birthOf' : s.title.en === 'Transformation' ? 'changeOf' : 'endOf')}</button>)}</div> : null
}
function Film({ e, v, lang }: { e: Engine; v: View; lang: Lang }) {
  const f = v.film!, s = f.steps[f.step], d = fmtDate(lang, v.day), own = allStories(e).find(x => x.id === f.id) ?? allStories(e).find(x => x.star && x.kind === f.kind && x.name[lang] === f.name[lang]), [auto, setAuto] = useState(e.chain), [left, setLeft] = useState(0), next = nextOf(e, f.kind === 'pass' ? 'birth' : f.kind, own ? own.at : v.day / YG, own?.id)
  const set = (x: boolean) => { e.chain = x; store.set('chain', x ? '1' : '0'); setAuto(x) }, go = () => playEntry(e, next)
  useEffect(() => { if (!f.done || !auto || f.kind === 'pass') { setLeft(0); return } let n = 4; setLeft(n); const h = setInterval(() => { if (--n) setLeft(n); else { clearInterval(h); go() } }, 1000); return () => clearInterval(h) }, [f.done, auto, f.id])
  return <section className="panel flight film" aria-label={`${f.name[lang]}, ${f.title[lang]}`}><header><h2>{f.name[lang]}</h2><p>{f.title[lang]}{f.est ? `, ${t(lang, 'estDate')}` : ''}</p><p className="when"><b>{d.date}</b>{f.since > 1 / 24 && <span>{t(lang, 'since', fmtDur(lang, f.since * 86400))}</span>}</p></header>
    <div className="tale" aria-live="polite"><h3>{f.step + 1}. {s.name[lang]}</h3><p>{s.text[lang]}</p></div>
    <progress value={f.f} max={1} aria-label={t(lang, 'progress')} />
    <div className="acts"><button className="btn" onClick={() => e.pauseFilm()}>{t(lang, f.done ? 'replay' : f.paused ? 'resume' : 'pause')}</button><button className="btn" disabled={!f.step} onClick={() => e.chapter(f.step - 1)}>{t(lang, 'back')}</button><button className="btn" disabled={f.step === f.steps.length - 1} onClick={() => e.chapter(f.step + 1)}>{t(lang, 'forward')}</button>
      {f.kind !== 'pass' && <><button className="go" onClick={go}>{left > 0 ? t(lang, 'startsIn', next.name[lang]).replace('{y}', String(left)) : `${t(lang, f.kind === 'birth' ? 'nextBirth' : 'nextEnd')}: ${next.name[lang]}`}</button><label><input type="checkbox" checked={auto} onChange={x => set(x.target.checked)} />{t(lang, 'chain')}</label></>}<button className="btn" onClick={() => e.stopFilm()}>{t(lang, 'close')}</button></div></section>
}

const METHODS: Record<string, string> = { Transit: 'Transito', 'Radial Velocity': 'Velocità radiale', Imaging: 'Immagine diretta', Microlensing: 'Microlente gravitazionale', 'Transit Timing Variations': 'Variazioni dei transiti', Astrometry: 'Astrometria' }
const method = (l: Lang, m: string) => l === 'it' ? METHODS[m] ?? m : m
const NOW = () => (Date.now() - 946728000000) / 864e5, P = (d: number) => Math.asinh((d - NOW()) / 365.25), P0 = P(DAY_MIN), P1 = P(DAY_MAX)
function Eras({ e, v, lang, close }: { e: Engine; v: View; lang: Lang; close: () => void }) {
  const [tab, setTab] = useState<'eras' | 'birth' | 'end'>('eras'), [ev, setEv] = useState<Ev | null>(null), y = 2000 + v.day / 365.25, box = useRef<HTMLDivElement>(null), when = (x: Ev) => x.id === 'now' ? '' : fmtDate(lang, x.gyr !== undefined ? x.gyr * YG : x.day!).date
  const list = tab === 'eras' ? [] : allStories(e).filter(x => x.kind === tab), next = tab === 'eras' ? null : nextOf(e, tab, v.day / YG)
  useEffect(() => { const c = box.current, b = c?.querySelector<HTMLElement>(tab === 'eras' ? '[data-id=now]' : '[data-next]'); if (c && b) c.scrollLeft = b.offsetLeft - c.offsetLeft - c.clientWidth / 2 }, [tab])
  const iso = y > 1 && y < 9999 ? new Date(946728000000 + v.day * 864e5).toISOString().slice(0, 10) : ''
  const jump = (p: number) => { setEv(null); e.setDay(Math.abs(p) < .12 ? NOW() : NOW() + Math.sinh(p) * 365.25) }, cosmic = useSteps<HTMLInputElement>(n => jump(Math.max(P0, Math.min(P1, (Math.round(P(e.day) * 4) + n) / 4))))
  return <section className="panel eras"><header><h2>{t(lang, 'travelTime')}</h2><label className="pick">{t(lang, 'pickDate')}<input type="date" min="0001-01-01" max="9998-12-31" value={iso} onChange={x => { const d = Date.parse(x.target.value + 'T12:00:00Z'); if (Number.isFinite(d)) { setEv(null); e.goTo((d - 946728000000) / 864e5, 1) } }} /></label><button className="btn" onClick={close}>{t(lang, 'close')}</button></header>
    <input ref={cosmic} type="range" min={P0} max={P1} step={.01} value={P(v.day)} aria-label={t(lang, 'cosmicTime')} aria-valuetext={fmtDate(lang, v.day).date} onChange={x => jump(+x.target.value)} />
    <div className="row"><div className="seg" role="group">{(['eras', 'birth', 'end'] as const).map(k => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t(lang, k === 'eras' ? 'eras' : k === 'birth' ? 'births' : 'ends')}</button>)}</div>{next && <button className="go" onClick={() => playEntry(e, next)}>{t(lang, tab === 'birth' ? 'nextBirth' : 'nextEnd')}: {next.name[lang]}</button>}</div>
    {tab !== 'eras' ? <Strip box={box} key={tab}>{list.map(x => <button key={x.id} className="btn" data-next={x === next ? '' : undefined} onClick={() => playEntry(e, x)}><b>{x.name[lang]}</b><small>{fmtDate(lang, x.at * YG).date}</small></button>)}</Strip>
    : <Strip box={box} key="eras">{EVENTS.map(x => <button key={x.id} data-id={x.id} className="btn" aria-pressed={ev?.id === x.id} onClick={b => { setEv(x); e.event(x); const c = box.current!, o = b.currentTarget; c.scrollTo({ left: o.offsetLeft - c.offsetLeft - (c.clientWidth - o.offsetWidth) / 2, behavior: 'smooth' }) }}><b>{x.name[lang]}</b><small>{when(x)}</small></button>)}</Strip>}
    {tab === 'eras' && ev && <p>{ev.text[lang]}</p>}</section>
}
function Time({ e, v, lang, open, setOpen }: { e: Engine; v: View; lang: Lang; open: boolean; setOpen: (x: boolean) => void }) {
  const i = RATES.indexOf(v.rate), d = fmtDate(lang, v.day), a = Math.abs(v.rate), u: [Key, number] = a >= 31557600 ? ['year_', a / 31557600] : a >= 2592000 ? ['month', a / 2592000] : a >= 86400 ? ['dayU', a / 86400] : a >= 3600 ? ['hour', a / 3600] : ['minute', a / 60]
  const txt = v.rate === 0 ? t(lang, 'paused') : v.rate === 1 ? t(lang, 'realtime') : `${v.rate < 0 ? '−' : ''}${u[1] > 1.5 ? fmtDur(lang, a) : `1 ${t(lang, u[0])}`} ${t(lang, 'perSec')}`
  const bar = useSteps<HTMLDivElement>(n => { const k = RATES.indexOf(e.rate); e.set({ rate: RATES[Math.max(0, Math.min(RATES.length - 1, (k < 0 ? RATES.indexOf(1) : k) + n))] }) })
  return <>{open && <Eras e={e} v={v} lang={lang} close={() => setOpen(false)} />}<div className="time panel" ref={bar}><div className="date"><b>{d.date}</b><span>{d.time}</span></div><button className="btn pp" aria-label={t(lang, v.rate ? 'stopTime' : 'runTime')} title={t(lang, v.rate ? 'stopTime' : 'runTime')} onClick={() => e.toggleTime()}><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden><path d={v.rate ? 'M3 2h3.5v12H3zM9.500 2H13v12H9.500z' : 'M4 2l10 6-10 6z'} /></svg></button><input type="range" min={0} max={RATES.length - 1} value={i} aria-label={t(lang, 'timeSpeed')} aria-valuetext={txt} onChange={x => e.set({ rate: RATES[+x.target.value] })} /><span className="rate">{txt}</span><button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>{t(lang, 'eras')}</button><button className="btn" onClick={() => e.now()}>{t(lang, 'now')}</button></div></>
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

/** The changelog, kept in English in CHANGELOG.md and loaded only when asked for. */
function News({ lang, close }: { lang: Lang; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [md, setMd] = useState<string | null>(null)
  useEffect(() => { ref.current?.showModal(); import('../../CHANGELOG.md?raw').then(m => setMd(m.default)).catch(() => setMd('')) }, [])
  const out: ReactNode[] = []; let items: string[] = []
  const flush = () => { if (items.length) out.push(<ul key={out.length}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>); items = [] }
  for (const l of (md ?? '').split('\n')) {
    const v = l.match(/^## \[(.+?)\] - (.+)/), h = l.match(/^### (.+)/)
    if (l.startsWith('- ')) { items.push(l.slice(2)); continue } flush()
    if (v) out.push(<h3 key={out.length}>{v[1]} <small>{new Date(v[2]).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</small></h3>); else if (h) out.push(<h4 key={out.length}>{h[1]}</h4>)
  } flush()
  return <dialog ref={ref} className="panel credits news" onClose={close}><header><h2>{t(lang, 'news')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{t(lang, 'newsNote')}</p>{md === null ? <p>…</p> : out}<button className="btn" onClick={() => ref.current?.close()}>{t(lang, 'close')}</button></dialog>
}

function Credits({ lang, close }: { lang: Lang; close: () => void }) {
  const it = lang === 'it', ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  const A = ({ h, c }: { h: string; c: string }) => <a href={h} target="_blank" rel="noreferrer">{c}</a>
  return <dialog ref={ref} className="panel credits" onClose={close}><h2>{t(lang, 'credits')}</h2><p className="dev">{it ? 'Universe è ideato e sviluppato da' : 'Universe is conceived and developed by'} <b>David Bigagli</b> (lejubila).</p><p className="dev"><a className="site" href="https://universe.4allis.it/" target="_blank" rel="noreferrer">universe.4allis.it</a><br />{it ? 'Codice, segnalazioni e proposte su' : 'Code, reports and proposals on'} <A h="https://github.com/lejubila/universe" c="GitHub" />. {it ? 'Le schede si leggono anche' : 'The cards can also be read'} <a href={it ? 'it/scopri/' : 'en/explore/'}>{it ? 'come pagine' : 'as pages'}</a>.</p><h3>{it ? 'Dati, immagini e strumenti' : 'Data, pictures and tools'}</h3><ul>
    <li><A h="https://www.solarsystemscope.com/textures/" c="Solar System Scope" />, CC BY 4.0: {it ? 'mappe di Sole, pianeti, Luna, pianeti nani, anelli e Via Lattea (convertite e, per la Via Lattea, elaborate)' : 'maps of the Sun, planets, Moon, dwarf planets, rings and Milky Way (converted and, for the Milky Way, processed)'}</li>
    <li>{it ? 'Foto delle missioni e dal suolo' : 'Mission photos and photos from the ground'}: <A h="https://images.nasa.gov" c="NASA Image and Video Library" />, <A h="https://esahubble.org/copyright/" c="ESA/Hubble" />, <A h="https://esawebb.org/copyright/" c="ESA/Webb" /> {it ? 'ed' : 'and'} <A h="https://www.eso.org/public/outreach/copyright/" c="ESO" /> {it ? '(CC BY 4.0, ridotte di dimensione)' : '(CC BY 4.0, reduced in size)'}, <A h="https://doi.org/10.17597/isas.darts/hyb2-00200" c="ISAS/JAXA, Hayabusa2 ONC" /> (CC BY 4.0); {it ? 'autore e pagina originale sono indicati accanto a ogni foto. L’uso non implica l’approvazione di questi enti.' : 'the author and the original page are given beside each photo. Their use does not imply endorsement by these organisations.'}</li>
    <li>{it ? 'Dettaglio da vicino, pubblico dominio' : 'Close-up detail, public domain'}: <A h="https://earthdata.nasa.gov/gibs" c="NASA GIBS, Blue Marble" /> {it ? '(Terra)' : '(Earth)'}, <A h="https://trek.nasa.gov/moon/" c="NASA Moon Trek, LRO WAC" /> {it ? '(Luna)' : '(Moon)'}, <A h="https://trek.nasa.gov/mars/" c="NASA Mars Trek / USGS, Viking" /> {it ? '(Marte)' : '(Mars)'}, <A h="https://trek.nasa.gov/mercury/" c="NASA Mercury Trek, MESSENGER MDIS" /> {it ? '(Mercurio)' : '(Mercury)'}, <A h="https://astrogeology.usgs.gov/search/map/ceres_dawn_fc_global_mosaic_140m" c="NASA/JPL/DLR Dawn FC, USGS" /> {it ? '(Cerere, anche mappa di base)' : '(Ceres, base map too)'}, <A h="https://astrogeology.usgs.gov/search" c="USGS Astrogeology, Galileo / Voyager / Cassini / New Horizons" /> {it ? '(Io, Ganimede, Callisto, Encelado, Plutone, Caronte)' : '(Io, Ganymede, Callisto, Enceladus, Pluto, Charon)'}; {it ? 'colori adattati alle mappe di base' : 'colours matched to the base maps'}</li>
    <li>{it ? 'Altezze per il volo radente, pubblico dominio' : 'Heights for low flight, public domain'}: <A h="https://astrogeology.usgs.gov/search/map/moon_lro_lola_dem_118m" c="NASA LRO LOLA / USGS" /> {it ? '(Luna)' : '(Moon)'}, <A h="https://astrogeology.usgs.gov/search/map/mars_mgs_mola_dem_463m" c="NASA MGS MOLA / USGS" /> {it ? '(Marte)' : '(Mars)'}, <A h="https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m" c="NASA MESSENGER / USGS" /> {it ? '(Mercurio)' : '(Mercury)'}, <A h="https://www.ncei.noaa.gov/products/etopo-global-relief-model" c="NOAA ETOPO 2022" /> {it ? '(Terra, terre e fondali)' : '(Earth, land and sea floor)'}</li>
    <li>{it ? 'Traiettorie delle missioni reali' : 'Paths of the real missions'}: <A h="https://ssd.jpl.nasa.gov/horizons/" c="NASA/JPL Horizons" />; {it ? 'Hayabusa2 attorno a Ryugu' : 'Hayabusa2 round Ryugu'}: <A h="https://doi.org/10.17597/isas.darts/hyb2-00600" c="ISAS/JAXA, DARTS" /> (CC BY 4.0); {it ? 'Apollo 11 ricostruita da noi dai dati del' : 'Apollo 11 rebuilt by us from the data in the'} <A h="https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf" c="Apollo 11 Mission Report" />{it ? ' e di' : ' and'} <A h="https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/SP-4029.htm" c="Apollo by the Numbers" /></li>
    <li>{it ? 'Modelli 3D delle sonde' : '3D models of the probes'}: <A h="https://github.com/nasa/NASA-3D-Resources" c="NASA 3D Resources" /> {it ? 'e' : 'and'} <A h="https://science.nasa.gov/resource/new-horizons-3d-model/" c="NASA Science" />{it ? ', alleggeriti; Hayabusa2 e Orion sono nostri, con dimensioni vere e dettagli semplificati.' : ', made lighter; Hayabusa2 and Orion are our own, with true sizes and simplified details.'}</li>
    <li>{it ? 'Forme e mappe di asteroidi e comete' : 'Shapes and maps of asteroids and comets'}: <A h="https://astrogeology.usgs.gov/search/map/vesta_dawn_fc_hamo_global_mosaic_60m" c="NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, Dawn" /> (Vesta), <A h="https://github.com/nasa/NASA-3D-Resources" c="NASA 3D Resources, NEAR" /> (Eros), <A h="https://svs.gsfc.nasa.gov/5069" c="NASA/Goddard/University of Arizona/CSA/York/MDA, OSIRIS-REx" /> (Bennu), <A h="https://pdssbn.astro.umd.edu/holdings/ro-c-multi-5-67p-shape-v2.0/dataset.html" c="Gaskell, Jorda et al., ESA/Rosetta/MPS for OSIRIS Team, NASA PDS" /> (67P), <A h="https://doi.org/10.26007/97r3-1e19" c="Porter et al. 2024, NASA PDS" /> (Arrokoth), <A h="https://data.darts.isas.jaxa.jp/pub/hayabusa2/paper/Watanabe_2019/" c="Watanabe et al. 2019, JAXA" /> (Ryugu); {it ? 'orbite, fascia degli asteroidi e fascia di Kuiper' : 'orbits, asteroid belt and Kuiper belt'}: <A h="https://ssd.jpl.nasa.gov/tools/sbdb_query.html" c="NASA/JPL Solar System Dynamics, Small-Body Database" />. {it ? 'Le foto NavCam di 67P sono dell’ESA, CC BY-SA 3.0 IGO.' : 'The NavCam photos of 67P are by ESA, CC BY-SA 3.0 IGO.'}</li>
    <li>{it ? 'Nomi dei luoghi, pubblico dominio' : 'Place names, public domain'}: <A h="https://planetarynames.wr.usgs.gov" c="IAU/USGS Gazetteer of Planetary Nomenclature" />, <A h="https://www.naturalearthdata.com" c="Natural Earth" /> {it ? '(Terra)' : '(Earth)'}</li>
    <li><A h="https://github.com/astronexus/HYG-Database" c="HYG Database 4.1" />, David Nash, CC BY-SA 4.0: {it ? '119.626 stelle' : '119,626 stars'}</li>
    <li>{it ? 'Linee e confini delle costellazioni' : 'Lines and borders of the constellations'}: <A h="https://github.com/Stellarium/stellarium/tree/master/skycultures/modern_iau" c="Stellarium" />, CC BY-SA 4.0, {it ? 'dalle figure di Sky & Telescope e IAU; distanze di dieci stelle dal' : 'from the figures by Sky & Telescope and the IAU; distances of ten stars from the'} <A h="https://gea.esac.esa.int/archive/" c="ESA Gaia Archive" /> {it ? 'o stimate' : 'or estimated'}</li>
    <li>{it ? 'Città del cielo di stasera' : 'Towns of tonight’s sky'}: <A h="https://www.geonames.org" c="GeoNames" />, CC BY 4.0, {it ? 'elenco ridotto' : 'shortened list'}</li>
    <li>{it ? 'Sciami di stelle cadenti' : 'Meteor showers'}: <A h="https://www.imo.net/resources/calendar/" c="International Meteor Organization" /></li>
    <li>{it ? 'Correzione della bussola' : 'Compass correction'}: <A h="https://www.ncei.noaa.gov/products/world-magnetic-model" c="World Magnetic Model 2025" />, NOAA / British Geological Survey, {it ? 'pubblico dominio' : 'public domain'}</li>
    <li><A h="https://tdc-www.harvard.edu/2mrs/" c="2MASS Redshift Survey" />, Huchra et al. 2012: {it ? '43.412 galassie' : '43,412 galaxies'}</li>
    <li><A h="https://www.sdss.org/dr16/algorithms/qso_catalog/" c="SDSS DR16Q" />, Lyke et al. 2020: {it ? '40.584 quasar (un campione del catalogo)' : '40,584 quasars (a sample of the catalogue)'}</li>
    <li><A h="https://exoplanetarchive.ipac.caltech.edu" c="NASA Exoplanet Archive" />: {it ? '6.451 pianeti in 4.842 sistemi' : '6,451 planets in 4,842 systems'}</li>
    <li>{it ? 'Galassie, nebulose e buchi neri sono disegnati da calcoli in tempo reale, non da fotografie. La sfera ai confini dell’universo osservabile è illustrativa.' : 'Galaxies, nebulae and black holes are drawn by real-time computation, not photographs. The sphere at the edge of the observable universe is illustrative.'}</li>
    <li>NASA / JPL / USGS / LPI / JHUAPL / SwRI, {it ? 'pubblico dominio: Io, Europa, Encelado, Rea, Giapeto, Tritone, Plutone, Caronte (zone mai fotografate riempite)' : 'public domain: Io, Europa, Enceladus, Rhea, Iapetus, Triton, Pluto, Charon (never-imaged areas filled in)'}</li>
    <li>{it ? 'Ganimede' : 'Ganymede'}: <A h="https://commons.wikimedia.org/wiki/File:Map_of_Ganymede_by_Bj%C3%B6rn_J%C3%B3nsson.jpg" c="Björn Jónsson" /></li>
    <li>{it ? 'Callisto' : 'Callisto'}: <A h="https://commons.wikimedia.org/wiki/File:Callisto_map_by_Askaniy.png" c="Askaniy" />, CC BY-SA 3.0</li>
    <li><A h="https://github.com/cosinekitty/astronomy" c="Astronomy Engine" /> (MIT), <A h="https://threejs.org" c="Three.js" /> (MIT), Archivo (OFL)</li></ul><p>{t(lang, 'exposure')}</p><button className="btn" onClick={() => ref.current?.close()}>{t(lang, 'close')}</button></dialog>
}

/** A round stick: reports where the thumb is, -1..1 on each axis, and springs back when let go. */
function Stick({ on, label }: { on: (x: number, y: number) => void, label: string }) {
  const [k, setK] = useState([0, 0]), put = (x: number, y: number) => { setK([x, y]); on(x, y) }
  const move = (ev: PE<HTMLDivElement>) => { const r = ev.currentTarget.getBoundingClientRect(), R = r.width / 2; let x = (ev.clientX - r.left - R) / R, y = (ev.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } put(Math.abs(x) < .08 ? 0 : x, Math.abs(y) < .08 ? 0 : y) }
  return <div className="stick" role="application" aria-label={label} title={label} onPointerDown={ev => { ev.currentTarget.setPointerCapture(ev.pointerId); move(ev) }} onPointerMove={ev => { if (ev.currentTarget.hasPointerCapture(ev.pointerId)) move(ev) }} onPointerUp={() => put(0, 0)} onPointerCancel={() => put(0, 0)} onLostPointerCapture={() => put(0, 0)}><i style={{ transform: `translate(${k[0] * 34}px,${k[1] * 34}px)` }} /></div>
}

/** A button that acts for as long as it is held. */
function Hold({ on, label, children }: { on: (x: boolean) => void, label: string, children: ReactNode }) {
  return <button className="btn" aria-label={label} title={label} onPointerDown={ev => { ev.currentTarget.setPointerCapture(ev.pointerId); on(true) }} onPointerUp={() => on(false)} onPointerCancel={() => on(false)} onLostPointerCapture={() => on(false)} onContextMenu={ev => ev.preventDefault()}>{children}</button>
}

/** On-screen controls for touch screens: move, look around, zoom, roll, straighten. They fade when left alone. */
function Pad({ e, lang }: { e: Engine, lang: Lang }) {
  const [dim, setDim] = useState(false), timer = useRef(0), wake = () => { setDim(false); clearTimeout(timer.current); timer.current = window.setTimeout(() => setDim(true), 4000) }
  useEffect(() => { wake(); return () => { clearTimeout(timer.current); Object.assign(e.pad, { move: [0, 0], look: [0, 0], zoom: 0, roll: 0 }) } }, [e])
  const [low, setLow] = useState<number>(); useEffect(() => { const f = () => { const t = Math.min(...[...document.querySelectorAll('.mini,.time')].map(x => x.getBoundingClientRect().top).filter(y => y > innerHeight / 2)); setLow(Number.isFinite(t) ? innerHeight - t + 10 : undefined) }; f(); const i = setInterval(f, 500); return () => clearInterval(i) }, []) // just above the panels at the bottom, whatever their height
  const p = e.pad
  return <div className={'pad' + (dim ? ' dim' : '')} style={{ bottom: low }} onPointerDown={wake} onPointerUp={wake}>
    <div className="side"><Stick label={t(lang, 'padMove')} on={(x, y) => { p.move = [x, y] }} /><div className="keys"><Hold label={t(lang, 'zoomIn')} on={x => { p.zoom = x ? 1 : 0 }}>+</Hold><Hold label={t(lang, 'zoomOut')} on={x => { p.zoom = x ? -1 : 0 }}>−</Hold></div></div>
    <div className="side"><div className="keys"><Hold label={t(lang, 'rollL')} on={x => { p.roll = x ? -1 : 0 }}>⟲</Hold><Hold label={t(lang, 'rollR')} on={x => { p.roll = x ? 1 : 0 }}>⟳</Hold><button className="btn" aria-label={t(lang, 'level')} title={t(lang, 'level')} onClick={() => e.level()}>⊙</button></div><Stick label={t(lang, 'padLook')} on={(x, y) => { p.look = [x, y] }} /></div>
  </div>
}

/** The list of real missions. */
function Missions({ lang, close, play }: { lang: Lang; close: () => void; play: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="panel credits news tours" onClose={close}><header><h2>{t(lang, 'missions')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{t(lang, 'missionsNote')}</p>
    {JOURNEYS.map(j => <button key={j.id} className="tour" onClick={() => play(j.id)}><b>{j.name[lang]}</b><small>{t(lang, 'missionLen', String(j.steps.length)).replace('{y}', j.years)}</small><span>{j.about[lang]}</span></button>)}</dialog>
}
type Where = { sun: number; earth: number; v: number }
const Telemetry = ({ p, lang }: { p: Where; lang: Lang }) => <dl className="tele">{([['fromSun', fmtDist(lang, p.sun)], ['farEarth', fmtDist(lang, p.earth)], ['probeSpeed', fmtSpeed(lang, p.v)], ['probeSignal', fmtDur(lang, p.earth / 299792.458)]] as [Key, string][]).map(([k, x]) => <div key={k}><dt>{t(lang, k)}</dt><dd>{x}</dd></div>)}</dl>
/** Commentary and controls of a real mission. */
function Mission({ e, v, lang, more }: { e: Engine; v: View; lang: Lang; more: () => void }) {
  const f = v.film!, s = f.steps[f.step], d = fmtDate(lang, v.day), pics = JOURNEYS.find(j => j.id === f.body)!.pics.filter(p => p[1] === f.step).map(p => PICS.find(x => x.id === p[0])!)
  const box = useRef<HTMLElement>(null)
  useEffect(() => { const el = box.current!, f = () => requestAnimationFrame(() => { if (!el.isConnected) return; const p = Math.max(.24, el.getBoundingClientRect().top / innerHeight); e.frame(0, (p + (innerWidth <= 760 ? .12 : .03)) / 2 - .5, (p - (innerWidth <= 760 ? .12 : .03)) / 2) }), o = new ResizeObserver(f); o.observe(el); addEventListener('resize', f); return () => { o.disconnect(); removeEventListener('resize', f) } }, [e]) // the probe stays in the part of the window left clear by this panel
  return <section ref={box} className="panel flight film mission" aria-label={f.name[lang]}><header><h2>{f.name[lang]}</h2><p>{t(lang, 'tourAt', String(f.step + 1)).replace('{y}', String(f.steps.length))}</p><p className="when"><b>{d.date}</b><span>{d.time}</span></p></header>
    <div className="tale" aria-live="polite"><h3>{s.name[lang]}</h3><p>{s.text[lang]}</p>{f.est && !f.step && <p className="note">{t(lang, 'pathEst')}</p>}</div>{pics.length > 0 && <div className="snaps" role="group" aria-label={t(lang, 'shotHere')}>{pics.map(p => <button key={p.id} onClick={() => e.onShot(p.id)}><img src={thumbUrl(p)} alt="" width="72" height="48" /><span>{p.name[lang]}</span></button>)}</div>}{f.probe && <Telemetry p={f.probe} lang={lang} />}
    <progress value={f.f} max={1} aria-label={t(lang, 'progress')} />
    <div className="acts"><button className="btn" onClick={() => e.pauseFilm()}>{t(lang, f.done ? 'replay' : f.paused ? 'resume' : 'pause')}</button><button className="btn" disabled={!f.step} onClick={() => e.chapter(f.step - 1)}>{t(lang, 'back')}</button><button className="btn" disabled={f.step === f.steps.length - 1} onClick={() => e.chapter(f.step + 1)}>{t(lang, 'forward')}</button><span className="seg pace" role="group" aria-label={t(lang, 'pace')}>{([[.25, '¼×'], [.5, '½×'], [1, '1×']] as [number, string][]).map(([x, n]) => <button key={x} aria-pressed={f.pace === x} title={t(lang, 'pace')} onClick={() => e.setPace(x)}>{n}</button>)}</span>{f.done && <button className="go" onClick={more}>{t(lang, 'otherMissions')}</button>}<button className="btn" onClick={() => e.ride(f.body)}>{t(lang, 'ride')}</button><button className="btn" onClick={() => e.stopFilm()}>{t(lang, 'close')}</button></div></section>
}
/** The card of a probe, once its story is closed: where it is now, as time runs. */
function Probe({ e, v, lang, play, jump, open, setOpen, eras }: { e: Engine; v: View; lang: Lang; play: () => void; jump: (i: number) => void; open: boolean; setOpen: (x: boolean) => void; eras: boolean }) {
  const j = JOURNEYS.find(x => x.id === v.focus)!, p = e.probeView(j.id), c = CRAFT[j.id], host = e.hostOf(j.id), pics = j.pics.map(q => PICS.find(x => x.id === q[0])!), crew = j.id === 'apollo11' || j.id === 'artemis2'
  if (!open) return <div className={'panel mini' + (eras ? ' under' : '')}><b>{j.name[lang]}</b><button className="btn" aria-expanded={false} onClick={() => setOpen(true)}>{t(lang, 'showInfo')}</button><button className="go" onClick={play}>{t(lang, 'seeMission')}</button></div>
  return <article className={'panel card' + (eras ? ' under' : '')}><header><button className="btn hide" aria-expanded onClick={() => setOpen(false)}>{t(lang, 'hideInfo')}</button><p>{t(lang, 'probe')}, {j.years}</p><h1>{j.name[lang]}</h1></header><div className="scroll" tabIndex={0}><p className="lead">{j.about[lang]}</p>{p && <Telemetry p={p} lang={lang} />}
    {host && <p className="kids">{t(lang, 'closeBy')}: <button className="btn" onClick={() => e.flyTo(host.id)}>{e.bodies.get(host.id)!.def.name[lang]}, {fmtDist(lang, host.d)}</button></p>}
    <section><h2>{t(lang, 'shotsBy')}</h2><div className="thumbs">{pics.map(q => <button key={q.id} onClick={() => e.onShot(q.id)}><img src={thumbUrl(q)} alt="" width="112" height="75" loading="lazy" /><span>{q.name[lang]}</span></button>)}</div></section>
    <section><h2>{t(lang, crew ? 'craftDone' : 'craftFound')}</h2><p>{c.found[lang]}</p></section><section><h2>{t(lang, 'craftDid')}</h2><p>{c.did[lang]}</p></section>
    <section><h2>{t(lang, 'craftSheet')}</h2><dl>{([['craftBy', c.by], ['craftLaunch', c.launch], ['craftMass', c.mass], ['craftSize', c.size], ['craftPower', c.power], [crew ? 'craftCrew' : 'craftTools', c.tools], ['craftNow', c.now]] as [Key, L][]).map(([k, x]) => <div key={k}><dt>{t(lang, k)}</dt><dd>{x[lang]}</dd></div>)}</dl><p className="note">{t(lang, c.model === 'nasa' ? 'craftModelNasa' : 'craftModelOurs')}</p></section>
    <section><h2>{t(lang, 'stages')}</h2><ul className="places">{j.steps.map((q, i) => <li key={i}><button onClick={() => { play(); jump(i) }}><b>{q.name[lang]}</b><small>{fmtDate(lang, q.g * 365.25e9).date}</small></button></li>)}</ul></section></div><button className="go" onClick={play}>{t(lang, 'seeMission')}</button></article>
}
/** The list of guided tours. */
function Tours({ e, lang, close, play }: { e: Engine; lang: Lang; close: () => void; play: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null), [pics, setPics] = useState(e.pics), list = useMemo(() => TOURS.map(x => { const c = e.tourChapters(x.id); return { x, n: c.length, min: Math.max(1, Math.round((c.reduce((a, y) => a + y.sec, 0) + new Set(c.map(y => y.stop)).size * 3) / 60)) } }), [e, pics]); useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="panel credits news tours" onClose={close}><header><h2>{t(lang, 'tours')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={() => ref.current?.close()}>✕</button></header><p>{t(lang, 'toursNote')}</p><label className="check"><input type="checkbox" checked={pics} onChange={x => { e.pics = x.target.checked; store.set('tourPics', e.pics ? '1' : '0'); setPics(e.pics) }} />{t(lang, 'tourPics')}</label>
    {list.map(({ x, n, min }) => <button key={x.id} className="tour" onClick={() => play(x.id)}><b>{x.name[lang]}</b><small>{t(lang, 'tourLen', String(n)).replace('{y}', String(min))}</small><span>{x.text[lang]}</span></button>)}</dialog>
}
/** Commentary and controls of the tour under way. The screen is kept awake while it runs. */
function Guide({ e, v, lang, more }: { e: Engine; v: View; lang: Lang; more: () => void }) {
  const r = v.tour!, c = r.ch[r.i], d = fmtDate(lang, v.day), on = !r.paused && !r.done
  useAwake(on)
  return <section className="panel flight film" aria-label={r.name[lang]}><header><h2>{r.name[lang]}</h2><p>{t(lang, 'tourAt', String(r.i + 1)).replace('{y}', String(r.ch.length))}</p><p className="when"><b>{d.date}</b></p></header>
    <div className="tale" aria-live="polite"><h3>{c.name[lang]}{c.est && <small>{t(lang, 'tourEst')}</small>}</h3><p>{c.text[lang]}</p></div>
    <progress value={r.f} max={1} aria-label={t(lang, 'progress')} />
    <div className="acts"><button className="btn" onClick={() => e.pauseTour()}>{t(lang, r.done ? 'replay' : r.paused ? 'resume' : 'pause')}</button><button className="btn" disabled={!r.i} onClick={() => e.tourGo(r.i - 1)}>{t(lang, 'back')}</button><button className="btn" disabled={r.i === r.ch.length - 1} onClick={() => e.tourGo(r.i + 1)}>{t(lang, 'forward')}</button>{r.done && <button className="go" onClick={more}>{t(lang, 'otherTours')}</button>}<button className="btn" onClick={() => e.stopTour()}>{t(lang, 'close')}</button></div></section>
}
