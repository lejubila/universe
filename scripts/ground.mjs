// Photographs for the viewer: panoramas from the ground (public/ground) and mission pictures (public/photos, with thumbnails in t/). Downloads the originals from NASA, ESA/Hubble, ESA/Webb and ESO into raw/ground, then crops and shrinks them. node scripts/ground.mjs [ids…]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import sharp from 'sharp'
/** id: [NASA id, file type, crop as fractions of the original: left, top, width, height] */
const SRC = {
  apollo11: ['jsc2007e045375'], apollo12: ['jsc2007e045376'], apollo14: ['jsc2007e045377'], apollo15: ['jsc2011e118359'], apollo16: ['jsc2011e118363'], apollo17a: ['jsc2004e20304'], apollo17b: ['jsc2004e52779'],
  viking1: ['PIA00383'], pathfinder: ['PIA00662'], spirit1: ['PIA07882'], spirit2: ['PIA16440'], opportunity: ['PIA13794'], phoenix: ['PIA13804'], insight: ['PIA23140'], curiosity1: ['PIA22210', 'tif'], curiosity2: ['PIA23623'], perseverance1: ['PIA24264'], perseverance2: ['PIA26644'],
}
const PHOTOS = {
  sun1: ['GSFC_20171208_Archive_e001245'], mercury1: ['PIA10176'], venus1: ['PIA23791', 'jpg', [0, 0, .485, 1]], earth1: ['from-a-million-miles-away-nasa-camera-shows-moon-crossing-face-of-earth_20129140980_o', 'png'], earth2: ['GSFC_20171208_Archive_e000496', 'png'], earth3: ['PIA23645'], moon1: ['art002e009289'], mars1: ['PIA24593'], mars2: ['PIA12167'], mars3: ['PIA24035'], ceres1: ['PIA19889'],
  jupiter1: ['PIA21395'], io1: ['PIA00703'], io2: ['PIA09665'], europa1: ['PIA23873'], ganymede1: ['PIA24681'], callisto1: ['PIA01649'], saturn1: ['PIA17172'], enceladus1: ['PIA11688'], enceladus2: ['PIA07758'], titan1: ['PIA14922'], iapetus1: ['PIA08384'], uranus1: ['PIA18182'], neptune1: ['PIA01492'], triton1: ['PIA00317'], pluto1: ['PIA19947'], pluto2: ['PIA19708'], charon1: ['PIA19968'],
  earth4: ['PIA00013'], jupiter2: ['PIA00014'], io3: ['PIA00010'], europa2: ['PIA00459'], uranus2: ['PIA18185'], neptune2: ['PIA02215'], jupiter3: ['ARC-1973-AC73-9253', 'jpg', [.09, .01, .82, .98]], saturn2: ['PIA21611'], saturn3: ['PIA21895'], vesta2: ['PIA14323'], jupiter4: ['PIA21641'], io4: ['PIA26234'], ida1: ['PIA00069'],
  moon2: ['art002e015231'], earth5: ['as11-44-6552'], moon3: ['as11-44-6642'], moon4: ['as11-40-5903'],
  // the other Apollo missions
  apo12a: ['AS12-48-7134'], apo13a: ['as13-59-8500', 'jpg', [.335, 0, .21, .165]], apo13b: ['as13-62-8929'], apo13c: ['as13-60-8659'], apo13d: ['S70-15530'], apo14a: ['as14_66_09232'], apo15a: ['as15-86-11603'], apo15b: ['as15-88-11866'], apo16a: ['as16-113-18339'], apo16b: ['as16-114-18423'], apo17a: ['as17-148-22727'], apo17b: ['as17-140-21496'], apo17c: ['AS17-134-20384'],
  // inside the Apollo ships and Orion
  cabpanel: ['S67-23078', 'jpg', [.045, 0, .955, 1]], cabcouch: ['S75-22747'], cabsleep: ['as17-162-24049'], cabmeal: ['as17-163-24129'], cabfloat: ['as17-162-24053'], cabeagle: ['as11-36-5389'], cabsim: ['S69-19981'], cabcernan: ['AS17-145-22224'], cabwork: ['art002e026046'], cabwindow: ['art002e041711'], cabshave: ['art002e009211'], cabcrew: ['art002e013356'], cabbags: ['art002e009215'], cabseat: ['art002e042105'],
  orion1: ['PIA01322'], crab1: ['PIA03606'], carina1: ['carina_nebula', 'png'], eagle1: ['GSFC_20171208_Archive_e000842'], m871: ['PIA23122'], venus2: ['PIA00254'], titan2: ['PIA07232', 'jpg', [.22, .052, .56, .892]], rhea1: ['PIA14660'], vesta1: ['PIA15678'], eros1: ['PIA02923'], eros2: ['PIA03148'],
  // inside the Space Station; the white edge with the number is cut off
  insgalley: ['iss071e666858'], instable: ['s131e010228', 'jpg', [.16, 0, .68, .955]], inspatches: ['iss043e162881'], inswindow: ['iss002e5489', 'jpg', [.05, 0, .95, 1]], insglove: ['iss069e060322'], insbike: ['iss051e029335'], instoilet: ['iss041e080672'], inswater: ['iss072e143163'], insrun: ['iss070e087271'], insared: ['iss031e157839', 'jpg', [0, 0, 1, .955]], inscupola: ['iss035e010551'], insshutters: ['iss067e359828'], insbags: ['s114e5945', 'jpg', [0, 0, .955, 1]], inscabin: ['iss002e5360', 'jpg', [0, 0, .955, 1]], insmeal: ['iss002e5339', 'jpg', [0, 0, 1, .955]], inszvezda: ['iss017e015059', 'jpg', [0, 0, 1, .955]],
  inscq: ['iss026e011363', 'jpg', [0, 0, 1, .955]], insbiolab: ['iss036e037859'], insmares: ['iss047e038968'], insairlock: ['iss072e861697'], insjwindow: ['iss022e091518', 'jpg', [0, 0, 1, .955]], inssuit: ['iss072e518461'], inscrewlock: ['iss059e001041'], insstores: ['iss030e115939'], insnauka: ['iss065e241366'],
  insorlan: ['iss065e317984'], inspoisk: ['iss067e203968'], insrassvet: ['iss071e629763'], insprichal: ['iss074e0813873'], insbeam: ['iss067e123266'], insbishop: ['iss070e102747'], insdump: ['iss067e174422'],
}
// Deep sky, from the archives of ESA/Hubble (H), ESA/Webb (W) and ESO (O): [archive, id, size]
const S = 'https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09', EB = 'https://media.esa.int/legacy/web/images/esa_multimedia/images'
const HYB = 'https://data.darts.isas.jaxa.jp/pub/pds4/data/hyb2/hyb2_onc/data_calibrated/proximity', SVS = 'https://assets.science.nasa.gov/content/dam/science/cds/svs'
/** Pictures that are not in NASA's image library: [name of the file kept, address, crop]. */
const SMALL = {
  bennu1: ['bennu_dec10', `${S}/b/bennu_dec10.png`], arrokoth1: ['mu69_full_vert', `${S}/m/mu69_full_vert.png`], halley1: ['lspn_comet_halley1', 'https://nssdc.gsfc.nasa.gov/image/hi-res/planetary/comet/lspn_comet_halley1.tiff'],
  venus3: ['wispr_venus', 'https://science.nasa.gov/wp-content/uploads/2023/05/venus-from-parker-solar-probe.webp'], bennu2: ['orex_tag', `${SVS}/a030000/a031200/a031244/osiris-rex-tag_1000_print.jpg`, [.22, 0, .56, 1]], bennu3: ['orex_after', `${SVS}/a010000/a013800/a013837/Nightingale_After.png`],
  ryugu1: ['hyb2_full', `${HYB}/20180630/hyb2_onc_20180630_142423_tvf_l2c.fit`], ryugu2: ['hyb2_shadow', `${HYB}/20190221/hyb2_onc_20190221_222941_w1f_l2c.fit`],
  '67p1': ['navcam_20150131', `${EB}/2015/02/comet_on_31_january_2015_navcam/15241934-1-eng-GB/Comet_on_31_January_2015_NavCam.jpg`], '67p2': ['navcam_20150714', `${EB}/2015/07/comet_on_14_july_2015_navcam/15530236-1-eng-GB/Comet_on_14_July_2015_NavCam.jpg`],
}
const DEEP = {
  andromeda1: ['H', 'heic2501a'], triangulum1: ['H', 'heic1901a'], lmc1: ['O', 'eso1914a'], lmc2: ['W', 'weic2212a'], smc1: ['O', 'eso1714a'], m81a: ['H', 'heic0710a'], m82a: ['H', 'heic0604a'], cena1: ['O', 'eso1221a'], m51a: ['H', 'heic0506a'], m101a: ['H', 'heic0602a'], sombrero1: ['H', 'opo0328a'], ngc253a: ['O', 'eso1025a'],
  deep1: ['W', 'weic2209a'], m74a: ['H', 'heic0719a'], m74b: ['W', 'potm2208a', 'large'], ngc1300a: ['H', 'opo0501a'], cartwheel1: ['W', 'weic2211a'], ring1: ['H', 'heic1310a', 'large'], helix1: ['O', 'eso0907a'], m87bh1: ['O', 'eso1907a'], sgra1: ['O', 'eso2208-eht-mwa'],
}, AT = { H: 'https://cdn.esahubble.org/archives/images', W: 'https://cdn.esawebb.org/archives/images', O: 'https://cdn.eso.org/images' }, only = process.argv.slice(2)
/** A FITS picture of Hayabusa2, stretched to grey levels. */
async function fits(f) { const b = readFileSync(f); let o = 0, H; const head = () => { H = {}; for (let end = false; !end; o += 2880) for (let i = 0; i < 36; i++) { const l = b.toString('latin1', o + i * 80, o + i * 80 + 80), k = l.slice(0, 8).trim(); if (k === 'END') { end = true; break } if (l[8] === '=') H[k] = l.slice(9).split('/')[0].trim() } }; head(); if (!+H.NAXIS) head(); const w = +H.NAXIS1, h = +H.NAXIS2, B = +H.BITPIX, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = B === -32 ? b.readFloatBE(o + i * 4) : B === 16 ? b.readInt16BE(o + i * 2) : b.readInt32BE(o + i * 4)
  const s = a.slice().filter(x => x === x).sort(), lo = s[s.length * .002 | 0], hi = s[s.length * .9985 | 0], p = Buffer.alloc(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p[(h - 1 - y) * w + x] = 255 * Math.max(0, Math.min(1, (a[y * w + x] - lo) / (hi - lo))) ** .75; return sharp(p, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer() }
mkdirSync('public/photos/t', { recursive: true }); mkdirSync('raw/ground', { recursive: true }); mkdirSync('public/ground', { recursive: true }); let sum = 0
for (const [id, [nasa, ext = 'jpg', crop], flat, from] of [...Object.entries(SRC), ...Object.entries(PHOTOS).map(x => [...x, true]), ...Object.entries(DEEP).map(([id, [a, n, size = 'publicationjpg']]) => [id, [n], true, `${AT[a]}/${size}/${n}.jpg`]), ...Object.entries(SMALL).map(([id, [n, u, crop]]) => [id, [n, u.split('.').pop(), crop], true, u])]) {
  if (only.length && !only.includes(id)) continue
  const raw = `raw/ground/${nasa}.${ext}`; if (!existsSync(raw)) { const r = await fetch(from ?? `https://images-assets.nasa.gov/image/${nasa}/${nasa}~orig.${ext}`); if (!r.ok) throw new Error(nasa + ' ' + r.status); writeFileSync(raw, Buffer.from(await r.arrayBuffer())) }
  let im = sharp(ext === 'fit' ? await fits(raw) : raw, { limitInputPixels: false }).removeAlpha().toColourspace('srgb'); const m = await im.metadata()
  if (crop) { const [l, t, w, h] = crop; im = im.extract({ left: Math.round(l * m.width), top: Math.round(t * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) }) }
  const big = id === 'saturn1' ? 4800 : id === 'andromeda1' ? 4000 : /^(ins|cab|apo\d)/.test(id) && flat ? 1800 : from ? 2200 : 2600, o = await im.clone().resize({ width: flat ? big : 8000, height: from ? 2200 : flat ? Math.min(2600, big) : 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: !flat ? 74 : ['cena1', 'sombrero1', 'm87bh1', 'sgra1'].includes(id) ? 88 : from ? 74 : ['earth3', 'saturn1', 'venus1', 'uranus1', 'titan1', 'titan2', 'enceladus1', 'earth4', 'neptune2', 'moon2', 'saturn3'].includes(id) ? 93 : 80 }).toFile(`public/${flat ? 'photos' : 'ground'}/${id}.webp`); sum += o.size
  if (flat) sum += (await sharp(`public/photos/${id}.webp`).resize(224, 150, { fit: 'cover' }).webp({ quality: 70 }).toFile(`public/photos/t/${id}.webp`)).size
  if (/^apollo/.test(id)) sum += (await sharp(`public/ground/${id}.webp`).extract({ left: Math.round(o.width * .42), top: 0, width: Math.round(o.height * 1.5), height: o.height }).resize(224, 150).webp({ quality: 70 }).toFile(`public/photos/t/${id}.webp`)).size // shown among the photographs of its mission
  console.log(id, m.width, m.height, '->', o.width, o.height, Math.round(o.size / 1024), 'KB')
}
console.log((sum / 1e6).toFixed(1), 'MB')
