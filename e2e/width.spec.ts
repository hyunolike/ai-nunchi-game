import { expect, test, type Page } from './unfolded.ts'

/** 화면 밖으로 나간 폭. 0보다 크면 옆으로 넘친다. */
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const [w, h] of [[320, 568], [360, 740], [390, 844], [430, 932]]) test(`${w}px에서 첫 화면부터 결과와 분석까지 옆으로 넘치지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/')
  await expect(page.locator('#party')).toBeVisible()
  expect(await over(page), '첫 화면').toBeLessThanOrEqual(0)
  await page.locator('#quiz').tap()
  await expect(page.locator('.themes button')).toHaveCount(6)
  expect(await over(page), '이야기 고르기').toBeLessThanOrEqual(0)
  await page.locator('.themes [data-t=drama]').tap()
  await expect(page.locator('.cards button:enabled')).toHaveCount(8)
  expect(await over(page), '게임판').toBeLessThanOrEqual(0)
  // 한 장만 고르고 멈추기를 세 판 되풀이해 결과까지 간다.
  const act = page.locator('#act')
  for (let i = 0; i < 3; i++) {
    await page.locator('.cards button:enabled').first().tap()
    await expect(act).toBeEnabled({ timeout: 15_000 })
    if (/멈추/.test(await act.innerText())) { await act.tap(); await expect(act).toHaveText(/다음|결과/, { timeout: 15_000 }); await expect(act).toBeEnabled({ timeout: 15_000 }) }
    expect(await over(page), `${i + 1}판 복기`).toBeLessThanOrEqual(0)
    await act.tap()
  }
  await expect(page.locator('.result')).toBeVisible()
  expect(await over(page), '결과').toBeLessThanOrEqual(0)
  await page.locator('.rest > summary').tap()
  expect(await over(page), '펼친 결과').toBeLessThanOrEqual(0)
  for (const path of ['/q/k-dramas-popular-globally-ko/', '/c/content-film-korean/', '/weekly/', '/questions/']) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    expect(await over(page), path).toBeLessThanOrEqual(0)
  }
})

for (const path of ['/en/', '/ja/']) test(`${path} 첫 화면이 작은 휴대폰에서 옆으로 넘치지 않는다`, async ({ page }) => {
  for (const width of [320, 340, 360, 390]) {
    await page.setViewportSize({ width, height: 640 })
    await page.goto(path)
    await expect(page.locator('.themes button').first()).toBeVisible()
    // 휴대폰에서는 넘친 만큼 화면이 축소되므로 정한 폭과 견준다.
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width)
  }
})
test('/play/의 위쪽 링크 세 개가 서로 겹치지 않는다', async ({ page }) => {
  for (const width of [320, 360, 390, 1280]) {
    await page.setViewportSize({ width, height: 640 }); await page.goto('/play/'); await expect(page.locator('#party')).toBeVisible()
    const b = await page.locator('.back-top, .lang').evaluateAll(l => l.map(a => a.getBoundingClientRect()).map(r => [r.left, r.right]).sort((a, b) => a[0] - b[0]))
    expect(b).toHaveLength(3); expect(b[0][1], `${width}`).toBeLessThanOrEqual(b[1][0]); expect(b[1][1], `${width}`).toBeLessThanOrEqual(b[2][0])
  }
})
