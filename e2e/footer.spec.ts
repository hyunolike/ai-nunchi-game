import { expect, test } from '@playwright/test'

for (const [path, lang, tiles] of [['/play/', 'ko', 4], ['/en/', 'en', 2], ['/ja/', 'ja', 2]] as const) for (const width of [360, 1200]) test(`${path} 푸터가 ${width}px에서 메뉴, 언어, 출처를 나눠 보여 준다`, async ({ page }) => {
  await page.setViewportSize({ width, height: 640 })
  await page.goto(path)
  const foot = page.locator('footer.foot')
  await expect(foot.locator('.more a')).toHaveCount(tiles)
  await expect(foot.locator('.tongues a')).toHaveText(['한국어', 'English', '日本語'])
  await expect(foot.locator('.tongues [aria-current]')).toHaveAttribute('lang', lang)
  await expect(foot.locator('.tongues img')).toHaveCount(3)
  await expect(foot.locator('.data a[href^="https://www.genrank.com/"]')).toHaveText('GenRank.com')
  await foot.scrollIntoViewIfNeeded()
  const boxes = await foot.locator('nav a').evaluateAll(all => all.map(a => ({ h: a.getBoundingClientRect().height, over: a.scrollWidth - a.clientWidth })))
  for (const b of boxes) { expect(b.h).toBeGreaterThanOrEqual(44); expect(b.over).toBeLessThanOrEqual(0) }
  expect(await foot.locator('img').evaluateAll(all => all.every(i => (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
  // 옆으로 밀리지 않고, 푸터 아래에 다른 배경이 남지 않는다.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(await foot.evaluate(f => Math.round(document.documentElement.scrollHeight - scrollY - f.getBoundingClientRect().bottom))).toBeLessThanOrEqual(1)
})
