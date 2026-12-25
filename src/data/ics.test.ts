import { describe, it, expect } from 'vitest'
import type { SkyEvent } from '../sim/events'
import { fold, toGoogle, toIcs } from './ics'
const d = (s: string) => (Date.parse(s) - 946728000000) / 864e5, W = { name: 'Reggio nell’Emilia; centro', lat: 44.7, lon: 10.63 }, E = { id: 'solar10075', kind: 'solar', day: d('2027-08-02T09:13:00Z'), from: d('2027-08-02T08:02:00Z'), to: d('2027-08-02T10:26:00Z'), dir: [1, 0, 0], az: 0, alt: 50, fov: 8 } as SkyEvent
const T = 'Dalle 10:02 alle 12:26, guarda verso sud-est; non guardare mai il Sole senza occhiali da eclissi certificati: gli occhiali da sole non bastano. È quasi sopra la tua testa.', s = toIcs(E, 'Eclissi parziale di Sole, coperto al 73%', T, W, 'it', 'https://universe.4allis.it/', 0)
describe('events for the calendar', () => {
  it('writes a file calendars can read', () => { const L = s.split('\r\n'); expect(L[0]).toBe('BEGIN:VCALENDAR'); expect(L.at(-2)).toBe('END:VCALENDAR'); for (const l of L) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75); expect(s).toContain('DTSTART:20270802T080200Z\r\nDTEND:20270802T102600Z'); const flat = s.replace(/\r\n /g, ''); expect(flat).toContain('SUMMARY:Eclissi parziale di Sole\\, coperto al 73%'); expect(flat).toContain('LOCATION:Reggio nell’Emilia\\; centro'); expect(flat).toContain('È quasi sopra la tua testa.\\n\\nhttps') })
  it('warns a day and an hour before an eclipse, an hour before the rest', () => { expect(s.match(/TRIGGER:(.*)/g)).toEqual(['TRIGGER:-P1D', 'TRIGGER:-PT1H']); const m = toIcs({ ...E, kind: 'meet', id: 'x' }, 'a', 'b', W, 'en', 'u', 0); expect(m.match(/TRIGGER:(.*)/g)).toEqual(['TRIGGER:-PT1H']); expect(m).toContain('DTSTART:20270802T091300Z\r\nDTEND:20270802T101300Z') })
  it('never cuts a letter in two', () => expect(fold('è'.repeat(100)).replace(/\r\n /g, '')).toBe('è'.repeat(100)))
  it('opens in Google Calendar', () => expect(toGoogle(E, 'a b', 'c', W)).toContain('dates=20270802T080200Z%2F20270802T102600Z'))
})
