import { gunzip } from '../gunzip'
/** Decodes a height map: differences from the plane through the left, upper and upper-left neighbours, one byte each unless large. Heavy (millions of points), so it runs in a worker: see dem.worker.ts. */
export interface Heights { w: number; h: number; km: Float32Array; lo: number; tw: number; th: number; half: Uint16Array }
export async function decodeDem(url: string, maxTex: number): Promise<Heights | null> {
  const r = await fetch(url); if (!r.ok ) return null
  const buf = new Uint8Array(await gunzip(r)), v = new DataView(buf.buffer)
  const w = v.getInt32(0, true), h = v.getInt32(4, true), step = v.getInt32(8, true) / 1000, q = new Int32Array(w * h); let p = 12, lo = 1e9
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    let d = buf[p++]; if (d === 255) { d = buf[p] | buf[p + 1] << 8; d = d << 16 >> 16; p += 2 } else d -= 127
    const l = x ? q[i - 1] : y ? q[i - w] : 0, u = y ? q[i - w] : l, ul = x && y ? q[i - w - 1] : u; q[i] = d + l + u - ul
  }
  const km = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { km[i] = q[i] * step; if (km[i] < lo) lo = km[i] }
  let tw = w, th = h, src = km; while (tw > maxTex) { const nw = tw / 2, nh = th / 2, s = new Float32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const a = 2 * y * tw + 2 * x; s[y * nw + x] = (src[a] + src[a + 1] + src[a + tw] + src[a + tw + 1]) / 4 } src = s; tw = nw; th = nh } // small GPUs get half the detail
  const b = new Uint32Array(src.buffer); for (let i = 0; i < b.length; i++) b[i] = b[i] + 0x1000 & 0xffffe000 // rounded as the graphics card keeps them, so that what stands on the ground meets the ground that is drawn
  return { w: tw, h: th, km: src, lo, tw, th, half: toHalf(src) }
}
/** 32-bit numbers to 16-bit ones, for the graphics card. */
export function toHalf(a: Float32Array) {
  const b = new Uint32Array(a.buffer, a.byteOffset, a.length), o = new Uint16Array(a.length)
  for (let i = 0; i < o.length; i++) { const x = b[i], e = (x >> 23 & 255) - 112; o[i] = x >> 16 & 0x8000 | (e <= 0 ? 0 : e > 30 ? 0x7bff : e << 10 | x >> 13 & 1023) }
  return o
}
