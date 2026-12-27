// README의 docs/images/together.jpg를 만든다. 셋이 손가락을 올려 두고, 공개하고, 볼 것을 정한 화면 세 장이다.
// 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다: node film/together.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const OUT = 'film/work/v3', FIRST = '글로벌하게 가장 인기 있는 K-드라마는?'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', reducedMotion: 'reduce' })
await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
// 널리 알려진 질문이 첫 판에 나올 때까지 다시 연다.
for (let n = 0; n < 60; n++) {
  await page.goto('http://localhost:5183/?together'); await page.locator('#go').tap()
  if (await page.locator('p.q:not(.flip)').textContent() === FIRST) break
  if (n === 59) throw new Error('첫 질문이 나오지 않았습니다.')
}
await page.evaluate(() => document.fonts.ready)
const cdp = await page.context().newCDPSession(page), title = page.locator('b.title:not(.flip)')
for (let round = 0; round < 3; round++) {
  const at = await Promise.all([0, 1, 2].map(async id => { const b = await page.locator(`[data-p="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id } }))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at })
  let name = '?'
  for (let i = 0; i < 6 && !await page.locator('.flipped').count(); i++) {
    await page.waitForFunction(old => document.querySelector('.flipped') || document.querySelector('b.title:not(.flip)')?.textContent !== old, name, { timeout: 9000 })
    if (await page.locator('.flipped').count()) break
    name = await title.textContent()
    if (!round && i === 1) { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/together-1.png` }) }
    // 첫 판은 하늘과 분홍이 오징어 게임, 노랑이 사랑의 불시착에서 뗀다. 나머지 판은 차례로 뗀다.
    const off = round ? [i] : { '오징어 게임': [0, 2], '사랑의 불시착': [1] }[name] ?? []
    for (const p of off) if (at[p]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [at[p]] })
  }
  await page.locator('.flipped').waitFor({ timeout: 25_000 })
  if (!round) { await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/together-2.png` }) }
  await page.locator('#on').tap()
}
await page.locator('.gift').waitFor()
await page.waitForTimeout(300)
await page.screenshot({ path: `${OUT}/together-3.png` })
await browser.close()
