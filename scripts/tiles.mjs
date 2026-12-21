// Fine surface tiles around the point in view: node scripts/tiles.mjs [earth|moon|mars|mercury|ceres|moon id] [--finest]. Needs raw/hd (see hdprep.mjs) and raw/tex.
// Colours stay those of the 8k base map: only the detail the base cannot hold is added, so tiles and base join without seams.
// --finest writes only the most detailed level and leaves the others as they are.
import sharp from 'sharp'; import { mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'fs'
sharp.concurrency(3); sharp.cache(false)
const T = 512, S = 8192, big = { limitInputPixels: false }, OUT = 'src/data/tiles.json', fit = { fit: 'fill' }
const M = { earth: ['earth_32k.tif', '8k_earth_daymap.jpg', 64, 72, 1.4], moon: ['moon_32k.tif', '8k_moon.jpg', 64, 66, 1.2], mars: ['mars_32k.tif', '8k_mars.jpg', 32, 70, 1.2], mercury: ['mercury_32k.tif', '8k_mercury.jpg', 32, 66, 1.2], ceres: ['ceres_16k.tif', 'ceres_dawn.jpg', 16, 66, 1.2],
  europa: ['europa_16k.tif', '../hd/europa_16k.tif', 16, 66, 1.2], ganymede: ['ganymede_16k.tif', '../hd/ganymede_16k.tif', 16, 66, 1.2], callisto: ['callisto_16k.tif', '../hd/callisto_16k.tif', 16, 66, 1.2], enceladus: ['enceladus_16k.tif', '../hd/enceladus_16k.tif', 16, 66, 1.2], triton: ['triton_16k.tif', '../hd/triton_16k.tif', 16, 66, 1.2], pluto: ['pluto_16k.tif', '../hd/pluto_16k.tif', 16, 66, 1.2], charon: ['charon_16k.tif', '../hd/charon_16k.tif', 16, 66, 1.2] } // moons: see moonprep.mjs
// Finest level from tiles: [folder in raw/hd, columns, tile px, source px per output px]
const RAW = { earth: ['e7', 160, 512, 1.25], moon: ['l7', 256, 256, 1] }
const finest = process.argv.includes('--finest'), only = process.argv.slice(2).filter(x => x in M)
for (const [id, [src, base, K, q, min]] of Object.entries(M)) {
  if (only.length && !only.includes(id)) continue
  const W = K * 1024, H = W / 2, f = W / S, file = 'raw/hd/' + src, raw8 = p => sharp(p, big).toColourspace('srgb').removeAlpha().resize(S, S / 2, fit).raw().toBuffer(), small = await raw8(file), bas = await raw8('raw/tex/' + base)
  const up = async (m, y) => { const h = T / f, y0 = Math.max(0, y / f - 4), y1 = Math.min(S / 2, y / f + h + 4), b = await sharp(m.subarray(y0 * S * 3, y1 * S * 3), { raw: { width: S, height: y1 - y0, channels: 3 } }).resize(W, (y1 - y0) * f, fit).raw().toBuffer(), a = (y - y0 * f) * W * 3; return b.subarray(a, a + W * T * 3) }
  // Earth and Moon at 64k are never whole on disk: each strip comes from the downloaded tiles (Earth 160 x 80 of 512 px, Moon 256 x 128 of 256 px), with a margin so that strips join exactly
  const raw = RAW[id], strip = raw ? async y => { const [dir, C, P, sc] = raw, SW = C * P, a = Math.max(0, y * sc - 40), b = Math.min(SW / 2, (y + T) * sc + 40), r0 = Math.floor(a / P), r1 = Math.ceil(b / P), files = []; for (let r = r0; r < r1; r++) for (let c = 0; c < C; c++) files.push(`raw/hd/${dir}/${r}_${c}.jpg`)
    const px = await sharp(files, { join: { across: C }, ...big }).removeAlpha().extract({ left: 0, top: a - r0 * P, width: SW, height: b - a }).resize(W, (b - a) / sc, fit).toColourspace('srgb').raw().toBuffer(), o = (y - a / sc) * W * 3; return px.subarray(o, o + W * T * 3) }
  : y => sharp(file, big).extract({ left: 0, top: y, width: W, height: T }).toColourspace('srgb').removeAlpha().raw().toBuffer()
  if (!finest) rmSync('public/tiles/' + id, { recursive: true, force: true }); const bits = {}, half = {}; let bytes = 0, count = 0
  const write = async (buf, k, ty) => {
    const w = k * 1024, n = w / T, lat = Math.abs(90 - (ty + .5) * 180 / k), jobs = []; mkdirSync(`public/tiles/${id}/${k}`, { recursive: true }); bits[k] ??= []
    for (let tx = 0; tx < n; tx++) { const keep = buf.diff[tx] > min && !(k >= 32 && k === K && lat > 78); bits[k].push(keep ? 1 : 0); if (!keep) continue // near the poles the finest level would cover too little ground
      const img = sharp(buf.px, { raw: { width: w, height: T, channels: 4 } }).extract({ left: tx * T, top: 0, width: T, height: T }); jobs.push((id === 'earth' ? img : img.removeAlpha()).webp({ quality: q, effort: 4 }).toFile(`public/tiles/${id}/${k}/${ty}_${tx}.webp`)); if (jobs.length % 4 === 0) await Promise.all(jobs.slice(-4)) }
    for (const r of await Promise.all(jobs)) { bytes += r.size; count++ }
    if (finest || k <= 16) return
    const c2 = w / 2, odd = ty % 2; if (!odd) half[k] = { px: Buffer.alloc(c2 * T * 4), diff: new Float64Array(c2 / T) }; const h = half[k], px = buf.px // the next level is the average of this one
    for (let y = 0; y < T / 2; y++) for (let x = 0; x < c2; x++) for (let c = 0, o = ((odd * T / 2 + y) * c2 + x) * 4, a = (y * 2 * w + x * 2) * 4; c < 4; c++) h.px[o + c] = (px[a + c] + px[a + 4 + c] + px[a + w * 4 + c] + px[a + w * 4 + 4 + c] + 2) >> 2
    buf.diff.forEach((d, x) => { h.diff[x >> 1] += d / 2 }); if (odd) await write(h, k / 2, ty >> 1)
  }
  for (let ty = 0; ty < H / T; ty++) {
    const [s, l, b] = await Promise.all([strip(ty * T), up(small, ty * T), up(bas, ty * T)]), px = Buffer.alloc(W * T * 4), diff = new Float64Array(W / T)
    for (let i = 0, p = 0, o = 0; i < W * T; i++, p += 3, o += 4) {
      const g = Math.max(.7, Math.min(1.8, (b[p] + b[p + 1] + b[p + 2] + 30) / (l[p] + l[p + 1] + l[p + 2] + 30))); let e = 0
      for (let c = 0; c < 3; c++) { const d = (s[p + c] - l[p + c]) * g, v = b[p + c] + d; e += d < 0 ? -d : d; px[o + c] = v < 0 ? 0 : v > 255 ? 255 : v }
      diff[((i % W) / T) | 0] += e / 3 / (T * T)
      px[o + 3] = 255
      if (id === 'earth') { const d = Math.abs(s[p] - 2) + Math.abs(s[p + 1] - 5) + Math.abs(s[p + 2] - 20), t = Math.max(0, Math.min(1, (d - 8) / 20)); px[o + 3] = 55 + 200 * t } // alpha: 55 water, 255 land; never 0, or the encoder drops the colour
    }
    await write({ px, diff }, K, ty)
  }
  const all = existsSync(OUT) ? JSON.parse(readFileSync(OUT)) : {} // read now: another body may have been written meanwhile
  all[id] = { ...(finest ? all[id] : {}), ...Object.fromEntries(Object.entries(bits).map(([k, b]) => [k, b.join('').match(/.{4}/g).map(x => parseInt(x, 2).toString(16)).join('')])) }; writeFileSync(OUT, JSON.stringify(all)); console.log(id, count, 'tiles', (bytes / 1048576).toFixed(1), 'MB')
}
