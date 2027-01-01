import SECS from './voice.json'
import type { L } from './bodies'
/** Name of the recording of a text: a short fingerprint of its words, so that a text that changes asks for a new one (scripts/voice.mjs). */
export const voiceKey = (s: string) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995) } return (a >>> 0).toString(36) + (b >>> 0).toString(36) }
/** What is read aloud of a chapter: its title, then its text, or what stands in for it. */
export const told = (x: { name: L; text: L; say?: L }, g: 'it' | 'en') => `${x.name[g]}${/[.!?…]$/.test(x.name[g]) ? '' : '.'} ${(x.say ?? x.text)[g]}`
const ALL = { ...SECS.tours, ...SECS.missions, ...SECS.films } as Record<string, number>
/** Seconds the reading of a text lasts; 0 when it has not been recorded. */
export const voiceSecs = (s: string): number => ALL[voiceKey(s)] ?? 0
