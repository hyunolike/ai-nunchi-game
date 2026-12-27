// README의 docs/images/together.jpg를 만든다. 셋이 실제로 끌어 놓고, 공개하고, 볼 것을 정한 화면 세 장이다.
// 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다: node film/together.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const OUT = 'film/work/v3', FIRST = '글로벌하게 가장 인기 있는 K-드라마는?'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', reducedMotion: 'reduce' })
const start = async () => { await page.goto('http://localhost:5183/?together'); await page.locator('[data-way=drag]').tap(); await page.locator('#go').tap() }
// 널리 알려진 질문이 첫 판에 나올 때까지 다시 연다.
for (let n = 0; n < 60; n++) { await start(); if (await page.locator('p.q:not(.flip)').textContent() === FIRST) break; if (n === 59) throw new Error('첫 질문이 나오지 않았습니다.') }
await page.evaluate(() => document.fonts.ready)
const middle = async l => { const b = await l.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
for (let round = 0; round < 3; round++) {
  const names = await page.locator('.spread li b:not(.flip)').allTextContents()
  const at = round ? [0, 3, 5] : ['오징어 게임', '사랑의 불시착', '오징어 게임'].map(n => names.indexOf(n))
  if (at.includes(-1)) throw new Error(`딱지가 없습니다: ${names}`)
  for (let p = 0; p < 3; p++) {
    const from = await middle(page.locator(`[data-p="${p}"]`)), to = await middle(page.locator('.spread li').nth(at[p]))
    if (!round) to.x += [-26, 0, 26][p]
    await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 6 }); await page.mouse.up()
  }
  if (!round) await page.screenshot({ path: `${OUT}/together-1.png` })
  if (await page.locator('#count').isVisible()) await page.locator('#count').tap()
  await page.locator('.flipped').waitFor({ timeout: 9000 })
  if (!round) { await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/together-2.png` }) }
  await page.locator('#on').tap()
}
await page.locator('.gift').waitFor()
await page.waitForTimeout(300)
await page.screenshot({ path: `${OUT}/together-3.png` })
await browser.close()
