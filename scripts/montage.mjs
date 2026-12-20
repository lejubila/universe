// node scripts/montage.mjs <dir> <out> <cols> name...
import sharp from 'sharp'
const [d,o,c,...n]=process.argv.slice(2),C=+c,W=800,H=450
await sharp({create:{width:W*C,height:H*Math.ceil(n.length/C),channels:3,background:'#300'}}).composite(await Promise.all(n.map(async(f,i)=>({input:await sharp(`${d}/${f}.png`).resize(W,H).toBuffer(),left:i%C*W,top:(i/C|0)*H})))).jpeg({quality:88}).toFile(`${d}/${o}`)
