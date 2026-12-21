// Prepares the moon maps for textures.mjs and tiles.mjs: node scripts/moonprep.mjs [id...]. Writes raw/hd/<id>_<k>k.tif, longitude -180 on the left edge.
// The grey USGS mosaics (raw/hd/moons, from https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/<file>) bring the detail; the colour comes from the map already in use,
// so each pixel is colour x (grey / grey blurred to the colour map's own resolution). Never-imaged regions are filled as in textures.mjs.
import sharp from 'sharp'; import { fill } from './fill.mjs'
sharp.concurrency(3); sharp.cache(false)
const big = { limitInputPixels: false }, T = 'raw/tex/', D = 'raw/hd/moons/'
// id: [k, colour map, its left-edge longitude, grey mosaic or null, its left-edge longitude, fill]. Left edges come from each GeoTIFF's central meridian.
const M = {
  io: [8, D + 'Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif', -180, null, 0, 1],
  europa: [16, T + 'europa.jpg', 0, null, 0, 0],
  ganymede: [16, T + 'ganymede.jpg', 0, D + 'Ganymede_Voyager_GalileoSSI_global_mosaic_1km.tif', 0, 0],
  callisto: [16, T + 'callisto.png', -180, D + 'Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif', 0, 0],
  enceladus: [16, null, 0, D + 'Enceladus_Cassini_mosaic_global_110m.tif', -180, 0],
  rhea: [8, T + 'rhea.jpg', 0, null, 0, 0],
  iapetus: [8, T + 'iapetus.jpg', 0, null, 0, 0],
  triton: [16, T + 'triton.jpg', -180, null, 0, 1],
  pluto: [16, T + 'pluto.jpg', 0, D + 'Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif', 0, 1],
  charon: [16, T + 'charon.jpg', -180, D + 'Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif', -180, 1]
}
// Turns a map so that longitude -180 is on the left edge
const roll = (b, W, H, c, lon) => { if (lon === -180) return b; const o = Buffer.alloc(b.length), h = W / 2 * c, r = W * c; for (let y = 0; y < H; y++) { b.copy(o, y * r, y * r + h, y * r + r); b.copy(o, y * r + h, y * r, y * r + h) } return o }
const only = process.argv.slice(2)
for (const [id, [k, col, cl, grey, gl, holes]] of Object.entries(M)) {
  if (only.length && !only.includes(id)) continue
  const W = k * 1024, H = W / 2, n = W * H, raw3 = { raw: { width: W, height: H, channels: 3 } }, raw1 = { raw: { width: W, height: H, channels: 1 } }
  let px
  if (col) px = roll(await sharp(col, big).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).toColourspace('srgb').removeAlpha().raw().toBuffer(), W, H, 3, cl)
  if (grey) {
    const g = roll(await sharp(grey, big).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).toColourspace('b-w').extractChannel(0).raw().toBuffer(), W, H, 1, gl)
    if (!px) { px = Buffer.alloc(n * 3); for (let i = 0; i < n; i++) px[i * 3] = px[i * 3 + 1] = px[i * 3 + 2] = g[i] }
    else {
      const cw = (await sharp(col, big).metadata()).width, s = Math.max(.6, W / cw), m = Buffer.alloc(n); for (let i = 0; i < n; i++) m[i] = g[i] > 2 ? 255 : 0 // blur both to the colour map's resolution, ignoring holes
      const gm = Buffer.alloc(n); for (let i = 0; i < n; i++) gm[i] = m[i] ? g[i] : 0
      const bg = await sharp(gm, raw1).blur(s).extractChannel(0).raw().toBuffer(), bm = await sharp(m, raw1).blur(s).extractChannel(0).raw().toBuffer()
      for (let i = 0; i < n; i++) { if (!m[i] || bm[i] < 128) continue; const low = bg[i] * 255 / bm[i], r = Math.min(2.5, Math.max(.3, (g[i] + 6) / (low + 6))); for (let c = 0; c < 3; c++) { const v = px[i * 3 + c] * r; px[i * 3 + c] = v > 255 ? 255 : v } }
    }
  }
  if (holes) { // fill at 4k, then copy the filled colour into the holes at full size
    const f4 = await (await fill(px, 4096, 2048, raw3)).resize(W, H, { fit: 'fill' }).raw().toBuffer()
    for (let i = 0; i < n; i++) if (Math.max(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]) <= 14) for (let c = 0; c < 3; c++) px[i * 3 + c] = f4[i * 3 + c]
  }
  await sharp(px, raw3).tiff({ compression: 'none', bigtiff: true }).toFile(`raw/hd/${id}_${k}k.tif`); console.log(id, k + 'k')
}
