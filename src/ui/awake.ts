import { useEffect } from 'react'
/** Keeps the screen from switching off, where the browser allows it. */
export function useAwake(on: boolean) {
  useEffect(() => { if (!on) return; let w: { release: () => Promise<void> } | null = null, off = false; const ask = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((x: any) => { if (off) x.release(); else w = x }, () => {}) }; ask(); document.addEventListener('visibilitychange', ask); return () => { off = true; document.removeEventListener('visibilitychange', ask); w?.release().catch(() => {}) } }, [on])
}
