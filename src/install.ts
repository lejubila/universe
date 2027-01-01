import type { Kind } from './data/install'
/** Installing as an app: the browser announces that it is possible, sometimes before the interface is there, so the offer is kept here. */
interface Offer extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: Offer | null = null, done = false; const subs = new Set<() => void>(), tell = () => subs.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e as Offer; tell() })
addEventListener('appinstalled', () => { offer = null; done = true; tell() })
export const canInstall = () => !!offer
/** Installed during this visit. */
export const isInstalled = () => done
export const onInstall = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** True if the answer was yes. */
export async function install() { const o = offer; if (!o) return false; offer = null; await o.prompt(); const r = (await o.userChoice).outcome === 'accepted'; if (r) done = true; tell(); return r }
/** The browser in use, as far as keeping the app goes. */
export function browser(ua = navigator.userAgent, touch = navigator.maxTouchPoints): Kind {
  const pad = /iPad/.test(ua) || /Macintosh/.test(ua) && touch > 1
  if (/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|Line\/|LinkedInApp|Snapchat|; wv\)/.test(ua)) return 'leave' // the small browsers inside other apps
  if (pad || /iPhone|iPod/.test(ua)) return !/Safari\//.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo/.test(ua) ? 'leave' : pad ? 'ipad' : Number(/Version\/(\d+)/.exec(ua)?.[1]) >= 26 ? 'ios26' : 'ios'
  if (/Android/.test(ua)) return 'android'
  return /Macintosh/.test(ua) && /Version\/[\d.]+ Safari\//.test(ua) ? 'mac' : 'chrome'
}
const KEY = 'guide', get = (k: string) => { try { return localStorage.getItem(k) } catch { return '1' } }, put = (v: string) => { try { localStorage.setItem(KEY, v) } catch { /* private mode */ } }
if (!get(KEY)) put(get('version') || get('lang') ? '1' : 'wait') // read before the app writes its own choices: whoever was here already is not a newcomer
/** Whether the guide opens by itself: once, at the first plain opening. An address that opens something of its own comes first. */
export const greet = () => { if (get(KEY) !== 'wait' || [...new URLSearchParams(location.search).keys()].some(k => k !== 'lang' && !k.startsWith('utm_'))) return false; put('1'); return true }
