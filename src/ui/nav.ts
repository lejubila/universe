import { useEffect, useRef, useSyncExternalStore } from 'react'
/** Going back one step, with the back button of the browser, the gesture of the system or the arrow of the installed app. Every step forward leaves here the way to undo it, and an entry in the history of the page; what closes by itself takes its entry away. */
export interface Step { undo: () => void; dead?: boolean }
const base: number = history.state?.n ?? 0; let stack: Step[] = [], waiting = false, owed = 0, timer = 0; const subs = new Set<() => void>(), tell = () => subs.forEach(f => f())
const mark = (n: number) => { if (waiting) owed++; else history.pushState({ n: base + n }, '') }
if (history.state?.n === undefined) history.replaceState({ n: 0 }, '')
/** A step forward. If the last thing opened has just closed, this takes its place: from a list to what was chosen in it. */
export function forward(undo: () => void): Step { const s: Step = { undo }; const top = stack.length - 1; if (stack[top]?.dead) stack[top] = s; else { stack.push(s); mark(stack.length) } tell(); return s }
/** Something closed without going back: its entry goes, unless another step takes it over in a moment. */
export function release(s: Step) { if (s.dead || !stack.includes(s)) return; s.dead = true; clearTimeout(timer); timer = window.setTimeout(tidy, 80); tell() }
function tidy() { if (waiting) { timer = window.setTimeout(tidy, 80); return } let n = 0; while (stack.length && stack[stack.length - 1].dead) { stack.pop(); n++ } if (n) { waiting = true; history.go(-n) } tell() }
addEventListener('popstate', e => {
  const n = (e.state?.n ?? 0) - base; if (waiting) { waiting = false; const from = stack.length - owed; for (let i = 1; i <= owed; i++) history.pushState({ n: base + from + i }, ''); owed = 0; return }
  if (n < 0) { history.back(); return } // steps from before a reload: nothing left to undo
  if (n > stack.length) { waiting = true; history.go(stack.length - n); return } // forward again: steps are not repeated
  while (stack.length > n) { const s = stack.pop()!; if (!s.dead) s.undo() } tell() })
export const canBack = () => stack.some(s => !s.dead)
export const useCanBack = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, canBack)
/** Everything between two steps, newest first; used to find what a scene must take away with it. */
export const steps = () => [...stack].reverse()
/** Makes a panel, list or window a step: open pushes it, going back closes it. */
export function useStep(open: boolean, close: () => void) { const c = useRef(close); c.current = close; useEffect(() => { if (!open) return; const s = forward(() => c.current()); return () => release(s) }, [open]) }
/** Opened from the Home Screen: no bar, hence no back button of the browser. */
export const alone = () => matchMedia('(display-mode: standalone),(display-mode: fullscreen),(display-mode: minimal-ui)').matches || !!(navigator as { standalone?: boolean }).standalone || /[?&]alone\b/.test(location.search)
