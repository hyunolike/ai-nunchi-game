import { expect, test, type Page } from './unfolded.ts'

const GAME = /\/assets\/play-[^/]+\.js$/
const visits = (page: Page, path: string) => { const n = { count: 0 }; page.on('request', r => { if (r.isNavigationRequest() && new URL(r.url()).pathname === path) n.count++ }); return n }

test('게임 파일을 한 번 받지 못해도 저절로 다시 불러와 켜진다', async ({ page }) => {
  let failed = 0
  await page.route(GAME, r => (failed++ ? r.continue() : r.abort()))
  const n = visits(page, '/play/')
  await page.goto('/play/')
  await expect(page.locator('.games button')).toHaveCount(3)
  expect(n.count).toBe(2)
  await expect(page.locator('#stuck')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('ai-nunchi.reload'))).toBeNull()
})
for (const [path, label] of [['/play/', '다시 열기'], ['/en/', 'Try again'], ['/ja/', 'もう一度開く']]) test(`${path}가 계속 켜지지 않으면 버튼을 보여 주고, 되풀이하지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.route(GAME, r => r.abort())
  const n = visits(page, path)
  await page.goto(path)
  const again = page.locator('#stuck button')
  await expect(again).toHaveText(label)
  await expect(again).toBeInViewport({ ratio: 1 })
  await page.waitForTimeout(1500)
  expect(n.count).toBe(2)
  // 소개 글과 원문은 그대로 읽을 수 있다.
  await expect(page.locator('.spot:not(.gap) a[href*="genrank.com"]')).toHaveCount(1)
  await page.unroute(GAME)
  await again.click()
  await expect(page.locator('.games button, .themes button').first()).toBeVisible()
  await expect(page.locator('#stuck')).toHaveCount(0)
})
test('오류 없이 멈춰 있어도 10초 뒤 다시 불러온다', async ({ page }) => {
  await page.clock.install()
  let held = 0
  await page.route(GAME, r => (held++ ? r.continue() : undefined))
  await page.goto('/play/', { waitUntil: 'commit' })
  await expect(page.locator('.home h1')).toBeVisible()
  await page.clock.fastForward(9_000)
  expect(held).toBe(1)
  await page.clock.fastForward(1_500)
  await expect(page.locator('.games button')).toHaveCount(3)
})
test('문제 묶음만 받지 못해도 다시 불러와 켜진다', async ({ page }) => {
  await page.route(/\/assets\/data\.en-[^/]+\.js$/, r => r.abort())
  const n = visits(page, '/en/')
  await page.goto('/en/')
  await expect(page.locator('#stuck')).toBeVisible()
  expect(n.count).toBe(2)
  await page.unroute(/\/assets\/data\.en-[^/]+\.js$/)
  await page.locator('#stuck button').click()
  await expect(page.locator('.themes button')).toHaveCount(4)
})
test('첫 화면도 계속 켜지지 않으면 규칙과 원문을 보여 주고, 다시 열면 시작할 수 있다', async ({ page }) => {
  const HOME = /\/assets\/home-[^/]+\.js$/
  await page.route(HOME, r => r.abort())
  const n = visits(page, '/')
  await page.goto('/')
  await expect(page.locator('#stuck button')).toHaveText('다시 열기')
  await page.waitForTimeout(1500)
  expect(n.count).toBe(2)
  await expect(page.locator('#go')).toBeDisabled()
  await expect(page.locator('.src a[href*="genrank.com"]').first()).toBeVisible()
  await page.unroute(HOME)
  await page.locator('#stuck button').click()
  await expect(page.locator('#go')).toBeEnabled()
  await expect(page.locator('#stuck')).toHaveCount(0)
})
