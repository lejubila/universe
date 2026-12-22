// Heights for the low flight: node scripts/demprep.mjs [moon|mars]. Writes public/dem/<id>.bin: header [width, height, metres per step] as int32 LE,
// then the heights row by row from the north, longitude -180 on the left. Each height is predicted from its neighbours (left + up - up-left)
// and only the difference is kept, in one byte when small, then gzip.
// moon: raw/dem/lola_128ppd.cub from https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub
//       (LRO LOLA, ISIS cube, heights in 0.5 m over a 1737.4 km sphere)
// mars: raw/dem/mola_463m.tif from https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif
//       (MGS MOLA, GeoTIFF, heights in metres over the areoid, which the app's flattened ellipsoid stands for)
// mercury: raw/dem/mercury_665m.tif from https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif
//       (MESSENGER MLA and MDIS stereo, GeoTIFF, heights in metres over a 2439.4 km sphere)
import { openSync, readSync, writeFileSync, mkdirSync } from 'fs'; import { gzipSync } from 'zlib'
const PPD = 16, STEP = 5, SRC = { moon: 'raw/dem/lola_128ppd.cub', mars: 'raw/dem/mola_463m.tif', mercury: 'raw/dem/mercury_665m.tif' }, SHIFT = { mercury: -300 } // metres from the map's sphere to the radius the app uses (2439.4 → 2439.7 km)

/** ISIS cube in tiles: size, left longitude and a reader of one row of tiles at a time. */
function cube(file) {
  const fd = openSync(file, 'r'), lbl = Buffer.alloc(65536); readSync(fd, lbl, 0, 65536, 0)
  const L = lbl.toString('latin1'), n = k => +L.match(new RegExp('\\b' + k + '\\s*=\\s*([-\\d.]+)'))[1]
  const W = n('Samples'), H = n('Lines'), tw = n('TileSamples'), th = n('TileLines'), o = n('StartByte') - 1, mul = n('Multiplier'), buf = Buffer.alloc(W / tw * tw * th * 2)
  return { W, H, band: th, lon0: n('MinimumLongitude') === 0 ? 0 : -180, read(by, put) { readSync(fd, buf, 0, buf.length, o + by * buf.length); for (let y = 0; y < th; y++) for (let x = 0; x < W; x++) put(by * th + y, x, buf.readInt16LE(((Math.floor(x / tw) * th + y) * tw + x % tw) * 2) * mul) } }
}
/** Uncompressed 16-bit GeoTIFF, in strips or tiles. */
function tiff(file) {
  const fd = openSync(file, 'r'), rd = (pos, len) => { const b = Buffer.alloc(len); readSync(fd, b, 0, len, pos); return b }, h = rd(0, 8), le = h.toString('latin1', 0, 2) === 'II'
  const u16 = (b, i) => le ? b.readUInt16LE(i) : b.readUInt16BE(i), u32 = (b, i) => le ? b.readUInt32LE(i) : b.readUInt32BE(i), f64 = (b, i) => le ? b.readDoubleLE(i) : b.readDoubleBE(i)
  const ifd = u32(h, 4), n = u16(rd(ifd, 2), 0), e = rd(ifd + 2, n * 12), tag = {}, SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8, 16: 8 }
  for (let i = 0; i < n; i++) { const t = u16(e, i * 12), ty = u16(e, i * 12 + 2), c = u32(e, i * 12 + 4), s = SZ[ty] ?? 1, b = s * c <= 4 ? e.subarray(i * 12 + 8, i * 12 + 12) : rd(u32(e, i * 12 + 8), s * c)
    tag[t] = Array.from({ length: c }, (_, k) => ty === 3 ? u16(b, k * 2) : ty === 4 ? u32(b, k * 4) : ty === 12 ? f64(b, k * 8) : ty === 16 ? Number(le ? b.readBigUInt64LE(k * 8) : b.readBigUInt64BE(k * 8)) : b[k]) }
  const W = tag[256][0], H = tag[257][0]; if (tag[259]?.[0] !== 1 || tag[258][0] !== 16 || tag[339]?.[0] !== 2) throw new Error('only uncompressed int16 GeoTIFFs')
  const tiled = !!tag[322], tw = tiled ? tag[322][0] : W, th = tiled ? tag[323][0] : tag[278]?.[0] ?? H, offs = tiled ? tag[324] : tag[273], across = Math.ceil(W / tw), nd = tag[42113] ? +String.fromCharCode(...tag[42113]).replace(/\0/g, '') : null, meta = tag[42112] ? String.fromCharCode(...tag[42112]) : '', gm = r => +(meta.match(new RegExp('role="' + r + '">([-\\d.eE]+)<'))?.[1] ?? (r === 'scale' ? 1 : 0)), sc = gm('scale'), of = gm('offset') // GDAL scale and offset
  const key = id => { const d = tag[34735] ?? [], i = d.findIndex((v, j) => j >= 4 && j % 4 === 0 && v === id); return i < 0 ? null : d[i + 1] === 34736 ? tag[34736][d[i + 3]] : d[i + 3] } // GeoKey value, direct or in the double table
  const cm = key(3088) ?? key(3080) ?? 0, R = key(2057) ?? 1, x0 = tag[33922]?.[3] ?? 0, lon0 = ((Math.round(cm + x0 / R * 180 / Math.PI) + 540) % 360) - 180, buf = Buffer.alloc(tw * th * 2) // some maps are centred on longitude 180
  console.log('tiff', W, H, tiled ? 'tiles' : 'strips', tw, th, 'left x', x0, 'central meridian', cm, 'left longitude', lon0, 'nodata', nd, 'scale', sc, 'offset', of)
  return { W, H, band: th, lon0, read(by, put) { for (let t = 0; t < across; t++) { readSync(fd, buf, 0, buf.length, offs[by * across + t]); for (let y = 0; y < th && by * th + y < H; y++) for (let x = 0; x < tw && t * tw + x < W; x++) { const v = le ? buf.readInt16LE((y * tw + x) * 2) : buf.readInt16BE((y * tw + x) * 2); put(by * th + y, t * tw + x, v === nd ? 0 : v * sc + of) } } } }
}

for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SRC)) {
  const file = SRC[id], s = file.endsWith('.cub') ? cube(file) : tiff(file), k = s.W / 360 / PPD, W = s.W / k, H = s.H / k
  if (!Number.isInteger(k) || s.H / k !== W / 2) throw new Error('unexpected layout ' + s.W + 'x' + s.H)
  const out = new Float64Array(W * H), roll = ((s.lon0 + 180) / 360 * W % W + W) % W
  for (let by = 0; by < Math.ceil(s.H / s.band); by++) s.read(by, (y, x, v) => { out[(y / k | 0) * W + ((x / k | 0) + roll) % W] += (v + (SHIFT[id] ?? 0)) / (k * k) })
  const q = Int32Array.from(out, v => Math.round(v / STEP)), bytes = []; let big = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = x ? q[i - 1] : y ? q[i - W] : 0, u = y ? q[i - W] : l, ul = x && y ? q[i - W - 1] : u, r = q[i] - (l + u - ul)
    if (r > -127 && r < 128) bytes.push(r + 127); else { bytes.push(255, r & 255, (r >> 8) & 255); big++ } }
  const head = Buffer.alloc(12); head.writeInt32LE(W, 0); head.writeInt32LE(H, 4); head.writeInt32LE(STEP, 8)
  mkdirSync('public/dem', { recursive: true }); const z = gzipSync(Buffer.concat([head, Buffer.from(bytes)]), { level: 9 }); writeFileSync(`public/dem/${id}.bin`, z)
  let lo = 1e9, hi = -1e9; for (const v of q) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
  console.log(id, W, H, 'range', lo * STEP, hi * STEP, 'm; escapes', big, '; size', (z.length / 1048576).toFixed(1), 'MB')
}
