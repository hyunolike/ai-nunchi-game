import { expect, test, type Page } from '@playwright/test'
import data from '../lab/slam.json' with { type: 'json' }

// 시험판. 답을 아는 사람처럼 실제 화면을 끌거나 눌러 본다.
const quiet = new Set(data.missing.map(f => f.name)), S = process.env.SHOTS
const shot = (page: Page, name: string, fullPage = false) => (S ? page.screenshot({ path: `${S}/${name}.png`, fullPage }) : undefined)
type Hand = (page: Page, up: boolean) => Promise<unknown>
const pull: Hand = async (page, up) => { const b = (await page.locator('#card').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + (up ? -50 : 40)); await page.mouse.move(x, y + (up ? -110 : 80)); await page.mouse.up() }
const press: Hand = (page, up) => page.locator(up ? '#throw' : '#guard').tap({ timeout: 1500 })
const key: Hand = (page, up) => page.keyboard.press(up ? 'ArrowUp' : 'ArrowDown')
const ready = (page: Page) => page.waitForFunction(() => document.querySelector('.sheet') || (document.querySelector('#num')?.textContent === '' && document.querySelector('#card b')?.textContent), null, { timeout: 8000, polling: 30 })
/** 결과 종이가 나올 때까지 한다. */
async function fight(page: Page, hand: Hand, right = true, each?: (n: number) => unknown) {
  for (let n = 0; n < 60; n++) {
    await ready(page); if (await page.locator('.sheet').count()) return
    const name = (await page.locator('#card b').textContent())!; await each?.(n); await hand(page, quiet.has(name) === right)
    await page.waitForFunction(() => document.querySelector('.sheet') || document.querySelector('#num')?.textContent !== '', null, { timeout: 3000, polling: 20 })
  }
  throw new Error('끝나지 않음')
}
const errors = (page: Page) => { const list: string[] = []; page.on('pageerror', e => list.push(`${e}`)); return list }
const fits = (page: Page) => page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...(document.querySelector('.play') ? [document.querySelector('.two')!.getBoundingClientRect().bottom - innerHeight] : [])].every(v => v <= 0))

test('카드를 밀고 당겨 로봇을 잡으면 능력을 고르고, 모은 영화가 남는다', async ({ page }) => {
  const bad = errors(page); await page.goto('/lab/slam.html?seed=7'); await shot(page, 'new-home', true); await page.locator('#go').tap()
  await expect(page.locator('#tip')).toContainText(/손/); await shot(page, 'play')
  if (S) { for (let i = 0; i < 2; i++) { await ready(page); const up = quiet.has((await page.locator('#card b').textContent())!); await pull(page, up); await page.waitForTimeout(up ? 560 : 120); await shot(page, up ? 'hit' : 'guard') } }
  await fight(page, pull); await expect(page.locator('h1')).toContainText('잡았다!'); await expect(page.locator('[data-p]')).toHaveCount(3); await shot(page, 'perk', true)
  await page.locator('[data-p]').first().tap(); await expect(page.locator('.top').first()).toContainText('2/6'); expect(await fits(page)).toBe(true)
  await page.reload(); await expect(page.locator('.robots img:not(.no)')).toHaveCount(1); await page.locator('#book').tap(); await expect(page.locator('li:not(.no)')).not.toHaveCount(0); await shot(page, 'book')
  expect(bad).toEqual([])
})
test('로봇 여섯을 모두 잡는다', async ({ page }) => {
  test.setTimeout(170_000); const bad = errors(page); await page.goto('/lab/slam.html?seed=7'); await page.locator('#go').tap()
  for (let i = 0; i < 6; i++) { await fight(page, key, true, i === 2 ? async n => { if (n === 6) await shot(page, 'mid') } : undefined); if (i < 5) await page.locator('[data-p]').first().tap() }
  await expect(page.locator('h1')).toHaveText('로봇 여섯을 모두 잡았다!'); await expect(page.locator('.robots img:not(.no)')).toHaveCount(6); await shot(page, 'clear', true); expect(bad).toEqual([])
})
test('320×568에서 단추로 하고, 계속 틀리면 지고, 틀린 영화와 출처를 보여 준다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 }); await page.goto('/lab/slam.html?seed=7'); await page.locator('#go').tap(); await ready(page); expect(await fits(page)).toBe(true); await shot(page, 'small')
  await fight(page, press, false); await expect(page.locator('.sheet')).toContainText('에게 졌어요'); await expect(page.locator('li')).not.toHaveCount(0)
  await expect(page.locator('.src a[href*="genrank.com/ko-kr/q/"]')).toHaveCount(data.asked.length); expect(await fits(page)).toBe(true); await shot(page, 'lose', true)
  await page.locator('#go').tap(); await expect(page.locator('#hearts')).toContainText('10/10')
})
test('가만히 있으면 시간이 지나 지고, 조금만 끌면 아무 일도 없다', async ({ page }) => {
  test.setTimeout(90_000); await page.goto('/lab/slam.html?seed=7'); await page.locator('#go').tap(); await ready(page)
  const name = await page.locator('#card b').textContent(), b = (await page.locator('#card').boundingBox())!; await page.mouse.move(b.x + 50, b.y + 50); await page.mouse.down(); await page.mouse.move(b.x + 50, b.y + 20); await page.mouse.up()
  await page.waitForTimeout(300); await expect(page.locator('#card b')).toHaveText(name!); await expect(page.locator('#hearts')).toContainText('10/10')
  for (let i = 0; i < 2; i++) { await ready(page); await key(page, quiet.has((await page.locator('#card b').textContent())!)); await page.waitForTimeout(300) }
  await expect(page.locator('.sheet')).toContainText('에게 졌어요', { timeout: 75_000 })
})
