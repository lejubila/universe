import * as THREE from 'three'
import { plumeVert, plumeFrag, bubbleFrag, streakVert, streakFrag } from './shaders'
import type { ShipId } from '../sim/voyage'
/** Models are built in metres, nose towards +Z, and scaled to km by the engine. */
export interface Ship { id: ShipId; group: THREE.Group; size: number; tick(dt: number, power: number, warp: number): void }

function panels(seed: number, base: string, n = 260) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.fillStyle = base; g.fillRect(0, 0, 512, 512)
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < n; i++) { const w = 16 * (1 + Math.floor(r() * 6)), h = 16 * (1 + Math.floor(r() * 3)), x = 16 * Math.floor(r() * 32), y = 16 * Math.floor(r() * 32), v = r()
    g.fillStyle = v > .5 ? `rgba(255,255,255,${(v - .5) * .16})` : `rgba(0,0,0,${(.5 - v) * .3})`; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w, h) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
const mat = (color: string, rough = .55, metal = .4, map?: THREE.Texture, extra: object = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...(map && { map, bumpMap: map, bumpScale: 1.2 }), ...extra })
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: number[] = [0, 0, 0], r: number[] = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(p[0], p[1], p[2]); o.rotation.set(r[0], r[1], r[2]); return o }
const bar = (a: number[], b: number[], r: number, m: THREE.Material) => { const A = new THREE.Vector3(...a as [number, number, number]), B = new THREE.Vector3(...b as [number, number, number]), d = B.clone().sub(A)
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o }
const H = Math.PI / 2
const plume = (r: number, l: number, col: string) => { const m = new THREE.ShaderMaterial({ vertexShader: plumeVert, fragmentShader: plumeFrag, uniforms: { uCol: { value: new THREE.Color(col) }, uT: { value: 0 }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  const g = new THREE.CylinderGeometry(1, .45, 1, 32, 24, true).translate(0, -.5, 0), o = new THREE.Mesh(g, m); o.scale.set(r, l, r); o.rotation.x = H; o.frustumCulled = false; return o } // extends towards -Z

function probe(): Ship {
  const g = new THREE.Group(), white = mat('#e9e6df', .7, .05), gold = mat('#c9953a', .34, .85, panels(5, '#fff', 120)), dark = mat('#3b3c40', .6, .6), grey = mat('#9a9ca0', .5, .7)
  const pts: THREE.Vector2[] = []; for (let i = 0; i <= 24; i++) { const r = 1.85 * i / 24; pts.push(new THREE.Vector2(r, r * r * .19)) }
  g.add(mesh(new THREE.LatheGeometry(pts, 64), mat('#f1efe9', .6, .05, undefined, { side: THREE.DoubleSide }), [0, 0, .55], [H, 0, 0]))
  g.add(mesh(new THREE.CylinderGeometry(.32, .42, .25, 24), white, [0, 0, 2.15], [H, 0, 0])); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.add(bar([Math.cos(a) * 1.5, Math.sin(a) * 1.5, .98], [Math.cos(a) * .25, Math.sin(a) * .25, 2.1], .018, grey)) }
  g.add(mesh(new THREE.CylinderGeometry(.9, .9, .47, 10), gold, [0, 0, .2], [H, 0, 0]), mesh(new THREE.SphereGeometry(.36, 24, 16), dark, [0, 0, -.2]))
  const boom = (a: number[], b: number[], w: number) => { const A = new THREE.Vector3(...a as [number, number, number]), B = new THREE.Vector3(...b as [number, number, number]), d = B.clone().sub(A), n = Math.ceil(d.length() / w / 1.4), u = new THREE.Vector3(0, 0, 1).cross(d).normalize().multiplyScalar(w / 2), v = d.clone().cross(u).normalize().multiplyScalar(w / 2)
    const rail = [u.clone().add(v), u.clone().negate().add(v), v.clone().multiplyScalar(-1.4)]; for (const r of rail) g.add(bar(A.clone().add(r).toArray(), B.clone().add(r).toArray(), w * .06, grey))
    for (let i = 0; i < n; i++) { const p = A.clone().addScaledVector(d, i / n), q = A.clone().addScaledVector(d, (i + 1) / n); g.add(bar(p.add(rail[i % 3]).toArray(), q.add(rail[(i + 1) % 3]).toArray(), w * .04, grey)) } }
  boom([.8, 0, .2], [3, .25, .1], .22); g.add(mesh(new THREE.BoxGeometry(.5, .4, .45), white, [3.1, .3, .25]), mesh(new THREE.CylinderGeometry(.11, .13, .9, 16), dark, [3.35, .55, .35], [H, 0, 0]), mesh(new THREE.CylinderGeometry(.08, .08, .5, 16), white, [2.9, .62, .4], [H, 0, 0]))
  boom([-.8, 0, .2], [-2, -.35, 0], .2); for (let i = 0; i < 3; i++) { const z = -1.95 - i * .56; g.add(mesh(new THREE.CylinderGeometry(.2, .2, .5, 12), dark, [z, -.35 - i * .12, -.02], [0, 0, H + .2])); for (let k = 0; k < 6; k++) g.add(mesh(new THREE.BoxGeometry(.5, .62, .012), dark, [z, -.35 - i * .12, -.02], [k * Math.PI / 6, 0, .2])) }
  boom([0, .85, .1], [.6, 9.5, -1.2], .16); g.add(bar([-.3, -.8, 0], [-4.5, -6, -1.6], .012, grey), bar([.3, -.8, 0], [4.5, -6, -1.6], .012, grey), mesh(new THREE.CylinderGeometry(.152, .152, .02, 32), gold, [.62, .68, .2], [0, 0, 0]))
  return { id: 'probe', group: g, size: 8, tick() {} }
}
function torch(): Ship {
  const g = new THREE.Group(), hull = mat('#d8d5cd', .62, .25, panels(11, '#fff')), dark = mat('#4a4d53', .55, .6, panels(23, '#fff')), tank = mat('#f3efe6', .4, .15, panels(37, '#fff', 60)), frame = mat('#85888c', .5, .75), win = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, .95) })
  // shield, spine, habitat ring, tanks, radiators, engine
  g.add(mesh(new THREE.SphereGeometry(34, 48, 20, 0, 7, 0, .95), mat('#8d8a84', .8, .2, panels(3, '#fff')), [0, 0, 128], [H, 0, 0]), mesh(new THREE.CylinderGeometry(8, 11, 26, 32), hull, [0, 0, 142], [H, 0, 0]))
  for (const [x, y] of [[7, 7], [-7, 7], [-7, -7], [7, -7]]) g.add(bar([x, y, -90], [x, y, 130], .9, frame)); for (let z = -90; z < 130; z += 11) { const k = ((z + 90) / 11) % 2 ? 1 : -1; for (const [a, b] of [[[7, 7], [-7, 7]], [[-7, 7], [-7, -7]], [[-7, -7], [7, -7]], [[7, -7], [7, 7]]]) { g.add(bar([a[0], a[1], z], [b[0], b[1], z], .45, frame), bar([(k > 0 ? a : b)[0], (k > 0 ? a : b)[1], z], [(k > 0 ? b : a)[0], (k > 0 ? b : a)[1], z + 11], .35, frame)) } }
  const hab = new THREE.Group(); hab.position.z = 92; hab.add(mesh(new THREE.TorusGeometry(46, 6.5, 24, 96), hull)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; hab.add(bar([0, 0, 0], [Math.cos(a) * 41, Math.sin(a) * 41, 0], 2, dark)) }
  const wg = new THREE.BoxGeometry(.5, 1.7, .9), wi = new THREE.InstancedMesh(wg, win, 360), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let k = 0; for (let i = 0; i < 180; i++) for (const s of [1, -1]) { const a = i * Math.PI / 90; q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a); const on = (i * 7919) % 11 > 3; m4.compose(new THREE.Vector3(Math.cos(a) * 49.4, Math.sin(a) * 49.4, s * 5.65), q, new THREE.Vector3(1, 1, on ? 1 : .001)); wi.setMatrixAt(k++, m4) } hab.add(wi)
  hab.add(mesh(new THREE.CylinderGeometry(12, 12, 16, 32), dark, [0, 0, 0], [H, 0, 0])); g.add(hab)
  for (const z of [52, 14, -24]) for (let i = 0; i < 4; i++) { const a = i * H + Math.PI / 4; g.add(mesh(new THREE.SphereGeometry(16.5, 40, 28), tank, [Math.cos(a) * 25, Math.sin(a) * 25, z]), mesh(new THREE.TorusGeometry(16.6, .5, 6, 48), frame, [Math.cos(a) * 25, Math.sin(a) * 25, z])) }
  const glow = new THREE.MeshStandardMaterial({ color: '#33302d', roughness: .8, emissive: '#ff4a16', emissiveIntensity: 0 }); for (const s of [1, -1]) { g.add(mesh(new THREE.BoxGeometry(78, .9, 52), glow, [s * 50, 0, -66])); for (let i = 0; i < 8; i++) g.add(mesh(new THREE.BoxGeometry(.8, 1.8, 52), frame, [s * (14 + i * 10.6), 0, -66])) }
  g.add(mesh(new THREE.CylinderGeometry(15, 17, 24, 32), dark, [0, 0, -100], [H, 0, 0])); const bell: THREE.Vector2[] = []; for (let i = 0; i <= 20; i++) bell.push(new THREE.Vector2(8 + 22 * Math.sqrt(i / 20), -i * 2.1)); g.add(mesh(new THREE.LatheGeometry(bell, 64), mat('#55504c', .45, .8, undefined, { side: THREE.DoubleSide }), [0, 0, -112], [H, 0, 0])); for (let i = 1; i < 5; i++) g.add(mesh(new THREE.TorusGeometry(9 + 22 * Math.sqrt(i / 5), 1.2, 8, 64), frame, [0, 0, -112 - i * 8.4]))
  const p = plume(19, 460, '#5f9dff'), p2 = plume(8, 240, '#cfe0ff'); p.position.z = p2.position.z = -128; g.add(p, p2); let T = 0
  return { id: 'torch', group: g, size: 190, tick(dt, pw) { T += dt; hab.rotation.z += dt * .42; for (const x of [p, p2]) { const u = (x.material as THREE.ShaderMaterial).uniforms; u.uT.value = T; u.uPower.value = pw; x.visible = pw > .01 } glow.emissiveIntensity = pw * .7 } }
}
function warpShip(): Ship {
  const g = new THREE.Group(), hull = mat('#c4cad2', .3, .55, panels(71, '#fff', 340)), dark = mat('#272b33', .35, .7, panels(19, '#fff')), win = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.5) })
  const prof: THREE.Vector2[] = []; for (let i = 0; i <= 60; i++) { const s = i / 60; prof.push(new THREE.Vector2(15 * Math.pow(Math.sin(Math.PI * Math.pow(s, .72)), .8) + (s > .97 ? 2 : 0), s * 150 - 75)) }
  const body = mesh(new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(Math.max(.01, v.x), v.y)), 72), hull, [0, 0, 0], [H, 0, 0]); body.scale.set(1.35, 1, .62); g.add(body)
  const spine = mesh(new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(Math.max(.01, v.x * .42), v.y * .5)), 48), dark, [0, 8.2, -4], [H, 0, 0]); g.add(spine)
  for (let i = 0; i < 26; i++) for (const s of [1, -1]) g.add(mesh(new THREE.BoxGeometry(.25, .5, 1.1), win, [s * (4.9 - Math.abs(i - 12) * .03), 9.8, -22 + i * 1.6]))
  const coil = new THREE.MeshStandardMaterial({ color: '#1a1d24', roughness: .4, emissive: '#4f8dff', emissiveIntensity: .3 }), rings: THREE.Object3D[] = []
  for (const [z, r, a] of [[26, 46, .1], [-34, 56, -.1]]) { const h = new THREE.Group(); h.position.z = z; h.rotation.x = a; const o = mesh(new THREE.TorusGeometry(r, 3.4, 20, 128), hull); o.scale.set(1, .78, 1.9); const i = mesh(new THREE.TorusGeometry(r - 3, .9, 10, 128), coil); i.scale.set(1, .78, 2.2); h.add(o, i)
    for (let k = 0; k < 24; k++) { const b = k * Math.PI / 12, m = mesh(new THREE.BoxGeometry(3.2, 2.6, 15), dark, [Math.cos(b) * (r + 1.6), Math.sin(b) * (r + 1.6) * .78, 0], [0, 0, b]); h.add(m) }
    g.add(h); rings.push(i); for (const s of [1, -1]) { const w = mesh(new THREE.CylinderGeometry(1, 1, 1, 24), dark, [s * (r * .5 + 5), 0, z], [0, 0, H]); w.scale.set(1.3, r - 14, 8); g.add(w) } const f = mesh(new THREE.CylinderGeometry(1, 1, 1, 24), dark, [0, r * .39 + 4, z]); f.scale.set(1.1, r * .78 - 9, 7); g.add(f) }
  const eng = new THREE.MeshBasicMaterial({ color: '#9cc4ff' }); for (const s of [1, -1]) { g.add(mesh(new THREE.CylinderGeometry(3.6, 4.6, 18, 32), dark, [s * 9, 0, -62], [H, 0, 0]), mesh(new THREE.CircleGeometry(3.6, 32), eng, [s * 9, 0, -71.1], [0, Math.PI, 0])) }
  const pl = [1, -1].map(s => { const p = plume(4, 70, '#6ea6ff'); p.position.set(s * 9, 0, -70); g.add(p); return p })
  const bub = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ vertexShader: plumeVert, fragmentShader: bubbleFrag, uniforms: { uT: { value: 0 }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); bub.scale.set(84, 72, 128); g.add(bub)
  const N = 1100, pos = new Float32Array(N * 6), tip = new Float32Array(N * 2); let sd = 99; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < N; i++) { const a = r() * 6.283, R = 110 + 1500 * r() ** 1.6, x = Math.cos(a) * R, y = Math.sin(a) * R, z = r() * 9000; pos.set([x, y, z, x, y, z], i * 6); tip[i * 2 + 1] = 1 }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('tip', new THREE.BufferAttribute(tip, 1))
  const st = new THREE.LineSegments(sg, new THREE.ShaderMaterial({ vertexShader: streakVert, fragmentShader: streakFrag, uniforms: { uOff: { value: 0 }, uLen: { value: 100 }, uSpan: { value: 9000 }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); st.frustumCulled = false; g.add(st); let T = 0, off = 0
  return { id: 'warp', group: g, size: 92, tick(dt, pw, w) { T += dt; for (const p of pl) { const u = (p.material as THREE.ShaderMaterial).uniforms; u.uT.value = T; u.uPower.value = .35 + pw * .6 } coil.emissiveIntensity = .5 + w * 3.2 + .2 * Math.sin(T * 3)
    const b = (bub.material as THREE.ShaderMaterial).uniforms; b.uT.value = T; b.uPower.value = w; bub.visible = st.visible = w > .01; off = (off - dt * (300 + 5200 * w) + 9e6) % 9000; const u = (st.material as THREE.ShaderMaterial).uniforms; u.uOff.value = off; u.uLen.value = 30 + 900 * w * w; u.uPower.value = w * .9 } }
}
export const makeShip = (id: ShipId) => id === 'probe' ? probe() : id === 'torch' ? torch() : warpShip()
