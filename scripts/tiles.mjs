// Fine surface tiles around the point in view: node scripts/tiles.mjs [earth|moon|mars]. Needs raw/hd (see README) and raw/tex.
// Colours stay those of the 8k base map: only the detail the base cannot hold is added, so tiles and base join without seams.
import sharp from 'sharp'; import { mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'fs'
sharp.concurrency(3); sharp.cache(false)
const T = 512, big = { limitInputPixels: false }, none = { compression: 'none' }, OUT = 'src/data/tiles.json'
const M = { earth: ['earth_32k.tif', '8k_earth_daymap.jpg', 32, 78, 1.4], moon: ['moon_16k.tif', '8k_moon.jpg', 16, 72, 1.2], mars: ['mars_16k.tif', '8k_mars.jpg', 16, 74, 1.2] }
const all = existsSync(OUT) ? JSON.parse(readFileSync(OUT)) : {}, only = process.argv.slice(2)
for (const [id, [src, base, K, q, min]] of Object.entries(M)) {
  if (only.length && !only.includes(id)) continue
  const W = K * 1024, H = W / 2, tmp = n => `raw/hd/_${id}_${n}.tif`, fit = { fit: 'fill' }, put = (i, n, w) => i.toColourspace('srgb').removeAlpha().resize(w, w / 2, fit).tiff(none).toFile(tmp(n))
  await put(sharp('raw/hd/' + src, big), 'src', W); await put(sharp(tmp('src'), big), 'small', 8192); await put(sharp(tmp('small'), big), 'low', W); await put(sharp('raw/tex/' + base, big), 'base', W)
  rmSync('public/tiles/' + id, { recursive: true, force: true }); const bits = {}, jobs = []; let bytes = 0, count = 0
  const strip = (n, y) => sharp(tmp(n), big).extract({ left: 0, top: y, width: W, height: T }).raw().toBuffer()
  const write = async (buf, w, k, ty) => { const n = w / T; mkdirSync(`public/tiles/${id}/${k}`, { recursive: true }); bits[k] ??= []
    for (let tx = 0; tx < n; tx++) { const img = sharp(buf.px, { raw: { width: w, height: T, channels: 4 } }).extract({ left: tx * T, top: 0, width: T, height: T }), keep = buf.diff[tx] > min; bits[k].push(keep ? 1 : 0); if (keep) { const r = await (id === 'earth' ? img : img.removeAlpha()).webp({ quality: q, effort: 4 }).toFile(`public/tiles/${id}/${k}/${ty}_${tx}.webp`); bytes += r.size; count++ } } }
  let half = null
  for (let ty = 0; ty < H / T; ty++) {
    const [s, l, b] = await Promise.all([strip('src', ty * T), strip('low', ty * T), strip('base', ty * T)]), px = Buffer.alloc(W * T * 4), diff = new Float64Array(W / T)
    for (let i = 0, p = 0, o = 0; i < W * T; i++, p += 3, o += 4) {
      const g = Math.max(.7, Math.min(1.8, (b[p] + b[p + 1] + b[p + 2] + 30) / (l[p] + l[p + 1] + l[p + 2] + 30))); let e = 0
      for (let c = 0; c < 3; c++) { const d = (s[p + c] - l[p + c]) * g, v = b[p + c] + d; e += Math.abs(d); px[o + c] = v < 0 ? 0 : v > 255 ? 255 : v }
      diff[((i % W) / T) | 0] += e / 3 / (T * T)
      px[o + 3] = 255
      if (id === 'earth') { const d = Math.abs(s[p] - 2) + Math.abs(s[p + 1] - 5) + Math.abs(s[p + 2] - 20), t = Math.max(0, Math.min(1, (d - 8) / 20)); px[o + 3] = 55 + 200 * t } // alpha: 55 water, 255 land; never 0, or the encoder drops the colour
    }
    await write({ px, diff }, W, K, ty)
    if (K > 16) { if (ty % 2 === 0) half = { px: Buffer.alloc(W / 2 * T * 4), diff: new Float64Array(W / 2 / T) } // the coarser level is the average of the finer one
      const w = W / 2, y0 = ty % 2 * T / 2; for (let y = 0; y < T / 2; y++) for (let x = 0; x < w; x++) for (let c = 0, o = ((y0 + y) * w + x) * 4, a = (y * 2 * W + x * 2) * 4; c < 4; c++) half.px[o + c] = (px[a + c] + px[a + 4 + c] + px[a + W * 4 + c] + px[a + W * 4 + 4 + c] + 2) >> 2
      diff.forEach((d, x) => { half.diff[x >> 1] += d / 2 }); if (ty % 2) await write(half, w, K / 2, ty >> 1) }
  }
  for (const n of ['src', 'small', 'low', 'base']) rmSync(tmp(n))
  all[id] = Object.fromEntries(Object.entries(bits).map(([k, b]) => [k, b.join('').match(/.{4}/g).map(x => parseInt(x, 2).toString(16)).join('')])); writeFileSync(OUT, JSON.stringify(all)); console.log(id, count, 'tiles', (bytes / 1048576).toFixed(1), 'MB')
}
