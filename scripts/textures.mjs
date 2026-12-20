// Converts raw planet maps to WebP at several sizes: node scripts/textures.mjs [name...]
import sharp from 'sharp'; import {existsSync,mkdirSync} from 'fs'
sharp.concurrency(3); sharp.cache(false)
const O='public/textures'; mkdirSync(O,{recursive:true})
const M={sun:['8k_sun.jpg',4],mercury:['8k_mercury.jpg',8],venus:['4k_venus_atmosphere.jpg',4],earth:['8k_earth_daymap.jpg',8],
earth_night:['8k_earth_nightmap.jpg',8],earth_clouds:['8k_earth_clouds.jpg',8,'g'],earth_normal:['2k_earth_normal_map.tif',2,'n'],earth_spec:['2k_earth_specular_map.tif',2,'g'],
moon:['8k_moon.jpg',8],mars:['8k_mars.jpg',8],jupiter:['8k_jupiter.jpg',8],saturn:['8k_saturn.jpg',8],uranus:['2k_uranus.jpg',2],neptune:['2k_neptune.jpg',2],
ceres:['4k_ceres_fictional.jpg',4],eris:['4k_eris_fictional.jpg',4],haumea:['4k_haumea_fictional.jpg',4],makemake:['4k_makemake_fictional.jpg',4],
europa:['europa.jpg',8],ganymede:['ganymede.jpg',2],iapetus:['iapetus.jpg',4],pluto:['pluto.jpg',4,'fill'],charon:['charon.jpg',4,'fill'],io:['io.jpg',2,'fill'],
enceladus:['enceladus.jpg',4],triton:['triton.jpg',4,'fill'],callisto:['callisto.png',4],rhea:['rhea.jpg',4]}
// Never-imaged regions are black in the source maps: fill them with colour diffused from nearby terrain
async function fill(file,w,h){
  const {data:d}=await sharp(file,{limitInputPixels:false}).resize(w,h,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
  const n=w*h,m=Buffer.alloc(n),p=Buffer.alloc(n*3)
  for(let i=0;i<n;i++)m[i]=Math.max(d[i*3],d[i*3+1],d[i*3+2])>14?255:0
  const raw1={raw:{width:w,height:h,channels:1}},raw3={raw:{width:w,height:h,channels:3}}
  const er=await sharp(m,raw1).blur(w/500).extractChannel(0).raw().toBuffer()   // soft, slightly eroded edge
  let sum=[0,0,0],c=0
  for(let i=0;i<n;i++)if(er[i]>250){c++;for(let k=0;k<3;k++){p[i*3+k]=d[i*3+k];sum[k]+=d[i*3+k]}}
  const pb=await sharp(p,raw3).blur(w/30).raw().toBuffer(),mk=Buffer.alloc(n);for(let i=0;i<n;i++)mk[i]=er[i]>250?255:0
  const mb=await sharp(mk,raw1).blur(w/30).extractChannel(0).raw().toBuffer()
  for(let i=0;i<n;i++){const a=Math.max(0,Math.min(1,(er[i]/255-.55)/.43)),q=mb[i]/255,t=Math.min(1,q*4)
    for(let k=0;k<3;k++){const mean=sum[k]/c,f=q>.02?Math.min(255,pb[i*3+k]/q)*t+mean*(1-t):mean;d[i*3+k]=d[i*3+k]*a+f*(1-a)}}
  return sharp(d,raw3)
}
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
