import { expect, test, type Page } from '@playwright/test'

type Dot = { x: number; y: number }
const problems = (page: Page) => { const all: string[] = []; page.on('pageerror', e => all.push(e.message)); page.on('console', m => { if (m.type() === 'error') all.push(m.text()) }); return all }
const middle = async (page: Page, s: string): Promise<Dot> => { const b = (await page.locator(s).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

/** 손가락 여러 개를 한꺼번에 움직인다. */
async function fingers(page: Page, from: Dot[], to: Dot[], up = true) {
  const cdp = await page.context().newCDPSession(page), at = (n: number) => from.map((f, id) => ({ x: f.x + (to[id].x - f.x) * n, y: f.y + (to[id].y - f.y) * n, id }))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 8) })
  if (up) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) test(`${w}×${h}에서 네 명이 동시에 고양이를 끌어 세 판을 하고 볼 것을 정한다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/')
  await page.locator('#party').tap()
  await page.locator('[data-n="4"]').tap()
  await page.locator('[data-way=drag]').tap()
  await page.locator('#go').tap()
  for (let n = 0; n < 3; n++) {
    await expect(page.locator('.spread li')).toHaveCount(6)
    // 딱지는 손가락보다 크고, 이름이 잘리지 않으며, 고양이는 처음에 딱지를 가리지 않는다.
    for (const b of await page.locator('.spread li').evaluateAll(all => all.map(e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, cut: e.scrollHeight - e.clientHeight } }))) { expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(88); expect(b.cut).toBeLessThanOrEqual(0) }
    const first = (await page.locator('.spread').boundingBox())!
    for (let p = 0; p < 4; p++) { const b = (await page.locator(`[data-p="${p}"]`).boundingBox())!; expect(b.y >= first.y + first.height || b.y + b.height <= first.y, `고양이 ${p}`).toBe(true) }
    expect(await over(page)).toBeLessThanOrEqual(0)
    const names = await page.locator('.spread li b:not(.flip)').allTextContents()
    // 넷이 손을 얹으면 저절로 센다. 0번과 1번은 같은 딱지, 2번은 다른 딱지, 3번은 밖에 둔다.
    const home = await Promise.all([0, 1, 2, 3].map(p => middle(page, `[data-p="${p}"]`))), a = await middle(page, '.spread li:nth-child(5)'), b = await middle(page, '.spread li:nth-child(2)')
    await fingers(page, home, [a, { x: a.x + 8, y: a.y }, b, home[3]])
    await expect(page.locator('.flipped')).toBeVisible({ timeout: 8000 })
    const row = (name: string) => page.locator('.flipped li').filter({ has: page.getByText(name, { exact: true }) })
    await expect(row(names[4]).locator('.who')).toHaveText(['● 하늘', '▲ 노랑'])
    await expect(row(names[1]).locator('.who')).toHaveText(['♥ 분홍'])
    await expect(page.locator('.gains li').nth(3)).toContainText('딱지 밖')
    await expect(page.locator('.shown a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
    expect(await over(page)).toBeLessThanOrEqual(0)
    await page.locator('#on').tap()
  }
  await expect(page.locator('.gift h2')).toHaveText('오늘은 이거!')
  await expect(page.locator('.gift a')).toHaveAttribute('href', /youtube\.com\/results/)
  for (const s of ['.gift', '#ask']) await expect(page.locator(s)).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.star a')).toHaveAttribute('href', 'https://github.com/hyunolike/ai-nunchi-game')
  // 혼자 하는 기록에는 아무것도 남지 않는다.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
  await page.locator('#quit').tap()
  await expect(page.locator('.themes button')).toHaveCount(6)
  expect(errors).toEqual([])
})
test('손을 떼도 고양이는 놓인 자리에 남고, 셋을 세기 전에는 옮길 수 있다', async ({ page }) => {
  await page.goto('/?together')
  await page.locator('[data-n="2"]').tap()
  await page.locator('[data-way=drag]').tap()
  await page.locator('#go').tap()
  const spot = await middle(page, '.spread li:nth-child(5)'), other = await middle(page, '.spread li:nth-child(6)')
  await fingers(page, [await middle(page, '[data-p="0"]')], [spot])
  await fingers(page, [spot], [other])
  const now = await middle(page, '[data-p="0"]')
  expect(Math.abs(now.x - other.x) + Math.abs(now.y - other.y)).toBeLessThan(4)
  const name = await page.locator('.spread li:nth-child(6) b').textContent()
  await page.locator('#count').tap()
  await expect(page.locator('.flipped li').filter({ hasText: name! }).locator('.who')).toHaveText(['● 하늘'], { timeout: 8000 })
})
test('세는 중에 그만하면 처음 화면에 머문다', async ({ page }) => {
  await page.goto('/?together')
  await page.locator('[data-way=drag]').tap()
  await page.locator('#go').tap()
  await page.locator('#count').tap()
  await page.locator('#quit').tap()
  await page.waitForTimeout(3500)
  await expect(page.locator('.themes button')).toHaveCount(6)
  await expect(page.locator('.party')).toHaveCount(0)
})
test('손가락으로 누를 수 없는 기기에서는 키보드로 돌려 가며 고른다', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: false, isMobile: false, baseURL: 'http://localhost:5182', reducedMotion: 'reduce' })).newPage()
  await page.goto('/?together')
  await expect(page.locator('[data-way=secret]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-n="2"]').press('Enter')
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
  await expect(page.locator('.gift')).toBeVisible()
})

test('별 부탁은 게임을 막지 않고, 저장소를 열어 본 뒤에는 다시 보이지 않는다', async ({ page }) => {
  await page.context().route('https://github.com/**', r => r.fulfill({ body: 'ok' }))
  const play = async () => {
    await page.goto('/?together')
    await page.locator('[data-n="2"]').tap()
    await page.locator('[data-way=secret]').tap()
    await page.locator('#go').tap()
    for (let n = 0; n < 3; n++) {
      for (let p = 0; p < 2; p++) { await page.locator('#look').tap(); await page.locator('.choices button').nth(p).tap() }
      await page.locator('#on').tap()
    }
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
