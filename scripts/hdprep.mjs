// Downloads nothing: joins the tiles saved in raw/hd into one big map each. node scripts/hdprep.mjs [earth|mars|moon|mercury]
// earth: raw/hd/e6/<row>_<col>.jpg (40 x 80) and, for tiles.mjs, raw/hd/e7 (80 x 160, same address with 7 in place of 6) from https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief/default/2004-08/500m/6/<row>/<col>.jpeg
// mars:  raw/hd/m6/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/6/<row>/<col>.jpg (64 x 128)
// moon:  raw/hd/l6/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/6/<row>/<col>.jpg (64 x 128)
// mercury: raw/hd/h6/<row>_<col>.jpg from https://trek.nasa.gov/tiles/Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_BDR_Mosaic_Global_166m/1.0.0/default/default028mm/6/<row>/<col>.jpg (64 x 128)
import sharp from 'sharp'; import { rmSync } from 'fs'
sharp.concurrency(3); sharp.cache(false); const D = 'raw/hd/', big = { limitInputPixels: false }, tif = { compression: 'none' }
for (const [id, dir, R, C, W] of [['earth', 'e6', 40, 80, 32768], ['mars', 'm6', 64, 128, 32768], ['moon', 'l6', 64, 128, 32768], ['mercury', 'h6', 64, 128, 32768]]) {
  if (process.argv[2] && process.argv[2] !== id) continue; const rows = []
  for (let y = 0; y < R; y++) { const f = `${D}${id}_row${y}.tif`; await sharp(Array.from({ length: C }, (_, x) => `${D}${dir}/${y}_${x}.jpg`), { join: { across: C }, ...big }).removeAlpha().tiff(tif).toFile(f); rows.push(f) }
  await sharp(rows, { join: { across: 1 }, ...big, sequentialRead: true }).removeAlpha().resize(W, W / 2, { fit: 'fill' }).toColourspace('srgb').tiff({ ...tif, bigtiff: true }).toFile(`${D}${id}_${W / 1024}k.tif`); rows.forEach(f => rmSync(f)); console.log(id, 'joined')
}
