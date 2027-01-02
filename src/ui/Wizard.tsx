import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useKeys } from './keys'
import { HOW, type Kind, asked, picture } from '../data/install'
import { browser, canInstall, install, isInstalled, onInstall } from '../install'
import { type Lang, t } from '../i18n'
import { note } from '../stats'
const TABS: [string, Kind][] = [['iPhone, iPad', 'ios26'], ['Android', 'android'], ['Computer', 'chrome']], tabOf = (k: Kind) => k === 'android' ? 1 : k === 'chrome' || k === 'mac' ? 2 : 0
/** Signs of the three platforms: a phone beside a tablet, the Android robot's head, a monitor. Apple does not let others use its logo. */
const LOOKS = ['M3 3.500h11a1 1 0 0 1 1 1v3M10 20.500H3a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1M14 7.500h6.500a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500H14a1.500 1.500 0 0 1-1.500-1.500V9A1.500 1.500 0 0 1 14 7.500zM16.300 10h1.900', 'M2.500 18a9.500 9.500 0 0 1 19 0zM7 9.700L5 6.200M17 9.700l2-3.500M8 14.300v.01M16 14.300v.01', 'M3.500 4h17a1 1 0 0 1 1 1v10.500a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 16.500V20M8 20h8']
/** The guide to keeping Universe as an app, one drawing for each thing to press. */
export function Wizard({ lang, first, close }: { lang: Lang; /** opened by itself at the first visit */ first: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), mine = useRef(browser()).current, can = useSyncExternalStore(onInstall, canInstall), done = useSyncExternalStore(onInstall, isInstalled), [kind, setKind] = useState<Kind>(mine), [i, setI] = useState(-1), [direct, setDirect] = useState(false), [copied, setCopied] = useState(false), head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { ref.current?.showModal() }, []); useEffect(() => { if (i >= 0) head.current?.focus(); ref.current?.scrollTo(0, 0) }, [i])
  const own = kind === mine && (kind === 'android' || kind === 'chrome'), list = own && direct ? asked(kind) : HOW[kind], s = list[i], shut = () => ref.current?.close(); useKeys({ modal: true, back: s ? () => setI(i - 1) : null, next: s && !(s.ask && !done) && i < list.length - 1 ? () => setI(i + 1) : null })
  useEffect(() => { if (done && own) setI(list.length - 1) }, [done])
  const start = () => { setDirect(can && own); setI(0); note('use', 'install') }, ask = () => { install().then(yes => { if (!yes) { setDirect(false); setI(0) } }, () => { setDirect(false); setI(0) }) /* refused, or not possible: by hand */ }
  return <dialog ref={ref} className="panel credits wizard" aria-labelledby="wiz" onClose={close}><header><h2 id="wiz">{t(lang, 'wizTitle')}</h2><button className="btn" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={shut}>✕</button></header>
    {!s ? <><p>{t(lang, first ? 'wizHello' : 'wizWhy')}</p><ul><li>{t(lang, 'wizFull')}</li><li>{t(lang, 'wizOff')}</li><li>{t(lang, 'wizFree')}</li></ul>
      <div className="seg" role="group" aria-label={t(lang, 'wizDevice')}>{TABS.map(([n, k], j) => <button key={n} aria-pressed={tabOf(kind) === j} onClick={() => setKind(tabOf(mine) === j ? mine : k)}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke={j === 1 ? '#3ddc84' : 'currentColor'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={LOOKS[j]} /></svg>{n}</button>)}</div>
      <div className="acts"><button className="go" onClick={start}>{t(lang, 'wizStart')}</button><button className="btn" onClick={shut}>{t(lang, 'wizLater')}</button></div>{first && <p className="note">{t(lang, 'wizAgain')}</p>}</>
    : <><p className="count">{t(lang, 'wizStep', String(i + 1)).replace('{y}', String(list.length))}</p><div className="screen" dangerouslySetInnerHTML={{ __html: picture(s.pic, lang, './icons/192.png') }} /><h3 ref={head} tabIndex={-1}>{s.name[lang]}</h3><p>{s.text[lang]}</p>{kind === 'ios26' && i === 0 && mine !== 'ios26' && <p>{t(lang, 'wizOld')}</p>}
      <div className="acts"><button className="btn" onClick={() => setI(i - 1)}>{t(lang, 'back')}</button>{s.ask && !done ? <button className="go" onClick={ask}>{t(lang, 'wizAsk')}</button> : kind === 'leave' ? <button className="go" onClick={() => { navigator.clipboard?.writeText(location.origin + location.pathname).then(() => setCopied(true), () => {}) }}>{t(lang, copied ? 'wizCopied' : 'wizCopy')}</button> : i < list.length - 1 ? <button className="go" onClick={() => setI(i + 1)}>{t(lang, 'forward')}</button> : <button className="go" onClick={shut}>{t(lang, 'wizEnd')}</button>}</div></>}</dialog>
}
