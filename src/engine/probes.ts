import * as THREE from 'three'
import { bar, join, layer, mat, mesh } from './ships'
/** Models of real probes, in metres: NASA's own where they exist, otherwise ours, with the true main dimensions and simplified details. Antennas and shields look towards +Z. */
const H = Math.PI / 2, G = () => new THREE.Group(), cyl = (a: number, b: number, h: number, n = 32) => new THREE.CylinderGeometry(a, b, h, n), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z)
function canvas(w: number, h: number, f: (k: CanvasRenderingContext2D, r: () => number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; let s = w * 31 + h; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; f(c.getContext('2d')!, r); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
let made: Record<'foil' | 'cells', THREE.Texture> | undefined
const maps = () => made ??= {
  foil: canvas(256, 256, (k, r) => { k.fillStyle = '#ddd'; k.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { const x = r() * 256, y = r() * 256, a = 8 + r() * 26; k.fillStyle = r() > .5 ? `rgba(255,255,255,${r() * .4})` : `rgba(40,30,20,${r() * .4})`; k.beginPath(); k.moveTo(x, y); k.lineTo(x + (r() - .5) * a * 2, y + r() * a); k.lineTo(x + (r() - .5) * a, y - r() * a); k.fill() } }),
  cells: canvas(256, 256, k => { k.fillStyle = '#23305e'; k.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { k.fillStyle = (i + j) % 2 ? '#1a2550' : '#202d62'; k.fillRect(i * 32 + 1, j * 32 + 1, 30, 30) } k.fillStyle = 'rgba(200,205,225,.5)'; for (let i = 0; i < 8; i++) k.fillRect(i * 32, 0, 1, 256) }) }
const white = () => mat('#e9e7e1', .6, .1), dark = () => mat('#2a2b30', .6, .4), grey = () => mat('#8d9096', .5, .6), gold = () => mat('#d9a441', .38, .75, maps().foil), black = () => mat('#1b1b1e', .55, .3, maps().foil)
/** Solar wing of w (along x) by h, facing +Z, made of n panels. */
export function wing(x0: number, w: number, h: number, n: number) { const g = G(), t = maps().cells.clone(); t.needsUpdate = true; t.repeat.set(w / n / 1.6, h / 1.6); const f = mat('#ffffff', .3, .35, t), k = mat('#c9b48a', .7, .1), s = Math.sign(w), a = Math.abs(w) / n; for (let i = 0; i < n; i++) { const x = x0 + s * a * (i + .5); g.add(mesh(box(a * .96, h, .03), f, [x, 0, 0]), mesh(box(a * .95, h * .99, .02), k, [x, 0, -.03])) } g.add(bar([0, 0, -.05], [x0 + w, 0, -.05], .035, grey())); return g }
/** Probes of which there is no free model: ours. */
const MAKE: Record<string, () => THREE.Group> = {
  hayabusa2() { const g = G(), f = gold(), k = black(), w = white(); g.add(mesh(box(1, 1.6, 1.25), f), mesh(box(1.02, 1.3, .3), k, [0, 0, -.3]), wing(.75, 2.25, 1.35, 3), wing(-.75, -2.25, 1.35, 3)); for (const y of [-.42, .42]) g.add(mesh(cyl(.4, .4, .03, 48), w, [0, y, .68], [H, 0, 0]), mesh(cyl(.41, .41, .02, 48), grey(), [0, y, .655], [H, 0, 0])) // two flat antennas
    g.add(mesh(cyl(.1, .1, .75, 24), w, [.28, -.35, -1], [H, 0, 0]), mesh(cyl(.1, .15, .22, 24), grey(), [.28, -.35, -1.47], [H, 0, 0])); g.add(mesh(new THREE.CylinderGeometry(.19, .12, .16, 32), mat('#c9a27a', .8, 0), [.42, .5, -.68], [H, 0, 0])); /* sampling horn, return capsule */ for (const [x, z] of [[-.16, -.12], [.16, -.12], [-.16, .2], [.16, .2]]) g.add(mesh(cyl(.1, .08, .1, 24), dark(), [x, .85, z])) /* four ion engines */
    for (const [x, y] of [[-.4, -.55], [-.3, .1], [-.42, .55]]) g.add(mesh(cyl(.06, .07, .22, 20), dark(), [x, y, -.72], [H, 0, 0])); for (const x of [-.45, .45]) for (const y of [-.75, .75]) g.add(mesh(cyl(.02, .035, .08, 12), grey(), [x, y, -.66], [H, 0, 0])); return g },
  // tail to the Sun, as it flew
  orion() { const g = G(), w = mat('#c9c7c0', .35, .7, maps().foil), n = mat('#5a4c44', .4, .8); n.side = THREE.DoubleSide; g.add(mesh(cyl(2.51, .75, 3), w, [0, 0, -3.3], [-H, 0, 0]), mesh(cyl(.75, .7, .35), white(), [0, 0, -4.95], [-H, 0, 0]), mesh(cyl(2.55, 2.55, .5, 48), grey(), [0, 0, -1.55], [H, 0, 0]), mesh(cyl(2.05, 2.05, 3.2, 40), white(), [0, 0, .3], [H, 0, 0]), mesh(new THREE.CylinderGeometry(.85, .25, 1.5, 32, 1, true), n, [0, 0, 2.5], [H, 0, 0])); for (let i = 0; i < 4; i++) { const o = G(); o.add(wing(2.3, 6.6, 1.95, 3)); o.position.z = 1.4; o.rotation.z = .785 + i * H; g.add(o) } return g },
}
/** kind 'way': nose along its motion; 'stand': upright over the ground, leaning back to brake; 'climb': upright, leaning forward. */
export interface Craft { group: THREE.Group; reach: number; /** Shows the parts present at a date and tells how they are turned. */ set?(day: number): 'way' | 'stand' | 'climb' }
/** NASA's own models, public/craft (scripts/craft.mjs), in metres. */
export async function loadModel(id: string) { const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]); return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}craft/${id}.glb`)).scene }
const far = (g: THREE.Object3D) => { g.updateWorldMatrix(true, true); const s = new THREE.Box3().setFromObject(g); return Math.max(...s.min.toArray().map(Math.abs), ...s.max.toArray().map(Math.abs)) }
/** Apollo 11: the command ship with the lunar module on its nose; the lunar module alone, later without its legs; the command ship again. */
async function apollo(): Promise<Craft> {
  const [ship, legs, cabin] = await Promise.all(['csm', 'eagle1', 'eagle2'].map(loadModel)), all = G(), lm = G(), at = (h: number, m: number) => (Date.UTC(1969, 6, 16, 13, 32) - 946728000000) / 864e5 + h / 24 + m / 1440, T = [at(3, 24), at(100, 12), at(124, 22), at(128, 3), at(130, 9)]
  legs.position.z = cabin.position.z = -2.6; lm.add(legs, cabin); all.add(ship, lm); layer(all); all.scale.setScalar(.001); const c: Craft = { group: all, reach: 12, set(t) { const docked = t >= T[0] && t < T[1] || t >= T[3] && t < T[4], alone = t >= T[1] && t < T[3]; ship.visible = !alone; lm.visible = docked || alone; legs.visible = t < T[2]; lm.position.z = docked ? 8.3 : 0; lm.rotation.x = docked ? Math.PI : 0; ship.position.z = 0; c.reach = alone ? 4.4 : docked ? 11 : 6.1; return !alone ? 'way' : t < T[2] ? 'stand' : 'climb' } }; return c
}
/** Builds a model and scales it to km. */
export async function makeProbe(kind: string): Promise<Craft> {
  if (kind === 'apollo') return apollo(); if (!MAKE[kind]) { const g = await loadModel(kind), all = G(); all.add(g); layer(all); const reach = far(all); all.scale.setScalar(.001); return { group: all, reach } }
  const g = MAKE[kind](), all = G(); g.updateWorldMatrix(true, true); g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { const c = new THREE.Mesh(m.geometry, m.material); c.applyMatrix4(m.matrixWorld); all.add(c) } }); join(all); layer(all); const reach = far(all); all.scale.setScalar(.001); return { group: all, reach }
}
