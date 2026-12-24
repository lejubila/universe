/** Installing as an app: the browser announces that it is possible, sometimes before the interface is there, so the offer is kept here. */
interface Offer extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: Offer | null = null; const subs = new Set<() => void>(), tell = () => subs.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e as Offer; tell() })
addEventListener('appinstalled', () => { offer = null; tell() })
export const canInstall = () => !!offer
export const onInstall = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export async function install() { const o = offer; if (!o) return; offer = null; await o.prompt(); tell() }
