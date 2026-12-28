// README의 docs/images/together.jpg를 만든다. 셋이 손가락을 올려 두고, 본 사람이 손을 떼고, 볼 것을 정한 화면 세 장이다.
// 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다: node film/together.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const OUT = 'film/work/v3', FIRST = '글로벌하게 가장 인기 있는 K-드라마는?'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', reducedMotion: 'reduce' })
await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
// 12월 27일 주의 문제가 열려 있고 첫 질문이 오늘의 문제가 아닌 날
await page.addInitScript(() => { const D = Date, gap = D.parse('2026-12-29T20:00:00+09:00') - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + gap) } static now() { return D.now() + gap } } })
// 널리 알려진 질문이 첫 판에 나올 때까지 다시 연다.
for (let n = 0; n < 60; n++) {
  await page.goto('http://localhost:5183/?together'); await page.locator('[data-n="3"]').tap(); await page.locator('#go').tap()
  if (await page.locator('p.q:not(.flip)').textContent() === FIRST) break
  if (n === 59) throw new Error('첫 질문이 나오지 않았습니다.')
}
await page.evaluate(() => document.fonts.ready)
const cdp = await page.context().newCDPSession(page), title = page.locator('b.title:not(.flip)')
for (let round = 0; round < 3; round++) {
  const at = await Promise.all([0, 1, 2].map(async id => { const b = await page.locator(`[data-p="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id } }))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at })
  let name = '?'
  // 공개 화면에서도 같은 제목이 다시 나오므로 이미 뗀 손은 세지 않는다.
  const up = new Set()
  for (let i = 0; i < 6 && !await page.locator('.flipped').count(); i++) {
    await page.waitForFunction(old => document.querySelector('.flipped') || document.querySelector('b.title:not(.flip)')?.textContent !== old, name, { timeout: 9000 })
    if (await page.locator('.flipped').count()) break
    name = await title.textContent()
    if (!round && i === 1) { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/together-1.png` }) }
    // 첫 판은 하늘과 분홍이 오징어 게임, 노랑이 사랑의 불시착에서 뗀다. 나머지 판은 차례로 뗀다.
    const off = round ? [i] : { '오징어 게임': [0, 2], '사랑의 불시착': [1] }[name] ?? []
    for (const p of off) if (at[p] && !up.has(p) && up.add(p)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [at[p]] })
  }
  await page.locator('.flipped').waitFor({ timeout: 25_000 })
  await page.locator('#on').tap()
}
// 첫 후보는 분홍이 봤고, 다음 후보는 아무도 안 봤다.
const paws = await Promise.all([0, 1, 2].map(async id => { const b = await page.locator(`[data-p="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id } }))
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: paws })
await page.waitForFunction(() => document.querySelector('b.title:not(.flip)').textContent !== '?'); await page.waitForTimeout(700)
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [paws[2]] }); await page.waitForTimeout(300)
await page.screenshot({ path: `${OUT}/together-2.png` })
await page.waitForFunction(() => document.querySelector('b.title:not(.flip)').textContent === '?')
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [paws[2]] })
await page.locator('.gift').waitFor()
await page.waitForTimeout(300)
await page.screenshot({ path: `${OUT}/together-3.png` })
await browser.close()
