import { describe, expect, it } from 'vitest'
import { HOW, asked, picture } from './data/install'
const mem: Record<string, string> = { version: '0.41.0' }; Object.assign(globalThis, { addEventListener: () => {}, localStorage: { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v } }, location: { search: '' } })
const { browser, greet } = await import('./install')
const ios = (v: string, x = '') => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${x || 'Version/' + v} Mobile/15E148 Safari/604.1`, mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
describe('the guide to installing', () => {
  it('knows the browser', () => {
    expect(browser(ios('26.1'), 5)).toBe('ios26'); expect(browser(ios('17.4'), 5)).toBe('ios'); expect(browser(ios('', 'CriOS/130.0'), 5)).toBe('leave'); expect(browser(mac, 5)).toBe('ipad'); expect(browser(mac, 0)).toBe('mac')
    expect(browser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22G86 Instagram 390.0', 5)).toBe('leave')
    expect(browser('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36', 5)).toBe('android'); expect(browser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', 0)).toBe('chrome')
  })
  it('has one arrow in every drawing', () => { for (const k of Object.values(HOW).concat([asked('android'), asked('chrome')])) for (const s of k) for (const g of ['it', 'en'] as const) { const p = picture(s.pic, g, 'x'); expect(p.match(/class="arrow/g)?.length, s.pic).toBe(1); expect(p).not.toMatch(/NaN|undefined/) } })
  it('opens by itself once, and only for newcomers', () => { expect(mem.guide).toBe('1'); expect(greet()).toBe(false); mem.guide = 'wait'; location.search = '?go=mars'; expect(greet()).toBe(false); location.search = '?lang=it'; expect(greet()).toBe(true); expect(greet()).toBe(false) })
})
