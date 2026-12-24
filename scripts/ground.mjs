// Photographs for the viewer: panoramas from the ground (public/ground) and mission pictures (public/photos, with thumbnails in t/). Downloads the originals from NASA, ESA/Hubble, ESA/Webb and ESO into raw/ground, then crops and shrinks them. node scripts/ground.mjs [ids…]
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import sharp from 'sharp'
/** id: [NASA id, file type, crop as fractions of the original: left, top, width, height] */
const SRC = {
  apollo11: ['jsc2007e045375'], apollo12: ['jsc2007e045376'], apollo14: ['jsc2007e045377'], apollo15: ['jsc2011e118359'], apollo16: ['jsc2011e118363'], apollo17a: ['jsc2004e20304'], apollo17b: ['jsc2004e52779'],
  viking1: ['PIA00383'], pathfinder: ['PIA00662'], spirit1: ['PIA07882'], spirit2: ['PIA16440'], opportunity: ['PIA13794'], phoenix: ['PIA13804'], insight: ['PIA23140'], curiosity1: ['PIA22210', 'tif'], curiosity2: ['PIA23623'], perseverance1: ['PIA24264'], perseverance2: ['PIA26644'],
}
const PHOTOS = {
  sun1: ['GSFC_20171208_Archive_e001245'], mercury1: ['PIA10176'], venus1: ['PIA23791', 'jpg', [0, 0, .485, 1]], earth1: ['from-a-million-miles-away-nasa-camera-shows-moon-crossing-face-of-earth_20129140980_o', 'png'], earth2: ['GSFC_20171208_Archive_e000496', 'png'], earth3: ['PIA23645'], moon1: ['art002e009289'], mars1: ['PIA24593'], mars2: ['PIA12167'], mars3: ['PIA24035'], ceres1: ['PIA19889'],
  jupiter1: ['PIA21395'], io1: ['PIA00703'], io2: ['PIA09665'], europa1: ['PIA23873'], ganymede1: ['PIA24681'], callisto1: ['PIA01649'], saturn1: ['PIA17172'], enceladus1: ['PIA11688'], enceladus2: ['PIA07758'], titan1: ['PIA14922'], iapetus1: ['PIA08384'], uranus1: ['PIA18182'], neptune1: ['PIA01492'], triton1: ['PIA00317'], pluto1: ['PIA19947'], pluto2: ['PIA19708'], charon1: ['PIA19968'],
  orion1: ['PIA01322'], crab1: ['PIA03606'], carina1: ['carina_nebula', 'png'], eagle1: ['GSFC_20171208_Archive_e000842'], m871: ['PIA23122'], venus2: ['PIA00254'], titan2: ['PIA07232', 'jpg', [.22, .052, .56, .892]], rhea1: ['PIA14660'], vesta1: ['PIA15678'], eros1: ['PIA02923'], eros2: ['PIA03148'],
}
// Deep sky, from the archives of ESA/Hubble (H), ESA/Webb (W) and ESO (O): [archive, id, size]
const S = 'https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09', EB = 'https://media.esa.int/legacy/web/images/esa_multimedia/images'
/** Asteroids and comets that are not in NASA's image library: [name of the file kept, address, crop]. */
const SMALL = {
  bennu1: ['bennu_dec10', `${S}/b/bennu_dec10.png`], arrokoth1: ['mu69_full_vert', `${S}/m/mu69_full_vert.png`], halley1: ['lspn_comet_halley1', 'https://nssdc.gsfc.nasa.gov/image/hi-res/planetary/comet/lspn_comet_halley1.tiff'],
  '67p1': ['navcam_20150131', `${EB}/2015/02/comet_on_31_january_2015_navcam/15241934-1-eng-GB/Comet_on_31_January_2015_NavCam.jpg`], '67p2': ['navcam_20150714', `${EB}/2015/07/comet_on_14_july_2015_navcam/15530236-1-eng-GB/Comet_on_14_July_2015_NavCam.jpg`],
}
const DEEP = {
  andromeda1: ['H', 'heic2501a'], triangulum1: ['H', 'heic1901a'], lmc1: ['O', 'eso1914a'], lmc2: ['W', 'weic2212a'], smc1: ['O', 'eso1714a'], m81a: ['H', 'heic0710a'], m82a: ['H', 'heic0604a'], cena1: ['O', 'eso1221a'], m51a: ['H', 'heic0506a'], m101a: ['H', 'heic0602a'], sombrero1: ['H', 'opo0328a'], ngc253a: ['O', 'eso1025a'],
  m74a: ['H', 'heic0719a'], m74b: ['W', 'potm2208a', 'large'], ngc1300a: ['H', 'opo0501a'], cartwheel1: ['W', 'weic2211a'], ring1: ['H', 'heic1310a', 'large'], helix1: ['O', 'eso0907a'], m87bh1: ['O', 'eso1907a'], sgra1: ['O', 'eso2208-eht-mwa'],
}, AT = { H: 'https://cdn.esahubble.org/archives/images', W: 'https://cdn.esawebb.org/archives/images', O: 'https://cdn.eso.org/images' }, only = process.argv.slice(2)
mkdirSync('public/photos/t', { recursive: true }); mkdirSync('raw/ground', { recursive: true }); mkdirSync('public/ground', { recursive: true }); let sum = 0
for (const [id, [nasa, ext = 'jpg', crop], flat, from] of [...Object.entries(SRC), ...Object.entries(PHOTOS).map(x => [...x, true]), ...Object.entries(DEEP).map(([id, [a, n, size = 'publicationjpg']]) => [id, [n], true, `${AT[a]}/${size}/${n}.jpg`]), ...Object.entries(SMALL).map(([id, [n, u, crop]]) => [id, [n, u.split('.').pop(), crop], true, u])]) {
  if (only.length && !only.includes(id)) continue
  const raw = `raw/ground/${nasa}.${ext}`; if (!existsSync(raw)) { const r = await fetch(from ?? `https://images-assets.nasa.gov/image/${nasa}/${nasa}~orig.${ext}`); if (!r.ok) throw new Error(nasa + ' ' + r.status); writeFileSync(raw, Buffer.from(await r.arrayBuffer())) }
  let im = sharp(raw, { limitInputPixels: false }).removeAlpha().toColourspace('srgb'); const m = await im.metadata()
  if (crop) { const [l, t, w, h] = crop; im = im.extract({ left: Math.round(l * m.width), top: Math.round(t * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) }) }
  const big = id === 'saturn1' ? 4800 : id === 'andromeda1' ? 4000 : from ? 2200 : 2600, o = await im.clone().resize({ width: flat ? big : 8000, height: from ? 2200 : flat ? 2600 : 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: !flat ? 74 : ['cena1', 'sombrero1', 'm87bh1', 'sgra1'].includes(id) ? 88 : from ? 74 : ['earth3', 'saturn1', 'venus1', 'uranus1', 'titan1', 'titan2', 'enceladus1'].includes(id) ? 93 : 80 }).toFile(`public/${flat ? 'photos' : 'ground'}/${id}.webp`); sum += o.size
  if (flat) sum += (await sharp(`public/photos/${id}.webp`).resize(224, 150, { fit: 'cover' }).webp({ quality: 70 }).toFile(`public/photos/t/${id}.webp`)).size
  console.log(id, m.width, m.height, '->', o.width, o.height, Math.round(o.size / 1024), 'KB')
}
console.log((sum / 1e6).toFixed(1), 'MB')
