import * as THREE from 'three'
/** Measured shapes of small bodies (public/shapes, from scripts/small.mjs), in units of the radius of the sphere of equal volume. */
const cache = new Map<string, Promise<THREE.BufferGeometry | null>>()
export function loadShape(id: string) { if (!cache.has(id)) cache.set(id, load(id).catch(e => { console.warn('shape', e); setTimeout(() => cache.delete(id), 15000); return null })); return cache.get(id)! }
async function load(id: string) {
  const r = await fetch(`${import.meta.env.BASE_URL}shapes/${id}.bin`); if (!r.ok || !r.body) throw new Error(id + ' ' + r.status)
  return decodeShape(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
/** Numbers stored as differences from the one a step before, low bytes first. */
function undo(b: Uint8Array, at: number, n: number, step: number) { const o = new Int32Array(n); for (let i = 0; i < n; i++) { const z = b[at + i] | b[at + n + i] << 8; o[i] = (z >> 1 ^ -(z & 1)) + (i >= step ? o[i - step] : 0) } return o }
export function decodeShape(buf: ArrayBuffer) {
  const [kind, a, c, S] = new Float32Array(buf, 0, 4), b = new Uint8Array(buf), g = new THREE.BufferGeometry()
  if (kind === 2) { // a mesh: a vertices, c corner indices
    const q = undo(b, 16, a * 3, 3), pos = new Float32Array(a * 3), idx = new Uint32Array(c), at = 16 + a * 6; for (let i = 0; i < pos.length; i++) pos[i] = q[i] / S
    let top = 0; for (let i = 0; i < c; i++) { const d = b[at + i] | b[at + c + i] << 8 | b[at + 2 * c + i] << 16; idx[i] = top - d; if (!d) top++ }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(a * 2), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g
  }
  // heights over longitudes (a) and latitudes (c + 1 rows, north first); the first column is repeated at the end to close the map
  const q = undo(b, 16, a * (c + 1), 1), W = a + 1, n = W * (c + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(a * c * 6)
  for (let y = 0, i = 0; y <= c; y++) for (let x = 0; x <= a; x++, i++) { const lo = (x / a - .5) * 2 * Math.PI, la = (.5 - y / c) * Math.PI, r = q[y * a + x % a] / S; pos.set([r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo)], i * 3); uv.set([x / a, 1 - y / c], i * 2) }
  for (let y = 0, k = 0; y < c; y++) for (let x = 0; x < a; x++) { const i = y * W + x; idx[k++] = i; idx[k++] = i + W; idx[k++] = i + 1; idx[k++] = i + 1; idx[k++] = i + W; idx[k++] = i + W + 1 }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals()
  const N = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3(), w = new THREE.Vector3(); for (let y = 0; y <= c; y++) { const i = y * W, j = i + a; v.fromBufferAttribute(N, i).add(w.fromBufferAttribute(N, j)).normalize(); N.setXYZ(i, v.x, v.y, v.z); N.setXYZ(j, v.x, v.y, v.z) }
  for (const y of [0, c]) for (let x = 0; x <= a; x++) N.setXYZ(y * W + x, 0, y ? -1 : 1, 0); return g
}
