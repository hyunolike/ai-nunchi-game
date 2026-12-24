import { expect, test, type Page } from '@playwright/test'
import data from '../src/data.json' with { type: 'json' }

const problems = (page: Page) => { const list: string[] = []; page.on('pageerror', e => list.push(e.message)); page.on('console', m => { if (m.type() === 'error') list.push(m.text()) }); return list }
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const act = (page: Page) => page.locator('#act')

/** 한 장 고르고, 더 고를 수 있으면 멈춰서 판을 끝낸다. */
async function round(page: Page) {
  await page.locator('.cards button:enabled').first().tap()
  await expect(act(page)).toBeEnabled({ timeout: 15_000 })
  if (await act(page).textContent().then(t => /멈추기/.test(t!))) { await act(page).tap(); await expect(act(page)).toHaveText(/다음 판|결과 보기/, { timeout: 15_000 }) }
}
/** 화면에 보이는 누를 것이 손가락으로 누를 만한지 본다. 글 속 링크는 뺀다. */
const small = (page: Page) => page.evaluate(() => [...document.querySelectorAll('button, summary, .line, .spot, footer nav a, .focus a')].filter(e => (e as HTMLElement).offsetParent).map(e => ({ t: e.textContent!.trim().slice(0, 16), h: e.getBoundingClientRect().height })).filter(x => x.h < 44))

for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) test(`${w}×${h}에서 설명 없이 다섯 판을 하고 분석과 도전장으로 간다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/')
  const start = page.locator('#start')
  await expect(start).toBeInViewport({ ratio: 1 })
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await start.tap()
  // 처음 온 사람에게는 지금 몰린 색을 짚어 말해 준다.
  await expect(page.locator('#say')).toContainText('다른 색을 골라 봐')
  for (let n = 1; n <= 5; n++) {
    await expect(page.locator('#step')).toContainText(`${n} / 5판`)
    // 여덟 장과 버튼이 한 화면에 들어온다.
    await expect(act(page)).toBeInViewport({ ratio: 0.9 })
    await round(page)
    const recap = page.locator('.recap')
    await expect(recap).toContainText('AI가 가장 먼저 말한 이름')
    await expect(recap).toContainText('답을 다 알았다면')
    await expect(recap.locator('a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
    expect(await recap.locator('.focus a[href^="https://www.genrank.com/ko-kr/e/"]').count()).toBeGreaterThan(0)
    await expect(act(page)).toBeInViewport({ ratio: 1 })
    expect(await wide(page)).toBeLessThanOrEqual(0)
    if (n === 1) {
      await recap.locator('summary').tap()
      await expect(recap.locator('.order tbody tr')).toHaveCount(6)
      expect(await wide(page)).toBeLessThanOrEqual(0)
      expect(await small(page)).toEqual([])
    }
    await act(page).tap()
  }
  await expect(page.locator('.score')).toContainText('등')
  await expect(page.locator('.missed')).toContainText('가장 아까운 순간')
  await expect(page.locator('#share')).toBeVisible()
  await expect(page.locator('#retry')).toBeVisible()
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await page.locator('.next a').tap()
  await expect(page).toHaveURL(/\/weekly\/$/)
  expect(errors).toEqual([])
})

test.describe('도전장', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'], isMobile: false, hasTouch: true })
  test('내가 만든 도전장을 친구가 열면 같은 문제와 내 점수가 나온다', async ({ page, browser }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }) })
    await page.goto('/')
    await page.locator('#start').tap()
    const mine = await page.locator('#question').textContent()
    for (let n = 0; n < 5; n++) { await round(page); await act(page).tap() }
    const score = (await page.locator('.table .me b').textContent())!.replace('점', '')
    await page.locator('#share').tap()
    await expect(page.locator('#told')).toContainText('복사했어요')
    const url = (await page.evaluate(() => navigator.clipboard.readText())).split('\n').at(-1)!
    expect(url).toContain(`w=${data.week}`)
    const friend = await (await browser.newContext()).newPage()
    await friend.goto(url)
    await expect(friend.locator('.rival')).toHaveText(`친구가 ${score}점을 냈어요!`)
    await friend.locator('#start').click()
    await expect(friend.locator('#question')).toHaveText(mine!)
  })
})

const past = data.weeks.at(-2)!, challenge = `/?d=${new Date(Date.parse(past) + 3 * 86_400_000).toISOString().slice(0, 10)}&s=21&w=${past}`
test('지난 주의 도전장은 그 주의 문제로 열린다', async ({ page }) => {
  await page.goto(challenge)
  await expect(page.locator('.rival')).toHaveText('친구가 21점을 냈어요!')
  await expect(page.locator('footer')).toContainText(`측정 주 ${past}`)
})
for (const [name, handle] of Object.entries({
  '서버 오류': (r: import('@playwright/test').Route) => r.fulfill({ status: 503, body: 'x' }),
  '빈 응답': (r: import('@playwright/test').Route) => r.fulfill({ status: 200, body: '{}' }),
  '연결 끊김': (r: import('@playwright/test').Route) => r.abort(),
  '느린 응답': async () => {},
})) test(`지난 주 데이터가 ${name}이면 알려 주고 실린 문제로 논다`, async ({ page }) => {
  await page.route(`**/data/${past}.json`, handle)
  await page.goto(challenge)
  await expect(page.locator('.trouble')).toContainText('친구가 푼 주의 문제를 받지 못했어요', { timeout: 8000 })
  await expect(page.locator('.rival')).toHaveCount(0)
  await page.locator('#start').tap()
  await round(page)
  await expect(page.locator('.recap')).toBeVisible()
})
test('주가 적히지 않은 예전 도전장은 점수를 견주지 않는다고 알린다', async ({ page }) => {
  await page.goto('/?d=2026-12-23&s=21')
  await expect(page.locator('.trouble')).toContainText('점수를 견줄 수 없어요')
  await expect(page.locator('#start')).toHaveText('오늘의 5판 시작')
})
test('새 데이터가 늦으면 어느 주의 데이터인지 알린다', async ({ page }) => {
  await page.clock.setFixedTime(new Date(Date.parse(data.week) + 10 * 86_400_000))
  await page.goto('/')
  await expect(page.locator('.late')).toContainText('늦어지고 있어')
})
test('시작하자마자 딱지를 눌러도 멈추지 않는다', async ({ page }) => {
  await page.route(/assets\/scene-.*\.js/, async r => { await new Promise(done => setTimeout(done, 700)); await r.continue() })
  await page.goto('/')
  await page.locator('#start').tap()
  await round(page)
  await expect(page.locator('.play')).toHaveClass(/drawn/)
  await expect(page.locator('.recap')).toBeVisible()
})
test('그림 엔진이 아주 늦으면 그림 없이 이어 간다', async ({ page }) => {
  await page.route(/assets\/scene-.*\.js/, async r => { await new Promise(done => setTimeout(done, 6000)); await r.continue().catch(() => {}) })
  await page.goto('/')
  await page.locator('#start').tap()
  await round(page)
  await expect(page.locator('.recap')).toBeVisible()
  await page.waitForTimeout(3500)
  await expect(page.locator('.play')).not.toHaveClass(/drawn/)
  await act(page).tap()
  await round(page)
})
test('그림 엔진을 받지 못해도 버튼으로 끝까지 한다', async ({ page }) => {
  await page.route(/assets\/scene-.*\.js/, r => r.abort())
  await page.goto('/')
  await page.locator('#start').tap()
  await round(page)
  await expect(page.locator('.recap')).toContainText('이 판 복기')
})
test('질문 페이지에서 고른 질문으로 시작한다', async ({ page }) => {
  const q = data.questions[3]
  await page.goto(`/q/${q.slug}/`)
  await page.locator('article .play').tap()
  await page.locator('#start').tap()
  await expect(page.locator('#question')).toHaveText(q.text)
})
