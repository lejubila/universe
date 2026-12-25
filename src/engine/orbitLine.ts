import * as THREE from 'three'
/** An orbit drawn as a thin ribbon with its own soft edges: it stays a clean line at any resolution, with or without antialiasing. */
const vert = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 A,B; uniform vec2 uRes; uniform float uW; varying float vE,vQ; void main(){
 vec4 a=modelViewMatrix*vec4(A,1.),b=modelViewMatrix*vec4(B,1.); float nz=-1e-4*max(length(a.xyz),length(b.xyz)); if(a.z>nz&&b.z>nz){ gl_Position=vec4(9.,9.,9.,1.); return; }
 if(a.z>nz)a=mix(a,b,(nz-a.z)/(b.z-a.z)); else if(b.z>nz)b=mix(b,a,(nz-b.z)/(a.z-b.z)); // cut what lies behind the camera
 vec4 ca=projectionMatrix*a,cb=projectionMatrix*b; vec2 pa=ca.xy/ca.w,pb=cb.xy/cb.w,d=(pb-pa)*uRes; float l=length(d); d=l>1e-6?d/l:vec2(1.,0.); float h=uW*.5+1.; vec4 c=position.x>.5?cb:ca;
 vE=position.y*h; vQ=1./c.w; gl_Position=vec4((position.x>.5?pb:pa)+vec2(-d.y,d.x)*vE*2./uRes,0.,1.); }`
const frag = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCol; uniform float uA,uW; varying float vE,vQ; void main(){ float e=clamp(uW*.5+.5-abs(vE),0.,1.); if(e<=0.)discard; gl_FragColor=vec4(uCol,uA*e);
 #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
 gl_FragDepth=log2(1.+1./vQ)*logDepthBufFC*.5;
 #endif
}`
export class OrbitLine extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  constructor(color: THREE.Color, res: THREE.IUniform, width: THREE.IUniform) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    super(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uCol: { value: color }, uA: { value: 0 }, uRes: res, uW: width }, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.frustumCulled = false
  }
  /** Last point of a path that is still being drawn. */
  tip(p: number[]) { const a = this.geometry.getAttribute('A') as THREE.InterleavedBufferAttribute; a.data.array.set(p, 3); a.data.needsUpdate = true }
  /** Closed or open path: xyz triplets. */
  path(v: Float32Array) { const b = new THREE.InstancedInterleavedBuffer(v, 3), g = this.geometry; g.dispose(); g.setAttribute('A', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('B', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.instanceCount = v.length / 3 - 1 }
}
/** Many separate segments, each with its own colour and strength, drawn behind everything else: only bodies in front of them hide them. */
export class Segments extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private b: THREE.InstancedInterleavedBuffer; private n = 0
  constructor(private max: number, res: THREE.IUniform, width: THREE.IUniform) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 10), 10); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('A', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('B', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute('C', new THREE.InterleavedBufferAttribute(b, 4, 6))
    super(g, new THREE.ShaderMaterial({ vertexShader: vert.replace('attribute vec3 A,B;', 'attribute vec3 A,B; attribute vec4 C; varying vec4 vC;').replace('vE=position.y*h;', 'vC=C; vE=position.y*h;'), fragmentShader: `uniform float uW; varying float vE,vQ; varying vec4 vC; void main(){ float e=clamp(uW*.5+.5-abs(vE),0.,1.); if(e<=0.)discard; gl_FragColor=vec4(vC.rgb,vC.a*e); gl_FragDepth=.999999; }`, uniforms: { uRes: res, uW: width }, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.b = b; this.frustumCulled = false
  }
  begin() { this.n = 0 }
  put(a: number[], b: number[], c: number[], k: number) { if (this.n >= this.max) return; const o = this.n++ * 10, v = this.b.array; v[o] = a[0]; v[o + 1] = a[1]; v[o + 2] = a[2]; v[o + 3] = b[0]; v[o + 4] = b[1]; v[o + 5] = b[2]; v[o + 6] = c[0]; v[o + 7] = c[1]; v[o + 8] = c[2]; v[o + 9] = k }
  end() { this.b.needsUpdate = true; this.geometry.instanceCount = this.n }
}
