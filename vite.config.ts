import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'fs'
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
export default defineConfig({ base: './', plugins: [react()], define: { __VERSION__: JSON.stringify(version) }, worker: { format: 'es' }, /* iPads stuck on iOS 15 */ build: { target: ['safari15', 'chrome100', 'firefox100'], chunkSizeWarningLimit: 1500 } })
