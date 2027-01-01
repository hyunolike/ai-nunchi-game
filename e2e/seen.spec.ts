import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const S = process.env.SHOTS
const title = (page: Page) => page.locator('b.title:not(.flip)')
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
/** 세 판을 빠르게 끝내고 마지막 확인까지 간다. */
const play = async (page: Page, people: number) => {
  await page.goto('/play/?together')
  await page.locator(`[data-n="${people}"]`).tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=secret]').tap()
  await page.locator('#go').tap()
  for (let n = 0; n < 3; n++) {
    for (let p = 0; p < people; p++) { await page.locator('#look').tap(); await page.locator('.choices button').nth(p).tap() }
    await page.locator('#on').tap()
  }
  await expect(page.locator('.seen')).toBeVisible()
}

for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) test(`${w}×${h}에서 본 사람이 누르면 다음 후보로 넘어가고, 아무도 안 본 작품으로 정한다`, async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({ width: w, height: h })
  await play(page, 4)
  await expect(title(page)).toHaveText('?')
  await page.locator('#count').tap()
  await expect(title(page)).not.toHaveText('?')
  const first = (await title(page).textContent())!
  await page.locator('[data-p="1"]').tap(); await page.locator('[data-p="2"]').tap()
  await expect(page.locator('#call')).toContainText('노랑, 분홍이 봤어요!')
  if (S) await page.screenshot({ path: `${S}/seen-${w}.png` })
  // 글과 버튼이 고양이나 화면 밖과 겹치지 않는다.
  const film = (await page.locator('.film').boundingBox())!, skip = (await page.locator('#skip').boundingBox())!, call = (await page.locator('.call').boundingBox())!
  for (const p of [0, 1, 2, 3]) { const b = (await page.locator(`[data-p="${p}"]`).boundingBox())!; for (const x of [film, skip]) expect(b.y + b.height <= x.y + 1 || x.y + x.height <= b.y + 1, `고양이 ${p}`).toBe(true) }
  expect(skip.y + skip.height).toBeLessThanOrEqual(call.y + 1)
  expect(await page.locator('.seen .film').evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  expect(await over(page)).toBeLessThanOrEqual(0)
  await expect(title(page)).not.toHaveText(first, { timeout: 4000 })
  const second = (await title(page).textContent())!
  // 잘못 눌렀으면 한 번 더 눌러 없던 일로 한다.
  await page.locator('[data-p="0"]').tap(); await page.locator('[data-p="0"]').tap()
  await expect(page.locator('.gift .none')).toHaveText('우리 중 아무도 안 봤어요', { timeout: 8000 })
  await expect(page.locator('.gift>b')).toHaveText(second)
  for (const s of ['.gift', '#ask']) await expect(page.locator(s)).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.room li')).toHaveCount(1)
  await expect(page.locator('.room li')).toContainText(first)
  await expect(page.locator('.room .who')).toHaveText(['▲ 노랑', '♥ 분홍'])
  await expect(page.locator('.room h2')).toHaveText('AI가 말한 작품 1편은 벌써 봤고, 2편째에 찾았어요')
  if (S) await page.screenshot({ path: `${S}/room-${w}.png`, fullPage: true })
  expect(await over(page)).toBeLessThanOrEqual(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ai-nunchi.seen.v1')!))).toEqual([first])
  expect(errors).toEqual([])
})
test('본 결과를 그림으로 저장하고, 기억을 지운다', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
  await play(page, 2)
  await page.locator('#count').tap()
  const first = (await title(page).textContent())!
  await page.locator('[data-p="0"]').tap()
  await expect(title(page)).not.toHaveText(first, { timeout: 4000 })
  await expect(page.locator('.gift .none')).toBeVisible({ timeout: 8000 })
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#room').tap()])
  const png = readFileSync(await file.path())
  if (S) await file.saveAs(`${S}/card.png`)
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])
  await page.locator('#forget').tap()
  await expect(page.locator('.kept')).toHaveText('기억을 지웠어요.')
  expect(await page.evaluate(() => localStorage.getItem('ai-nunchi.seen.v1'))).toBeNull()
})
test('물어본 것을 모두 봤으면 그렇다고 말한다', async ({ page }) => {
  await play(page, 1)
  await page.locator('#count').tap()
  const names: string[] = []
  for (let n = 0; n < 6; n++) {
    if (names.length) await expect(title(page)).not.toHaveText(names.at(-1)!, { timeout: 4000 })
    names.push((await title(page).textContent())!)
    await page.locator('[data-p="0"]').tap()
  }
  await expect(page.locator('.gift .none')).toHaveText('모두 누가 본 작품이라 가장 적게 본 것이에요', { timeout: 5000 })
  await expect(page.locator('.room li')).toHaveCount(6)
  expect(new Set(names).size).toBe(6)
})
test('손가락을 떼면 본 것이고, 다시 모두 올려야 다음 후보가 나오며, 전화가 끊은 것은 세지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/?together')
  await page.locator('[data-n="2"]').tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=lift]').tap()
  await page.locator('#go').tap()
  const cdp = await page.context().newCDPSession(page)
  const spots = async () => Promise.all([0, 1].map(async id => { const b = (await page.locator(`[data-p="${id}"]`).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, id } }))
  const send = (type: string, touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints })
  for (let n = 0; n < 3; n++) {
    const at = await spots()
    await send('touchStart', at)
    await expect(title(page)).not.toHaveText('?', { timeout: 6000 })
    await send('touchEnd', [])
    await page.locator('#skip').tap()
    await page.locator('#on').tap()
  }
  const at = await spots()
  await send('touchStart', at)
  await expect(title(page)).not.toHaveText('?')
  const first = (await title(page).textContent())!
  await send('touchCancel', [])
  await expect(page.locator('#call')).toContainText('끊겼어요')
  await page.waitForTimeout(3500)
  await expect(title(page)).toHaveText(first)
  await send('touchStart', at)
  await send('touchEnd', [at[0]])
  await expect(page.locator('#call')).toContainText('봤어요')
  await expect(title(page)).toHaveText('?', { timeout: 4000 })
  await page.waitForTimeout(3500)
  await expect(title(page)).toHaveText('?')
  await send('touchEnd', [])
  await send('touchStart', at)
  await expect(title(page)).not.toHaveText('?')
  await expect(page.locator('.gift .none')).toHaveText('우리 중 아무도 안 봤어요', { timeout: 8000 })
  await expect(page.locator('.room li')).toHaveCount(1)
})
