import { expect, test, type Page } from '@playwright/test'
import data from '../lab/slam.json' with { type: 'json' }

// 시험판. 말은 짧게 끝내고 센서 신호는 window.bump로 흉내 낸다. 실제 휴대폰의 두드림을 확인한 것은 아니다.
const quiet = new Set(data.missing.map(f => f.name)), S = process.env.SHOTS
const fake = (page: Page, moving: boolean) => page.addInitScript(on => {
  Object.assign(window, { SpeechSynthesisUtterance: class { text: string; constructor(t: string) { this.text = t } } })
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel() {}, speak(u: { onend?: () => void }) { setTimeout(() => u.onend?.(), 120) } } })
  let left = 0; Object.assign(window, { bump: () => { left = 4 } })
  if (on) setInterval(() => { const z = -9.81 + (left ? [0, -1, 2, 3][left - 1] * 1.2 : 0) + Math.random() * 0.02; if (left) left--; const e = new Event('devicemotion'); Object.defineProperty(e, 'accelerationIncludingGravity', { value: { x: 0, y: 0, z } }); dispatchEvent(e) }, 16)
}, moving)
/** 답을 모두 아는 사람처럼 한 판을 한다. */
async function win(page: Page, hit: () => Promise<unknown>, shot?: string) {
  let last = ''
  await expect.poll(async () => {
    if (await page.locator('#again').count()) return true
    const now = await page.locator('#film').textContent({ timeout: 500 }).catch(() => '')
    if (now && now !== last) { last = now; if (quiet.has(now)) { await page.waitForTimeout(200); await hit(); if (shot) { await page.waitForTimeout(80); await page.screenshot({ path: shot }); shot = undefined } } }
    return false
  }, { timeout: 50_000, intervals: [40] }).toBe(true)
}
const bump = (page: Page) => () => page.evaluate(() => (window as unknown as { bump(): void }).bump())

test('식탁을 쳐서 보스를 잡으면 기록이 남고 다음 단계가 나온다', async ({ page }) => {
  await fake(page, true); await page.goto('/lab/slam.html?seed=7&sensor'); await page.locator('#table').tap()
  await expect(page.locator('.big')).toContainText('세 번', { timeout: 15_000 }); await page.waitForTimeout(400)
  for (let i = 0; i < 3; i++) { await bump(page)(); await page.waitForTimeout(550) }
  await win(page, bump(page), S && `${S}/solo-hit.png`)
  await expect(page.locator('h1')).toHaveText('1단계 왕로봇을 잡았다!'); await expect(page.locator('.sheet')).toContainText('새 기록!')
  await expect(page.locator('.src a[href*="genrank.com/ko-kr/q/"]')).toHaveCount(data.asked.length)
  if (S) await page.screenshot({ path: `${S}/solo-end.png`, fullPage: true })
  await page.locator('#again').tap(); await expect(page.locator('.bar')).toContainText('왕로봇 2단계', { timeout: 12_000 })
  await page.reload(); await expect(page.locator('.sheet')).toContainText('1단계 왕로봇까지 잡음')
  if (S) await page.screenshot({ path: `${S}/solo-home.png`, fullPage: true })
})
for (const how of ['화면', '스페이스 바']) test(`320×568에서 ${how} 방식으로도 끝까지 한다`, async ({ page }) => {
  await fake(page, false); await page.setViewportSize({ width: 320, height: 568 }); await page.goto('/lab/slam.html?seed=7'); await page.locator('#touch').tap()
  await win(page, () => (how === '화면' ? page.locator('#boss').tap() : page.keyboard.press('Space')))
  await expect(page.locator('h1')).toContainText('잡았다!'); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})
test('가만히 있으면 진다', async ({ page }) => {
  await fake(page, false); await page.goto('/lab/slam.html?seed=7'); await page.locator('#touch').tap()
  await expect(page.locator('h1')).toContainText('남기고 놓쳤다!', { timeout: 55_000 }); await expect(page.locator('#again')).toHaveText('한 번 더')
})
test('움직임을 읽지 못하면 까닭과 다른 방법을 말한다', async ({ page }) => {
  await fake(page, false); await page.goto('/lab/slam.html?sensor'); await page.locator('#table').tap()
  await expect(page.locator('[role=alert]')).toContainText('화면을 쳐서', { timeout: 6000 }); await expect(page.locator('#touch')).toBeVisible()
})
