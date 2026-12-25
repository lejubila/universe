import { useEffect, useRef } from 'react'
import type { Engine, View } from '../engine/engine'
import type { SkyMode } from '../engine/sky'
import type { SkyEvent } from '../sim/events'
import { Step, forward, release, steps } from './nav'
/** What is on show, as far as going back is concerned. passing: films, tours and journeys, which are gone back to only when left by going elsewhere, never when closed. */
interface Scene { kind: 'body' | 'sky' | 'passing'; key: string; focus: string; day: number; rate: number; redo: () => void; mode?: SkyMode; con?: string; event?: SkyEvent | null }
const scene = (e: Engine, v: View): Scene => { const c = { focus: v.focus, day: v.day, rate: v.rate, redo: e.bookmark() ?? e.step.redo }
  if (v.tour) return { ...c, kind: 'passing', key: 'tour' }; if (v.film) return { ...c, kind: 'passing', key: 'film' }; if (v.voyage?.state === 'flying') return { ...c, kind: 'passing', key: 'voyage' }; if (v.pilot) return { ...c, kind: 'passing', key: 'pilot' }
  if (v.sky) return { ...c, kind: 'sky', key: `sky ${v.sky.mode} ${v.sky.night?.event?.id ?? ''}`, mode: v.sky.mode, con: v.sky.id, event: v.sky.night?.event }; return { ...c, kind: 'body', key: 'body ' + e.step.key } }
/** Turns changes of scene into steps, and brings back the one before. */
export function useScenes(e: Engine, v: View) {
  const was = useRef<Scene | null>(null), log = useRef(new WeakMap<Step, Scene>()), quiet = useRef(0), pushed = useRef(0), now = scene(e, v)
  const restore = (s: Scene) => {
    quiet.current = performance.now() + 900; const w = e.getView(), left = was.current; if (w.voyage?.state === 'flying') { e.abort(); return }
    if (s.kind === 'passing') { s.redo(); return }
    if (s.kind === 'sky') { if (!w.sky) e.sky.open(s.con); else if (s.con && w.sky.id !== s.con && s.mode !== 'sun') e.sky.select(s.con); if (s.event) e.sky.show(s.event); else { if (e.sky.night.event) { e.sky.night.event = null; e.sky.night.time() } e.sky.setMode(s.mode!) } e.emit(); return }
    if (w.tour) e.stopTour(); else if (w.film) e.stopFilm(); if (left?.kind === 'passing' && Math.abs(e.getView().day - s.day) > 2) { e.setDay(s.day); e.set({ rate: s.rate }) } if (w.ship || w.pilot) e.leaveShip()
    if (w.sky && w.focus === s.focus) e.closeSky(); else s.redo() }
  useEffect(() => {
    const a = was.current, t = performance.now(); was.current = now; if (!a || a.key === now.key || t < quiet.current) return
    const mine = steps().filter(s => !s.dead && log.current.has(s))
    if (a.kind === 'passing' && now.kind === 'passing') return
    if (a.kind === 'passing' && ((a.key !== 'film' && a.key !== 'tour') || t - e.closedAt < 1200)) { const s = mine[0], b = s && log.current.get(s)!; if (now.kind !== 'passing' && b && b.kind === now.kind && b.focus === now.focus && (now.kind !== 'sky' || b.key === now.key)) release(s); return } // its own step goes, or now leads from here to what came before
    if (a.kind === 'sky' && now.kind === 'body') { const own: Step[] = []; for (const s of mine) { own.push(s); if (log.current.get(s)!.kind !== 'sky') break } const s = own[own.length - 1]; if (s && log.current.get(s)!.kind === 'body' && log.current.get(s)!.focus === now.focus) { own.forEach(release); return } } // closed: all its steps go with it
    if (t - pushed.current < 600 && now.kind !== 'passing') return // a change made of several, close together
    pushed.current = t; const s = forward(() => restore(a)); log.current.set(s, a) }, [now.key])
  useEffect(() => { if (was.current && was.current.key === now.key) was.current = now })
}
