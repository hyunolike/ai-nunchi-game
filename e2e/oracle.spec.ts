import { expect, test, type Page } from './unfolded.ts'

const KEY = 'ai-nunchi.oracle.v1'
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

test('첫 화면에서 인원을 누르면 묻지 않고 바로 판이 시작된다', async ({ page }) => {
  await page.goto('/play/')
  await page.locator('[data-people="1"]').tap()
  await expect(page.locator('.lift .paw')).toHaveCount(1)
  await expect(page.locator('#go')).toHaveCount(0)
})
test('결과에서 볼 곳을 찾고 다음 주를 예언하면, 첫 화면이 기억한다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/play/?together')
  await page.locator('.other summary').tap()
  await page.locator('[data-way=secret]').tap()
  await page.locator('#go').tap()
  for (let n = 0; n < 3; n++) { await page.locator('#look').tap(); await page.locator('.choices button').first().tap(); await page.locator('#on').tap() }
  await page.locator('#skip').tap()
  await expect(page.locator('.oracle')).toContainText(/답한 \d곳 중 \d곳이/)
  await page.locator('[data-bet=more]').tap()
  await expect(page.locator('[data-bet=more]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.placed')).toContainText('걸었어요')
  await expect(page.locator('.cal')).toHaveAttribute('href', '/weekly.ics')
  expect(await over(page)).toBeLessThanOrEqual(0)
  await page.locator('#quit').tap()
  await expect(page.locator('.news li')).toHaveCount(1)
  await expect(page.locator('.news')).toContainText('더 많이')
  await expect(page.locator('.news a')).toHaveAttribute('href', /genrank\.com\/ko-kr\/q\//)
  expect(await over(page)).toBeLessThanOrEqual(0)
  expect(await (await page.request.get('/weekly.ics')).text()).toContain('RRULE:FREQ=WEEKLY;BYDAY=TU')
})
test('새 주의 답이 있으면 채점하고, 같은 질문이 없으면 확인하지 못했다고 한다', async ({ page }) => {
  await page.addInitScript(([key]) => localStorage.setItem(key, JSON.stringify([
    { slug: 'korean-films-all-time-ko', name: '살인의 추억', week: '2026-12-13', n: 2, bet: 'more' },
    { slug: 'korean-films-all-time-ko', name: '하녀', week: '2026-12-13', n: 1, bet: 'less' },
    { slug: 'no-such-question', name: '없는 질문', week: '2026-12-13', n: 1, bet: 'same' },
  ])), [KEY])
  await page.goto('/play/')
  const rows = page.locator('.news li')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText('확인하지 못했어요')
  await expect(rows.nth(1)).toContainText('빗나갔어요')
  await expect(rows.nth(2)).toContainText('맞혔어요!')
  await expect(rows.nth(2)).toContainText('2곳에서 6곳')
})
test('고른 게임이 늦으면 느리다고, 받지 못하면 실패했다고 알리고 다시 누를 수 있다', async ({ page }) => {
  let hold = true
  await page.route(/\/assets\/land-view-[^/]+\.js$/, async r => { if (hold) { await new Promise(done => setTimeout(done, 3600)); await r.abort() } else await r.continue() })
  await page.goto('/play/')
  await page.locator('#land').tap()
  await expect(page.locator('#state')).toHaveText('받는 중이에요…')
  await expect(page.locator('#state')).toHaveText('연결이 느려요. 조금만 더 기다려 주세요.', { timeout: 4000 })
  await expect(page.locator('#state')).toHaveText('받지 못했어요. 연결을 확인하고 다시 눌러 주세요.', { timeout: 4000 })
  await expect(page.locator('#land')).toBeEnabled()
  await expect(page.locator('#land b')).toHaveText('AI와 땅따먹기')
})
test('게임 파일이 4초 넘게 늦으면 느리다고 먼저 알리고, 켜지면 지운다', async ({ page }) => {
  await page.clock.install()
  let go = () => {}
  await page.route(/\/assets\/play-[^/]+\.js$/, async r => { await new Promise<void>(done => { go = done }); await r.continue() })
  await page.goto('/play/', { waitUntil: 'commit' })
  await expect(page.locator('.home h1')).toBeVisible()
  await page.clock.fastForward(4_200)
  await expect(page.locator('#slow')).toContainText('연결이 느려요')
  go()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('#slow')).toHaveCount(0)
})
