import { expect, test } from '@playwright/test'

const PAGES = ['/insights/', '/guide/', '/steady/', '/agree/', '/on-time/', '/twin/']

for (const width of [320, 390, 1200]) test(`찾은 것 페이지가 ${width}px에서 넘치지 않고 누를 곳이 충분히 크다`, async ({ page }) => {
  await page.setViewportSize({ width, height: 700 })
  for (const path of PAGES) {
    await page.goto(path)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
    const small = await page.locator('main button:visible, main .weeknav a:visible, header nav a').evaluateAll(all => all.filter(e => e.getBoundingClientRect().height < 44).map(e => e.textContent))
    expect(small, path).toEqual([])
  }
})

test('첫 화면에서 찾은 것과 닮은 AI 찾기로 간다', async ({ page }) => {
  await page.goto('/play/')
  await expect(page.locator('.doors a[href="/twin/"]')).toBeVisible()
  await page.locator('.doors a[href="/insights/"]').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI 답에서 찾은 것')
  for (const id of ['twin', 'guide', 'steady', 'agree', 'on-time', 'gap', 'tongues', 'million', 'weekly']) await expect(page.locator(`main a[href="/${id}/"]`)).toHaveCount(1)
})

test('비율을 예상하기 전에는 답을 감추고, 예상한 값과 함께 보여 준다', async ({ page }) => {
  await page.goto('/steady/')
  await expect(page.locator('.told')).toBeHidden()
  await page.locator('#mine').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#much')).toHaveText('55%')
  await page.locator('#check').click()
  await expect(page.locator('#me b')).toHaveText('55%')
  await expect(page.locator('.say')).toContainText('실제로는')
  await expect(page.locator('.told table, .told .bars').first()).toBeVisible()
})

test('맞히지 않고 바로 볼 수 있다', async ({ page }) => {
  for (const path of ['/steady/', '/agree/', '/on-time/']) {
    await page.goto(path)
    await page.locator('.skip').click()
    await expect(page.locator('.told')).toBeVisible()
    await expect(page.locator('.guess')).toBeHidden()
    await expect(page.locator('.told')).toBeFocused()
  }
})

test('여섯 질문을 모두 나누면 맞힌 수와 결과가 나온다', async ({ page }) => {
  await page.goto('/agree/')
  const items = page.locator('.sort li')
  await expect(items).toHaveCount(6)
  for (const li of await items.all()) {
    await expect(page.locator('.told')).toBeHidden()
    await li.locator(`button[value="${await li.getAttribute('data-same')}"]`).click()
    await expect(li.locator('small')).toContainText('맞혔어요')
  }
  await expect(page.locator('.say')).toHaveText('6개 중 6개를 맞혔어요!')
  await expect(page.locator('.told')).toBeVisible()
})

test('항공사를 고르면 고른 곳의 등급과 최고 등급을 알려 준다', async ({ page }) => {
  await page.goto('/on-time/')
  await page.getByRole('button', { name: '대한항공' }).click()
  await expect(page.locator('.say')).toHaveText('아쉬워요. 「대한항공」은 A, 「에어마카오항공」이 A++예요.')
  await expect(page.locator('.told a[href^="https://www.korea.kr/"], .source a[href^="https://www.korea.kr/"]').first()).toBeVisible()
})

test('첫 대답을 그대로 따라 고르면 그 AI가 나오고, 다시 고를 수 있다', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
  await page.goto('/twin/')
  const name = (await page.locator('.firsts').first().locator('small').first().textContent({ timeout: 5000 }))!.split(', ')[0]
  const picks = await page.locator('.firsts').evaluateAll((all, n) => all.map(ul => [...ul.querySelectorAll('li')].find(li => li.querySelector('small')!.textContent!.split(', ').includes(n))!.dataset.pick!), name)
  for (const [i, p] of picks.entries()) {
    await expect(page.locator('.step')).toHaveText(`${i + 1} / ${picks.length}`)
    await page.locator('.choices').getByRole('button', { name: p, exact: true }).click()
  }
  await expect(page.locator('.match h2')).toContainText(name)
  await expect(page.locator('.match h2')).toBeFocused()
  await expect(page.locator('.match .same')).toContainText(`${picks.length}번`)
  await expect(page.locator('.firsts .picked')).toHaveCount(picks.length)
  await page.locator('#send').click()
  await expect(page.locator('#sent')).toContainText('복사했어요')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/twin/')
  await page.locator('#again').click()
  await expect(page.locator('.step')).toHaveText(`1 / ${picks.length}`)
  await expect(page.locator('.match')).toBeHidden()
})

test('스크립트가 없어도 답과 출처를 모두 읽을 수 있다', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  for (const path of PAGES.slice(2)) {
    await page.goto(path)
    await expect(page.locator('.guess')).toBeHidden()
    await expect(page.locator('.told')).toBeVisible()
    await expect(page.locator('.source')).toContainText('GenRank.com')
  }
})
