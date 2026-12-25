// 페이지마다 다른 공유 그림(1200×630)을 그린다. 브라우저 없이 빌드 서버에서도 돈다.
import { readFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const png = f => `data:image/png;base64,${readFileSync(`assets/og/${f}.png`).toString('base64')}`
const robots = Array.from({ length: 6 }, (_, k) => png(`robot-${k}`)), cat = png('cat-happy')
// 가운뎃점은 낱말 사이에서 쉼표로 읽히게 바꾼다.
const esc = s => s.replace(/ · /g, ', ').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const wide = s => [...s].reduce((n, c) => n + (/[가-힣ㄱ-ㅎ「」]/.test(c) ? 1 : c === ' ' ? 0.34 : 0.62), 0)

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
  const t = fit(text, 940, [84, 72, 60, 48, 36]), gap = t.size * 1.18, top = 372 - ((t.lines.length - 1) * gap) / 2 + t.size * 0.3
  // 칸을 8점으로 맞춘 판. 모서리를 두 칸 깎는다.
  const plate = (x, y, w, h, edge, fill, light, dark) => { return `<g><rect x="${x + 8}" y="${y}" width="${w - 16}" height="${h}" fill="${edge}"/><rect x="${x}" y="${y + 8}" width="${w}" height="${h - 16}" fill="${edge}"/><rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="${h - 16}" fill="${fill}"/><rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="8" fill="${light}"/><rect x="${x + 8}" y="${y + h - 24}" width="${w - 16}" height="16" fill="${dark}"/></g>` }
  const pic = (r, x, y, h, w) => `<image href="${r}" x="${x}" y="${y}" width="${w}" height="${h}" image-rendering="optimizeSpeed"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" shape-rendering="crispEdges">
<rect width="1200" height="630" fill="#5b3126"/>${Array.from({ length: 6 }, (_, i) => `<rect y="${200 + i * 80}" width="1200" height="8" fill="#4a2720"/>`).join('')}<rect y="184" width="1200" height="16" fill="#b9713a"/>
${Array.from({ length: 15 }, (_, i) => `<rect x="${i * 80}" width="80" height="40" fill="${i % 2 ? '#fbe9c3' : '#d2483c'}"/><rect x="${i * 80 + 8}" y="40" width="64" height="8" fill="${i % 2 ? '#fbe9c3' : '#d2483c'}"/>`).join('')}
${robots.map((r, k) => pic(r, [70, 200, 330, 712, 842, 972][k], 66, 120, 132)).join('')}
${pic(cat, 498, 24, 164, 204)}
${plate(64, 180, 1072, 410, '#3b211c', '#fbe9c3', '#fff8e2', '#e3c792')}
<text x="600" y="244" text-anchor="middle" font-family="Galmuri11" font-weight="700" font-size="36" fill="#1f5a50">${esc(small)}</text>
${t.lines.map((l, i) => `<text x="600" y="${top + i * gap}" text-anchor="middle" font-family="Galmuri11" font-weight="700" font-size="${t.size}" fill="#b8322c">${esc(l)}</text>`).join('')}
<text x="600" y="500" text-anchor="middle" font-family="Galmuri11" font-weight="700" font-size="36" fill="#3b211c">${esc(note)}</text>
<text x="600" y="544" text-anchor="middle" font-family="Galmuri11" font-size="24" fill="#6b4f40">AI 눈치게임, 출처 GenRank.com (묶고 센 값은 자체 집계)</text>
</svg>`
  return new Resvg(svg, { font: { fontFiles: ['assets/fonts/Galmuri11.ttf', 'assets/fonts/Galmuri11-Bold.ttf'], loadSystemFonts: false, defaultFontFamily: 'Galmuri11' } }).render().asPng()
}
