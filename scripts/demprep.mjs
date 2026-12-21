// Heights for the low flight: node scripts/demprep.mjs. Reads raw/dem/lola_128ppd.cub, from
// https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub (LRO LOLA, ISIS cube, heights in 0.5 m over a 1737.4 km sphere),
// averages it down and writes public/dem/moon.bin: header [width, height, metres per step] as int32 LE, then the heights row by row from the north,
// longitude -180 on the left. Each height is predicted from its neighbours (left + up - up-left) and only the difference is kept, in one byte when small, then gzip.
import { openSync, readSync, writeFileSync, mkdirSync } from 'fs'; import { gzipSync } from 'zlib'
const PPD = 16, STEP = 5, src = 'raw/dem/lola_128ppd.cub', fd = openSync(src, 'r'), lbl = Buffer.alloc(65536); readSync(fd, lbl, 0, 65536, 0)
const L = lbl.toString('latin1'), n = k => +L.match(new RegExp('\\b' + k + '\\s*=\\s*([-\\d.]+)'))[1]
const W0 = n('Samples'), H0 = n('Lines'), tw = n('TileSamples'), th = n('TileLines'), o = n('StartByte') - 1, mul = n('Multiplier'), k = W0 / 360 / PPD, W = W0 / k, H = H0 / k, across = W0 / tw
if (n('MinimumLongitude') !== 0 || !Number.isInteger(k) || th % k) throw new Error('unexpected layout')
const out = new Float64Array(W * H), row = Buffer.alloc(across * tw * th * 2)
for (let ty = 0; ty < H0 / th; ty++) { // one row of tiles at a time
  readSync(fd, row, 0, row.length, o + ty * row.length)
  for (let y = 0; y < th; y++) for (let x = 0; x < W0; x++) { const t = Math.floor(x / tw), v = row.readInt16LE(((t * th + y) * tw + x % tw) * 2) * mul, Y = (ty * th + y) / k | 0, X = ((x / k | 0) + W / 2) % W; out[Y * W + X] += v / (k * k) }
}
const q = Int32Array.from(out, v => Math.round(v / STEP)), bytes = []; let big = 0
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = x ? q[i - 1] : y ? q[i - W] : 0, u = y ? q[i - W] : l, ul = x && y ? q[i - W - 1] : u, r = q[i] - (l + u - ul)
  if (r > -127 && r < 128) bytes.push(r + 127); else { bytes.push(255, r & 255, (r >> 8) & 255); big++ } }
const head = Buffer.alloc(12); head.writeInt32LE(W, 0); head.writeInt32LE(H, 4); head.writeInt32LE(STEP, 8)
mkdirSync('public/dem', { recursive: true }); const z = gzipSync(Buffer.concat([head, Buffer.from(bytes)]), { level: 9 }); writeFileSync('public/dem/moon.bin', z)
let lo = 1e9, hi = -1e9; for (const v of q) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
console.log('moon', W, H, 'range', lo * STEP, hi * STEP, 'm; escapes', big, '; size', (z.length / 1048576).toFixed(1), 'MB')
