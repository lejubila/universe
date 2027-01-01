import { MouseEvent, ReactNode, useEffect, useSyncExternalStore } from 'react'
import { Lang, t } from '../i18n'
import { useStep } from './nav'
/** The size of a card: as usual, filling the screen, or a bar. The cards beside the scene are hidden by their own switch; the panels at the bottom (tours, missions, films, voyages, sky) shrink here. */
export type Size = 'normal' | 'full' | 'bar'
type Which = 'card' | 'film'
const sizes: Record<Which, Size> = { card: 'normal', film: 'normal' }, subs = new Set<() => void>()
export const setSize = (k: Which, x: Size) => { if (sizes[k] === x) return; sizes[k] = x; subs.forEach(f => f()) }
export const useSize = (k: Which) => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => sizes[k])
export const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
const Tool = ({ d, name, on, cls = '', off, press }: { d: string; name: string; on: () => void; cls?: string; off?: boolean; /** a switch, and whether it is on */ press?: boolean }) => <button className={'btn icon ' + cls} title={name} aria-label={name} aria-pressed={press} disabled={off} onClick={on}><Icon d={d} /></button>
/** While a card fills the screen, going back and Escape bring it to its usual size; once gone, the next one starts as usual. */
export function useFull(k: Which) {
  const size = useSize(k), full = size === 'full'; useStep(full, () => setSize(k, 'normal')); useEffect(() => () => setSize(k, 'normal'), [k])
  useEffect(() => { if (!full) return; const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || document.querySelector('.pano:not(.guided),dialog[open]')) return; e.stopImmediatePropagation(); setSize(k, 'normal') }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true) }, [full, k]); return size
}
/** The two buttons of every card: fill the screen (and back), hide. */
export function Sizes({ k, lang, hide, name, voice }: { /** the switch of the reading aloud */ voice?: { on: boolean; set: (x: boolean) => void }; k: Which; lang: Lang; hide?: () => void; /** what hiding is called, when not simply that */ name?: string }) {
  const full = useSize(k) === 'full'
  return <span className="sizes">{voice && <Tool d={voice.on ? 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11' : 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5'} cls="voice" name={t(lang, 'voice')} press={voice.on} on={() => voice.set(!voice.on)} />}<Tool d={full ? 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5' : 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5'} name={t(lang, full ? 'fullEnd' : 'full')} on={() => setSize(k, full ? 'normal' : 'full')} /><Tool d="M6 12h12" cls="hide" name={name ?? t(lang, 'hideInfo')} on={hide ?? (() => setSize(k, 'bar'))} /></span>
}
/** A card beside the scene. Filling the screen it goes back to its usual size as soon as something is chosen that shows in the scene; photographs, tabs and whatever is marked data-stay leave it as it is. */
export function Sheet({ cls = '', children, live }: { cls?: string; children: ReactNode; live?: boolean }) {
  const full = useFull('card') === 'full', tap = (x: MouseEvent) => { const b = (x.target as Element).closest('button,[role=button]'); if (full && b && !b.closest('header,.tabs,.thumbs,.pic,[data-stay]')) setSize('card', 'normal') }
  return <article className={'panel card' + cls + (full ? ' full' : '')} aria-live={live ? 'polite' : undefined} onClickCapture={tap}>{children}</article>
}
/** A panel at the bottom shrunk to a line: its name, the controls that matter, and the way back. */
export function Bar({ lang, name, part, pause, back, next, close }: { lang: Lang; name: string; /** how much has gone by, 0 to 1 */ part?: number; pause?: { on: () => void; state: 'pause' | 'resume' | 'replay' }; back?: (() => void) | null; next?: (() => void) | null; close?: () => void }) {
  return <>{part !== undefined && <progress value={part} max={1} aria-label={t(lang, 'progress')} />}<b aria-live="polite">{name}</b>{pause && <Tool d={pause.state === 'pause' ? 'M9 6v12M15 6v12' : pause.state === 'resume' ? 'M8 5l11 7-11 7z' : 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4'} name={t(lang, pause.state)} on={pause.on} />}{back !== undefined && <Tool d="m15 6-6 6 6 6" name={t(lang, 'back')} off={!back} on={back ?? (() => {})} />}{next !== undefined && <Tool d="m9 6 6 6-6 6" name={t(lang, 'forward')} off={!next} on={next ?? (() => {})} />}<Tool d="m6 15 6-6 6 6" name={t(lang, 'showInfo')} on={() => setSize('film', 'normal')} />{close && <Tool d="M6 6l12 12M18 6 6 18" name={t(lang, 'close')} on={close} />}</>
}
/** Every chapter of a tour or story, to read and to jump to; only when the panel fills the screen. */
export function Chapters({ lang, list, at, go }: { lang: Lang; list: { name: Record<Lang, string>; text: Record<Lang, string> }[]; at: number; go: (i: number) => void }) {
  return <section className="chapters"><h3>{t(lang, 'chapters')}</h3><ol>{list.map((c, i) => <li key={i}><button className="tour" aria-current={i === at || undefined} onClick={() => { setSize('film', 'normal'); go(i) }}><b>{i + 1}. {c.name[lang]}</b><span>{c.text[lang]}</span></button></li>)}</ol></section>
}
