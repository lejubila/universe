import { voiceKey, voiceSecs } from './data/voice'
export const voiceUrl = (s: string) => `voice/${voiceKey(s)}.mp3`
/** Reads the chapters of the guided tours and of the missions aloud, from recordings (scripts/voice.py). It follows them: told at every frame what is on screen, it starts, stops and waits with it. */
export class Voice {
  on = false; private el: HTMLAudioElement | null = null; private text = ''; private state: 'idle' | 'load' | 'play' | 'shut' = 'idle'; private since = 0; private paused = false; private next = ''; private at = 0
  constructor() { document.addEventListener('visibilitychange', () => { if (document.hidden) this.el?.pause(); else this.resume() }) }
  /** The text on screen, '' when there is none. Called within the tap that starts a tour, it is also what lets a phone play the rest. */
  say(text: string, paused = false) {
    if (!this.on) text = ''; if (text !== this.text) { this.text = text; this.el?.pause(); this.state = 'idle'; this.paused = paused; if (text && voiceSecs(text)) this.start(); return }
    if (paused !== this.paused) { this.paused = paused; if (paused) this.el?.pause(); else this.resume() }
  }
  /** Silence, at once. */
  hush() { this.text = ''; this.state = 'idle'; this.el?.pause() }
  /** To be called within a tap, when what there is to read comes a moment later: phones let sound start only then. */
  wake() { if (!this.on || this.el) return; this.el = new Audio('data:audio/wav;base64,UklGRiUAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACA'); this.el.play().catch(() => {}) }
  /** Reads the same text again from its beginning. */
  again() { this.text = '' }
  private start() {
    const a = this.el ??= new Audio(); a.onended = () => { this.state = 'idle' }; a.onerror = () => { this.state = 'idle' }; a.onplaying = () => { this.state = 'play' }; a.preload = 'auto'; a.src = voiceUrl(this.text); this.state = 'load'; this.since = performance.now(); if (!this.paused && !document.hidden) this.run()
  }
  private run() {
    const t = this.text; this.el!.play().catch(e => { if (t !== this.text || (e as Error).name !== 'NotAllowedError') return; this.state = 'shut'; const f = () => { removeEventListener('pointerup', f, true); removeEventListener('keydown', f, true); if (t === this.text && this.state === 'shut') { this.state = 'load'; this.since = performance.now(); this.resume() } }; addEventListener('pointerup', f, true); addEventListener('keydown', f, true) }) // opened from a link: browsers want a tap first
  }
  private resume() { if (this.text && !this.paused && !document.hidden && (this.state === 'load' || this.state === 'play')) { this.since = performance.now(); this.run() } }
  /** Still reading: the chapter waits. A recording that does not arrive, or stops for want of network, is not waited for beyond a few seconds. */
  get busy() { if (!this.on || !this.text || this.state !== 'play' && this.state !== 'load') return false; const at = this.el!.currentTime, now = performance.now(); if (at !== this.at) { this.at = at; this.since = now } return now - this.since < 6000 }
  /** Fetches the reading of the next chapter ahead of time. */
  ahead(text: string) { if (!this.on || !text || text === this.next || !voiceSecs(text)) return; this.next = text; fetch(voiceUrl(text)).then(r => r.blob()).catch(() => {}) }
}
