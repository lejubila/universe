// Moons come ready from moonprep.mjs (raw/hd). Converts raw planet maps to WebP at several sizes: node scripts/textures.mjs [name...]
import sharp from 'sharp'; import {existsSync,mkdirSync} from 'fs'; import {fill} from './fill.mjs'
sharp.concurrency(3); sharp.cache(false)
const O='public/textures'; mkdirSync(O,{recursive:true})
const M={sun:['8k_sun.jpg',4],mercury:['8k_mercury.jpg',8],venus:['4k_venus_atmosphere.jpg',4],earth:['8k_earth_daymap.jpg',8],
earth_night:['8k_earth_nightmap.jpg',8],earth_clouds:['8k_earth_clouds.jpg',8,'g'],earth_normal:['2k_earth_normal_map.tif',2,'n'],earth_spec:['2k_earth_specular_map.tif',2,'g'],
moon:['8k_moon.jpg',8],mars:['8k_mars.jpg',8],jupiter:['8k_jupiter.jpg',8],saturn:['8k_saturn.jpg',8],uranus:['2k_uranus.jpg',2],neptune:['2k_neptune.jpg',2],
ceres:['ceres_dawn.jpg',8],eris:['4k_eris_fictional.jpg',4],haumea:['4k_haumea_fictional.jpg',4],makemake:['4k_makemake_fictional.jpg',4],
europa:['../hd/europa_16k.tif',8],ganymede:['../hd/ganymede_16k.tif',8],iapetus:['../hd/iapetus_8k.tif',8],pluto:['../hd/pluto_16k.tif',8],charon:['../hd/charon_16k.tif',8],io:['../hd/io_8k.tif',8],
enceladus:['../hd/enceladus_16k.tif',8],triton:['../hd/triton_16k.tif',8],callisto:['../hd/callisto_16k.tif',8],rhea:['../hd/rhea_8k.tif',8]}
const only=process.argv.slice(2)
for(const [n,[f,max,t]] of Object.entries(M)){
  if(only.length&&!only.includes(n))continue
  if(!existsSync('raw/tex/'+f)){console.log('missing',n);continue}
  for(const k of [2,4,8]) if(k<=max){
    let s=t==='fill'?await fill('raw/tex/'+f,k*1024,k*512):sharp('raw/tex/'+f,{limitInputPixels:false}).resize(k*1024,k*512,{fit:'fill'})
    if(t==='g')s=s.grayscale(); else s=s.toColourspace('srgb')
    const r=await s.removeAlpha().webp({quality:t==='n'?92:82,effort:2}).toFile(`${O}/${n}_${k}k.webp`)
    console.log(n,k,r.size>>10,'KB')
  }
}
if(!only.length){
  await sharp('raw/tex/8k_saturn_ring_alpha.png').resize(4096,4,{fit:'fill'}).png().toFile(O+'/saturn_ring.png')
}
if(!only.length||only.includes('milkyway')){
  // diffuse Milky Way only: small median removes the painted stars, real ones come from the catalogue
  const b=await sharp('raw/tex/8k_stars_milky_way.jpg').resize(4096,2048).median(5).png().toBuffer()
  await sharp(b).resize(2048,1024).blur(2).linear(2.6,-4).webp({quality:90}).toFile(O+'/milkyway.webp')
}
