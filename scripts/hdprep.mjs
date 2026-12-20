// Downloads nothing: joins the tiles saved in raw/hd into one big map each. node scripts/hdprep.mjs [earth|mars|moon]
// earth: raw/hd/e6/<row>_<col>.jpg from https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief/default/2004-08/500m/6/<row>/<col>.jpeg (40 x 80)
// mars:  raw/hd/m5/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/5/<row>/<col>.jpg (32 x 64)
// moon:  raw/hd/l5/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/5/<row>/<col>.jpg (32 x 64)
import sharp from 'sharp'; import { rmSync } from 'fs'
sharp.concurrency(3); sharp.cache(false); const D = 'raw/hd/', big = { limitInputPixels: false }, tif = { compression: 'none' }
for (const [id, dir, R, C, W] of [['earth', 'e6', 40, 80, 32768], ['mars', 'm5', 32, 64, 16384], ['moon', 'l5', 32, 64, 16384]]) {
  if (process.argv[2] && process.argv[2] !== id) continue; const rows = []
  for (let y = 0; y < R; y++) { const f = `${D}${id}_row${y}.tif`; await sharp(Array.from({ length: C }, (_, x) => `${D}${dir}/${y}_${x}.jpg`), { join: { across: C }, ...big }).removeAlpha().tiff(tif).toFile(f); rows.push(f) }
  await sharp(rows, { join: { across: 1 }, ...big, sequentialRead: true }).removeAlpha().resize(W, W / 2, { fit: 'fill' }).toColourspace('srgb').tiff(tif).toFile(`${D}${id}_${W / 1024}k.tif`); rows.forEach(f => rmSync(f)); console.log(id, 'joined')
}
