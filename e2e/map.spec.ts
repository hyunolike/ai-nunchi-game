import { expect, test, type Page } from '@playwright/test'
import data from '../data/map.json' with { type: 'json' }

const KEY = 'ai-nunchi.seen.v1', o = data.outside
const film = (page: Page, name: string) => page.locator(`section:not([hidden]) [data-film="${name}"]`).first()
const keep = (page: Page, names: string[]) => page.addInitScript(([k, v]) => localStorage.setItem(k as string, JSON.stringify(v)), [KEY, names] as const)

for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932], [768, 1024], [1440, 900]]) test(`지도가 ${w}×${h}에서 넘치지 않고 단추가 누를 만하다`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/map/')
  await expect(page.locator('[data-tab]')).toHaveCount(data.asked.length)
  for (let i = 0; i < data.asked.length; i++) {
    await page.locator(`[data-tab="${i}"]`).tap()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(await page.locator('#map button:visible').evaluateAll(all => all.filter(b => b.getBoundingClientRect().height < 44 || b.scrollWidth > b.clientWidth + 1).map(b => b.textContent))).toEqual([])
  }
})
test('본 영화를 지우면 AI마다 읽기 시작할 자리가 바뀌고, 다시 와도 남는다', async ({ page }) => {
  await page.goto('/map/')
  const said = data.asked[0].said as string[][], first = said[0][0]
  // 지우기 전에는 보기를 하나 보여 주고, 보기라고 밝힌다.
  await expect(page.locator('.route')).toContainText('보기')
  await expect(page.locator('.route')).toContainText('부터 보세요')
  await expect(page.locator('.route')).toContainText('본 영화를 눌러')
  await film(page, first).tap()
  await expect(page.locator('section:not([hidden]) .at').first()).toHaveText('2번째부터')
  await expect(page.locator('.route')).toContainText(`${said.flat().filter(n => n === first).length}번 건너뛰었어요`)
  await expect(page.locator('#ask')).toContainText(`이미 본 영화는 빼고 알려 줘: 「${first}」`)
  await page.reload()
  await expect(film(page, first)).toHaveAttribute('aria-pressed', 'true')
  await film(page, first).tap()
  await expect(page.locator('.again')).toBeHidden()
})
test('첫 화면에서 지운 영화가 지도에서도 지워져 있다', async ({ page }) => {
  await page.goto('/play/')
  await page.locator('.erase [data-film="기생충"]').tap()
  await page.locator('.to-map').tap()
  await expect(page.locator('h1')).toHaveText('안 본 영화 지도')
  await expect(film(page, '기생충')).toHaveAttribute('aria-pressed', 'true')
})
test('권하는 영화는 안 본 영화 가운데 가장 앞에 나온 이름이다', async ({ page }) => {
  await keep(page, ['기생충', '올드보이'])
  await page.goto('/map/')
  await page.locator('[data-tab="1"]').tap()
  const said = data.asked[1].said as string[][], at = said.map(l => l.findIndex(n => !['기생충', '올드보이'].includes(n))), best = Math.min(...at)
  const name = (await page.locator('.route b').textContent())!.match(/「(.+)」/)![1]
  expect(said.some((l, k) => at[k] === best && l[best] === name)).toBe(true)
  await expect(page.locator('.route')).toContainText(`모두 ${said.filter(l => l.includes(name)).length}곳이 말했어요`)
})
test('모두 본 질문과 모두 본 지도 밖의 영화를 알려 준다', async ({ page }) => {
  await keep(page, [...(data.asked[0].said as string[][]).flat(), ...o.films.map(f => f.name)])
  await page.goto('/map/')
  await expect(page.locator('.route')).toContainText('모두 봤어요')
  await expect(page.locator('#missed')).toContainText(`${o.films.length}편을 봤어요. 모두 봤어요!`)
  await page.locator('[data-tab="3"]').tap()
  await expect(page.locator('.route')).toContainText('부터 보세요')
})
test('지도 밖의 영화를 지우면 다음으로 많이 본 영화를 권한다', async ({ page }) => {
  await page.goto('/map/')
  await expect(page.locator('#missed')).toContainText(`「${o.films[0].name}」`)
  await page.locator(`#outside [data-film="${o.films[0].name}"]`).tap()
  await expect(page.locator('#missed')).toContainText('1편을 봤어요')
  await expect(page.locator('#missed')).toContainText(`「${o.films[1].name}」`)
})
test('다시 물을 말을 복사하고, 내 지도를 그림으로 받는다', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await keep(page, ['기생충', '드라마 이름'])
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  await page.goto('/map/')
  await page.locator('#copy').tap()
  await expect(page.locator('#told')).toHaveText('복사했어요.')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${data.asked[0].text} 이미 본 영화는 빼고 알려 줘: 「기생충」`)
  const [got] = await Promise.all([page.waitForEvent('download'), page.locator('#card').tap()])
  expect(got.suggestedFilename()).toBe('ai-nunchi-map.png')
  if (process.env.SHOT) await got.saveAs(`${process.env.SHOT}/card.png`)
})
test('저장 공간이 막혀도 이 화면에서는 지워진다', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('막힘') } })
  await page.goto('/map/')
  await film(page, '기생충').tap(); await film(page, '살인의 추억').tap()
  await expect(film(page, '기생충')).toHaveAttribute('aria-pressed', 'true')
  await expect(film(page, '살인의 추억')).toHaveAttribute('aria-pressed', 'true')
})
test('스크립트가 없어도 다섯 질문의 답과 지도 밖의 영화, 출처를 읽는다', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL: process.env.E2E_BASE })).newPage()
  await page.goto('/map/')
  await expect(page.locator('[data-asked]:visible')).toHaveCount(data.asked.length)
  await expect(page.locator('.lead')).toContainText(`${o.of}편 가운데 ${o.films.length}편`)
  await expect(page.locator('#outside')).toContainText('엑시트')
  await expect(page.locator('.source a[href*="kobis.or.kr"]')).toHaveCount(1)
  await expect(page.locator('.tabs')).toBeHidden()
})
