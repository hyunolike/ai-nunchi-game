import { expect, test, type Page } from '@playwright/test'

const S = process.env.SHOTS
const spot = async (page: Page, p: number) => { const b = (await page.locator(`[data-p="${p}"]`).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: p } }

for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) test(`${w}×${h}에서 네 명이 손가락을 올리고, 지나가는 작품에서 떼어 고른다`, async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/?together')
  await page.locator('[data-n="4"]').tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=lift]').tap()
  if (S) await page.screenshot({ path: `${S}/setup-${w}.png` })
  await page.locator('#go').tap()
  const cdp = await page.context().newCDPSession(page), all = await Promise.all([0, 1, 2, 3].map(p => spot(page, p)))
  const send = (type: string, touchPoints: typeof all) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints })
  const title = page.locator('b.title:not(.flip)')
  await send('touchStart', all)
  await expect(title).not.toHaveText('?', { timeout: 6000 })
  const first = (await title.textContent())!
  // 0번과 1번은 첫 작품에서, 2번은 다음 작품에서 떼고, 3번은 끝까지 버틴다.
  await send('touchEnd', [all[0]]); await send('touchEnd', [all[1]])
  await expect(title).not.toHaveText(first, { timeout: 6000 })
  const second = (await title.textContent())!
  await send('touchEnd', [all[2]])
  if (S) await page.screenshot({ path: `${S}/run-${w}.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  for (const b of await page.locator('.film, .bots, .lift .q, .lift header').evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: innerHeight - r.bottom, cut: e.scrollWidth - e.clientWidth } }))) { expect(b.top).toBeGreaterThanOrEqual(0); expect(b.bottom).toBeGreaterThanOrEqual(0); expect(b.cut).toBeLessThanOrEqual(0) }
  await expect(page.locator('.flipped')).toBeVisible({ timeout: 25_000 })
  const row = (name: string) => page.locator('.flipped li').filter({ has: page.getByText(name, { exact: true }) })
  await expect(row(first).locator('.who')).toHaveText(['● 하늘', '▲ 노랑'])
  await expect(row(second).locator('.who')).toHaveText(['♥ 분홍'])
  await expect(page.locator('.gains li').nth(3)).toContainText('끝까지 안 뗐어요')
  if (S) await page.screenshot({ path: `${S}/result-${w}.png` })
  expect(errors).toEqual([])
})
test('터치가 끊기면 고른 것으로 치지 않고, 다시 올리면 같은 작품에서 이어진다', async ({ page }) => {
  await page.goto('/play/?together')
  await page.locator('[data-n="1"]').tap()
  await page.locator('#go').tap()
  const cdp = await page.context().newCDPSession(page), at = await spot(page, 0), title = page.locator('b.title')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
  await expect(title).not.toHaveText('?', { timeout: 6000 })
  const name = await title.textContent()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await expect(page.locator('#call')).toContainText('끊겼어요')
  await page.waitForTimeout(3500)
  await expect(title).toHaveText(name!)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.locator('.flipped li').filter({ hasText: name! }).locator('.who')).toHaveText(['● 하늘'], { timeout: 8000 })
})
test('컴퓨터에서는 스페이스 바를 누르고 있다가 떼며, 세는 중에 떼면 다시 기다린다', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: false, isMobile: false, baseURL: process.env.E2E_BASE, reducedMotion: 'reduce' })).newPage()
  await page.goto('/play/?together')
  await expect(page.locator('[data-n="1"]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#go').press('Enter')
  for (let n = 0; n < 3; n++) {
    const title = page.locator('b.title')
    await page.keyboard.down('Space'); await page.waitForTimeout(300); await page.keyboard.up('Space')
    await expect(page.locator('#call')).toContainText('스페이스 바')
    await page.keyboard.down('Space')
    await expect(title).not.toHaveText('?', { timeout: 6000 })
    if (S && !n) await page.screenshot({ path: `${S}/pc.png` })
    await page.keyboard.up('Space')
    await expect(page.locator('.flipped .who')).toHaveCount(1, { timeout: 8000 })
    await page.locator('#on').press('Enter')
  }
  // 마지막 확인에서도 스페이스 바를 누르고 있으면 안 본 것이다.
  await page.keyboard.down('Space')
  await expect(page.locator('.gift .none')).toHaveText('아직 안 본 작품이에요', { timeout: 8000 })
  await page.keyboard.up('Space')
  await expect(page.locator('.gift')).toBeVisible()
  if (S) await page.screenshot({ path: `${S}/end.png` })
})
