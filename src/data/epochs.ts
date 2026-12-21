import type { L } from './bodies'
import type { Form } from '../engine/genesis'
import { num } from '../i18n'
import { CYGX1, FERMI, IMPACT, RINGS, SGRA_SEED, TRITON_END, StarLife, galaxySize, holeAt, moonOrbit, nebSize } from '../sim/life'
import { AGE, andromeda, earthAt, merged } from '../sim/cosmos'

/** What a body is like at the date on screen, for the card: a phase name and a short text. est marks dates and values that are estimates. */
export interface Era { name: L; text: L; est: boolean; key: string }
export interface EraIn {
  id: string; kind: string; g: number; form?: Form; life?: StarLife | null; t0?: number
  /** the star the body orbits: its stage, light relative to the Sun's, and whether it is the Sun */
  host?: { stage?: string; L: number; sun: boolean }
  /** distance from that star (km), for the light received */
  a?: number
}
const AU = 149597870.7, MYR = 1e-3
const E = (key: string, est: boolean, it: string, en: string, tIt: string, tEn: string): Era => ({ key, est, name: { it, en }, text: { it: tIt, en: tEn } })
const n = (v: number, sig = 2) => ({ it: num('it', v, sig), en: num('en', v, sig) })
/** Bodies keep today's look this close to the present (Gyr). */
const NOW = 1e-4

export function eraOf(x: EraIn): Era | null {
  const { g } = x
  if (x.kind === 'star') return starEra(x)
  if (x.kind === 'hole') return holeEra(x.id, g)
  if (x.kind === 'galaxy') return galaxyEra(x.id, g)
  if (x.kind === 'nebula') return nebulaEra(x.id, g)
  return worldEra(x)
}

function starEra(x: EraIn): Era | null {
  const s = x.form?.star, l = x.life, g = x.g, sun = x.id === 'sun'; if (!s || !l || s.gone) return null
  const est = !sun || g > 0 || !!l.est, after = g - l.end, Lum = s.R * s.R * (s.K / 5772) ** 4
  switch (s.stage) {
    case 'cloud': return E('cloud', est, 'Nube che collassa', 'Collapsing cloud', 'Una nube di gas e polvere si contrae sotto il proprio peso. Al centro si scalda il nucleo della futura stella.', 'A cloud of gas and dust contracts under its own weight. At its centre the core of the future star heats up.')
    case 'proto': return E('proto', est, 'Protostella', 'Protostar', 'Non brucia ancora idrogeno: splende per il calore della contrazione, avvolta da gas e polvere. Intorno ruota un disco da cui possono nascere pianeti.', 'It does not burn hydrogen yet: it shines with the heat of contraction, wrapped in gas and dust. Around it spins a disc where planets can form.')
    case 'young': return E('young', est, 'Stella giovane', 'Young star', 'Si contrae ancora verso la fase stabile. Il disco intorno si svuota mentre si formano i pianeti.', 'It is still contracting towards its stable phase. The disc around it empties as planets form.')
    case 'blast': return E('blast', est, 'Supernova', 'Supernova', 'Il nucleo è crollato e la stella esplode: per qualche settimana splende quanto miliardi di Soli.', 'The core has collapsed and the star explodes: for a few weeks it shines like billions of Suns.')
    case 'neutron': return E('neutron', est, 'Stella di neutroni', 'Neutron star', 'Dopo la supernova resta un nucleo di circa 12 km di raggio, più pesante del Sole. Intorno si espande e si dissolve il resto dell’esplosione.', 'After the supernova a core about 12 km in radius remains, heavier than the Sun. Around it the debris of the explosion spreads and fades.')
    case 'hole': return E('hole', est, 'Buco nero', 'Black hole', 'Il nucleo era troppo pesante anche per una stella di neutroni ed è crollato in un buco nero. Si vede solo come piega la luce delle stelle dietro.', 'The core was too heavy even for a neutron star and collapsed into a black hole. It shows only in how it bends the light of the stars behind it.')
    case 'dwarf': if (s.shell > .2) return E('nebula', est, 'Nebulosa planetaria', 'Planetary nebula', 'Gli strati esterni espulsi formano una nebulosa planetaria, illuminata dal nucleo rimasto scoperto: una nana bianca caldissima.', 'The cast-off outer layers form a planetary nebula, lit by the exposed core: a very hot white dwarf.')
      return E('dwarf', est, 'Nana bianca', 'White dwarf', 'Resta il nucleo: grande più o meno come la Terra, densissimo, non produce più energia e si raffredda lentamente per miliardi di anni.', 'The core remains: about the size of Earth, extremely dense; it makes no more energy and cools slowly for billions of years.')
  }
  if (after >= 0) return E('nebula', est, 'Nebulosa planetaria', 'Planetary nebula', 'La stella espelle gli strati esterni, che formano una nebulosa planetaria illuminata dal nucleo rimasto scoperto.', 'The star casts off its outer layers, which form a planetary nebula lit by the exposed core.')
  const p = n(Lum * 100, 2), many = Lum > 2, k = n(Lum, 2), light = many ? { it: `${k.it} volte la luce di oggi`, en: `${k.en} times today’s light` } : { it: `${/^8|^11([,.]|$)/.test(p.it) ? 'l’' : 'il '}${p.it}% della luce di oggi`, en: `${p.en}% of today’s light` }
  if (sun) {
    if (s.stage === 'giant') {
      if (g > 7.59 && g < 7.7) return E('helium', true, 'Brucia elio', 'Burning helium', 'Dopo il lampo dell’elio il Sole si sgonfia a una decina di volte il raggio di oggi e brucia elio nel nucleo per circa cento milioni di anni.', 'After the helium flash the Sun shrinks to about ten times today’s radius and burns helium in its core for about a hundred million years.')
      if (g >= 7.7) return E('agb', true, 'Ultimo rigonfiamento', 'Last swelling', 'Il Sole si gonfia di nuovo e perde gli strati esterni in un vento sempre più forte. Presto ne resterà solo il nucleo.', 'The Sun swells again and loses its outer layers in an ever stronger wind. Soon only its core will remain.')
      return E('giant', true, 'Gigante rossa', 'Red giant', `Finito l’idrogeno nel nucleo, il Sole si gonfia e si raffredda in superficie, ma emette ${light.it}. Inghiotte Mercurio e Venere; la sorte della Terra è incerta.`, `With the hydrogen in its core used up, the Sun swells and its surface cools, yet it gives off ${light.en}. It swallows Mercury and Venus; Earth’s fate is uncertain.`)
    }
    if (Math.abs(g) < .05) return null
    if (g < 0) return E('faint', false, 'Sole giovane', 'Young Sun', `Brucia idrogeno come oggi, ma è più debole: emette ${light.it}. Ogni miliardo di anni diventa più luminoso di circa l’8%.`, `It burns hydrogen as today, but is fainter: it gives off ${light.en}. It brightens by about 8% every billion years.`)
    return E('bright', true, 'Sole più luminoso', 'Brighter Sun', `Brucia ancora idrogeno ma, con l’età, emette ${light.it}. Tra circa un miliardo di anni il calore basterà a far evaporare gli oceani della Terra.`, `It still burns hydrogen but, with age, gives off ${light.en}. In about a billion years the heat will be enough to boil away Earth’s oceans.`)
  }
  const span = l.end - l.born; if (Math.abs(g) < Math.max(.05 * span, NOW)) return null
  if (s.stage === 'giant') return E('giant', true, 'Gigante', 'Giant', 'Finito l’idrogeno nel nucleo, la stella si gonfia e la superficie si raffredda. È una fase breve rispetto alla sua vita.', 'With the hydrogen in its core used up, the star swells and its surface cools. This phase is short compared with its life.')
  return E('main', true, 'Fase stabile', 'Stable phase', 'Brucia idrogeno nel nucleo, come farà per la maggior parte della sua vita. In questa fase cambia poco.', 'It burns hydrogen in its core, as it will for most of its life. Little changes in this phase.')
}

/** Planets, dwarf planets, moons and exoplanets. */
function worldEra(x: EraIn): Era | null {
  const { g, id } = x, p = x.form?.planet, est = x.kind === 'exo' || g > 0
  if (p && !p.gone) {
    const size = n(p.size * 100, 2)
    if (p.size < .1 && p.dust > .3) return E('dust', est, 'Polvere e sassi', 'Dust and pebbles', 'Nel disco intorno alla giovane stella i granelli di polvere si uniscono in sassi e poi in corpi di qualche chilometro, i planetesimi.', 'In the disc around the young star dust grains stick into pebbles, then into bodies a few kilometres across: planetesimals.')
    if (id === 'moon' && g < IMPACT + 1e-7) return E('debris', false, 'Un anello di detriti', 'A ring of debris', 'L’impatto di Theia con la Terra ha lanciato in orbita roccia fusa e vapore. Da questo anello si raccoglie la Luna.', 'Theia’s impact with Earth has thrown molten rock and vapour into orbit. The Moon gathers from this ring.')
    const grow = E('grow', est, 'Si forma', 'Forming', `I planetesimi si scontrano e si fondono: ha raggiunto circa il ${size.it}% delle dimensioni di oggi.`, `Planetesimals collide and merge: it has reached about ${size.en}% of today’s size.`)
    if (p.lump > .5 && p.size < .99) return grow
    if (p.disc > .3 || p.size > 1.02) return E('gas', est, 'Cattura gas', 'Gathering gas', 'Un nucleo di roccia e ghiaccio, già più pesante della Terra, attira il gas del disco e si gonfia. Diventerà un gigante gassoso.', 'A core of rock and ice, already heavier than Earth, pulls in gas from the disc and swells. It will become a gas giant.')
    if (p.molten > .3) return E('magma', est, 'Oceano di magma', 'Magma ocean', 'Gli impatti e il calore interno tengono fusa la superficie. Il ferro affonda e forma il nucleo.', 'Impacts and internal heat keep the surface molten. Iron sinks to form the core.')
    if (p.size < .99) return grow
    if (p.bare > .3) return E('cool', est, 'Si raffredda', 'Cooling', 'La crosta si solidifica. I gas dei vulcani e le comete formano una prima atmosfera.', 'The crust hardens. Gases from volcanoes and comets form a first atmosphere.')
  }
  const h = x.host, light = h && x.a ? h.L / (x.a / AU) ** 2 : 0
  if (h?.stage === 'giant' && light > 1.5) {
    const teq = 278 * light ** .25, k = n(light, 2)
    if (teq > 1000) return E('scorch', true, 'Bruciato dalla gigante', 'Scorched by the giant', `La stella gigante gli manda ${k.it} volte la luce che oggi arriva alla Terra: la superficie è fusa.`, `The giant star sends it ${k.en} times the light Earth receives today: the surface is molten.`)
    return E('thaw', true, 'Sotto la stella gigante', 'Under the giant star', `La stella gigante gli manda ${k.it} volte la luce che oggi arriva alla Terra. I ghiacci in superficie evaporano.`, `The giant star sends it ${k.en} times the light Earth receives today. Surface ices boil away.`)
  }
  if (h?.stage === 'dwarf' || h?.stage === 'nebula') return E('cold', true, 'Intorno a una nana bianca', 'Around a white dwarf', 'La stella è diventata una nana bianca: arriva una luce minima e il pianeta è gelido. Le orbite si sono allargate perché la stella ha perso massa.', 'The star has become a white dwarf: barely any light arrives and the planet is frozen. Orbits have widened because the star lost mass.')
  if (id === 'earth') return earthEra(g)
  if (id === 'moon' && g < -.01) { const k = moonOrbit(g) * 384400; return E('close', true, 'Più vicina alla Terra', 'Closer to Earth', `Era a circa ${n(k).it} km dalla Terra invece di 384.400: in cielo appariva ${n(384400 / k).it} volte più grande. Le maree la allontanano di circa 4 cm all’anno.`, `It was about ${n(k).en} km from Earth instead of 384,400: it looked ${n(384400 / k).en} times larger in the sky. Tides push it away by about 4 cm a year.`) }
  if (id === 'mars' && g < -3.5) return E('wet', true, 'Marte con l’acqua', 'Mars with water', 'Probabilmente scorrevano fiumi, c’erano laghi e forse un oceano nell’emisfero nord, sotto un’atmosfera più densa. Qui l’aspetto mostrato resta quello di oggi.', 'Rivers probably flowed, with lakes and perhaps an ocean in the northern hemisphere, under a thicker atmosphere. The look shown here stays today’s.')
  if (id === 'saturn') { if (g < RINGS) return E('norings', true, 'Senza anelli', 'Without rings', 'Secondo un’ipotesi gli anelli sono giovani: nascono da una luna distrutta qualche centinaio di milioni di anni fa. Prima Saturno non li aveva.', 'One hypothesis holds that the rings are young: they come from a moon destroyed a few hundred million years ago. Before that Saturn had none.'); if (g > .25) return E('lost', true, 'Anelli dissolti', 'Rings gone', 'Gli anelli sono piovuti sul pianeta, un po’ alla volta, nel giro di qualche centinaio di milioni di anni.', 'The rings have rained onto the planet, little by little, within a few hundred million years.') }
  if (id === 'triton' && g > .5) return E('spiral', true, 'Spirale verso Nettuno', 'Spiralling into Neptune', `Orbita al contrario e le maree di Nettuno lo trascinano verso il pianeta. Tra circa ${n(TRITON_END - g).it} miliardi di anni verrà spezzato in un anello.`, `It orbits backwards and Neptune’s tides drag it towards the planet. In about ${n(TRITON_END - g).en} billion years it will be torn into a ring.`)
  return null
}

function earthEra(g: number): Era | null {
  if (Math.abs(g) < NOW) return null; const e = earthAt(g, 2000)
  if (g > 0) {
    if (e.lava > .5) return E('molten', true, 'Di nuovo fusa', 'Molten again', 'Il Sole che si gonfia scalda la Terra fino a fonderne la superficie, come all’inizio.', 'The swelling Sun heats Earth until its surface melts, as at the very beginning.')
    if (g < 1.1) return E('warm', true, 'Il Sole scalda di più', 'A hotter Sun', 'Il Sole più luminoso scalda la Terra; l’anidride carbonica cala e le piante faticano. La vita si ritira negli oceani.', 'The brighter Sun warms Earth; carbon dioxide falls and plants struggle. Life retreats into the oceans.')
    if (g < 1.6) return E('boil', true, 'Gli oceani evaporano', 'The oceans boil away', 'L’acqua evapora e il vapore, salito in alto, viene spezzato dalla luce: l’idrogeno sfugge nello spazio e gli oceani scompaiono.', 'The water evaporates; high up, sunlight splits the vapour and the hydrogen escapes into space. The oceans disappear.')
    return E('desert', true, 'Deserto rovente', 'Scorching desert', 'Senza acqua la Terra è un deserto rovente, simile a Venere. Forse sopravvive vita microbica nel sottosuolo.', 'Without water Earth is a scorching desert, like Venus. Microbial life may survive underground.')
  }
  if (g < -4.3) return E('magma', false, 'Oceano di magma', 'Magma ocean', 'Dopo l’impatto che ha formato la Luna la superficie è fusa. Il giorno dura poche ore.', 'After the impact that formed the Moon the surface is molten. A day lasts a few hours.')
  if (g < -3.8) return E('oceans', true, 'Primi oceani', 'First oceans', 'La crosta si è raffreddata e il vapore è piovuto in oceani. L’aria è fatta di azoto e anidride carbonica, senza ossigeno.', 'The crust has cooled and steam has rained down into oceans. The air is nitrogen and carbon dioxide, with no oxygen.')
  if (g < -2.4) return E('microbes', true, 'Vita microbica', 'Microbial life', 'Negli oceani vivono microbi. Alcuni iniziano a usare la luce del Sole, ma l’aria non ha ancora ossigeno.', 'Microbes live in the oceans. Some start using sunlight, but the air still has no oxygen.')
  if (e.ice > .5) return E('snowball', true, 'Terra a palla di neve', 'Snowball Earth', 'Il ghiaccio copre quasi tutto il pianeta, fino all’equatore. I vulcani, lentamente, riscalderanno l’aria.', 'Ice covers almost the whole planet, down to the equator. Volcanoes will slowly warm the air again.')
  if (g < -.54) return E('oxygen', true, 'Arriva l’ossigeno', 'Oxygen arrives', 'I microbi che usano la luce riempiono l’aria di ossigeno. La vita è ancora fatta di cellule e alghe, quasi tutta in mare.', 'Microbes that use light fill the air with oxygen. Life is still cells and algae, almost all at sea.')
  if (g < -.47) return E('cambrian', true, 'Esplosione della vita', 'Explosion of life', 'Nei mari compaiono in poco tempo quasi tutti i grandi gruppi di animali. Le terre emerse sono ancora spoglie.', 'Almost all the major groups of animals appear in the seas in a short time. The land is still bare.')
  if (g < -.066) return E('green', true, 'Piante e animali sulla terraferma', 'Plants and animals on land', 'Le piante coprono i continenti; poi arrivano anfibi, rettili e dinosauri. I continenti si spostano e la loro forma era diversa: la mappa mostrata è quella di oggi.', 'Plants cover the continents; then come amphibians, reptiles and dinosaurs. The continents drift and had other shapes: the map shown is today’s.')
  return E('mammals', true, 'L’età dei mammiferi', 'The age of mammals', 'Estinti i dinosauri, si diffondono i mammiferi. Gli esseri umani compariranno solo negli ultimi trecentomila anni.', 'With the dinosaurs gone, mammals spread. Humans will appear only in the last three hundred thousand years.')
}

function holeEra(id: string, g: number): Era | null {
  if (id === 'cygx1') {
    const y = (g - CYGX1) / 1e-9; if (y > 3e6) return null
    if (y < 0) return E('star', true, 'La stella progenitrice', 'The parent star', 'Al posto del buco nero splende una stella di circa 40 Soli, con un forte vento. La compagna le orbita intorno.', 'Where the black hole will be shines a star of about 40 Suns, with a strong wind. Its companion orbits around it.')
    if (y < 250) return E('dark', true, 'Un buco nero al buio', 'A black hole in the dark', 'Il nucleo è crollato quasi senza esplosione. Non c’è ancora un disco: si vede solo come piega la luce.', 'The core collapsed with almost no explosion. There is no disc yet: it shows only in how it bends light.')
    return E('disc', true, 'Si accende il disco', 'The disc lights up', 'Il vento della compagna cade verso il buco nero e forma un disco che si scalda fino a emettere raggi X.', 'The companion’s wind falls towards the black hole and forms a disc that heats up until it shines in X-rays.')
  }
  if (id === 'sgra') {
    if (g < SGRA_SEED) return E('none', true, 'Non esiste ancora', 'Not yet born', 'Al centro della futura galassia c’è solo gas che si raccoglie. Come nascano i buchi neri supermassicci è ancora un problema aperto.', 'At the centre of the future galaxy there is only gas gathering. How supermassive black holes are born is still an open question.')
    const m = holeAt('sgra', g).mass, fermi = Math.abs(g - FERMI) < 1.5 * MYR
    if (fermi) return E('fermi', true, 'Le bolle di Fermi', 'The Fermi bubbles', 'Una nube di gas cade verso il centro e il buco nero si riaccende per poco. Lancia due bolle di gas caldo, alte decine di migliaia di anni luce, che si vedono ancora oggi.', 'A cloud of gas falls towards the centre and the black hole flares up briefly. It blows two bubbles of hot gas, tens of thousands of light years tall, still visible today.')
    if (m > .98) return null
    return E('grow', true, g < -9 ? 'Cresce divorando gas' : 'Cresce più piano', g < -9 ? 'Growing on gas' : 'Growing more slowly', `Ha circa il ${n(m * 100).it}% della massa di oggi. ${g < -9 ? 'Nella giovane galassia il gas abbonda e il disco brilla molto.' : 'Il gas che arriva al centro diminuisce e la crescita rallenta.'}`, `It has about ${n(m * 100).en}% of today’s mass. ${g < -9 ? 'In the young galaxy gas is plentiful and the disc shines brightly.' : 'Less gas reaches the centre and growth slows.'}`)
  }
  return null
}

function galaxyEra(id: string, g: number): Era | null {
  if (id === 'milkyway' || id === 'andromeda') {
    if (merged(g) > .9) return E('milkomeda', true, 'Un’unica galassia', 'A single galaxy', 'Via Lattea e Andromeda si sono fuse in una grande galassia ellittica. Le stelle sono così distanti tra loro che quasi non si scontrano.', 'The Milky Way and Andromeda have merged into a large elliptical galaxy. Stars are so far apart that they hardly ever collide.')
    if (merged(g) > .05) return E('merging', true, 'La fusione', 'The merger', 'Le due galassie si attraversano e si deformano, lanciando lunghe code di stelle. Una fusione di questo tipo è probabile, ma non certa.', 'The two galaxies pass through each other and warp, flinging out long tails of stars. A merger like this is likely, but not certain.')
    if (g > .5 && andromeda(g) < .9) return E('approach', true, 'Andromeda si avvicina', 'Andromeda approaches', `Le due galassie sono al ${n(andromeda(g) * 100).it}% della distanza di oggi e si avvicinano a circa 110 km/s.`, `The two galaxies are at ${n(andromeda(g) * 100).en}% of today’s distance and close in at about 110 km/s.`)
  }
  const age = AGE + g; if (galaxySize(age) > .97) return null
  return E('young', true, 'Galassia giovane', 'Young galaxy', `Ha circa ${n(age).it} miliardi di anni di età dell’universo alle spalle ed è più piccola: cresce fondendosi con galassie minori e catturando gas.`, `The universe is about ${n(age).en} billion years old and the galaxy is smaller: it grows by merging with lesser galaxies and pulling in gas.`)
}

function nebulaEra(id: string, g: number): Era | null {
  const year = 2000 + g * 1e9, s = nebSize(id, year); if (Math.abs(s - 1) < .05) return null
  if (s <= 0) return E('none', id === 'ring', 'Non esiste ancora', 'Not yet born', id === 'crab' ? 'La stella che esploderà nel 1054 è ancora intera.' : 'La stella non ha ancora espulso gli strati esterni.', id === 'crab' ? 'The star that will explode in 1054 is still whole.' : 'The star has not yet cast off its outer layers.')
  return E('grow', id === 'ring', s < 1 ? 'Più giovane e più piccola' : 'Più grande e più tenue', s < 1 ? 'Younger and smaller' : 'Larger and fainter', `Si espande a velocità costante: ora è grande il ${n(s * 100).it}% di oggi.`, `It expands at a steady speed: it is now ${n(s * 100).en}% of today’s size.`)
}

/** Age of a body at time g (Gyr), when its birth is known. */
export const ageOf = (x: EraIn) => { const b = x.kind === 'star' ? x.life?.born : x.t0; return b === undefined || x.g < b ? undefined : x.g - b }
