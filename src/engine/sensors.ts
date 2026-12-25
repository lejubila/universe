import { aimOf } from '../sim/horizon'
import type { V3 } from '../sim/units'
/** off; wait: started, nothing heard yet; on; loose: turns are felt but there is no compass, so north must be set by hand; none: this device has no sensors; denied; insecure: browsers give them only to https pages. */
export type Feel = 'off' | 'wait' | 'on' | 'loose' | 'none' | 'denied' | 'insecure'
interface Reading extends DeviceOrientationEvent { webkitCompassHeading?: number }
/** Whether this looks like something one can hold up to the sky. */
export const canPoint = () => matchMedia('(pointer:coarse)').matches && (typeof DeviceOrientationEvent !== 'undefined' || !isSecureContext)
/** Gyroscope, accelerometer and compass together: which way the back of the device looks. */
export class Sensors {
  state: Feel = 'off'; /** Clockwise degrees put right by hand. */ nudge = 0; /** Magnetic to true north. */ decl = 0; onChange: () => void = () => {}
  private r: [number, number, number] | null = null; private turn: number | null = null; private timer = 0; private kind = ''
  /** Must be called from a tap: iPhones and iPads ask for permission. */
  async start() {
    if (this.state === 'on' || this.state === 'wait' || this.state === 'loose') return
    if (!isSecureContext) return this.set('insecure'); if (typeof DeviceOrientationEvent === 'undefined') return this.set('none')
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission; this.set('wait')
    if (ask) { const a = await ask.call(DeviceOrientationEvent).catch(() => 'denied'); if ((this.state as Feel) !== 'wait') return; if (a !== 'granted') return this.set('denied') }
    this.r = null; this.turn = null; this.nudge = 0; this.kind = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'; addEventListener(this.kind, this.hear as EventListener)
    this.timer = window.setTimeout(() => { if (this.r) return; if (this.kind === 'deviceorientationabsolute') { removeEventListener(this.kind, this.hear as EventListener); this.kind = 'deviceorientation'; addEventListener(this.kind, this.hear as EventListener); this.timer = window.setTimeout(() => { if (!this.r) { this.stop(); this.set('none') } }, 2500) } else { this.stop(); this.set('none') } }, 2500)
  }
  stop() { clearTimeout(this.timer); if (this.kind) removeEventListener(this.kind, this.hear as EventListener); this.kind = ''; this.r = null; if (this.state !== 'off') this.set('off') }
  private set(s: Feel) { this.state = s; this.onChange() }
  private hear = (e: Reading) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return; this.r = [e.alpha, e.beta, e.gamma]; const c = e.webkitCompassHeading
    if (typeof c === 'number' && c >= 0) { // iPhones count alpha from wherever they started; the compass tells where the top edge points, and is trusted while that edge is not pointing up
      const a = aimOf(e.alpha, e.beta, e.gamma, 0), flat = Math.hypot(a.top[0], a.top[1]), d = ((c - Math.atan2(a.top[0], a.top[1]) * 180 / Math.PI) % 360 + 540) % 360 - 180
      if (this.turn === null) this.turn = d; else if (flat > .5 && a.face > 0) this.turn += (((d - this.turn) % 360 + 540) % 360 - 180) * .04 }
    const s: Feel = typeof c === 'number' && c >= 0 || e.absolute || this.kind === 'deviceorientationabsolute' ? 'on' : 'loose'; if (s !== this.state) this.set(s)
  }
  /** Where it looks, as east, north, up; null until something is heard. */
  aim(): { f: V3; up: V3 } | null { if (!this.r) return null; const a = screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0; return aimOf(...this.r, a, (this.turn ?? 0) + this.nudge + this.decl) }
}
