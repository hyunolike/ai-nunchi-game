import { expect, test, type Page } from '@playwright/test'
import data from '../data/slam.json' with { type: 'json' }

// 첫 화면인 로봇 여섯 잡기. 답을 아는 사람처럼 실제 화면을 눌러 본다.
const quiet = new Set(data.missing.map(f => f.name)), S = process.env.SHOTS
const shot = (page: Page, name: string, fullPage = false) => (S ? page.screenshot({ path: `${S}/${name}.png`, fullPage }) : undefined)
const KEY = 'ai-nunchi.slam.v2'
type Hand = (page: Page, left: boolean) => Promise<unknown>
const press: Hand = (page, left) => page.locator(left ? '#left' : '#right').tap({ timeout: 1500 })
const key: Hand = (page, left) => page.keyboard.press(left ? 'ArrowLeft' : 'ArrowRight')
/** 왼쪽 영화가 AI가 말하지 않은 영화인가 */
const left = async (page: Page) => quiet.has(await page.locator('#left').evaluate(b => b.firstChild!.textContent!))
const ready = (page: Page) => page.waitForFunction(() => document.querySelector('.sheet') || (document.querySelector('#num')?.textContent === '' && document.querySelector('#left')?.textContent), null, { timeout: 8000, polling: 30 })
/** 결과 종이가 나올 때까지 한다. */
async function fight(page: Page, hand: Hand, right = true, each?: (n: number) => unknown) {
  for (let n = 0; n < 60; n++) {
    await ready(page); if (await page.locator('.sheet').count()) return
    await each?.(n); await hand(page, (await left(page)) === right)
    await page.waitForFunction(() => document.querySelector('.sheet') || document.querySelector('#num')?.textContent !== '', null, { timeout: 3000, polling: 20 })
  }
  throw new Error('끝나지 않음')
}
const errors = (page: Page) => { const list: string[] = []; page.on('pageerror', e => list.push(`${e}`)); return list }
const fits = (page: Page) => page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...(document.querySelector('.play') ? [document.querySelector('.two')!.getBoundingClientRect().bottom - innerHeight] : [])].every(v => v <= 0))

test('말하지 않은 영화를 눌러 로봇을 잡으면 능력을 고르고, 모은 영화가 남는다', async ({ page }) => {
  const bad = errors(page); await page.goto('/?seed=7'); await shot(page, 'new-home', true); await page.locator('#go').tap()
  await expect(page.locator('.two .yes')).toContainText('이걸 누르세요!'); await shot(page, 'play')
  if (S) { await ready(page); await press(page, await left(page)); await page.waitForTimeout(750); await shot(page, 'hit'); await ready(page); await press(page, await left(page)); await page.waitForTimeout(600); await ready(page); await shot(page, 'ask'); await press(page, !(await left(page))); await page.waitForTimeout(300); await shot(page, 'wrong') }
  await fight(page, press); await expect(page.locator('h1')).toContainText('잡았다!'); await expect(page.locator('[data-p]')).toHaveCount(3); await shot(page, 'perk', true)
  await page.locator('[data-p]').first().tap(); await expect(page.locator('.top').first()).toContainText('2/6'); expect(await fits(page)).toBe(true)
  await page.reload(); await expect(page.locator('.robots img:not(.no)')).toHaveCount(1); await page.locator('#book').tap(); await expect(page.locator('li:not(.no)')).not.toHaveCount(0); await shot(page, 'book')
  expect(bad).toEqual([])
})
test('로봇 여섯을 모두 잡는다', async ({ page }) => {
  test.setTimeout(170_000); const bad = errors(page); await page.goto('/?seed=7'); await page.locator('#go').tap()
  for (let i = 0; i < 6; i++) { await fight(page, key, true, i === 2 ? async n => { if (n === 6) await shot(page, 'mid') } : undefined); if (i < 5) await page.locator('[data-p]').first().tap() }
  await expect(page.locator('h1')).toHaveText('로봇 여섯을 모두 잡았다!'); await expect(page.locator('#card.g3:not(.open)')).toBeVisible(); await page.locator('#card').tap(); await expect(page.locator('#card')).toHaveClass(/open/); await expect(page.locator('#next')).toContainText('무지개 엠블럼을 얻었어요!'); await page.waitForTimeout(1000); await shot(page, 'clear', true)
  // 이번 판에서 맞힌 영화 가운데 관객이 가장 많은 것을 발견으로 내민다.
  await page.locator('summary').tap(); const got = await page.locator('details li > span:first-child').allTextContents(); expect(got.every(f => quiet.has(f))).toBe(true); await expect(page.locator('.find .big')).toHaveText(`「${got[0]}」`); await expect(page.locator('details a[href*="kinolights.com"]')).toHaveCount(got.length); expect(bad).toEqual([])
})
test('320×568에서 계속 틀리면 지고, 틀린 영화와 출처를 보여 준다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 }); await page.goto('/?seed=7'); await page.locator('#go').tap(); await ready(page); expect(await fits(page)).toBe(true); await shot(page, 'small')
  await fight(page, press, false); await expect(page.locator('#card.g0')).toBeVisible(); await expect(page.locator('li')).not.toHaveCount(0)
  // 놓친 영화마다 보러 가는 길이 있고, 속은 영화에는 그 답이 나온 질문의 원문이 있다.
  const lost = page.locator('ul').first().locator('li'), n = await lost.count()
  await expect(lost.locator('a[href*="kinolights.com"]')).toHaveCount(n); await expect(lost.locator('a[href*="youtube.com"]')).toHaveCount(n); await expect(lost.locator('small a[href*="genrank.com/ko-kr/q/"]')).toHaveCount(n)
  await expect(page.locator('.find')).toContainText('말한 AI 0곳'); expect(await page.locator('.do a, small a').evaluateAll(l => l.every(a => a.getBoundingClientRect().height >= 44))).toBe(true)
  await expect(page.locator('.src a[href*="genrank.com/ko-kr/q/"]')).toHaveCount(data.asked.length); expect(await fits(page)).toBe(true); await shot(page, 'lose', true)
  await page.locator('#go').tap(); await expect(page.locator('#hearts')).toContainText('10/10')
  // 놓친 영화가 빚으로 남아 다음에 알려 준다.
  await page.reload(); expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).owed.length, KEY)).toBeGreaterThan(0)
})
test('가만히 있으면 시간이 지나 진다', async ({ page }) => {
  // 74초쯤 걸리는 판이라 시계를 빨리 돌린다.
  await page.clock.install(); await page.goto('/?seed=7'); await page.locator('#go').tap()
  for (let i = 0; i < 2; i++) { await key(page, await left(page)); await page.clock.runFor(2000) }
  await expect(page.locator('#hearts')).toContainText('10/10'); await page.clock.runFor(8000); await expect(page.locator('#hearts')).toContainText('9/10')
  await page.clock.runFor(75_000); await expect(page.locator('#card')).toBeVisible()
})

test('카드는 누르면 뒤집히고, 끌면 기울기만 하고, 엠블럼으로 남는다', async ({ page }) => {
  const bad = errors(page), card = page.locator('#card')
  const made = (n: number) => ({ beat: [4, 5, 2, 1, 0, 3].slice(0, n), films: 4 + n * 5, sum: 3e7 + n * 3.4e7, best: n ? '님아, 그 강을 건너지 마오' : '', hit: 1e8, week: '2026-12-27' })
  const put = async (v: object) => { await page.goto('/'); await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ caught: ['터널'], beat: [], hit: 0, owed: ['터널'], ...v })] as const); await page.reload() }
  // 전에 남긴 카드 한 장도 제 칸에 들어간다.
  await put({ card: made(3) }); await expect(page.locator('.sheet')).toContainText('내 엠블럼: 영화 탐정'); await expect(page.locator('[data-e]:enabled')).toHaveCount(2); await shot(page, 'pin-home', true)
  await put({ cards: [0, 2, 4, 6].map(made), worn: 3 }); await expect(page.locator('.sheet')).toContainText('놓친 영화 1편'); await shot(page, 'pin-all', true)
  for (const k of [0, 1, 2, 3]) {
    await page.locator(`[data-e="${k}"]`).tap(); const b = (await card.boundingBox())!; await expect(card).toHaveClass(new RegExp(`g${k} open`)); await expect(card.locator('dd').first()).toHaveText(`${k * 2} / 6`)
    expect(await card.locator('dd').evaluateAll(l => l.filter(d => d.scrollWidth > d.clientWidth).map(d => d.textContent))).toEqual([])
    await page.mouse.move(b.x + 40, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x + 200, b.y + 90, { steps: 5 }); await page.waitForTimeout(200)
    expect(Number(await card.evaluate(c => c.style.getPropertyValue('--x')))).toBeGreaterThan(0.6); await page.mouse.up(); await expect(card).toHaveClass(/open/)
    await card.tap(); await expect(card).not.toHaveClass(/open/); if (k === 1) { await page.locator('#wear').tap(); await expect(page.locator('#wear')).toBeDisabled(); await shot(page, 'pin-look', true) }
    await page.locator('#back').tap()
  }
  await page.reload(); await expect(page.locator('.sheet')).toContainText('내 엠블럼: 영화 탐정'); await page.locator('#go').tap(); await expect(page.locator('.me .emblem.g1')).toBeVisible(); expect(await fits(page)).toBe(true); await shot(page, 'pin-play')
  await page.setViewportSize({ width: 320, height: 568 }); expect(await fits(page)).toBe(true); await shot(page, 'pin-small'); expect(bad).toEqual([])
})
test('지난주와 달라진 답을 원문과 함께 알리고, 새 주가 오면 돌아온 사람에게 말한다', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('.news')).toHaveCount(data.moves.length ? 1 : 0)
  if (data.moves.length) { const m = data.moves[0]; await expect(page.locator('.news')).toContainText(`「${m.name}」, 말한 AI ${m.from}곳 → ${m.to}곳`); await expect(page.locator('.news a')).toHaveAttribute('href', `https://www.genrank.com/ko-kr/q/${data.asked[m.asked].slug}`) }
  const put = async (week: string) => { await page.evaluate(([k, week]) => localStorage.setItem(k, JSON.stringify({ caught: ['터널'], beat: [4], week })), [KEY, week] as const); await page.reload() }
  await put('2026-12-20'); await expect(page.locator('.sheet')).toContainText('새 답이 왔어요!'); await shot(page, 'new-week', true); await page.locator('#go').tap(); await page.reload(); await expect(page.locator('.sheet')).not.toContainText('새 답이 왔어요!')
})
test('망가진 기록이 있어도 시작한다', async ({ page }) => {
  const bad = errors(page); await page.goto('/'); await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ caught: ['터널'], owed: 3, cards: [{ beat: [99], week: '<b>' }, 3], worn: 2 })), KEY)
  await page.reload(); await expect(page.locator('#book')).toBeVisible(); await expect(page.locator('.shelf')).toHaveCount(0); expect(bad).toEqual([])
})
test('전에 보낸 링크는 그 놀이가 있는 곳으로 이어진다', async ({ page }) => {
  for (const q of ['?together', '?million', '?q=k-dramas-popular-globally-ko', '?d=2026-12-24&s=12&w=2026-12-20&t=travel']) { await page.goto(`/${q}`); await expect(page).toHaveURL(new RegExp(`/play/${q.replace(/[?]/g, '[?]')}$`)); await expect(page.locator('#app > *').first()).toBeVisible() }
  await page.goto('/lab/slam.html'); await expect(page).toHaveURL(/:\d+\/$/); await expect(page.locator('h1')).toHaveText('로봇 여섯 잡기')
  await page.goto('/?utm_source=dday'); await expect(page.locator('#go')).toBeEnabled()
})
test('첫 화면에서 시작 단추가 스크롤 없이 보이고, 다른 놀이로 갈 수 있다', async ({ page }) => {
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [1280, 900]]) {
    await page.setViewportSize({ width, height }); await page.goto('/')
    await expect(page.locator('#go')).toBeInViewport({ ratio: 1 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0)
    expect(await page.locator('.menu a, #sound, #go').evaluateAll(l => l.filter(a => a.getBoundingClientRect().height < 44 || a.scrollWidth > a.clientWidth + 1).map(a => a.textContent))).toEqual([])
    expect(await page.locator('.menu img').evaluateAll(l => l.every(i => (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
    expect(await page.evaluate(() => document.querySelector('#sound')!.getBoundingClientRect().bottom <= document.querySelector('h1')!.getBoundingClientRect().top)).toBe(true)
    await shot(page, `top-${width}`, true)
  }
  await page.locator('.menu a').first().click(); await expect(page).toHaveURL(/\/play\/$/); await expect(page.locator('#party')).toBeVisible(); await shot(page, 'old-home')
  await page.locator('.back-top').click(); await expect(page.locator('h1')).toHaveText('로봇 여섯 잡기')
})
test('게임을 하지 않아도 오늘의 영화를 보러 가고, 찾은 것을 원문으로 확인한다', async ({ browser, baseURL }) => {
  for (const javaScriptEnabled of [true, false]) {
    const c = await browser.newContext({ baseURL, javaScriptEnabled, viewport: { width: 320, height: 568 }, timezoneId: 'Asia/Seoul' }), page = await c.newPage(); await page.goto('/')
    await expect(page.locator('.home .find a').first()).toHaveAttribute('href', /kinolights\.com\/search/); await expect(page.locator('.home .find a')).toHaveCount(2)
    const all = await page.locator('.dots i').count(), lit = await page.locator('.dots i[class]').count(); await expect(page.locator('.finding .keep')).toHaveText(`${all}번 중 ${lit}번`)
    expect(await page.locator('.tops a').evaluateAll(l => l.every(a => /genrank\.com\/ko-kr\/q\//.test((a as HTMLAnchorElement).href) && a.getBoundingClientRect().height >= 44))).toBe(true); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); await c.close()
  }
  const c = await browser.newContext({ baseURL, timezoneId: 'Asia/Seoul' }), page = await c.newPage(), names: (string | null)[] = []
  for (const t of ['2027-01-02T23:59:00+09:00', '2027-01-03T00:01:00+09:00', '2027-01-03T20:00:00+09:00']) { await page.clock.setFixedTime(new Date(t)); await page.goto('/'); await expect(page.locator('.home .find')).toContainText('오늘의'); names.push(await page.locator('.home .find .big').textContent()) }
  expect(names[0]).not.toBe(names[1]); expect(names[1]).toBe(names[2]); await c.close()
})
test('싸우다가 뒤로 가면 첫 화면이 나오고, 소리를 끈 것을 기억한다', async ({ page }) => {
  await page.goto('/?seed=7'); await page.locator('#sound').tap(); await expect(page.locator('#sound')).toHaveText('소리 꺼짐'); await page.locator('#go').tap(); await expect(page.locator('#left')).toBeVisible()
  await page.goBack(); await expect(page.locator('h1')).toHaveText('로봇 여섯 잡기'); await expect(page.locator('.menu')).toBeVisible()
  await page.reload(); await expect(page.locator('#sound')).toHaveText('소리 꺼짐')
})
