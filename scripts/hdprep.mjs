// Downloads nothing: joins the tiles saved in raw/hd into one big map each. node scripts/hdprep.mjs [earth|mars|moon|mercury|ceres]
// earth: raw/hd/e6/<row>_<col>.jpg (40 x 80) and, for tiles.mjs, raw/hd/e7 (80 x 160, same address with 7 in place of 6) from https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief/default/2004-08/500m/6/<row>/<col>.jpeg
// mars:  raw/hd/m6/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/6/<row>/<col>.jpg (64 x 128)
// moon:  raw/hd/l6/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/6/<row>/<col>.jpg (64 x 128) and, for tiles.mjs, raw/hd/l7 (128 x 256, same address with 7 in place of 6)
// mercury: raw/hd/h6/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m/1.0.0/default/default028mm/6/<row>/<col>.jpg (64 x 128)
// ceres: raw/hd/ceres_59ppd.cub from https://planetarymaps.usgs.gov/mosaic/Ceres_Dawn_FC_DLR_global_59ppd_Feb2016.cub (ISIS cube, 140 m per pixel); also writes the 8k base map raw/tex/ceres_dawn.jpg
import sharp from 'sharp'; import { rmSync, readFileSync } from 'fs'
sharp.concurrency(3); sharp.cache(false); const D = 'raw/hd/', big = { limitInputPixels: false }, tif = { compression: 'none' }
for (const [id, dir, R, C, W] of [['earth', 'e6', 40, 80, 32768], ['mars', 'm6', 64, 128, 32768], ['moon', 'l6', 64, 128, 32768], ['mercury', 'h6', 64, 128, 32768]]) {
  if (process.argv[2] && process.argv[2] !== id) continue; const rows = []
  for (let y = 0; y < R; y++) { const f = `${D}${id}_row${y}.tif`; await sharp(Array.from({ length: C }, (_, x) => `${D}${dir}/${y}_${x}.jpg`), { join: { across: C }, ...big }).removeAlpha().tiff(tif).toFile(f); rows.push(f) }
  await sharp(rows, { join: { across: 1 }, ...big, sequentialRead: true }).removeAlpha().resize(W, W / 2, { fit: 'fill' }).toColourspace('srgb').tiff({ ...tif, bigtiff: true }).toFile(`${D}${id}_${W / 1024}k.tif`); rows.forEach(f => rmSync(f)); console.log(id, 'joined')
}
// Ceres: the Dawn mosaic is an ISIS cube stored in tiles; 0 marks pixels never imaged, filled from the row around them
if (!process.argv[2] || process.argv[2] === 'ceres') {
  const f = readFileSync(D + 'ceres_59ppd.cub'), lbl = f.subarray(0, 65536).toString('latin1'), n = k => +lbl.match(new RegExp('\\b' + k + '\\s*=\\s*(\\d+)'))[1]
  const W = n('Samples'), H = n('Lines'), tw = n('TileSamples'), th = n('TileLines'), o = n('StartByte') - 1, across = Math.ceil(W / tw), px = Buffer.alloc(W * H); let holes = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = Math.floor(y / th) * across + Math.floor(x / tw); px[y * W + x] = f[o + t * tw * th + (y % th) * tw + (x % tw)] }
  for (let y = 0; y < H; y++) { const r = px.subarray(y * W, y * W + W); let last = 0, sum = 0, c = 0; for (const v of r) if (v) { sum += v; c++ } const mean = c ? Math.round(sum / c) : 128
    for (let x = 0; x < W; x++) { if (r[x]) last = r[x]; else { holes++; r[x] = last || mean } } }
  const g = sharp(px, { raw: { width: W, height: H, channels: 1 }, ...big })
  await g.clone().resize(16384, 8192, { fit: 'fill' }).toColourspace('srgb').tiff(tif).toFile(D + 'ceres_16k.tif')
  await g.clone().resize(8192, 4096, { fit: 'fill' }).toColourspace('srgb').jpeg({ quality: 95 }).toFile('raw/tex/ceres_dawn.jpg'); console.log('ceres', W, H, 'holes', holes)
}
