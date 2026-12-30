import * as THREE from 'three'
import { CALLS, TIANGONG_PIECES as WHEN, TURNED } from '../data/tiangong'
import { V3, smooth } from '../sim/units'
import { wing } from './probes'
import { bar, layer, mat, mesh } from './ships'
import { StationModel, corners, fuse } from './station'
/** China's station, all ours, in metres and then scaled to km: true lengths, diameters and spans; sections and details are estimated. +X left, +Y up, +Z ahead. The laboratories are built along +X from the middle of the hub, and turned to their port. */
const H = Math.PI / 2, HUB = 4, MAST = -1.35, END = 18.5, G = () => new THREE.Group(), cyl = (a: number, b: number, h: number, n = 40) => new THREE.CylinderGeometry(a, b, h, n), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z)
type Mats = Record<'skin' | 'pale' | 'grey' | 'dark' | 'glass' | 'warm', THREE.MeshStandardMaterial>
/** A stretch of hull between two points of its axis, from a radius to another, with the seams of its blankets. ax: along x or z. */
function hull(g: THREE.Group, ax: 'x' | 'z', a: number, b: number, ra: number, rb: number, m: THREE.Material, seam?: THREE.Material) { const r: V3 = ax === 'x' ? [0, 0, -H] : [H, 0, 0], at = (t: number): V3 => ax === 'x' ? [t, 0, 0] : [0, 0, t], lo = Math.min(a, b), hi = Math.max(a, b), up = b > a; g.add(mesh(cyl(up ? rb : ra, up ? ra : rb, hi - lo), m, at((a + b) / 2), r)); if (seam) for (let i = 0, n = Math.max(1, Math.round((hi - lo) / 1.3)); i <= n; i++) g.add(mesh(new THREE.TorusGeometry(ra + (rb - ra) * i / n + .01, .035, 6, 44), seam, at(a + (b - a) * i / n), ax === 'x' ? [0, H, 0] : [0, 0, 0])) }
/** A ring to dock with, facing along the axis. */
const port = (g: THREE.Group, p: V3, r: V3, m: Mats) => g.add(mesh(cyl(.82, .95, .4), m.grey, p, r), mesh(cyl(.6, .6, .46), m.dark, p, r))
const dish = (g: THREE.Group, a: V3, b: V3, r: number, m: Mats) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 10, 0, 2 * Math.PI, 0, .95), new THREE.MeshStandardMaterial({ color: '#e8e6df', roughness: .5, side: THREE.DoubleSide })), d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); s.position.set(...b).addScaledVector(d, r * .9); g.add(bar(a, b, .05, m.grey), s, bar(b, [b[0] + d.x * r, b[1] + d.y * r, b[2] + d.z * r], .03, m.grey)) }
const rail = (g: THREE.Group, a: V3, b: V3, m: Mats) => g.add(bar(a, b, .03, m.warm))
const joint = (g: THREE.Group, l: V3[], r: number, m: Mats) => { l.forEach((q, i) => { if (i) g.add(bar(l[i - 1], q, r, m.pale)); g.add(mesh(new THREE.SphereGeometry(r * 1.55, 16, 12), m.grey, q)) }) }
function core(m: Mats) {
  const g = G(), arm = G(), wings = G(); g.add(mesh(new THREE.SphereGeometry(1.45, 40, 28), m.skin, [0, 0, HUB])); port(g, [0, 0, HUB + 1.55], [H, 0, 0], m); port(g, [1.55, 0, HUB], [0, 0, H], m); port(g, [-1.55, 0, HUB], [0, 0, H], m); port(g, [0, -1.55, HUB], [0, 0, 0], m); g.add(mesh(cyl(.6, .75, .3), m.grey, [0, 1.45, HUB]), mesh(cyl(.45, .45, .34), m.dark, [0, 1.45, HUB]))
  hull(g, 'z', HUB - 1.1, -2.3, 1.4, 1.4, m.skin, m.pale); hull(g, 'z', -2.3, -3.3, 1.4, 2.1, m.skin); hull(g, 'z', -3.3, -9.2, 2.1, 2.1, m.skin, m.pale); hull(g, 'z', -9.2, -10, 2.1, 1.5, m.pale); hull(g, 'z', -10, -10.45, 1.2, 1.2, m.grey); port(g, [0, 0, -10.65], [H, 0, 0], m)
  for (const s of [-1, 1]) { g.add(bar([s * 1.35, 0, MAST], [s * 2.7, 0, MAST], .16, m.grey), mesh(cyl(.32, .32, .5), m.grey, [s * 1.6, 0, MAST], [0, 0, H])); const w = wing(s * 2.7, s * 12.6, 5.3, 9); w.rotation.x = -H; wings.add(w)
    for (const z of [-4.4, -6.2, -8]) g.add(mesh(cyl(.2, .2, .06, 24), m.glass, [s * 2.09, .35, z], [0, 0, H])); for (const y of [-1, 1]) g.add(mesh(cyl(.16, .3, .45, 20), m.dark, [s * 1.35, y * 1.35, -10.1], [H, 0, 0]), mesh(box(.5, .34, .7), m.pale, [s * 1.62, y * 1.42, -8.7], [0, 0, s * y * .74])); rail(g, [s * 1.2, 1.9, -3.6], [s * 1.2, 1.9, -9], m) }
  dish(g, [0, -1.3, 1], [-.5, -2.5, .8], .55, m); for (const z of [2, .6]) g.add(mesh(box(.7, .5, .7), m.pale, [-.7, 1.35, z], [0, 0, .5]))
  joint(arm, [[.95, 1.25, 1.9], [1.05, 2.3, 1.7], [1.35, 3.3, -2.8], [1.1, 2.75, -7.2], [1.05, 2.2, -7.6]], .19, m)
  wings.position.z = MAST; wings.children.forEach(w => { w.position.z = 0 }); return { g, arm, wings }
}
/** The outer end of a laboratory: narrow section, open truss with the pair of wings that turns about it. */
function tail(g: THREE.Group, a: number, m: Mats) { hull(g, 'x', a, 16.1, 1.5, 1.5, m.skin, m.pale); for (const [y, z] of [[.7, .7], [.7, -.7], [-.7, .7], [-.7, -.7]]) g.add(bar([16.1, y, z], [END - .7, y * .6, z * .6], .06, m.grey)); for (const [y, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) g.add(bar([16.1, y * .7 + z * .7, y * -.7 + z * .7], [END - .7, (y * -.7 + z * .7) * .6, (y * -.7 - z * .7) * .6], .035, m.grey)); g.add(mesh(cyl(.6, .6, .5), m.grey, [END - .55, 0, 0], [0, 0, H])) }
function pair(m: Mats) { const g = G(); g.add(mesh(cyl(.42, .42, 1.6), m.grey, [0, 0, 0], [0, 0, H]), bar([0, 0, -2.4], [0, 0, 2.4], .14, m.grey)); for (const s of [-1, 1]) { const w = wing(0, 25.4, 4.35, 24), o = G(); o.add(w); w.position.x = 2.2; o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, s), new THREE.Vector3(s, 0, 0), new THREE.Vector3(0, 1, 0))); g.add(o, mesh(box(4.4, .2, .3), m.grey, [0, 0, s * 2.2])) } return g }
function lab(first: boolean, m: Mats) {
  const g = G(), extra = G(); port(g, [1.8, 0, 0], [0, 0, H], m); hull(g, 'x', 1.95, 3, 1, 2.1, m.skin); hull(g, 'x', 3, 10.9, 2.1, 2.1, m.skin, m.pale); for (const z of [-1, 1]) { rail(g, [3.4, 1.55, z * 1.55], [10.5, 1.55, z * 1.55], m); for (const x of [4.6, 7]) g.add(mesh(cyl(.2, .2, .06, 24), m.glass, [x, -.3, z * 2.08], [H, 0, 0])) }
  for (const x of [5, 6.4, 7.8, 9.2]) g.add(mesh(box(.9, .3, .9), m.pale, [x, 2.15, 0])); g.add(bar([2.2, 1.2, .5], [2.9, 2.35, .5], .1, m.grey), bar([2.9, 2.35, .5], [4.1, 2.3, .5], .1, m.grey)); // the little arm that swung it to its place
  if (first) { hull(g, 'x', 10.9, 11.4, 2.1, 1.75, m.skin); const w = extra; w.add(mesh(box(2.9, 3, 3), m.skin, [12.85, 0, 0])); for (const x of [11.45, 12.85, 14.25]) w.add(mesh(box(.08, 3.06, 3.06), m.pale, [x, 0, 0])); w.add(mesh(cyl(.72, .72, .24), m.grey, [12.85, -1.55, 0]), mesh(cyl(.56, .56, .3), m.dark, [12.85, -1.55, 0])); for (const z of [-1, 1]) w.add(mesh(box(2.2, 1.1, .3), m.pale, [12.85, .5, z * 1.6])); tail(g, 14.3, m) }
  else { hull(g, 'x', 10.9, 14.3, 2.1, 2.1, m.pale, m.grey); hull(g, 'x', 14.3, 14.6, 2.1, 1.5, m.grey); for (const z of [-1, 1]) { const q = z * 2.95; g.add(mesh(box(2.8, .16, 1.6), m.pale, [12.6, -.7, q]), bar([11.4, -.7, z * 2], [11.4, -.7, q], .06, m.grey), bar([13.8, -.7, z * 2], [13.8, -.7, q], .06, m.grey)); for (const x of [11.8, 12.6, 13.4]) g.add(mesh(box(.55, .5, .7), x > 12 && x < 13 ? m.warm : m.grey, [x, -.38, q])) } g.add(mesh(box(1.4, 1.4, .1), m.dark, [12.6, .9, 1.92], [-.44, 0, 0])); tail(g, 14.6, m) }
  dish(g, [15.4, 1.4, 0], [15.4, 2.7, .3], .6, m); return { g, extra }
}
/** A ship moored by its nose, along +Z. */
function ship(crew: boolean, m: Mats) {
  const g = G(), s = (a: number, b: number, ra: number, rb: number, x: THREE.Material) => hull(g, 'z', a, b, ra, rb, x), w = (z: number, x0: number, l: number, h: number) => { for (const k of [-1, 1]) { const o = wing(k * x0, k * l, h, 4); o.position.z = z; o.rotation.x = -H; g.add(o) } }
  if (crew) { s(0, .5, .7, .75, m.grey); s(.5, 2.9, 1.12, 1.12, m.skin); s(2.9, 3.3, 1.12, .8, m.skin); s(3.3, 5.6, .85, 1.26, m.warm); s(5.6, 6.1, 1.26, 1.26, m.pale); s(6.1, 8.3, 1.26, 1.4, m.skin); s(8.3, 9.25, .7, .55, m.dark); w(7, 1.5, 7, 1.9) }
  else { s(0, .5, .8, .85, m.grey); s(.5, 1.5, .9, 1.67, m.skin); s(1.5, 7, 1.67, 1.67, m.skin); s(7, 7.4, 1.67, 1.4, m.pale); s(7.4, 10, 1.4, 1.4, m.skin); s(10, 10.6, .8, .6, m.dark); w(8.7, 1.6, 5.85, 2.2) }
  return g
}
const PORTS: Record<typeof CALLS[0]['slot'], { r: V3; p: V3; out: V3 }> = { szf: { r: [0, 0, 0], p: [0, 0, HUB + 1.75], out: [0, 0, 1] }, tzf: { r: [0, 0, 0], p: [0, 0, HUB + 1.75], out: [0, 0, 1] }, szn: { r: [H, 0, 0], p: [0, -1.75, HUB], out: [0, -1, 0] }, tza: { r: [0, Math.PI, 0], p: [0, 0, -10.85], out: [0, 0, -1] } }
export async function makeTiangong(): Promise<StationModel> {
  const m: Mats = { skin: mat('#d9d6cc', .82, .03), pale: mat('#c3c1b8', .8, .05), grey: mat('#8f9297', .5, .5), dark: mat('#2b2d33', .6, .3), glass: mat('#11151f', .15, .6), warm: mat('#a99a78', .7, .15) }, all = G(), ids: string[] = [], groups: [number, THREE.Object3D][][] = [], roots: THREE.Object3D[] = [], mid = new Map<string, { v: THREE.Vector3; r: THREE.Object3D }>()
  const into = (root: THREE.Object3D, l: [string, THREE.Object3D][]) => { roots.push(root); groups.push(l.map(([id, g]) => { root.add(g); ids.push(id); return [ids.length - 1, g] })) }
  const c = core(m), hub = c.wings; into(all, [['tianhe', c.g], ['arm', c.arm], ...(Object.keys(PORTS) as (keyof typeof PORTS)[]).map((k): [string, THREE.Object3D] => { const g = ship(k[0] === 's', m), q = PORTS[k], w = G(); g.rotation.set(...q.r); g.position.set(...q.p); w.add(g); return [k, w] })])
  const spin = G(); spin.position.z = MAST; hub.position.set(0, 0, 0); all.add(spin); into(spin, [['cwings', hub]])
  const labs = (['wentian', 'mengtian'] as const).map(id => { const first = id === 'wentian', L = lab(first, m), root = G(), turn = G(), tilt = G(), arm = G(); root.position.z = HUB; turn.position.x = END; turn.add(tilt); root.add(turn); all.add(root); if (first) joint(arm, [[8.6, 1.5, -1.5], [8.7, 2.5, -2.1], [6.5, 2.9, -2.3], [4.4, 2.4, -2.1]], .13, m); into(root, first ? [[id, L.g], ['airlock', L.extra], ['arm2', arm]] : [[id, L.g]]); into(tilt, [[first ? 'wwings' : 'mwings', pair(m)]]); return { id, root, turn, tilt, to: first ? -Math.PI : 0 } })
  all.updateWorldMatrix(true, true); groups.forEach((l, i) => { const inv = roots[i].matrixWorld.clone().invert(); for (const [k, g] of l) mid.set(ids[k], { v: new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()).applyMatrix4(inv), r: roots[i] }) })
  const P = { value: ids.map(() => new THREE.Vector4(0, 0, 0, 1)) }, far = { on: false }, crates = groups.flatMap((l, i) => fuse(roots[i], l, P, far)); layer(all); const skin: THREE.Mesh[] = []; all.traverse(o => { if ((o as THREE.Mesh).isMesh) skin.push(o as THREE.Mesh) }); all.scale.setScalar(.001)
  let main = true, last = NaN, sliding = false, lit = new Set<string>(), gone = new Set<string>()
  return { group: all, reach: 62, corners: f => corners(crates, P, f),
    set(day, span = 0, end = Infinity) { if (!span && !sliding && Math.abs(day - last) < .001) return; last = day; sliding = span > 0
      const own = (d: number) => Math.max(1e-6, Math.min(span, (end - d) * .95)), come = (d: number) => span && day < d + own(d) ? Math.max(0, 1 - (day - d) / own(d)) ** 2.4 * 34 : 0
      for (const L of labs) { const d = TURNED[L.id], u = span ? smooth(0, 1, (day - d) / own(d)) : day >= d ? 1 : 0, a = -H + (L.to + H) * u, r = come(WHEN[L.id]) + 1.6 * Math.sin(Math.PI * u); L.root.rotation.y = a; L.root.position.set(Math.cos(a) * r, 0, HUB - Math.sin(a) * r) }
      ids.forEach((id, i) => { const v = P.value[i], q = PORTS[id as keyof typeof PORTS]; let on = q ? false : day >= WHEN[id], k = 0; if (q && span) for (const c of CALLS) { const out = span * .5; if (c.slot !== id || day < c.from || day > c.to + out) continue; on = true; k = day > c.to ? ((day - c.to) / out) ** 2 * 60 : come(c.from) } v.set(q ? q.out[0] * k : 0, q ? q.out[1] * k : 0, q ? q.out[2] * k : 0, on && !gone.has(id) ? lit.has(id) ? 2 : 1 : 0) }) },
    beyond(on) { if (on === far.on) return; far.on = on; for (const o of skin) (o.material as THREE.Material).needsUpdate = true },
    main(on) { if (on === main) return; main = on; for (const o of skin) if (on) o.layers.enable(0); else o.layers.disable(0) },
    hide(l) { if (l.length !== gone.size || l.some(x => !gone.has(x))) { gone = new Set(l); last = NaN } },
    hot(l) { if (l.length !== lit.size || l.some(x => !lit.has(x))) { lit = new Set(l); last = NaN } },
    /** Those of Tianhe turn about one axis, the others about two: they always face the Sun. */
    sun(d) { if (Math.hypot(d[1], d[2]) > .05) spin.rotation.x = Math.atan2(d[2], d[1]); for (const L of labs) { const a = L.root.rotation.y, x = d[0] * Math.cos(a) - d[2] * Math.sin(a), z = d[0] * Math.sin(a) + d[2] * Math.cos(a); if (Math.hypot(d[1], z) > .05) L.turn.rotation.x = Math.atan2(z, d[1]); L.tilt.rotation.z = -Math.asin(Math.max(-1, Math.min(1, x))) } },
    at(id) { const c = mid.get(id); if (!c) return [0, 0, 0]; const v = c.v.clone(); for (let r: THREE.Object3D | null = c.r; r && r !== all; r = r.parent) { r.updateMatrix(); v.applyMatrix4(r.matrix) } return [v.x, v.y, v.z] } }
}
