import { expect, test, type Page } from '@playwright/test'
import data from '../src/data.json' with { type: 'json' }
import records from '../src/records.json' with { type: 'json' }

const problems = (page: Page) => { const all: string[] = []; page.on('pageerror', e => all.push(e.message)); page.on('console', m => { if (m.type() === 'error') all.push(m.text()) }); return all }
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const small = (page: Page) => page.evaluate(() => [...document.querySelectorAll('button, .line, .gift a')].filter(e => (e as HTMLElement).offsetParent).map(e => ({ t: e.textContent!.trim().slice(0, 16), h: e.getBoundingClientRect().height })).filter(x => x.h < 44))
const NAMES = Object.values(records.questions).flatMap(q => Object.keys(q.names)).sort((a, b) => b.length - a.length)
/** 매장 수를 다른 뜻으로 읽게 하는 말. AI에게 물은 질문과 브랜드 이름은 원문 그대로라 뺀다. */
const claims = async (page: Page) => {
  const text = await page.evaluate(() => { const c = document.querySelector('.party')!.cloneNode(true) as HTMLElement; c.querySelectorAll('.asked-ai').forEach(e => e.remove()); return c.textContent! })
  return NAMES.reduce((t, n) => t.replaceAll(n, ''), text).match(/인기|맛있|품질|판매|틀렸|틀린/g)
}
type Fact = { value: number; asOf: string }
/** 화면에 나온 질문의 출처와, 이름마다의 기록 */
const asked = async (page: Page) => {
  const text = await page.locator('.asked-ai').innerText(), { slug } = data.questions.find(q => text.includes(q.text))!, { source, names } = (records.questions as unknown as Record<string, { source: keyof typeof records.sources; names: Record<string, string> }>)[slug]
  return { source: records.sources[source], value: (name: string) => (records.values[source] as Record<string, Fact>)[names[name]].value }
}

for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) test(`${w}×${h}에서 로봇보다 먼저 진짜 1위 맞히기를 세 판 한다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/')
  await expect(page.locator('#real')).toBeInViewport({ ratio: h >= 640 ? 1 : 0.1 })
  expect(await small(page)).toEqual([])
  await page.locator('#real').tap()
  let sum = 0
  for (let n = 1; n <= 3; n++) {
    await expect(page.locator('.versus')).toContainText(`${n} / 3판${n === 3 ? ', 점수 2배' : ''}`)
    const { source, value: stores } = await asked(page)
    await expect(page.locator('h1')).toHaveText(source.ask)
    await expect(page.locator('h1')).toBeFocused()
    // 고르기 전에는 AI가 말한 수만 보이고 기록은 화면 어디에도 없다.
    await expect(page.locator('.choices button')).toHaveCount(6)
    const names = await page.locator('.choices b').allTextContents()
    for (const s of await page.locator('.choices small').allTextContents()) expect(s).toMatch(/^AI [1-6]곳이 말함$/)
    const before = await page.locator('#app').innerHTML()
    for (const name of names) expect(before).not.toContain(stores(name).toLocaleString('ko-KR') + source.unit)
    for (const b of await page.locator('.choices button').all()) await expect(b).toBeInViewport({ ratio: 1 })
    expect(await over(page)).toBeLessThanOrEqual(0)
    expect(await small(page)).toEqual([])
    expect(await claims(page)).toBeNull()

    const mine = names[n], sorted = [...names].sort((a, b) => stores(b) - stores(a))
    await page.locator('.choices button').nth(n).tap()
    await expect(page.locator('.flipped li')).toHaveCount(6)
    // 실제 기록 순서대로 여섯 곳의 숫자가 모두 나온다.
    expect(await page.locator('.flipped li > b').allTextContents()).toEqual(sorted)
    expect(await page.locator('.flipped li > em').allTextContents()).toEqual(sorted.map(x => `${stores(x).toLocaleString('ko-KR')}${source.unit}`))
    // 로봇이 많이 몰린 줄에서도 숫자의 오른쪽 끝이 맞는다.
    const ends = await page.locator('.flipped li > em').evaluateAll(all => all.map(e => Math.round(e.getBoundingClientRect().right)))
    expect(new Set(ends).size).toBe(1)
    const place = sorted.indexOf(mine) + 1, row = page.locator('.flipped li').nth(place - 1)
    await expect(row.locator('img[alt="나"]')).toHaveCount(1)
    const gain = (7 - place) * (await row.locator('img').count() === 1 ? 2 : 1) * (n === 3 ? 2 : 1)
    sum += gain
    await expect(page.locator('h1')).toContainText(`${place}위`)
    await expect(page.locator('h1')).toContainText(`+${gain}점`)
    await expect(page.locator('.so')).toContainText(`${sum}점`)
    await expect(page.locator('.story p').first()).not.toBeEmpty()
    await expect(page.locator('.note')).toContainText({ 곳: '2024 회계연도', 명: source.of === '여섯 편' ? /2026년 \d+월 \d+일 기준/ : '2025년 한 해' }[source.unit]!)
    await expect(page.locator('.note')).toContainText(/\d+월 \d+일 주 답변/)
    await expect(page.locator('.note a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
    await expect(page.locator(`.note a[href="${source.url}"]`)).toHaveCount(1)
    expect(await claims(page)).toBeNull()
    expect(await over(page)).toBeLessThanOrEqual(0)
    expect(await small(page)).toEqual([])
    await page.locator('#on').tap()
  }
  await expect(page.locator('.versus')).toHaveText(/^로봇 여섯과 겨뤄 [1-7]등$/)
  await expect(page.locator('h1')).toHaveText(`${sum}점`)
  await expect(page.locator('.gains')).toBeHidden()
  await page.locator('.rest summary').tap()
  await expect(page.locator('.gains li')).toHaveCount(7)
  await expect(page.locator('.gift a')).toHaveAttribute('href', /google\.com\/maps|youtube\.com\/results/)
  expect(await claims(page)).toBeNull()
  expect(await over(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  // 스티커만 남고 하루 기록은 그대로다.
  await expect(page.locator('.fresh')).toContainText('가게 탐방')
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['ai-nunchi.stickers.v1'])
  await page.locator('#more').tap()
  await expect(page.locator('.versus')).toContainText('1 / 3판')
  await page.locator('#quit').tap()
  await expect(page.locator('.games button')).toHaveCount(3)
  expect(errors).toEqual([])
})
test('키보드만으로 고르고 다음 판으로 간다', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: false, isMobile: false, baseURL: 'http://localhost:5182', reducedMotion: 'reduce' })).newPage()
  await page.goto('/')
  await page.locator('#real').press('Enter')
  for (let n = 0; n < 3; n++) {
    await expect(page.locator('h1')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('.choices button').first()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('.flipped')).toBeVisible()
    await expect(page.locator('h1')).toBeFocused()
    await page.locator('#on').press('Enter')
  }
  await expect(page.locator('.gift')).toBeVisible()
})
test('기록은 누른 뒤에 받고, 받지 못하면 알려 주며 다시 누를 수 있다', async ({ page }) => {
  const got: string[] = []
  page.on('request', r => { if (/assets\/(records|real)/.test(r.url())) got.push(r.url()) })
  await page.goto('/', { waitUntil: 'networkidle' })
  expect(got).toEqual([])
  await page.route(/assets\/records/, r => r.abort())
  await page.locator('#real').tap()
  await expect(page.locator('#state')).toHaveText('받지 못했어요. 연결을 확인하고 다시 눌러 주세요.')
  await expect(page.locator('#real')).toBeEnabled()
  await expect(page.locator('.games button')).toHaveCount(3)
})
test('오늘의 문제를 끝낸 뒤 처음으로 돌아가서도 하고, 다른 언어판에는 없다', async ({ page }) => {
  for (const u of ['/en/', '/ja/']) {
    await page.goto(u)
    await expect(page.locator('.themes button').first()).toBeVisible()
    await expect(page.locator('#real')).toHaveCount(0)
  }
  await page.goto('/')
  await page.locator('#quiz').tap()
  await page.locator('.themes [data-t=food]').tap()
  const act = page.locator('#act')
  for (let n = 0; n < 3; n++) {
    await page.locator('.cards button:enabled').first().tap()
    await expect(act).toHaveText(/멈추기|다음 판|결과 보기/, { timeout: 15_000 })
    await expect(act).toBeEnabled({ timeout: 15_000 })
    if (/멈추기/.test((await act.textContent())!)) { await act.tap(); await expect(act).toHaveText(/다음 판|결과 보기/, { timeout: 15_000 }) }
    await act.tap()
  }
  await page.locator('#again').tap()
  await page.locator('#real').tap()
  await expect(page.locator('h1')).toHaveText(/^이 여섯 (곳|편) 중 .+\?$/)
})
test('영화와 국립공원 문제도 나오고, 세는 말과 출처가 맞다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const seen = new Set<string>()
  await page.goto('/')
  await page.locator('#real').tap()
  for (let n = 0; n < 60 && seen.size < 3; n++) {
    const { source } = await asked(page)
    await page.locator('.choices button').first().tap()
    await expect(page.locator('.note')).toContainText(source.provider)
    await expect(page.locator('.flipped em').first()).toContainText(source.unit)
    if (source.of === '여섯 편') await expect(page.locator('.story')).not.toContainText('여섯 곳')
    expect(await over(page)).toBeLessThanOrEqual(0)
    seen.add(source.provider)
    await page.locator('#on').tap()
    if (await page.locator('#more').count()) await page.locator('#more').tap()
  }
  expect(seen.size).toBe(3)
})
