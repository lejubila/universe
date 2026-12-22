import * as THREE from 'three'
/** Real heights for low flight (public/dem, from scripts/demprep.mjs). Bodies listed here get relief from their elevation model. */
export const DEM_BODIES = new Set(['moon', 'mars', 'mercury', 'earth'])
export interface Dem { w: number; h: number; km: Float32Array; tex: THREE.DataTexture; lo: number }
const cache = new Map<string, Promise<Dem | null>>()

/** Downloads and decodes a height map: differences from the plane through the left, upper and upper-left neighbours, one byte each unless large. */
export function loadDem(id: string, maxTex: number): Promise<Dem | null> {
  if (!cache.has(id)) cache.set(id, (async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}dem/${id}.bin`); if (!r.ok || !r.body) return null
      const buf = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), v = new DataView(buf.buffer)
      const w = v.getInt32(0, true), h = v.getInt32(4, true), step = v.getInt32(8, true) / 1000, q = new Int32Array(w * h); let p = 12, lo = 1e9
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        let d = buf[p++]; if (d === 255) { d = buf[p] | buf[p + 1] << 8; d = d << 16 >> 16; p += 2 } else d -= 127
        const l = x ? q[i - 1] : y ? q[i - w] : 0, u = y ? q[i - w] : l, ul = x && y ? q[i - w - 1] : u; q[i] = d + l + u - ul
      }
      const km = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { km[i] = q[i] * step; if (km[i] < lo) lo = km[i] }
      let tw = w, th = h, src = km; while (tw > maxTex) { const nw = tw / 2, nh = th / 2, s = new Float32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const a = 2 * y * tw + 2 * x; s[y * nw + x] = (src[a] + src[a + 1] + src[a + tw] + src[a + tw + 1]) / 4 } src = s; tw = nw; th = nh } // small GPUs get half the detail
      const half = new Uint16Array(tw * th); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(src[i])
      const tex = new THREE.DataTexture(half, tw, th, THREE.RedFormat, THREE.HalfFloatType); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true
      return { w, h, km, tex, lo }
    } catch { return null }
  })())
  return cache.get(id)!
}
/** Height (km) at a direction in the body's frame (x towards longitude 0, y north), bilinear; with spread, the highest point within that many map cells. */
export function heightAt(d: Dem, x: number, y: number, z: number, spread = 0) {
  const lon = Math.atan2(-z, x), lat = Math.asin(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))), fx = (lon / (2 * Math.PI) + .5) * d.w - .5, fy = (.5 - lat / Math.PI) * d.h - .5
  const at = (i: number, j: number) => d.km[Math.max(0, Math.min(d.h - 1, j)) * d.w + ((i % d.w) + d.w) % d.w]
  if (spread) { let m = -1e9; const i0 = Math.round(fx), j0 = Math.round(fy); for (let j = -spread; j <= spread; j++) for (let i = -spread; i <= spread; i++) m = Math.max(m, at(i0 + i, j0 + j)); return m }
  const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
}
/** Rings around the point below the camera: dense underfoot, sparse towards the horizon. x = fraction of the patch radius, y = azimuth. */
export function patchGeometry(rings: number, seg: number) {
  const pos: number[] = [], idx: number[] = []
  pos.push(0, 0, 0); for (let i = 1; i <= rings; i++) { const a = (i / rings) ** 2.2; for (let j = 0; j < seg; j++) pos.push(a, j / seg * 2 * Math.PI, 0) }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 1 + (j + 1) % seg)
  for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) { const a = 1 + (i - 1) * seg + j, b = 1 + (i - 1) * seg + (j + 1) % seg, c = a + seg, e = b + seg; idx.push(a, c, b, b, c, e) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g
}
