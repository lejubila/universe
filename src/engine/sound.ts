import type { ShipId } from '../sim/voyage'
export interface SoundState { ship: ShipId; power: number; warp: number; tunnel: number; inside: boolean }
/** All sound is synthesised: hum of the ship, engine rumble, and a tone for exotic drives. Silent when nobody is aboard. */
export class Sound {
  on = true; private ctx: AudioContext | null = null; private n: Record<'hum' | 'air' | 'eng' | 'tone' | 'tun' | 'out', GainNode> | null = null; private lp!: BiquadFilterNode; private osc: OscillatorNode[] = []; private band!: BiquadFilterNode; private idle = 0; meter: AnalyserNode | null = null
  /** Must be called from a click or key press: browsers only start audio then. */
  unlock() { if (!this.on) return; if (!this.ctx) try { this.build() } catch { this.on = false; return } void this.ctx?.resume().catch(() => {}) }
  set(on: boolean) { this.on = on; if (on) this.unlock(); else void this.ctx?.suspend() }
  private build() {
    const c = this.ctx = new AudioContext(), len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < len; i++) { b = (b + (Math.random() * 2 - 1) * .02) / 1.02; d[i] = b * 3.5 } const f = 4000; for (let i = 0; i < f; i++) d[i] = d[i] * i / f + d[len - f + i] * (1 - i / f) // seamless loop
    const gain = (to: AudioNode, v = 0) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }, fil = (type: BiquadFilterType, hz: number, to: AudioNode, q = .7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = hz; x.Q.value = q; x.connect(to); return x }
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.meter = c.createAnalyser(); comp.connect(this.meter); const out = gain(comp), noise = (to: AudioNode, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = (len - f) / c.sampleRate; s.playbackRate.value = rate; s.connect(to); s.start() }, osc = (type: OscillatorType, hz: number, to: AudioNode) => { const o = c.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(to); o.start(); return o }
    const hum = gain(out), air = gain(out), eng = gain(out), tone = gain(out), tun = gain(out); noise(fil('bandpass', 420, air, .5), 1.4); const h = fil('lowpass', 180, hum); osc('sine', 55, h); osc('sine', 82.6, h); osc('triangle', 110.3, h)
    this.lp = fil('lowpass', 120, eng); noise(this.lp); const g2 = gain(this.lp, .25); osc('sawtooth', 41, g2); osc('sawtooth', 41.6, g2); this.osc = [osc('sine', 220, tone), osc('sine', 331, tone)]; this.band = fil('bandpass', 600, tun, 1.2); noise(this.band, 1.8); this.n = { hum, air, eng, tone, tun, out }
  }
  update(s: SoundState | null, dt: number) {
    const c = this.ctx, n = this.n; if (!c || !n) return; const live = !!s && this.on && !document.hidden; this.idle = live ? 0 : this.idle + dt
    if (this.idle > 1.5) { if (c.state === 'running') void c.suspend(); return } if (live && c.state === 'suspended') void c.resume().catch(() => {})
    const to = (p: AudioParam, v: number, k = .25) => p.setTargetAtTime(v, c.currentTime, k); to(n.out.gain, live ? s.inside ? .8 : .5 : 0, .3); if (!s) return
    const quiet = s.ship === 'probe' || s.ship === 'sail', loud = { probe: 0, sail: .06, fusion: .7, torch: .8, warp: .35, worm: .3 }[s.ship]
    to(n.hum.gain, quiet ? .02 : .06); to(n.air.gain, quiet ? .03 : .1); to(n.eng.gain, loud * s.power); to(this.lp.frequency, (s.inside ? 90 : 160) + 260 * s.power)
    to(n.tone.gain, s.ship === 'sail' ? .03 * s.power : s.ship === 'warp' ? .05 * s.warp : s.ship === 'worm' ? .05 * s.tunnel : 0, .5); const f = s.ship === 'sail' ? 440 : 110 + 220 * Math.max(s.warp, s.tunnel); to(this.osc[0].frequency, f, .8); to(this.osc[1].frequency, f * 1.503, .8)
    to(n.tun.gain, .9 * s.tunnel + .12 * s.warp, .3); to(this.band.frequency, 300 + 1100 * s.tunnel, .6)
  }
  dispose() { void this.ctx?.close().catch(() => {}); this.ctx = null; this.n = null }
}
