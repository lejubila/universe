import { useEffect, useRef, useState } from 'react'
import { FACING, Photo, Shot, isShot, shotPage, shotUrl } from '../data/ground'
import { CLOSE, PICS } from '../data/missions'
import { Lang, t } from '../i18n'
import { swipe, useKeys } from './keys'

const VS = `#version 300 es
in vec2 p; out vec2 q; void main() { q = p; gl_Position = vec4(p, 0., 1.); }`
/** The picture is the inside of a cylinder of angles: across is the bearing, up is the height over the horizon. */
const FS = `#version 300 es
precision highp float; in vec2 q; out vec4 c; uniform sampler2D m; uniform vec2 k, s; uniform float yaw, pit, hor, wrap;
void main() {
  vec3 d = normalize(vec3(q * k, -1.)); float a = cos(pit), b = sin(pit); d = vec3(d.x, d.y * a - d.z * b, d.y * b + d.z * a);
  float u = (atan(d.x, -d.z) + yaw) / s.x + .5, v = hor - asin(clamp(d.y, -1., 1.)) / s.y; if (wrap > .5) u = fract(u);
  c = u < 0. || u > 1. || v < 0. || v > 1. ? vec4(.02, .02, .025, 1.) : vec4(textureLod(m, vec2(u, v), 0.).rgb, 1.); }`
const R = Math.PI / 180, clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b)

/** Looks around inside a photograph; draws only when something moves. auto: turns slowly until touched. */
function look(cv: HTMLCanvasElement, g: WebGL2RenderingContext, s: Shot, img: ImageBitmap, auto: boolean) {
  const sh = (k: number, x: string) => { const o = g.createShader(k)!; g.shaderSource(o, x); g.compileShader(o); return o }, P = g.createProgram()!; g.attachShader(P, sh(g.VERTEX_SHADER, VS)); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); g.useProgram(P)
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const at = g.getAttribLocation(P, 'p'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0)
  g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
  const U = (n: string) => g.getUniformLocation(P, n), u = { k: U('k'), s: U('s'), yaw: U('yaw'), pit: U('pit'), hor: U('hor'), wrap: U('wrap') }, H = s.hfov * R, V = H * img.height / img.width
  let yaw = (FACING[s.id] ?? 0) * R, pit = 0, fov = 0, vy = 0, dir = 1, last = 0, raf = 0, turning = auto, gone = false
  const asp = () => cv.clientWidth / Math.max(cv.clientHeight, 1), wide = (f: number) => 2 * Math.atan(Math.tan(f / 2) * asp())
  const top = () => clamp(Math.max(V, 2 * Math.atan(Math.tan(28 * R) / asp())), 8 * R, 100 * R) // tall narrow screens see past the picture above and below, rather than a slit of it
  const fix = () => { fov = clamp(fov, 6 * R, top()); const hi = V * s.hor, lo = hi - V, f = fov / 2; pit = hi - lo > fov ? clamp(pit, lo + f, hi - f) : (hi + lo) / 2; if (!s.wrap) { const m = Math.max(0, H / 2 - wide(fov) / 2); if (Math.abs(yaw) >= m) dir = -Math.sign(yaw) || 1; yaw = clamp(yaw, -m, m) } }
  const draw = (now: number) => { raf = 0; if (gone) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (turning) yaw += dir * dt * .05; else if (Math.abs(vy) > 1e-3) { yaw += vy * dt; vy *= Math.exp(-dt * 4) } else vy = 0
    const d = Math.min(devicePixelRatio, 2), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } fix()
    g.viewport(0, 0, w, h); const tn = Math.tan(fov / 2); g.uniform2f(u.k, tn * asp(), tn); g.uniform2f(u.s, H, V); g.uniform1f(u.yaw, yaw); g.uniform1f(u.pit, pit); g.uniform1f(u.hor, s.hor); g.uniform1f(u.wrap, s.wrap ? 1 : 0); g.drawArrays(g.TRIANGLES, 0, 3); if (turning || vy) ask() }
  const ask = () => { if (!raf && !gone) { if (!turning && !vy) last = performance.now(); raf = requestAnimationFrame(draw) } }
  fov = Math.min(V, 62 * R); if (wide(fov) < 50 * R) fov = 2 * Math.atan(Math.tan(25 * R) / asp()); fix(); pit = Math.min(pit, 0)
  const pts = new Map<number, [number, number]>(); let pinch = 0, t0 = 0
  const stop = () => { turning = false; vy = 0 }
  const down = (e: PointerEvent) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; stop() }
  const move = (e: PointerEvent) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], r = 2 * Math.tan(fov / 2) / cv.clientHeight; pts.set(e.pointerId, [e.clientX, e.clientY])
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) fov *= pinch / d; pinch = d } else { yaw -= dx * r; pit += dy * r; const now = performance.now(), v = -dx * r * 1000 / Math.max(now - t0, 8); vy = 0; flick = clamp(v, -2, 2); t0 = now } ask() }
  let flick = 0
  const up = (e: PointerEvent) => { if (!pts.delete(e.pointerId) || pts.size) return; if (performance.now() - t0 < 60) vy = flick; ask() }
  const wheel = (e: WheelEvent) => { e.preventDefault(); stop(); fov *= Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0015); ask() }
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, { passive: false }); const ro = new ResizeObserver(ask); ro.observe(cv); ask()
  /** Whether a drag that way would find the edge of the picture. */
  const edge = (d: 1 | -1) => !s.wrap && yaw * d >= Math.max(0, H / 2 - wide(fov) / 2) - .01
  return { edge, spin: () => { const on = turning; stop(); turning = !on; ask() }, turn: (x: number, y: number) => { stop(); yaw += x * fov * .15; pit += y * fov * .15; ask() }, zoom: (k: number) => { stop(); fov *= k; ask() }, get at() { return { yaw: yaw / R, pit: pit / R, fov: fov / R, turning } },
    end: () => { gone = true; cancelAnimationFrame(raf); ro.disconnect(); g.getExtension('WEBGL_lose_context')?.loseContext() } }
}
/** A flat picture: fits the screen, then zooms and slides. */
function sheet(cv: HTMLCanvasElement, img: ImageBitmap, close?: [number, number, number]) {
  const c = cv.getContext('2d', { alpha: false })!; let k = 1, x = 0, y = 0, raf = 0, gone = false; const pts = new Map<number, [number, number]>()
  const fit = () => Math.min(cv.clientWidth / img.width, cv.clientHeight / img.height), most = () => Math.max(4, 2.5 / fit()) // k: 1 = the whole picture
  if (close) { k = close[0]; const s = fit() * k; x = (.5 - close[1]) * img.width * s; y = (.5 - close[2]) * img.height * s }
  const draw = () => { raf = 0; if (gone) return; const d = Math.min(devicePixelRatio, 2), W = cv.clientWidth, H = cv.clientHeight, w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
    k = clamp(k, 1, most()); const s = fit() * k, mx = Math.max(0, (img.width * s - W) / 2), my = Math.max(0, (img.height * s - H) / 2); x = clamp(x, -mx, mx); y = clamp(y, -my, my)
    c.fillStyle = '#050506'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(img, (W / 2 + x - img.width * s / 2) * d, (H / 2 + y - img.height * s / 2) * d, img.width * s * d, img.height * s * d) }
  const ask = () => { if (!raf && !gone) raf = requestAnimationFrame(draw) }
  /** Zooms keeping the point under px, py (from the middle of the view) where it is. */
  const zoom = (f: number, px = 0, py = 0) => { const n = clamp(k * f, 1, most()), g = n / k; x = px + (x - px) * g; y = py + (y - py) * g; k = n; ask() }
  const mid = (a: number, b: number): [number, number] => { const r = cv.getBoundingClientRect(); return [a - r.left - r.width / 2, b - r.top - r.height / 2] }
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]) })
  cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const o = [...pts.entries()].find(q => q[0] !== e.pointerId)?.[1]; if (o) { const was = Math.hypot(p[0] - o[0], p[1] - o[1]); zoom(Math.hypot(e.clientX - o[0], e.clientY - o[1]) / Math.max(was, 1), ...mid((e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2)); x += (e.clientX - p[0]) / 2; y += (e.clientY - p[1]) / 2 } else { x += e.clientX - p[0]; y += e.clientY - p[1] } pts.set(e.pointerId, [e.clientX, e.clientY]); ask() })
  const up = (e: PointerEvent) => pts.delete(e.pointerId); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
  cv.addEventListener('dblclick', e => zoom(k > 1.5 ? 1 / k : 3, ...mid(e.clientX, e.clientY)))
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .002), ...mid(e.clientX, e.clientY)) }, { passive: false })
  const ro = new ResizeObserver(ask); ro.observe(cv); ask()
  const edge = (d: 1 | -1) => x * d <= -Math.max(0, (img.width * fit() * k - cv.clientWidth) / 2) + 2
  return { edge, spin: () => {}, turn: (a: number, b: number) => { x -= a * 60; y += b * 60; ask() }, zoom: (f: number) => zoom(1 / f), get at() { return { yaw: -x, pit: y, fov: 1 / k, turning: false } }, end: () => { gone = true; cancelAnimationFrame(raf); ro.disconnect(); img.close() } }
}
export type Look = ReturnType<typeof look>

/** When a photograph was taken: a day, a month or a year, as far as the archive says. */
export function shotDate(s: Photo, lang: Lang) { if (typeof s.date !== 'string') return s.date[lang]; const [y, m, d] = s.date.split('-').map(Number); return new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { year: 'numeric', month: m ? 'long' : undefined, day: d ? 'numeric' : undefined, timeZone: 'UTC' }).format(Date.UTC(y, (m || 1) - 1, d || 1)) }

/** The keys of a photograph on its own; in a tour they are those of the tour. */
function Arrows(k: { back: () => void; next: () => void; pause: () => void }) { useKeys({ ...k, over: true }); return null }
/** A photograph filling the screen: a panorama to look around in, or a flat picture. In a tour the comment and the controls are those of the tour. */
export function Pano({ id, lang, tour, bye, close, show, list, wide, step }: { /** in a tour: the stops before and after */ step?: { back: (() => void) | null; next: (() => void) | null }; /** the panel of the tour is only a bar */ wide?: boolean; /** Photographs to leaf through, instead of all those of the same body. */ list?: string[]; id: string; lang: Lang; tour?: boolean; bye?: boolean; close: () => void; show: (id: string) => void }) {
  const s = PICS.find(x => x.id === id)!, pan = isShot(s), box = useRef<HTMLDivElement>(null), view = useRef<Look | null>(null), way = useRef<(d: 1 | -1) => (() => void) | null>(() => null), about = useRef<HTMLDivElement>(null), [state, setState] = useState<'wait' | 'ok' | 'bad'>('wait'), [brief, setBrief] = useState(false)
  useEffect(() => { let off = false; setState('wait'); const cv = document.createElement('canvas'), g = !pan ? null : cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); box.current!.append(cv) // a new canvas each time: a lost context cannot be used again
    if (pan && !g) { setState('bad'); return () => cv.remove() }
    fetch(shotUrl(s)).then(r => { if (!r.ok) throw new Error(r.statusText); return r.blob() }).then(b => createImageBitmap(b)).then(async i => {
      if (off) return; if (!isShot(s) || !g) { view.current = sheet(cv, i, tour ? CLOSE[s.id] : undefined); setState('ok'); (window as any).__pano = view.current; return }
      const m = g.getParameter(g.MAX_TEXTURE_SIZE) as number; if (i.width > m) i = await createImageBitmap(i, { resizeWidth: m, resizeHeight: Math.round(i.height * m / i.width) }); if (off) return
      view.current = look(cv, g, s, i, !matchMedia('(prefers-reduced-motion:reduce)').matches); i.close(); setState('ok'); (window as any).__pano = view.current }).catch(() => { if (!off) setState('bad') })
    const end = swipe(cv, d => !!view.current?.edge(d), d => way.current(d)); return () => { end(); off = true; view.current?.end(); view.current = null; cv.remove() } }, [s, pan, tour])
  useEffect(() => { if (tour) return; const was = document.activeElement as HTMLElement | null; box.current?.parentElement?.querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true }); return () => was?.focus?.({ preventScroll: true }) }, [tour])
  useEffect(() => { const k = (e: KeyboardEvent) => { const v = view.current, a: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
    if (e.key === 'Escape' && !tour) { e.stopImmediatePropagation(); close() } else if (a[e.key] && (/Up|Down/.test(e.key) || e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); v?.turn(...a[e.key]) } else if (e.key === '+' || e.key === '-') { e.stopImmediatePropagation(); v?.zoom(e.key === '+' ? .85 : 1.18) } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true) }, [tour, close])
  const same = list?.includes(id) ? list.map(k => PICS.find(x => x.id === k)!) : PICS.filter(x => x.body === s.body && isShot(x) === pan), i = same.indexOf(s), go = (d: number) => show(same[(i + d + same.length) % same.length].id), many = same.length > 1
  way.current = d => tour ? (d > 0 ? step?.next : step?.back) ?? null : many ? () => go(d) : null
  useEffect(() => { const b = about.current; return b && !tour ? swipe(b, () => true, d => way.current(d), true, null) : undefined }, [tour])
  return <section className={'pano' + (tour ? ' guided' + (wide ? ' wide' : '') : '') + (pan ? '' : ' flat') + (bye ? ' bye' : '')} role={tour ? undefined : 'dialog'} aria-modal={tour ? undefined : true} aria-label={`${s.mission[lang]}: ${s.name[lang]}`}>
    {!tour && <Arrows back={many ? () => go(-1) : () => view.current?.turn(-1, 0)} next={many ? () => go(1) : () => view.current?.turn(1, 0)} pause={() => view.current?.spin()} />}<div className="view" ref={box} />
    {state !== 'ok' && <p className="boot" role="status">{t(lang, state === 'wait' ? 'shotWait' : 'shotBad')}</p>}
    {!tour && <button className="btn shut" aria-label={t(lang, 'close')} title={t(lang, 'close')} onClick={close}>✕</button>}
    <div className="panel about" ref={about}><header><h2>{s.mission[lang]}</h2><p>{s.name[lang]} · {shotDate(s, lang)}</p></header>{!tour && !brief && <p>{s.text[lang]}</p>}{s.note && !brief && <p className="note">{s.note[lang]}</p>}{isShot(s) && s.est && !tour && !brief && <p className="note">{t(lang, 'shotEst')}</p>}
      {!brief && <p className="note">{t(lang, 'shotBy')}: <a href={shotPage(s)} target="_blank" rel="noreferrer">{s.credit}</a>{s.licence && <>, <a href={s.licence.url} target="_blank" rel="noreferrer">{s.licence.name}</a></>}</p>}
      {!tour && <div className="acts">{same.length > 1 && <><button className="btn" title={t(lang, 'shotPrev') + ' (←)'} onClick={() => go(-1)}>{t(lang, 'shotPrev')}</button><button className="btn" title={t(lang, 'shotNext') + ' (→)'} onClick={() => go(1)}>{t(lang, 'shotNext')}</button></>}<button className="btn" aria-expanded={!brief} onClick={() => setBrief(!brief)}>{t(lang, brief ? 'shotText' : 'hideInfo')}</button>{same.length > 1 && <span>{i + 1} / {same.length}</span>}</div>}</div>
  </section>
}
