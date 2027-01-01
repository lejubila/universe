import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'fs'
import { createHash } from 'crypto'
import { siteFiles } from './src/seo/pages'
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
/** What the copy for use without network holds: the program and its lighter data. Photographs, sharp maps, close-up tiles and heights stay on the site. */
const KEEP = /^(index\.html|manifest\.webmanifest|assets\/(?!.*vietnamese).+|[^/]+\.(bin|txt)|(stars|systems)\.json|(names|shapes|missions|craft|icons|sizes)\/.+|photos\/t\/.+|textures\/(.+_2k\.webp|saturn_ring\.png|milkyway\.webp|(earth|earth_clouds|earth_night|moon|mars|jupiter|saturn)_4k\.webp))$/
const VOICE = JSON.parse(readFileSync(new URL('./src/data/voice.json', import.meta.url), 'utf8')), TOLD = new Set(Object.keys({ ...VOICE.tours, ...VOICE.films }).map(k => `voice/${k}.mp3`)) // the reading of the tours and of the films of births and ends; that of the missions weighs twice as much and needs the network
/** offline.json: version, then path, size and fingerprint of every file of that copy, so that an update downloads only what changed (src/offline.ts). */
function offline() {
  let out = 'dist'; const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? f.name === 'tiles' ? [] : walk(d + '/' + f.name) : [d + '/' + f.name])
  return { name: 'offline', apply: 'build' as const, configResolved(c: { root: string; build: { outDir: string } }) { out = c.build.outDir.startsWith('/') ? c.build.outDir : c.root + '/' + c.build.outDir }, closeBundle() { for (const [f, s] of Object.entries(siteFiles(readFileSync(out + '/index.html', 'utf8')))) { mkdirSync((out + '/' + f).replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(out + '/' + f, s) } /* pages, map of the site and words for search engines */ const files = walk(out).map(f => f.slice(out.length + 1)).filter(f => KEEP.test(f) || TOLD.has(f)).sort().map(f => [f, statSync(out + '/' + f).size, createHash('sha1').update(readFileSync(out + '/' + f)).digest('hex').slice(0, 10)]); writeFileSync(out + '/offline.json', JSON.stringify({ version, files })) } }
}
export default defineConfig({ base: './', plugins: [react(), /* read by open pages and by sw.js to know that there is a new version */ { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }) } }, offline()], define: { __VERSION__: JSON.stringify(version) }, worker: { format: 'es' }, /* iPads stuck on iOS 15 */ build: { target: ['safari15', 'chrome100', 'firefox100'], chunkSizeWarningLimit: 1500 } })
