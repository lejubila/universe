import { ENGULF, SUN_LIFE } from '../sim/cosmos'
import { BIRTHS, STAR_LIFE, type StarLife } from '../sim/life'
import { BODIES } from './bodies'
import { DEEP } from './deep'
import { PASSES, type Step, type Story, planetEnd, starBirth, starEnd, storiesFor } from './stories'
/** Every chapter the films of births and ends can show, each text once: for the narrator (scripts/voice.mjs) and its test, not for the app. Stars and planets of the catalogues share the texts of the stars and planets here. */
export function filmSteps(): Step[] {
  const all: (Story | null)[] = [...PASSES]; for (const d of [...BODIES, ...DEEP]) { const B = BIRTHS[d.id]; all.push(...storiesFor(d, d.R, d.id === 'sun' ? SUN_LIFE : null, B ?? null, ENGULF[d.id] ?? Infinity)); if (B) all.push(planetEnd(d, 5, d.R)); if (B && d.kind === 'planet') all.push(...storiesFor({ ...d, id: 'x' }, d.R, null, B, Infinity)) /* worlds of other stars: the same, without the note on this one */ }
  for (const s of Object.values(STAR_LIFE)) for (const fate of ['wd', 'ns', 'bh']) { const x = { ...s, end: Math.min(Math.max(s.end, .5), 50), fate } as StarLife; all.push(starBirth('x', { it: '', en: '' }, x, 1), starEnd('x', { it: '', en: '' }, x, 1)) }
  const o = new Map<string, Step>(); for (const s of all) for (const x of s?.steps ?? []) { const t = x.say ?? x.text; o.set([x.name.it, x.name.en, t.it, t.en].join('|'), x) } return [...o.values()]
}
