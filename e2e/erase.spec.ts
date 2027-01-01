import { expect, test, type Page } from '@playwright/test'
import data from '../data/firsts.json' with { type: 'json' }

const KEY = 'ai-nunchi.seen.v1', film = (page: Page, name: string) => page.locator(`.erase [data-film="${name}"]`)
const three = data.films.slice(0, 3), sum = three.reduce((n, f) => n + f.n, 0)
const gone = data.missing.films
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932], [768, 1024], [1440, 900]]) test(`${w}×${h}에서 영화와 인원 단추가 스크롤 없이 보이고 지워도 단추가 움직이지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/')
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/home-${w}.png` })
  const chips = page.locator('.erase [data-film]'), people = page.locator('.hero [data-people]')
  await expect(chips).toHaveCount(8)
  for (const b of [...await chips.all(), ...await people.all()]) { await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44) }
  // 이름이 단추 밖으로 나가지 않는다.
  expect(await chips.evaluateAll(all => all.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map(b => b.textContent))).toEqual([])
  const top = (await people.first().boundingBox())!.y
  for (const f of three) await film(page, f.name).tap()
  await expect(page.locator('.mine')).toContainText(`첫 추천 ${data.of}번 중 ${sum}번은 본 영화예요`)
  await expect(page.locator('.mine')).toContainText(`「${gone[0].name}」`)
  for (const b of await page.locator('.mine :is(a, button)').all()) { await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44) }
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/erased-${w}.png` })
  // 이름이 가장 긴 영화도 자리를 넘지 않는다.
  for (let i = 0; i < 12; i++) { expect(Math.abs((await people.first().boundingBox())!.y - top), gone[i].name).toBeLessThanOrEqual(1); await page.locator('#saw').tap(); await expect(page.locator('.mine')).toContainText(`「${gone[i + 1].name}」`) }
  expect(Math.abs((await people.first().boundingBox())!.y - top)).toBeLessThanOrEqual(1)
  for (const b of await people.all()) await expect(b).toBeInViewport({ ratio: 1 })
  expect(await chips.evaluateAll(all => all.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map(b => b.textContent))).toEqual([])
  expect(await over(page)).toBeLessThanOrEqual(0)
})
test('지운 영화는 다시 와도 남고, 다시 누르면 되돌아온다', async ({ page }) => {
  await page.goto('/play/')
  await film(page, three[0].name).tap()
  await page.reload()
  await expect(film(page, three[0].name)).toHaveAttribute('aria-pressed', 'true')
  await film(page, three[0].name).tap()
  await expect(page.locator('.mine')).toContainText('본 영화를 눌러')
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), KEY)).toEqual([])
})
test('AI가 말하지 않은 영화를 봤다고 하면 다음 영화를 내밀고, 지도에도 남는다', async ({ page }) => {
  await page.goto('/play/')
  await expect(page.locator('#saw')).toHaveCount(0)
  await film(page, three[0].name).tap()
  await expect(page.locator('.erase .src')).toHaveAttribute('href', 'https://www.genrank.com/ko-kr/c/content-film-korean')
  // 「볼래요」에서 볼 곳, 예고편, 보내기와 근거로 바로 이어진다.
  await page.locator('#want').tap()
  const sheet = page.locator('#tonight')
  await expect(sheet.locator('.gift>b')).toHaveText(gone[0].name)
  await expect(sheet.locator('.gift div a').first()).toHaveAttribute('href', `https://kinolights.com/search?keyword=${encodeURIComponent(gone[0].name)}`)
  await expect(sheet.locator('.src a[href*="kobis.or.kr"], .src a[href*="genrank.com"]')).toHaveCount(2)
  for (const b of await sheet.locator('.gift div>*, #shut').all()) { await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44) }
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/want.png` })
  await page.locator('#shut').tap()
  await expect(sheet).toBeHidden()
  await page.locator('#saw').press('Enter')
  await expect(page.locator('.mine')).toContainText(`「${gone[1].name}」`)
  await expect(page.locator('#saw')).toBeFocused()
  await expect(page.locator('.more-films')).toContainText(`${data.missing.of}편 중 ${gone.length}편`)
  await page.locator('.to-map').tap()
  await expect(page.locator('#missed')).toContainText('1편을 봤어요')
})
test('모두 봤으면 그렇다고 말하고, 새로 나온 영화는 안 본 편수를 센다', async ({ page }) => {
  await page.addInitScript(([k, all]) => localStorage.setItem(k as string, JSON.stringify(all)), [KEY, [...data.films, ...gone].map(f => f.name)] as const)
  await page.goto('/play/')
  await expect(page.locator('.mine')).toContainText('모두 봤어요')
  const left = data.fresh.filter(f => !data.films.some(x => x.name === f.name)).length
  await expect(page.locator('#fresh-left')).toContainText(`${left}편`)
  await page.locator('[data-more=fresh] summary').tap()
  await page.locator('[data-more=fresh] [aria-pressed=false]').first().tap()
  await expect(page.locator('#fresh-left')).toContainText(`${left - 1}편`)
  await expect(page.locator('[data-more=fresh]')).toHaveAttribute('open', '')
})
test('저장 공간이 막혀도 이 화면에서는 지워진다', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('막힘') } })
  await page.goto('/play/')
  await film(page, three[0].name).tap(); await film(page, three[1].name).tap()
  await expect(page.locator('.mine')).toContainText(`${three[0].n + three[1].n}번은 본 영화예요`)
})
test('작품 페이지에서 봤다고 하면 첫 화면에서도 지워져 있다', async ({ page }) => {
  await page.goto(`/t/${encodeURIComponent(three[0].s)}/`)
  await expect(page.locator('h1')).toContainText(three[0].name)
  await page.locator('#seen').tap()
  await page.goto('/play/')
  await expect(film(page, three[0].name)).toHaveAttribute('aria-pressed', 'true')
})
test('스크립트가 없어도 영화, 센 횟수, 측정 주와 원문을 읽는다', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL: process.env.E2E_BASE })).newPage()
  await page.goto('/play/')
  await expect(page.locator('.erase')).toContainText(`${data.missing.of}편 중 ${gone.length}편`)
  await expect(page.locator('.erase')).toContainText(`${data.of}번 가운데 ${sum}번`)
  await expect(page.locator('.erase a[href^="/t/"]').first()).toHaveText(three[0].name)
  await expect(page.locator('.erase a[href*="genrank.com/ko-kr/q/"]')).toHaveCount(data.asked.length)
})
for (const [why, words, answer] of [['오류', '문제를 받지 못했어요', { status: 503, body: '' }], ['빈 답', '문제가 비어 있어요', { status: 200, body: '{}' }], ['느림', '아직 오지 않았어요', null]] as const) test(`이번 주 문제가 ${why}이면 첫 화면이 그렇게 말하고 다시 받을 수 있다`, async ({ page }) => {
  // 새 주가 열리기 전날에는 지난주 문제를 받아서 논다.
  await page.clock.setFixedTime(new Date('2026-12-28T20:00:00+09:00'))
  let asked = 0
  await page.route(/\/data\/t-[\d-]+\.json$/, r => { asked++; return answer ? r.fulfill({ ...answer, contentType: 'application/json' }) : undefined })
  await page.goto('/play/')
  if (!answer) await expect(page.locator('.wait')).toContainText('연결이 느려요', { timeout: 4500 })
  await expect(page.locator('.trouble')).toContainText(words, { timeout: 8000 })
  await expect(page.locator('.erase')).toBeVisible()
  await page.unroute(/\/data\/t-[\d-]+\.json$/)
  await page.locator('#retry').tap()
  await expect(page.locator('.erase')).toBeVisible()
  await expect(page.locator('.trouble')).toHaveCount(0)
  expect(asked).toBe(1)
})
