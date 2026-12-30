import { useEffect, useMemo, useState } from 'react'
import type { Engine, View } from '../engine/engine'
import { canPoint } from '../engine/sensors'
import { CONS } from '../data/constellations'
import { tell } from '../data/events'
import { Almanac, hourOf } from './Almanac'
import { follow } from '../notices'
import { note } from '../stats'
import { Station } from './Station'
import { City, findCities, loadCities } from '../data/cities'
import { Place, loadPlaces, placeName } from '../data/places'
import { Lang, num, t } from '../i18n'
import { useAwake } from './awake'
import { useStep } from './nav'
import { Icon } from './sheet'
import { Save } from './Save'

/** Drawings of the three buttons, to tell them apart at a glance: a phone and a star, a station with its panels, a calendar with a star. */
const PHONE = 'M11 8H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-7M8 18.5h2M18 2l1.2 2.8L22 6l-2.8 1.2L18 10l-1.2-2.8L14 6l2.8-1.2z', STATION = 'M9 9h6v6H9zM2 7h4v10H2zM18 7h4v10h-4zM6 12h3M15 12h3M12 9V5', CALENDAR = 'M8 2.500v4M16 2.500v4M3.500 9.500h17M5.500 4.500h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2zM12 11.500l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z'
/** Time left, the finer the closer. */
const left = (s: number) => s < 90 ? `${Math.max(0, Math.round(s))} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} h`
const T0 = 946728000000, clock = (lang: Lang, day: number) => new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(T0 + day * 864e5)), save = (x: { lat: number; lon: number; name?: string; mine?: boolean }) => { try { localStorage.setItem('place', JSON.stringify(x)) } catch { /* private mode */ } follow(x.lat, x.lon) }
const cities = () => loadPlaces('earth').then(l => l.filter(p => p[1] === 'cc' || p[1] === 'ci'))
/** The place used last; else the city that names the time zone of this device, which needs no permission. */
export async function firstPlace(e: Engine, lang: Lang) {
  try { const s = JSON.parse(localStorage.getItem('place') ?? 'null'); if (s && isFinite(s.lat) && isFinite(s.lon)) { e.sky.night.move(s.lat, s.lon, s.mine ? t(lang, 'mine') : String(s.name)); return } } catch { /* unreadable: start afresh */ }
  const zone = (Intl.DateTimeFormat().resolvedOptions().timeZone ?? '').split('/').pop()!.replace(/_/g, ' ').toLowerCase(), l = await cities().catch(() => [] as Place[]), p = l.find(p => p[0].toLowerCase().replace(/ city$/, '') === zone) ?? l.find(p => p[0] === 'Rome'); if (p) e.sky.night.move(p[2], p[3], placeName(p, lang)); e.sky.night.place ||= t(lang, 'mine')
}
/** Asks the device where it is. The answer is kept to about a kilometre, here only. */
const locate = (e: Engine, lang: Lang) => new Promise<boolean>(ok => { if (!isSecureContext || !navigator.geolocation) { ok(false); return } navigator.geolocation.getCurrentPosition(p => { const lat = +p.coords.latitude.toFixed(2), lon = +p.coords.longitude.toFixed(2); e.sky.night.move(lat, lon, t(lang, 'mine')); save({ lat, lon, mine: true }); ok(true) }, () => ok(false), { maximumAge: 6e5, timeout: 15000 }) })

function Where({ e, lang, close }: { e: Engine; lang: Lang; close: () => void }) {
  const [q, setQ] = useState(''), [l, setL] = useState<City[] | null>(null), [lost, setLost] = useState(false), [st, setSt] = useState<'' | 'locating' | 'placeOff' | 'insecure'>(''); useEffect(() => { let on = true; loadCities().then(x => { if (on) setL(x) }, () => { if (on) setLost(true) }); return () => { on = false } }, [])
  const land = useMemo(() => { try { return new Intl.DisplayNames([lang], { type: 'region' }) } catch { return null } }, [lang]), hits = useMemo(() => l ? findCities(l, q) : [], [l, q]), nm = (c: City) => lang === 'it' ? c.it : c.n
  const k = q.trim().toLowerCase(), m = /^(-?\d{1,2}(?:[.,]\d+)?)[\s,;]+(-?\d{1,3}(?:[.,]\d+)?)$/.exec(k), xy = m && [m[1], m[2]].map(x => +x.replace(',', '.')), good = xy && Math.abs(xy[0]) <= 90 && Math.abs(xy[1]) <= 180, go = (lat: number, lon: number, name: string) => { e.sky.night.move(lat, lon, name); save({ lat, lon, name }); e.emit(); close() }
  return <div className="where"><button className="btn" disabled={st === 'locating'} onClick={() => { if (!isSecureContext) { setSt('insecure'); return } setSt('locating'); locate(e, lang).then(ok => { if (ok) { e.emit(); close() } else setSt('placeOff') }) }}>{t(lang, 'useMine')}</button>
    <input type="search" value={q} placeholder={t(lang, 'whereFind')} aria-label={t(lang, 'whereFind')} onChange={x => setQ(x.target.value)} />
    <ul>{good && <li><button onClick={() => go(xy[0], xy[1], `${num(lang, xy[0], 4)}°, ${num(lang, xy[1], 5)}°`)}>{num(lang, xy[0], 4)}°, {num(lang, xy[1], 5)}°</button></li>}{hits.map(c => <li key={c.n + c.lat + c.lon}><button onClick={() => go(c.lat, c.lon, nm(c))}>{nm(c)} <small>{[c.adm, c.cc !== 'IT' || lang !== 'it' ? land?.of(c.cc) ?? c.cc : ''].filter(Boolean).join(', ')}</small></button></li>)}</ul><p className="note">{t(lang, st || (lost ? 'citiesLost' : k && !l ? 'citiesWait' : k.length > 1 && l && !hits.length && !good ? 'citiesNone' : 'privacy'))}</p></div>
}
/** The part of the panel about tonight: where to look, place, hour, and the device as a window on the sky. */
export function Night({ e, v, lang }: { e: Engine; v: View; lang: Lang }) {
  const n = v.sky!.night!, [where, setWhere] = useState(false), [year, setYear] = useState(false), [iss, setIss] = useState(false), N = e.sky.night, dir = t(lang, 'dirs').split('|')[Math.round(n.az / 45) % 8], c = CONS.find(x => x.id === n.target) ?? CONS.find(x => x.id === v.sky!.id)!, d = new Date(T0 + v.day * 864e5), local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16), noon = new Date(d); const sunny = n.event?.kind === 'solar' || n.event?.kind === 'season'; /* the bar runs from noon to noon, or over the day for what happens to the Sun */ noon.setHours(sunny ? 0 : 12, 0, 0, 0); if (!sunny && d.getHours() < 12) noon.setDate(noon.getDate() - 1)
  useEffect(() => { if (year) note('use', 'calendar') }, [year]); useEffect(() => { if (iss) note('use', 'passes') }, [iss])
  useStep(year, () => setYear(false)); useStep(iss, () => setIss(false)); useStep(where, () => setWhere(false))
  const min = Math.round((d.getTime() - noon.getTime()) / 60000), rs = n.rise === undefined && n.set === undefined ? t(lang, n.alt > 0 ? 'always' : 'never') : n.alt > 0 ? [n.set !== undefined && t(lang, 'setsAt', clock(lang, n.set)), n.rise !== undefined && t(lang, 'thenRise', clock(lang, n.rise))].filter(Boolean).join(', ') + '.' : [n.rise !== undefined && t(lang, 'riseAt', clock(lang, n.rise)), n.set !== undefined && t(lang, 'setAt', clock(lang, n.set))].filter(Boolean).join(', ') + '.'
  const start = () => { N.run = null; if (N.pass && N.pass.to > Date.now() / 864e5 - T0 / 864e5 && N.pass.from < Date.now() / 864e5 - T0 / 864e5 + .25) N.target = 'ISS'; N.sensors.onChange = () => e.emit(); void N.sensors.start(); void locate(e, lang).then(() => { N.time(); e.emit() }); N.time(); e.emit() }, off = n.feel, ev = n.event && tell(n.event, lang, id => e.bodies.get(id)?.def.name[lang], hourOf(lang))
  /* a pass leaves as much sky as it can: here only what serves it */ const soon = !n.pass || N.pass!.to > Date.now() / 864e5 - T0 / 864e5 && N.pass!.from < Date.now() / 864e5 - T0 / 864e5 + .25
  return <>{year && <Almanac e={e} lang={lang} close={() => setYear(false)} />}{iss && <Station e={e} lang={lang} close={() => setIss(false)} />}{ev ? <p className="tale event" aria-live="polite"><button className="btn" aria-label={t(lang, 'eventOff')} title={t(lang, 'eventOff')} onClick={() => { N.event = null; N.run = null; e.emit() }}>✕</button><b>{ev.title}</b>. {ev.text}<span className="duo">{n.pass && <button className={n.pass.playing ? 'btn replay' : 'go replay'} onClick={() => { N.play(); e.emit() }}>{t(lang, n.pass.playing ? 'passStop' : 'passPlay')}</button>}<Save e={e} v={n.event!} lang={lang} title={ev.title} text={ev.text} full={!n.pass} /></span></p> : <p className="tale" aria-live="polite"><b>{c.name[lang]}</b>. {n.alt <= 0 ? t(lang, 'nightDown') : n.alt > 75 ? t(lang, 'nightTop') : t(lang, 'nightUp', dir).replace('{y}', String(Math.round(n.alt)))} {rs}{n.sun > -4 && <small> {t(lang, 'stillDay')}</small>}</p>}
    {(off === 'none' || off === 'denied' || off === 'insecure') && <p className="note warn">{t(lang, off === 'none' ? 'pointNone' : off === 'denied' ? 'pointDenied' : 'insecure')}</p>}
    <div className="acts spot"><button className="btn" aria-expanded={where} title={t(lang, 'whereChange')} onClick={() => setWhere(!where)}>{n.place || t(lang, 'where')} <span aria-hidden>{where ? '▴' : '▾'}</span></button><input type="datetime-local" value={local} aria-label={t(lang, 'at')} onChange={x => { const ms = new Date(x.target.value).getTime(); if (isFinite(ms)) { N.time((ms - T0) / 864e5); e.emit() } }} /><button className="btn" aria-pressed={n.live} onClick={() => { N.time(); e.emit() }}>{t(lang, 'now')}</button></div>
    {where && <Where e={e} lang={lang} close={() => setWhere(false)} />}
    <div className="ages hour"><input type="range" min={0} max={1439} step={5} value={min} aria-label={t(lang, 'hourBar')} aria-valuetext={clock(lang, v.day)} onChange={x => { N.time((noon.getTime() + +x.target.value * 60000 - T0) / 864e5); e.emit() }} /><b>{clock(lang, v.day)}</b></div>{Math.abs(-d.getTimezoneOffset() / 60 - n.lon / 15) > 3.5 && <p className="note">{t(lang, 'hereTime')}</p>}
    <div className="pair ways">{canPoint() && soon && <button className="go" onClick={start}><Icon d={PHONE} /><span>{t(lang, 'point')}</span></button>}{!n.pass && <>{!ev && <button className="btn stationbtn" onClick={() => setIss(true)}><Icon d={STATION} /><span>{t(lang, 'stations')}</span></button>}<button className="btn almanacbtn" onClick={() => setYear(true)}><Icon d={CALENDAR} /><span>{t(lang, 'almanac')}</span></button></>}</div></>
}
/** While the device is held up to the sky only this stays: what is at the centre, and the way to the one looked for. */
export function Pointing({ e, v, lang }: { e: Engine; v: View; lang: Lang }) {
  const s = v.sky!, n = s.night!, here = CONS.find(c => c.id === s.id)!, iss = n.target === 'ISS', find = !n.pass?.now ? 'passHere' : e.sky.night.craft === 'css' ? 'tiangong' : 'passFind', want = iss ? { name: { it: t('it', find), en: t('en', find) } } : n.target && CONS.find(c => c.id === n.target), N = e.sky.night, [tip, setTip] = useState(true); useAwake(true)
  useEffect(() => { const h = setTimeout(() => setTip(false), 12000); return () => clearTimeout(h) }, []); useEffect(() => { e.frame(0, -.06, .4) }, [e])
  const list = CONS.map(c => ({ c, up: N.at.Z.reduce((a, x, i) => a + x * e.sky.build().get(c.id)!.dir[i], 0) > .05 })).sort((a, b) => a.c.name[lang].localeCompare(b.c.name[lang]))
  return <>{want && !n.hit && n.feel !== 'wait' && <div className="toward" aria-hidden style={{ transform: `translate(-50%,-50%) rotate(${n.way}deg)` }}><svg viewBox="0 0 220 220" width="220" height="220"><path d="M176 92l28 18-28 18" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg></div>}
    <section className="panel flight film heaven pointing" aria-label={t(lang, 'point')}><header><h2>{want ? n.hit ? t(lang, 'gotIt', want.name[lang]) : t(lang, 'goThere', want.name[lang]).replace('{y}', String(Math.round(n.off))) : here.name[lang]}</h2>{!want && <p>{lang === 'it' ? here.latin : ''}</p>}</header>
      {iss && n.pass && <p className="tale" role="status">{n.pass.wait < 0 ? t(lang, 'passOver') : t(lang, n.pass.now ? 'passGo' : 'passIn', left(n.pass.wait))}</p>}
      {(tip || n.feel !== 'on') && <p className="tale">{t(lang, n.feel === 'wait' ? 'pointWait' : n.feel === 'loose' ? 'pointLoose' : 'pointHow')} {n.feel === 'on' && t(lang, 'pointFix')}</p>}
      <div className="acts"><select value={iss ? '' : n.target ?? ''} aria-label={t(lang, 'findOne')} onChange={x => { N.target = x.target.value || null; e.emit() }}><option value="">{t(lang, n.target ? 'stopFind' : 'findOne')}</option>{list.filter(x => x.up).map(({ c }) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}<optgroup label={t(lang, 'belowNow')}>{list.filter(x => !x.up).map(({ c }) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}</optgroup></select><button className="btn" onClick={() => { N.sensors.stop(); N.target = null; e.emit() }}>{t(lang, 'pointStop')}</button></div></section></>
}
