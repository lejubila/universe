// Icons of the installed app, drawn from one picture: public/icons. node scripts/icons.mjs
import { mkdirSync } from 'fs'
import sharp from 'sharp'
/** s: size of the planet; the maskable icon keeps everything inside the circle phones may cut out. */
const svg = (s, round) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="b" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#1a2140"/><stop offset="1" stop-color="#05060a"/></radialGradient><radialGradient id="p" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="#ffdca0"/><stop offset=".5" stop-color="#ffae52"/><stop offset="1" stop-color="#8a3f16"/></radialGradient></defs><rect width="512" height="512" rx="${round}" fill="url(#b)"/>
<g fill="#fff"><circle cx="96" cy="120" r="4"/><circle cx="400" cy="92" r="5"/><circle cx="430" cy="380" r="3.5"/><circle cx="120" cy="410" r="4.5"/><circle cx="250" cy="66" r="3"/><circle cx="330" cy="446" r="3"/></g>
<g transform="translate(256 256) rotate(-20) scale(${s})"><path d="M-190 0A190 56 0 0 1 190 0" fill="none" stroke="#e9e4d8" stroke-width="16"/><circle r="112" fill="url(#p)"/><path d="M-190 0A190 56 0 0 0 190 0" fill="none" stroke="#e9e4d8" stroke-width="16"/></g></svg>`)
mkdirSync('public/icons', { recursive: true })
for (const [n, px, s, r] of [['192', 192, 1.05, 96], ['512', 512, 1.05, 96], ['maskable', 512, .82, 0], ['apple', 180, .95, 0]]) await sharp(svg(s, r)).resize(px, px).png({ compressionLevel: 9 }).toFile(`public/icons/${n}.png`)
