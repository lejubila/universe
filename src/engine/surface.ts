import * as THREE from 'three'
import list from '../data/tiles.json'
import type { Engine, Body } from './engine'
/** Fine maps around the point in view. Each level is a window of 4x4 tiles stored in a texture that wraps around: moving only replaces the tiles that enter. */
const N = 4, T = 512, TILES = list as Record<string, Record<string, string>>
interface Slot { x: number; y: number; state: 0 | 1 | 2; k: number; retry: number }
/** Thousands of pixels across the map; distance (in radii) below which the level is used; letter of its uniforms. */
const LEVELS = [[16, 1.4, 'A'], [32, .4, 'B'], [64, .17, 'C']] as const
class Level {
  tex: THREE.DataTexture | null = null; slots: Slot[] = Array.from({ length: N * N }, () => ({ x: -1, y: -1, state: 0, k: 0, retry: 0 })); ox = -99; oy = -99; on = false; wait = 0
  reset() { this.ox = this.oy = -99; this.wait = 0; for (const s of this.slots) { s.x = s.y = -1; s.state = 0; s.k = 0 } }
}
export const hasTiles = (id: string) => id in TILES
export const hasThird = (id: string) => !!TILES[id]?.[64]
export const tileUniforms = () => ({ uHdA: { value: null as THREE.Texture | null }, uHdB: { value: null as THREE.Texture | null }, uHdC: { value: null as THREE.Texture | null }, uWinA: { value: new THREE.Vector4(0, 0, 32, 16) }, uWinB: { value: new THREE.Vector4(0, 0, 64, 32) }, uWinC: { value: new THREE.Vector4(0, 0, 128, 64) }, uValA: { value: new Array(16).fill(0) }, uValB: { value: new Array(16).fill(0) }, uValC: { value: new Array(16).fill(0) } })
export class Surface {
  private levels = LEVELS.map(() => new Level()); private body: Body | null = null; private loading = 0; private queue: { img: ImageBitmap; l: Level; s: Slot; x: number; y: number; id: string }[] = []
  constructor(private e: Engine) {}
  get busy() { return this.loading > 0 || this.queue.length > 0 || !!this.body && this.levels.some(l => l.on && l.slots.some(s => s.state === 0 && s.x >= 0 && s.retry < performance.now() && this.exists(l, s.x, s.y))) }
  /** Tiles are appearing: every frame counts. */
  get fading() { return !!this.body && this.levels.some(l => l.on && l.slots.some(s => s.state === 2 && s.k < 1)) }
  private exists(l: Level, x: number, y: number) { const k = LEVELS[this.levels.indexOf(l)][0], h = TILES[this.body!.def.id]?.[k]; if (!h) return false; const i = y * k * 2 + x; return !!(parseInt(h[i >> 2], 16) >> (3 - i % 4) & 1) }
  private leave() { if (!this.body) return; const u = this.body.mat.uniforms; for (const [, , c] of LEVELS) { u['uVal' + c].value.fill(0); u['uHd' + c].value = null } this.body = null; for (const l of this.levels) { l.reset(); l.on = false } for (const q of this.queue) q.img.close(); this.queue = [] }
  private turn = 0
  /** glide: the view is moving on its own, uploads are spread out so that none is felt. hold: the camera is on its way, keep the decoded pictures for when it stops (uploads stall a moving view). */
  update(b: Body | undefined, dt: number, hold = false, glide = false) {
    if (!b || !hasTiles(b.def.id) || b.gone || b.dist > b.def.R * 2.4) { this.leave(); return }
    if (this.body !== b) { this.leave(); this.body = b }
    // the place at the centre of the view, or straight below when looking past the limb
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.e.cam.quaternion), c = new THREE.Vector3(...b.rel), R = b.def.R, t = c.dot(f), h = R * R - (c.lengthSq() - t * t), p = h > 0 && t > 0 ? f.multiplyScalar(t - Math.sqrt(h)).sub(c) : c.clone().negate()
    p.normalize().applyQuaternion(b.mesh.getWorldQuaternion(new THREE.Quaternion()).invert()); const u = (Math.atan2(p.z, -p.x) / (2 * Math.PI) + 1) % 1, v = Math.acos(Math.max(-1, Math.min(1, p.y))) / Math.PI, alt = b.dist - R, U = b.mat.uniforms
    for (const [i, l] of this.levels.entries()) {
      const [k, far, c] = LEVELS[i], W = k * 2, H = k; l.on = !!TILES[b.def.id][k] && alt < R * far; const val = U['uVal' + c].value as number[]
      if (!l.on) { val.fill(0); continue }
      if (!l.tex) { l.tex = new THREE.DataTexture(null, N * T, N * T); l.tex.source.dataReady = false; /* storage only: filling 64 MB of zeros stalled the descent */ l.tex.colorSpace = THREE.SRGBColorSpace; l.tex.wrapS = l.tex.wrapT = THREE.RepeatWrapping; l.tex.magFilter = l.tex.minFilter = THREE.LinearFilter; l.tex.needsUpdate = true; this.e.renderer.initTexture(l.tex) }
      U['uHd' + c].value = l.tex
      const x = u * W, y = v * H, off = (a: number) => a - W * Math.round(a / W); if (l.ox < 0 || Math.abs(off(x - l.ox - N / 2)) > .75) l.ox = ((Math.round(x - N / 2) % W) + W) % W; if (l.oy < 0 || Math.abs(y - l.oy - N / 2) > .75) l.oy = Math.max(0, Math.min(H - N, Math.round(y - N / 2)));
      U['uWin' + c].value.set(l.ox, l.oy, W, H); const want: [number, Slot][] = []
      for (let j = 0; j < N; j++) for (let m = 0; m < N; m++) { const tx = (l.ox + m) % W, ty = l.oy + j, s = l.slots[(ty % N) * N + tx % N]; if (s.x !== tx || s.y !== ty) { s.x = tx; s.y = ty; s.state = 0; s.k = 0; s.retry = 0 } if (s.state === 0 && s.retry < performance.now() && this.exists(l, tx, ty)) want.push([Math.hypot(off(tx + .5 - x), ty + .5 - y), s]) }
      want.sort((a, c) => a[0] - c[0]); for (const [, s] of want) if (this.loading < 4) this.load(b.def.id, k, l, s)
      // the first tiles over a plain map come in together and slowly, not as a patchwork: they wait for each other, up to three seconds
      const fresh = i === 0 && l.slots.every(s => s.k === 0), late = l.slots.some(s => s.state !== 2 && this.exists(l, s.x, s.y)); if (!fresh) l.wait = 0; else if (!hold && l.slots.some(s => s.state === 2)) l.wait += dt
      if (!fresh || !late || l.wait > 3) l.slots.forEach(s => { if (s.state === 2) s.k = Math.min(1, s.k + dt * (i === 0 ? .8 : 2.5)) }); l.slots.forEach((s, n) => { val[n] = s.k * s.k * (3 - 2 * s.k) })
    }
    this.turn = (this.turn + 1) % 3; const q = hold || glide && this.turn ? undefined : this.queue.shift(); if (q) { if (this.body.def.id === q.id && q.s.x === q.x && q.s.y === q.y && q.l.tex) { const t = new THREE.Texture(q.img); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; this.e.renderer.copyTextureToTexture(t, q.l.tex, null, new THREE.Vector2(q.x % N * T, q.y % N * T)); t.dispose(); q.s.state = 2 } q.img.close() } // one upload per frame
  }
  private load(id: string, k: number, l: Level, s: Slot) {
    const x = s.x, y = s.y, mine = () => this.body?.def.id === id && s.x === x && s.y === y; s.state = 1; this.loading++
    fetch(`${import.meta.env.BASE_URL}tiles/${id}/${k}/${y}_${x}.webp`).then(r => { if (!r.ok) throw new Error('tile ' + r.status); return r.blob() }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(img => { if (mine()) this.queue.push({ img, l, s, x, y, id }); else img.close() })
      .catch(() => { if (mine()) { s.state = 0; s.retry = performance.now() + 15000 } }).finally(() => { this.loading-- })
  }
}
