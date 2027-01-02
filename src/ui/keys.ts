import { useEffect, useRef } from 'react'
/** Keyboard of whatever has back and forward buttons: left and right arrow, and space to pause and resume. The one opened last answers. */
export interface Keys { back?: (() => void) | null; next?: (() => void) | null; pause?: () => void; /** lives in a dialog */ modal?: boolean; /** covers the scene, ship included */ over?: boolean }
const stack: { current: Keys }[] = []; let hand = false, held = false
/** Inside a ship or at its controls the arrows steer. */
export const steer = (x: boolean) => { held = x }
/** A button reached with Tab keeps the space bar for itself; one just pressed with mouse or finger does not. */
export const busyKey = (x: KeyboardEvent) => { const e = x.target as Element | null; return !!e?.closest?.('input,select,textarea') || !hand && !!e?.closest?.('button,a,[role=button]') }
addEventListener('pointerdown', () => { hand = true }, true)
let eaten = false
addEventListener('keydown', x => {
  if (x.key === 'Tab') hand = false; eaten = false; const k = stack[stack.length - 1]?.current; if (!k || x.ctrlKey || x.metaKey || x.altKey || x.shiftKey || x.defaultPrevented) return; const open = document.querySelector('dialog[open]'); if (open ? !k.modal : held && !k.over) return
  const side = x.key === 'ArrowLeft' ? k.back : x.key === 'ArrowRight' ? k.next : undefined, arrow = side !== undefined
  if (arrow ? (x.target as Element | null)?.closest?.('input:not([type=checkbox]),select,textarea') : x.key !== ' ' || !k.pause || busyKey(x)) return
  x.preventDefault(); x.stopImmediatePropagation(); if (x.repeat) return; if (arrow) side?.(); else { eaten = true; k.pause!() }
}, true)
addEventListener('keyup', x => { if (x.key === ' ' && eaten) { x.preventDefault(); eaten = false } }, true) // or the button last pressed would be pressed again
export function useKeys(k: Keys) { const r = useRef(k); r.current = k; useEffect(() => { stack.push(r); return () => { stack.splice(stack.indexOf(r), 1) } }, []) }

/** Swiping sideways with a finger or the mouse. may(d): whether that way is free (d 1: the next one), asked when the finger goes down; go(d) is null where there is nothing. The element follows the finger, then goes or comes back. */
export function swipe(el: HTMLElement, may: (d: 1 | -1) => boolean, go: (d: 1 | -1) => (() => void) | null | undefined, touchOnly = false, move: HTMLElement | null = el) {
  let id = -1, x0 = 0, y0 = 0, t0 = 0, dx = 0, on = false, free: Record<string, boolean> = {}; const fingers = new Set<number>(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches
  const put = (x: number, ms = 0) => { if (!move) return; move.style.transition = ms && !calm ? `transform ${ms}ms ease-out` : ''; move.style.transform = x ? `translateX(${x}px)` : '' }, drop = () => { if (on) put(0, 180); on = false; id = -1 }
  const down = (e: PointerEvent) => { fingers.add(e.pointerId); if (fingers.size > 1) { drop(); return } if (touchOnly && e.pointerType === 'mouse' || e.button) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); dx = 0; on = false; free = { 1: may(1), [-1]: may(-1) } }
  const drag = (e: PointerEvent) => { if (e.pointerId !== id) return; dx = e.clientX - x0; const dy = e.clientY - y0, d = dx < 0 ? 1 : -1; if (!on) { if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { id = -1; return } if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3) return; if (!free[d]) { id = -1; return } on = true } put(free[d] ? go(d) ? dx : dx * .2 : 0) }
  const up = (e: PointerEvent) => { fingers.delete(e.pointerId); if (e.pointerId !== id) return; const d = dx < 0 ? 1 : -1, f = on && free[d] && (Math.abs(dx) > 70 || Math.abs(dx) > 25 && Math.abs(dx) / (performance.now() - t0) > .35) ? go(d) : null; if (e.type !== 'pointerup' || !f) { drop(); return } on = false; id = -1; put(-d * innerWidth, 160); setTimeout(f, calm ? 0 : 130); setTimeout(() => put(0), 1000) }
  const all: [string, (e: PointerEvent) => void][] = [['pointerdown', down], ['pointermove', drag], ['pointerup', up], ['pointercancel', up]]; for (const [n, f] of all) el.addEventListener(n, f as EventListener); return () => { for (const [n, f] of all) el.removeEventListener(n, f as EventListener) }
}
/** The same for a panel whose buttons are its own. */
export function Answer(k: Keys) { useKeys(k); return null }
