import * as THREE from 'three'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/** Objects on this layer are drawn a second time at full resolution with smooth edges. Layers 1 to 4 are left to the sky captures. */
export const SHIP = 7
const MAX = { pc: 2.1e6, phone: 1.3e6 }
/** Final pass. The background keeps its cheap resolution; the ship is drawn again, sharp, and laid over it.
 *  The layer's alpha is the ship's coverage, so glows outside the hull come only from the background. */
export class ShipOutput extends OutputPass {
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); private old = new THREE.Color(); on = false; /** Given up: this device cannot afford the layer. */ off = false; k = 1; samples = 4; private W = 4; private Hh = 4; private ball = new THREE.Sphere(); private sub: THREE.PerspectiveCamera = new THREE.PerspectiveCamera()
  /** The hull is on this layer only, not in the main picture: the glow there belongs to what lies behind it. */
  alone = false
  /** Hull to frame (null = whole screen, as from the cabin). */
  hull: { o: THREE.Object3D; r: number } | null = null
  constructor(private scene: THREE.Scene, private cam: THREE.PerspectiveCamera, private bloom: () => THREE.Texture) {
    super(); const m = this.material as THREE.RawShaderMaterial, u = this.uniforms as Record<string, THREE.IUniform>; u.tShip = { value: null }; u.tBloom = { value: null }; u.uOn = { value: 0 }; u.uGlow = { value: 1 }; u.uBox = { value: new THREE.Vector4(0, 0, 1, 1) }; const a = 'gl_FragColor = texture2D( tDiffuse, vUv );', f = m.fragmentShader
    if (!f.includes(a)) throw new Error('OutputPass changed'); m.fragmentShader = f.replace(a, a + '\n vec2 q=(vUv-uBox.xy)/uBox.zw; if(uOn>.5&&q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){ vec4 s=texture2D(tShip,q); if(s.a>.004){ float k=min(s.a,1.); gl_FragColor.rgb=gl_FragColor.rgb*(1.-k)+s.rgb+texture2D(tBloom,vUv).rgb*k*uGlow; } }').replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse,tShip,tBloom; uniform float uOn,uGlow; uniform vec4 uBox;')
  }
  /** Resolution of the layer for a window of w x h points. */
  ratio(w: number, h: number, phone: boolean) { return Math.min(devicePixelRatio, Math.sqrt((phone ? MAX.phone : MAX.pc) / (w * h))) * this.k }
  fit(w: number, h: number) { this.W = Math.round(w); this.Hh = Math.round(h) }
  /** Part of the screen to draw, in pixels from the top left: the ship's surroundings, in steps of 64 so that the buffer is rarely remade. */
  private box(): [number, number, number, number] {
    const W = this.W, H = this.Hh, c = this.cam; if (!this.hull) return [0, 0, W, H]
    const b = this.ball; this.hull.o.getWorldPosition(b.center); b.center.applyMatrix4(c.matrixWorldInverse); const d = -b.center.z, r = this.hull.r; if (d < r * 1.05) return [0, 0, W, H]
    const P = c.projectionMatrix.elements, f = 1 / Math.sqrt(d * d - r * r), cx = (P[0] * b.center.x / d - P[8]) * .5 + .5, cy = .5 - (P[5] * b.center.y / d - P[9]) * .5, g = 1 + Math.hypot(b.center.x, b.center.y) / d, rx = r * f * P[0] * .5 * g * W + 4, ry = r * f * P[5] * .5 * g * H + 4
    const w = Math.min(W, Math.ceil(rx / 32) * 64), h = Math.min(H, Math.ceil(ry / 32) * 64); return [Math.round(Math.min(W - w, Math.max(0, cx * W - w / 2))), Math.round(Math.min(H - h, Math.max(0, cy * H - h / 2))), w, h]
  }
  /** One step cheaper; false when there is nothing left to give. */
  ease() { if (this.samples > 2) this.samples = 2; else if (this.k > .72) this.k = Math.max(.7, this.k * .85); else if (!this.off) this.off = true; else return false; return true }
  render(r: THREE.WebGLRenderer, w: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, dt: number, mask: boolean) {
    const u = this.uniforms as Record<string, THREE.IUniform>; u.uOn.value = +this.on; u.uGlow.value = this.alone ? 0 : 1
    if (this.on) {
      const [x, y, bw, bh] = this.box(), n = this.hull ? this.samples : Math.min(2, this.samples), t = this.rt; if (t.samples !== n) { t.samples = n; t.dispose() } if (bw > t.width || bh > t.height || bw * bh < t.width * t.height * .6 || !this.hull) t.setSize(bw, bh)
      // the buffer may be larger than needed: widen the box to fill it
      const w2 = t.width, h2 = t.height, x2 = Math.max(0, Math.min(this.W - w2, x)), y2 = Math.max(0, Math.min(this.Hh - h2, y)), k = this.sub, P = this.cam.projectionMatrix.elements, sx = this.W / w2, sy = this.Hh / h2, ox = (2 * x2 + w2) / this.W - 1, oy = 1 - (2 * y2 + h2) / this.Hh
      k.copy(this.cam, false); k.matrixAutoUpdate = k.matrixWorldAutoUpdate = false; k.matrixWorld.copy(this.cam.matrixWorld); k.matrixWorldInverse.copy(this.cam.matrixWorldInverse); const E = k.projectionMatrix.copy(this.cam.projectionMatrix).elements; E[0] = P[0] * sx; E[8] = (P[8] + ox) * sx; E[5] = P[5] * sy; E[9] = (P[9] + oy) * sy; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); k.layers.set(SHIP)
      const a = r.getClearAlpha(); r.getClearColor(this.old); r.setClearColor(0, 0); r.setRenderTarget(t); r.clear(); r.render(this.scene, k); r.setClearColor(this.old, a); (u.uBox.value as THREE.Vector4).set(x2 / this.W, 1 - (y2 + h2) / this.Hh, w2 / this.W, h2 / this.Hh); u.tShip.value = t.texture; u.tBloom.value = this.bloom()
    }
    super.render(r, w, b, dt, mask)
  }
  dispose() { this.rt.dispose(); super.dispose() }
}
