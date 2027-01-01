import type { SkyEvent } from '../sim/events'
import type { Lang } from '../i18n'
const T0 = 946728000000, stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''), esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
/** Lines of a calendar file hold 75 bytes at most: longer ones go on after a space. */
export function fold(l: string) { const enc = new TextEncoder(); let out = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 74) { out += '\r\n '; n = 1 } out += c; n += b } return out }
export interface Where { name: string; lat: number; lon: number }
/** When it starts and ends: eclipses last what they last, for the rest an hour from the best moment. */
export function span(v: SkyEvent): [number, number] { const e = v.kind === 'solar' || v.kind === 'lunar'; return (e || v.kind === 'pass' || v.kind === 'flyby') && v.from && v.to ? [v.from, v.to] : [v.day, v.day + 1 / 24] }
const notice = (v: SkyEvent) => v.kind === 'solar' || v.kind === 'lunar' ? ['-P1D', '-PT1H'] : v.kind === 'pass' ? ['-PT1H', '-PT10M'] : ['-PT1H']
/** An event of the sky as a calendar file, with its reminders: a day and an hour before an eclipse, an hour before the rest, and again ten minutes before the Space Station, which will not wait. */
export function toIcs(v: SkyEvent, title: string, text: string, w: Where, lang: Lang, url: string, now = Date.now()) {
  const [a, b] = span(v)
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//lejubila//Universe//' + lang.toUpperCase(), 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${v.id}-${w.lat}-${w.lon}@universe.4allis.it`, 'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(T0 + a * 864e5), 'DTEND:' + stamp(T0 + b * 864e5), 'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc(`${text}\n\n${url}`), 'LOCATION:' + esc(w.name), `GEO:${w.lat};${w.lon}`, 'URL:' + url, 'TRANSP:TRANSPARENT', ...notice(v).flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + t, 'DESCRIPTION:' + esc(title), 'END:VALARM']), 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
/** The same event ready to be saved in Google Calendar: it needs the network, and sets no reminder of ours. */
export function toGoogle(v: SkyEvent, title: string, text: string, w: Where) { const [a, b] = span(v); return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${stamp(T0 + a * 864e5)}/${stamp(T0 + b * 864e5)}`, details: text, location: w.name }) }
/** Hands the file to the device: iPhones and iPads through the sheet for sharing, where an app on the Home Screen cannot open files; the others as a download, which opens the calendar. */
export async function hand(ics: string, name: string) {
  const file = new File([ics], name, { type: 'text/calendar' }), apple = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform), alone = (navigator as { standalone?: boolean }).standalone
  if (apple && alone && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }) } catch { /* changed their mind */ } return }
  const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000)
}
