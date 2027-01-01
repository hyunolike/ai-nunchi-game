import { expect, test, type Page } from './unfolded.ts'

type Dot = { x: number; y: number }
const problems = (page: Page) => { const all: string[] = []; page.on('pageerror', e => all.push(e.message)); page.on('console', m => { if (m.type() === 'error') all.push(m.text()) }); return all }
const middle = async (page: Page, s: string): Promise<Dot> => { const b = (await page.locator(s).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

/** 원하는 작품이 지나갈 때 고양이를 누른다. */
const title = (page: Page) => page.locator('b.title:not(.flip)')

for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) test(`${w}×${h}에서 네 명이 눌러서 세 판을 하고 볼 것을 정한다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/?together')
  await page.locator('[data-n="4"]').tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=tap]').tap()
  await page.locator('#go').tap()
  for (let n = 0; n < 3; n++) {
    await expect(page.locator('.paw')).toHaveCount(4)
    expect(await over(page)).toBeLessThanOrEqual(0)
    await page.locator('#count').tap()
    await expect(title(page)).not.toHaveText('?', { timeout: 6000 })
    const first = (await title(page).textContent())!
    // 0번과 1번은 첫 작품, 2번과 3번은 다음 작품에서 누른다.
    await page.locator('[data-p="0"]').tap(); await page.locator('[data-p="1"]').tap()
    await expect(title(page)).not.toHaveText(first, { timeout: 6000 })
    const second = (await title(page).textContent())!
    await page.locator('[data-p="2"]').tap(); await page.locator('[data-p="3"]').tap()
    await expect(page.locator('.flipped')).toBeVisible({ timeout: 8000 })
    const row = (name: string) => page.locator('.flipped li').filter({ has: page.getByText(name, { exact: true }) })
    await expect(row(first).locator('.who')).toHaveText(['● 하늘', '▲ 노랑'])
    await expect(row(second).locator('.who')).toHaveText(['♥ 분홍', '■ 초록'])
    await expect(page.locator('.shown a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
    expect(await over(page)).toBeLessThanOrEqual(0)
    await page.locator('#on').tap()
  }
  // 본 사람이 있는지는 seen.spec.ts에서 본다.
  await page.locator('#skip').tap()
  await expect(page.locator('.gift h2')).toHaveText('오늘은 이거!')
  await expect(page.locator('.gift div a').first()).toHaveAttribute('href', /kinolights\.com\/search/)
  await expect(page.locator('.gift div a').last()).toHaveAttribute('href', /youtube\.com\/results/)
  for (const s of ['.gift', '#ask']) await expect(page.locator(s)).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.star a')).toHaveAttribute('href', 'https://github.com/hyunolike/ai-nunchi-game')
  // 스티커만 남고 하루 기록은 그대로다.
  await expect(page.locator('.fresh')).toContainText('손끝 눈치')
  await expect(page.locator('.growing-bar')).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['ai-nunchi.stickers.v1'])
  await page.locator('#quit').tap()
  await expect(page.locator('.games button')).toHaveCount(3)
  expect(errors).toEqual([])
})
test('첫 화면의 큰 카드로 들어가 인원을 고르고, 질문이 화면 안에 크게 보이며, 세는 중에 그만하면 처음 화면에 머문다', async ({ page }) => {
  // 시험용 브라우저는 손가락 하나짜리 기기로 알려져서 휴대폰처럼 다섯으로 맞춘다.
  await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  await expect(page.locator('#party')).toBeInViewport({ ratio: 1 })
  await page.locator('#party').tap()
  await page.locator('[data-n="2"]').tap()
  await expect(page.locator('#go')).toBeInViewport({ ratio: 1 })
  await page.locator('#go').tap()
  await expect(page.locator('.lift .paw')).toHaveCount(2)
  await expect(page.locator('.film .q')).toBeInViewport({ ratio: 1 })
  expect(await page.locator('.film .q').evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16)
  const cdp = await page.context().newCDPSession(page), at = await Promise.all([0, 1].map(async id => ({ ...(await middle(page, `[data-p="${id}"]`)), id })))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at })
  await expect(page.locator('#call')).toContainText('셋')
  await page.locator('#quit').evaluate(b => (b as HTMLElement).click())
  await page.waitForTimeout(3500)
  await expect(page.locator('.games button')).toHaveCount(3)
  await expect(page.locator('.party')).toHaveCount(0)
})
test('여러 손가락을 못 쓰는 컴퓨터에서는 숫자 키로 함께 고른다', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: false, isMobile: false, baseURL: process.env.E2E_BASE, reducedMotion: 'reduce' })).newPage()
  await page.goto('/play/')
  await page.locator('#party').press('Enter')
  await page.locator('[data-n="2"]').click()
  await page.locator('#go').press('Enter')
  await page.locator('#count').press('Enter')
  await expect(title(page)).not.toHaveText('?', { timeout: 6000 })
  const first = (await title(page).textContent())!
  await page.keyboard.press('1'); await page.keyboard.press('2')
  await expect(page.locator('.flipped li').filter({ has: page.getByText(first, { exact: true }) }).locator('.who')).toHaveText(['● 하늘', '▲ 노랑'], { timeout: 8000 })
})
test('손가락으로 누를 수 없는 기기에서는 키보드로 돌려 가며 고른다', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: false, isMobile: false, baseURL: process.env.E2E_BASE, reducedMotion: 'reduce' })).newPage()
  await page.goto('/play/?together')
  await page.locator('[data-n="2"]').press('Enter')
  await expect(page.locator('[data-way=tap]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.other summary').press('Enter')
  await page.locator('[data-way=secret]').press('Enter')
  await page.locator('#go').press('Enter')
  for (let n = 0; n < 3; n++) {
    for (let p = 0; p < 2; p++) {
      await page.locator('#look').press('Enter')
      await expect(page.locator('.choices button')).toHaveCount(6)
      // 앞사람이 무엇을 골랐는지 보이지 않는다.
      await expect(page.locator('.who')).toHaveCount(1)
      await page.locator('.choices button').nth(p).press('Enter')
    }
    await expect(page.locator('.flipped .who')).toHaveCount(2)
    await page.locator('#on').press('Enter')
  }
  await page.locator('#skip').press('Enter')
  await expect(page.locator('.gift')).toBeVisible()
})

test('별 부탁은 게임을 막지 않고, 저장소를 열어 본 뒤에는 다시 보이지 않는다', async ({ page }) => {
  await page.context().route('https://github.com/**', r => r.fulfill({ body: 'ok' }))
  const play = async () => {
    await page.goto('/play/?together')
    await page.locator('[data-n="2"]').tap()
    await page.locator('.other summary').tap()
    await page.locator('[data-way=secret]').tap()
    await page.locator('#go').tap()
    for (let n = 0; n < 3; n++) {
      for (let p = 0; p < 2; p++) { await page.locator('#look').tap(); await page.locator('.choices button').nth(p).tap() }
      await page.locator('#on').tap()
    }
    await page.locator('#skip').tap()
    await expect(page.locator('.gift')).toBeVisible()
  }
  await play()
  await expect(page.locator('.star')).toContainText('재미있었나요?')
  // 별 말고 다음에 할 일이 먼저 온다.
  expect((await page.locator('.star').boundingBox())!.y).toBeGreaterThan((await page.locator('#more').boundingBox())!.y)
  const opened = page.waitForEvent('popup')
  await page.locator('.star a').tap()
  await (await opened).close()
  await play()
  await expect(page.locator('.star')).toHaveCount(0)
})

test('혼자면 질문이 20px 이상으로 크고, 들어가자마자 시작할 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  await page.locator('#party').tap()
  await page.locator('#go').tap()
  await expect(page.locator('.lift .paw')).toHaveCount(1)
  await expect(page.locator('.film .q')).toBeInViewport({ ratio: 1 })
  expect(await page.locator('.film .q').evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(20)
})
