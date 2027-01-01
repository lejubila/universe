import { useSyncExternalStore } from 'react'
import type { Engine } from '../engine/engine'
import type { Group } from '../data/notices'
import { Key, Lang, t } from '../i18n'
import { bells, lacking, onBells, ring, tryOut } from '../notices'
const NAME: Record<Group, Key> = { eclipse: 'bellEclipse', shower: 'bellShower', planet: 'bellPlanet', pass: 'bellPass', tiangong: 'tiangong', hubble: 'hubbleSky' }
/** The switches of the notices before an event, for the place of tonight's sky. */
export function Bell({ e, lang, kinds }: { e: Engine; lang: Lang; kinds: Group[] }) {
  const b = useSyncExternalStore(onBells, bells), no = lacking(), N = e.sky.night, on = kinds.some(k => b.kinds.includes(k)), when = b.next && new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(b.next))
  return <fieldset className="bell"><legend>{t(lang, 'bell')}</legend>{no ? <p>{t(lang, no === 'https' ? 'bellHttps' : no === 'home' ? 'bellHome' : 'bellNone')}</p> : <><div>{kinds.map(k => <label key={k}><input type="checkbox" checked={b.kinds.includes(k)} disabled={b.busy} onChange={x => void ring(k, x.target.checked, N, lang)} />{t(lang, NAME[k])}</label>)}</div>
    <p role="status">{b.busy ? t(lang, 'bellWait') : b.trouble ? t(lang, b.trouble === 'denied' ? 'tellDenied' : 'bellFailed') : on && when ? t(lang, 'bellNext', when) : null}</p>{on && !b.busy && <button className="btn" onClick={() => void tryOut(lang)}>{t(lang, 'bellTry')}</button>}<p>{t(lang, kinds.includes('eclipse') ? 'bellNote' : 'bellPassNote')}</p></>}</fieldset>
}
