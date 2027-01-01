import { expect, test, type Page } from './unfolded.ts'

const problems = (page: Page) => { const all: string[] = []; page.on('pageerror', e => all.push(e.message)); page.on('console', m => { if (m.type() === 'error') all.push(m.text()) }); return all }
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const small = (page: Page) => page.evaluate(() => [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => ({ t: e.textContent!.trim().slice(0, 16), h: e.getBoundingClientRect().height })).filter(x => x.h < 44))

for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) test(`${w}×${h}에서 땅따먹기를 한 판 끝까지 하고 돌아온다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.clock.install()
  await page.goto('/play/')
  await page.locator('#land').tap()
  await expect(page.locator('.land canvas')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.land #quit')).toBeInViewport({ ratio: 1 })
  expect(await small(page)).toEqual([])
  expect(await over(page)).toBeLessThanOrEqual(0)
  // 첫 방향을 정하기 전에는 시간이 흐르지 않는다.
  await page.clock.runFor(3000)
  await expect(page.locator('#time')).toHaveText('60')
  await page.keyboard.press('ArrowUp')
  await page.clock.runFor(10_000)
  await expect(page.locator('#time')).toHaveText('50')
  await page.clock.runFor(52_000)
  const title = page.locator('.land h1')
  await expect(title).toHaveText(/^1단계 (승리!|[2-4]등)$/)
  await expect(title).toBeFocused()
  await expect(page.locator('.land .gains li')).toHaveCount(4)
  // 나온 순서는 넓은 순서다.
  const lands = (await page.locator('.land .gains em').allTextContents()).map(t => parseInt(t))
  expect(lands).toEqual([...lands].sort((a, b) => b - a))
  await expect(page.locator('.land .found')).toContainText('가장 먼저 말')
  await expect(page.locator('.land .found')).toContainText(/AI [1-6]곳이 말했어요/)
  await expect(page.locator('.land .note')).toContainText('달리는 방법은 게임이 정했어요')
  await expect(page.locator('.land .note a')).toHaveAttribute('href', /genrank\.com/i)
  await expect(page.locator('.land .note')).toContainText('출처: GenRank.com')
  await expect(page.locator('.land .fresh')).toContainText('첫 땅')
  await expect(page.locator('.land .gains')).toBeHidden()
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['ai-nunchi.stickers.v1'])
  for (const b of ['#again', '#home']) await expect(page.locator(b)).toBeInViewport({ ratio: 1 })
  expect(await small(page)).toEqual([])
  await page.locator('#again').tap()
  await expect(page.locator('#time')).toHaveText('60')
  await page.locator('.land #quit').tap()
  await expect(page.locator('.home')).toBeVisible()
  // 돌아온 뒤에는 화살표 키가 다시 화면을 움직이고 스크롤도 된다.
  expect(await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true, bubbles: true }); document.body.dispatchEvent(e); return [e.defaultPrevented, getComputedStyle(document.body).overflow !== 'hidden'] })).toEqual([false, true])
  expect(errors).toEqual([])
})

test('다른 언어판에는 아직 나오지 않는다', async ({ page }) => {
  for (const p of ['/en/', '/ja/']) { await page.goto(p); await expect(page.locator('.home')).toBeVisible(); await expect(page.locator('#land')).toHaveCount(0) }
})
