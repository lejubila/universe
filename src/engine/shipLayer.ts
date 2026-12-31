import * as THREE from 'three'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/** Objects on this layer are drawn a second time at full resolution with smooth edges. Layers 1 to 4 are left to the sky captures. */
export const SHIP = 7
/** Depth without the logarithm: the shader no longer writes it, so the graphics card can throw away hidden points before working them out. Distances from n to f (km) take the part lo..hi of the depth buffer: the inside of the Station before the Station seen from its windows, and both before the Earth (about .16, by the logarithm of the main camera). */
export const plainDepth = (s: { vertexShader: string; fragmentShader: string }, lo: number, hi: number, n: number, f: number) => { const g = (x: number) => x.toExponential(8), a = '#include <logdepthbuf_vertex>', b = '#include <logdepthbuf_fragment>'; if (!s.vertexShader.includes(a) || !s.fragmentShader.includes(b)) throw new Error('depth chunks changed'); s.vertexShader = s.vertexShader.replace(a, `gl_Position.z=gl_Position.w*(${g(2 * lo - 1)})+${g(2 * (hi - lo) / (1 / n - 1 / f))}*(gl_Position.w/${g(n)}-1.);`); s.fragmentShader = s.fragmentShader.replace(b, '') }
const MAX = { pc: 2.1e6, phone: 1.3e6 }
/** Final pass. The background keeps its cheap resolution; the ship is drawn again, sharp, and laid over it.
 *  The layer's alpha is the ship's coverage, so glows outside the hull come only from the background. */
export class ShipOutput extends OutputPass {
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); private old = new THREE.Color(); on = false; /** Given up: this device cannot afford the layer. */ off = false; k = 1; samples = 4; private W = 4; private Hh = 4; private ball = new THREE.Sphere(); private sub: THREE.PerspectiveCamera = new THREE.PerspectiveCamera()
  /** The hull is on this layer only, not in the main picture: the glow there belongs to what lies behind it. */
  alone = false
  /** Edges smoothed less: a phone with the whole Station in front. */
  few = false
  /** Hull to frame (null = whole screen, as from the cabin). */
  hull: { o: THREE.Object3D; r: number; /** Goes through points that hold the whole hull: a closer frame than the ball. */ corners?: (f: (v: THREE.Vector3) => void) => void } | null = null
  constructor(private scene: THREE.Scene, private cam: THREE.PerspectiveCamera, private bloom: () => THREE.Texture) {
    super(); const m = this.material as THREE.RawShaderMaterial, u = this.uniforms as Record<string, THREE.IUniform>; u.tShip = { value: null }; u.tBloom = { value: null }; u.uOn = { value: 0 }; u.uGlow = { value: 1 }; u.uHalf = { value: 0 }; u.uLow = { value: new THREE.Matrix3() }; u.uHigh = { value: new THREE.Matrix3() }; this.needsSwap = false; /* the last pass: the background stays where it is */ u.uPart = { value: new THREE.Vector2(1, 1) }; u.uBox = { value: new THREE.Vector4(0, 0, 1, 1) }; const a = 'gl_FragColor = texture2D( tDiffuse, vUv );', f = m.fragmentShader
    if (!f.includes(a)) throw new Error('OutputPass changed'); m.fragmentShader = f.replace(a, 'gl_FragColor=texture2D(tDiffuse,uHalf>.5?turned(vUv):uPart.x<1.?min(vUv*uPart.x,uPart.x-.002):vUv);\n vec2 q=(vUv-uBox.xy)/uBox.zw; if(uOn>.5&&q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){ vec4 s=texture2D(tShip,uPart.y<1.?min(q*uPart.y,uPart.y-.001):q); if(s.a>.004){ float k=min(s.a,1.); gl_FragColor.rgb=gl_FragColor.rgb*(1.-k)+s.rgb+texture2D(tBloom,vUv).rgb*k*uGlow; } }').replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse,tShip,tBloom; uniform float uOn,uGlow,uHalf; uniform vec2 uPart; uniform mat3 uLow,uHigh; vec2 turned(vec2 v){ vec3 n=vec3(v*2.-1.,1.),a=uLow*n,b=uHigh*n; vec2 p=a.xy/a.z*.5+.5,q=b.xy/b.z*.5+.5; bool low=p.y<.5||q.y<.5&&v.y<.5; p=low?p:q; p.y=low?min(p.y,.499):max(p.y,.501); return clamp(p,.001,.999); } uniform vec4 uBox;')
  }
  /** Resolution of the layer for a window of w x h points. */
  ratio(w: number, h: number, phone: boolean) { return Math.min(devicePixelRatio, Math.sqrt((phone ? MAX.phone : MAX.pc) / (w * h))) * this.k }
  fit(w: number, h: number) { this.W = Math.round(w); this.Hh = Math.round(h) }
  /** Part of the screen to draw, in pixels from the top left: the ship's surroundings, in steps of 64 so that the buffer is rarely remade. */
  private box(): [number, number, number, number] {
    const W = this.W, H = this.Hh, c = this.cam; if (!this.hull) return [0, 0, W, H]
    if (this.hull.corners) return this.close(this.hull.o, this.hull.corners); const b = this.ball; this.hull.o.getWorldPosition(b.center); b.center.applyMatrix4(c.matrixWorldInverse); const d = -b.center.z, r = this.hull.r; if (d < r * 1.05) return [0, 0, W, H]
    const P = c.projectionMatrix.elements, f = 1 / Math.sqrt(d * d - r * r), cx = (P[0] * b.center.x / d - P[8]) * .5 + .5, cy = .5 - (P[5] * b.center.y / d - P[9]) * .5, g = 1 + Math.hypot(b.center.x, b.center.y) / d, rx = r * f * P[0] * .5 * g * W + 4, ry = r * f * P[5] * .5 * g * H + 4
    const w = Math.min(W, Math.ceil(rx / 32) * 64), h = Math.min(H, Math.ceil(ry / 32) * 64); return [Math.round(Math.min(W - w, Math.max(0, cx * W - w / 2))), Math.round(Math.min(H - h, Math.max(0, cy * H - h / 2))), w, h]
  }
  /** The smallest frame round the points: clearing and smoothing empty pixels costs a weak graphics card more than the Station itself. */
  private close(o: THREE.Object3D, each: (f: (v: THREE.Vector3) => void) => void): [number, number, number, number] {
    const W = this.W, H = this.Hh, P = this.cam.projectionMatrix.elements, V = this.cam.matrixWorldInverse; let a = 1e9, b = 1e9, c = -1e9, d = -1e9, near = false; o.updateMatrixWorld()
    each(v => { v.applyMatrix4(V); const z = -v.z; if (z < 1e-3) { near = true; return } const x = ((P[0] * v.x / z - P[8]) * .5 + .5) * W, y = (.5 - (P[5] * v.y / z - P[9]) * .5) * H; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y) })
    if (near) return [0, 0, W, H]; a = Math.max(0, Math.floor(a) - 6); b = Math.max(0, Math.floor(b) - 6); c = Math.min(W, Math.ceil(c) + 6); d = Math.min(H, Math.ceil(d) + 6); if (c <= a || d <= b) return [0, 0, Math.min(64, W), Math.min(64, H)]
    return [a, b, c - a, d - b]
  }
  /** The buffer for such a frame has room to spare, so that it is rarely remade while the Station turns or grows. */
  private room(w: number, h: number) { const t = this.rt, W = this.W, H = this.Hh, up = (x: number, m: number) => Math.min(m, Math.ceil(x * 1.15 / 64) * 64), big = t.width > W || t.height > H || up(w, W) * up(h, H) * 1.6 < t.width * t.height; if (big) t.setSize(up(w, W), up(h, H)); else if (w > t.width || h > t.height) t.setSize(w > t.width ? up(w, W) : t.width, h > t.height ? up(h, H) : t.height) }
  /** While the view turns fast, the share of the sides of each picture that is drawn: no new buffers, only fewer points. x: the background, y: the sharp layer. */
  part = new THREE.Vector2(1, 1); private early = false
  private seen = [new THREE.Quaternion(), new THREE.Quaternion()]; private turn = 0; private lens = ''
  /** While one only looks around slowly, the background is drawn half a picture at a time, low half and high half in turn: what was drawn a frame ago is turned to where one looks now. on: whether it may; l: the pictures it is drawn in. */
  halves(on: boolean, l: THREE.WebGLRenderTarget[]) {
    const u = this.uniforms as Record<string, THREE.IUniform>, c = this.cam, P = c.projectionMatrix.elements, key = [l[0].width, l[0].height, ...[0, 5, 8, 9].map(i => P[i].toFixed(3))].join(), half = on && key === this.lens, q = c.quaternion; this.lens = on ? key : ''; u.uHalf.value = +half
    if (half) { this.turn ^= 1; this.seen[this.turn].copy(q) } else for (const s of this.seen) s.copy(q)
    for (const t of l) { t.scissorTest = half; const h = t.height >> 1; if (half) t.scissor.set(0, this.turn ? h : 0, t.width, this.turn ? t.height - h : h); else t.scissor.set(0, 0, t.width, t.height) }
    if (half) { const K = new THREE.Matrix3().set(P[0], 0, P[8], 0, P[5], P[9], 0, 0, -1), I = K.clone().invert(); this.seen.forEach((s, i) => (i ? u.uHigh : u.uLow).value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(s.clone().invert().multiply(q))).premultiply(K).multiply(I)) }
    return half
  }
  /** Draws the sharp layer before the background, which can then skip what the layer hides. */
  first(r: THREE.WebGLRenderer) { this.layer(r); r.setRenderTarget(null); this.early = true; return this.rt.texture }
  /** One step cheaper; false when there is nothing left to give. */
  ease() { if (this.samples > 2) this.samples = 2; else if (this.k > .72) this.k = Math.max(.7, this.k * .85); else if (!this.off) this.off = true; else return false; return true }
  private layer(r: THREE.WebGLRenderer) {
    const u = this.uniforms as Record<string, THREE.IUniform>, [x, y, bw, bh] = this.box(), n = this.hull && !this.few ? this.samples : Math.min(2, this.samples), t = this.rt; if (t.samples !== n) { t.samples = n; t.dispose() } if (this.hull?.corners) this.room(bw, bh); else if (bw > t.width || bh > t.height || bw * bh < t.width * t.height * .6 || !this.hull) t.setSize(bw, bh)
    // the buffer may be larger than needed: widen the box to fill it
    const w2 = t.width, h2 = t.height, x2 = Math.max(0, Math.min(this.W - w2, x)), y2 = Math.max(0, Math.min(this.Hh - h2, y)), k = this.sub, P = this.cam.projectionMatrix.elements, sx = this.W / w2, sy = this.Hh / h2, ox = (2 * x2 + w2) / this.W - 1, oy = 1 - (2 * y2 + h2) / this.Hh
    k.copy(this.cam, false); k.matrixAutoUpdate = k.matrixWorldAutoUpdate = false; k.matrixWorld.copy(this.cam.matrixWorld); k.matrixWorldInverse.copy(this.cam.matrixWorldInverse); const E = k.projectionMatrix.copy(this.cam.projectionMatrix).elements; E[0] = P[0] * sx; E[8] = (P[8] + ox) * sx; E[5] = P[5] * sy; E[9] = (P[9] + oy) * sy; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); k.layers.set(SHIP)
    t.viewport.set(0, 0, Math.round(w2 * this.part.y), Math.round(h2 * this.part.y)); const a = r.getClearAlpha(); r.getClearColor(this.old); r.setClearColor(0, 0); r.setRenderTarget(t); r.clear(); r.render(this.scene, k); r.setClearColor(this.old, a); (u.uBox.value as THREE.Vector4).set(x2 / this.W, 1 - (y2 + h2) / this.Hh, w2 / this.W, h2 / this.Hh); u.tShip.value = t.texture; u.tBloom.value = this.bloom()
  }
  render(r: THREE.WebGLRenderer, w: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, dt: number, mask: boolean) {
    const u = this.uniforms as Record<string, THREE.IUniform>; u.uOn.value = +this.on; (u.uPart.value as THREE.Vector2).copy(this.part); u.uGlow.value = this.alone ? 0 : 1
    if (this.on) {
      if (!this.early) this.layer(r)
    }
    this.early = false; super.render(r, w, b, dt, mask)
  }
  dispose() { this.rt.dispose(); super.dispose() }
}
