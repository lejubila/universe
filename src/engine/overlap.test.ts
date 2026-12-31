import { beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { roomsOf } from '../data/halls'
import { kit } from './cabins'
import { Inside } from './inside'
import { palace } from './palace'
/** Two surfaces of different looks at the same place fight for each point of the screen and flicker as one moves: none may be in sight inside the ships. */
type P = [number, number]
interface Tri { p: THREE.Vector3[]; n: THREE.Vector3; d: number; id: string; look: number[] }
const paper = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 9 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'getImageData' || k === 'createImageData' ? (...a: number[]) => { const [w, h] = a.slice(-2); return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h } } : () => {}, set: () => true })
beforeAll(() => { (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => paper }) } })
const area = (l: P[]) => Math.abs(l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y }, 0)) / 2
/** What two triangles have in common. */
const clip = (s: P[], c: P[]) => { const w = Math.sign((c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[2][0] - c[0][0])); for (let i = 0; i < 3 && s.length; i++) { const a = c[i], b = c[(i + 1) % 3], f = (p: P) => w * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), o: P[] = []; s.forEach((p, j) => { const q = s[(j + 1) % s.length], u = f(p), v = f(q); if (u >= 0) o.push(p); if (u >= 0 !== v >= 0) { const k = u / (u - v); o.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]) } }); s = o } return s }
function clashes(meshes: THREE.Mesh[], eyes: number[][]) {
  const T: Tri[] = [], cells = new Map<string, number[]>(), v = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3(a.getX(i), a.getY(i), a.itemSize > 2 ? a.getZ(i) : 0)
  for (const m of meshes) { const g = m.geometry, I = g.index!, A = g.attributes; for (let i = 0; i < I.count; i += 3) { const k = [0, 1, 2].map(j => I.getX(i + j)), p = k.map(j => v(A.position, j)), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])); if (n.length() < 2e-4) continue; n.normalize(); const look = [0, 1, 2].flatMap(j => [v(A.uv, k[j]).x, v(A.uv, k[j]).y]), c = v(A.color, k[0]).add(v(A.color, k[1])).add(v(A.color, k[2])).divideScalar(3); T.push({ p, n, d: n.dot(p[0]), id: m.name, look: [...look, c.x, c.y, c.z] }) } }
  const Q = .25, box = T.map(t => new THREE.Box3().setFromPoints(t.p)); T.forEach((_, i) => { const { min: a, max: b } = box[i]; for (let x = Math.floor((a.x - .01) / Q); x <= (b.x + .01) / Q; x++) for (let y = Math.floor((a.y - .01) / Q); y <= (b.y + .01) / Q; y++) for (let z = Math.floor((a.z - .01) / Q); z <= (b.z + .01) / Q; z++) { const k = x + ',' + y + ',' + z, l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]) } })
  const out = new Map<string, { cm2: number; at: number[] }>(), done = new Set<number>(), ray = new THREE.Ray(), h = new THREE.Vector3()
  const seen = (c: THREE.Vector3) => eyes.some(e => { const o = new THREE.Vector3(...e as [number, number, number]), L = o.distanceTo(c); if (L > 6) return false; ray.set(o, c.clone().sub(o).normalize()); return !T.some((t, i) => ray.intersectsBox(box[i]) && ray.intersectTriangle(t.p[0], t.p[1], t.p[2], false, h) && h.distanceTo(o) < L - .004) })
  for (const l of cells.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = T[l[i]], b = T[l[j]]; if (Math.abs(a.n.dot(b.n)) < .99999) continue; if (b.p.some(p => Math.abs(a.n.dot(p) - a.d) > .0008)) continue; const key = l[i] * T.length + l[j]; if (done.has(key)) continue; done.add(key)
    const u = a.p[1].clone().sub(a.p[0]).normalize(), w = a.n.clone().cross(u), f = (p: THREE.Vector3): P => [p.dot(u), p.dot(w)], o = clip(a.p.map(f), b.p.map(f)), s = o.length > 2 ? area(o) * 1e4 : 0; if (s < 1) continue
    const flat = (t: Tri) => t.look[0] === t.look[2] && t.look[1] === t.look[3] || Math.abs(t.look[0] - t.look[4]) + Math.abs(t.look[1] - t.look[5]) < .02; const dc = Math.max(...[6, 7, 8].map(k => Math.abs(a.look[k] - b.look[k]))); if (flat(a) && flat(b) && dc < .02) continue
    const m = o.reduce((s, p) => [s[0] + p[0] / o.length, s[1] + p[1] / o.length], [0, 0]), c = u.clone().multiplyScalar(m[0]).addScaledVector(w, m[1]).addScaledVector(a.n, a.d); if (!seen(c)) continue
    const k = `${a.id}/${b.id} ${c.toArray().map(x => (Math.round(x * 2) / 2).toFixed(1)).join()}`, r = out.get(k) ?? { cm2: 0, at: c.toArray().map(x => +x.toFixed(3)) }; r.cm2 += s; out.set(k, r) }
  return [...out].map(([k, r]) => `${k} ${r.cm2.toFixed(0)} cm2 @${r.at}`)
}
const eyes = (l: { stop: number[]; spots: { from: number[] }[] }[]) => l.flatMap(r => [r.stop, ...r.spots.map(s => s.from)]), named = (i: Inside) => i.group.children.filter(o => o.name) as THREE.Mesh[]
describe('no two surfaces at the same place', () => {
  it('in Tiangong', () => { expect(clashes(named(new Inside(undefined, palace())), eyes(roomsOf('css')))).toEqual([]) }, 120000)
  for (const id of ['apollo11', 'apollo13', 'artemis2', 'soyuz', 'dragon']) it('in the ship of ' + id, () => { for (const m of named(new Inside(kit(id)))) { const r = roomsOf(id).filter(r => r.id === m.name); if (r.length) expect(clashes([m], eyes(r)), m.name).toEqual([]) } }, 120000)
  it('in the Space Station', () => { expect(clashes(named(new Inside()), eyes(roomsOf('iss')))).toEqual([]) }, 120000)
})
