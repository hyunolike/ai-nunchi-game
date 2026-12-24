// 페이지마다 다른 공유 그림(1200×630)을 그린다. 브라우저 없이 빌드 서버에서도 돈다.
import { readFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const png = f => `data:image/png;base64,${readFileSync(`assets/og/${f}.png`).toString('base64')}`
const robots = Array.from({ length: 6 }, (_, k) => png(`robot-${k}`)), cat = png('cat-happy')
// 주아체에 가운뎃점이 없어 쉼표로 바꾼다.
const esc = s => s.replace(/ · /g, ', ').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const wide = s => [...s].reduce((n, c) => n + (/[가-힣ㄱ-ㅎ「」]/.test(c) ? 0.92 : c === ' ' ? 0.28 : 0.56), 0)

/** 낱말 단위로 줄을 나누고, 세 줄에 들어갈 때까지 글자를 줄인다. */
function fit(text, width, sizes) {
  for (const size of sizes) {
    const lines = ['']
    for (const w of text.split(' ')) wide(`${lines.at(-1)} ${w}`) * size > width && lines.at(-1) ? lines.push(w) : (lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim())
    if (lines.length <= (size > 66 ? 2 : 3) && lines.every(l => wide(l) * size <= width)) return { size, lines }
  }
  return { size: sizes.at(-1), lines: [text] }
}

export function drawCard({ small, text, note }) {
  const t = fit(text, 940, [88, 78, 70, 62, 54, 46]), gap = t.size * 1.18, top = 362 - ((t.lines.length - 1) * gap) / 2 + t.size * 0.3
  const colors = ['#e8705a', '#f2b92f', '#9cc3f5', '#1f6f5c']
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630">
<rect width="1200" height="630" fill="#154f2c"/>
${robots.map((r, k) => `<image href="${r}" x="${[96, 212, 330, 760, 872, 990][k]}" y="62" height="118"/>`).join('')}
<image href="${cat}" x="510" y="8" height="180"/>
<rect x="70" y="172" width="1060" height="410" fill="#0a2c18" opacity=".5" transform="translate(0 8)"/>
<rect x="70" y="172" width="1060" height="410" fill="#f4e5ca"/>
<rect x="88" y="190" width="1024" height="374" fill="none" stroke="#b3271f" stroke-width="3"/><rect x="96" y="198" width="1008" height="358" fill="none" stroke="#24549c" stroke-width="2"/>
${colors.map((c, i) => `<rect x="${466 + i * 70}" y="600" width="56" height="16" fill="${c}"/>`).join('')}
<text x="600" y="252" text-anchor="middle" font-family="Jua" font-size="34" fill="#24549c">${esc(small)}</text>
${t.lines.map((l, i) => `<text x="600" y="${top + i * gap}" text-anchor="middle" font-family="Bagel Fat One" font-size="${t.size}" fill="#b3271f">${esc(l)}</text>`).join('')}
<text x="600" y="500" text-anchor="middle" font-family="Jua" font-size="36" fill="#2a2522">${esc(note)}</text>
<text x="600" y="540" text-anchor="middle" font-family="Jua" font-size="23" fill="#5c5148">AI 눈치게임, 출처 GenRank.com (묶고 센 값은 자체 집계)</text>
</svg>`
  return new Resvg(svg, { font: { fontFiles: ['assets/fonts/Jua-Regular.ttf', 'assets/fonts/BagelFatOne-Regular.ttf'], loadSystemFonts: false, defaultFontFamily: 'Jua' } }).render().asPng()
}
