import sharp from 'sharp'
// Never-imaged regions are black in the source maps: fill them with colour diffused from nearby terrain
export async function fill(file,w,h,opt={}){
  const {data:d}=await sharp(file,{limitInputPixels:false,...opt}).resize(w,h,{fit:'fill'}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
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
