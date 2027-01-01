import { expect, test, type Page } from './unfolded.ts'

const problems = (page: Page) => { const all: string[] = []; page.on('pageerror', e => all.push(e.message)); page.on('console', m => { if (m.type() === 'error') all.push(m.text()) }); return all }
/** 첫 화면에서 게임 하나로 들어간다. */
const GAMES: [string, string, string][] = [['손가락 눈치게임', '[data-people="1"]', '.lift'], ['AI와 땅따먹기', '#land', '.land'], ['문방구 미니카', '#race', '.race'], ['AI 예언', '#foresee', '.foresee'], ['진짜 1위 맞히기', '#real', '.choices']]

for (const [name, go, inside] of GAMES) test(`${name}: 뒤로 가면 첫 화면으로 오고, 한 번 더 가면 앞 사이트로 나간다`, async ({ page }) => {
  const errors = problems(page)
  await page.goto('/about-data/')
  await page.goto('/play/')
  await page.locator(go).tap()
  await expect(page.locator(inside)).toBeVisible()
  await page.goBack()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator(inside)).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/about-data/)
  expect(errors).toEqual([])
})
test('오늘의 문제를 고르는 중에 뒤로 가도 첫 화면이 되고 오류가 없다', async ({ page }) => {
  const errors = problems(page)
  await page.goto('/play/')
  await page.locator('#quiz').tap()
  await page.goBack()
  await expect(page.locator('.hero')).toBeVisible()
  await page.locator('#quiz').tap()
  await page.locator('.themes [data-t=drama]').tap()
  await page.locator('.cards button:enabled').first().tap()
  await page.goBack()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('.play')).toHaveCount(0)
  await page.waitForTimeout(1500)
  expect(errors).toEqual([])
})
test('그만하기로 나온 뒤에는 뒤로 가기 한 번으로 앞 사이트에 간다', async ({ page }) => {
  await page.goto('/about-data/')
  await page.goto('/play/')
  await page.locator('#land').tap()
  await page.locator('#quit').tap()
  await expect(page.locator('.hero')).toBeVisible()
  await page.waitForTimeout(300)
  await page.goBack()
  await expect(page).toHaveURL(/about-data/)
})
test('소리는 여섯 게임 어디서나 끄고, 새로 고쳐도 꺼져 있다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/play/')
  await page.locator('[data-people="1"]').tap()
  await page.locator('#mute').tap()
  await expect(page.locator('#mute')).toHaveText('소리 켜기')
  await page.reload()
  for (const go of ['[data-people="1"]', '#race', '#foresee', '#land', '#real', '#quiz']) {
    await page.locator(go).tap()
    if (go === '#quiz') await page.locator('.themes [data-t=drama]').tap()
    const b = page.locator('#mute')
    await expect(b).toHaveText('소리 켜기')
    await expect(b).toHaveAttribute('aria-pressed', 'true')
    if (go !== '#quiz') { await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44) }
    await page.goBack()
    await expect(page.locator('.hero')).toBeVisible()
  }
})
for (const [w, h] of [[320, 568], [390, 844]]) test(`${w}×${h}: 손을 뗀 작품을 로봇과 함께 열고 판정을 보인 뒤 표로 넘어간다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/?together')
  await page.locator('[data-n="4"]').tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=tap]').tap()
  await page.locator('#go').tap()
  // 여섯 작품을 하나라도 말한 로봇만 카드 둘레에 서고, 고양이나 글자와 겹치지 않는다.
  await expect(page.locator('.bots [data-k]').first()).toBeVisible()
  const hit = await page.evaluate(() => { const box = (s: string) => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()); const cross = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1; const film = box('.film .q, .film .title, .film i'); return { bots: box('.bots img').flatMap(b => [...box('.paw'), ...film].filter(o => cross(b, o))).length, small: box('.bots img').filter(b => b.height < 36).length, head: box('header button').flatMap(b => box('.paw').filter(o => cross(b, o))).length, spill: (e => e.scrollHeight - e.clientHeight)(document.querySelector('.film')!) } })
  expect(hit).toEqual({ bots: 0, small: 0, head: 0, spill: 0 })
  await page.locator('#count').tap()
  const title = page.locator('b.title:not(.flip)')
  await expect(title).not.toHaveText('?', { timeout: 6000 })
  const name = (await title.textContent())!
  for (const p of [0, 1, 2, 3]) await page.locator(`[data-p="${p}"]`).tap()
  await expect(page.locator('.open .title')).toHaveText(name, { timeout: 8000 })
  await expect(page.locator('.open .verdict')).toHaveText(/겹쳤다|꽝/)
  await expect(page.locator('.open .came .who')).toHaveCount(4)
  await expect(page.locator('.flipped')).toBeVisible()
  expect(errors).toEqual([])
})
for (const [w, h] of [[320, 568], [360, 640], [390, 844], [844, 390], [1440, 900]]) test(`${w}×${h}: 고양이 넷에 로봇 여섯이 모두 와도 긴 제목이나 판정을 덮지 않는다`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/?together')
  await page.locator('[data-n="4"]').tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=tap]').tap()
  await page.locator('#go').tap()
  await page.locator('#count').tap()
  await expect(page.locator('b.title:not(.flip)')).not.toHaveText('?', { timeout: 6000 })
  for (const p of [0, 1, 2, 3]) await page.locator(`[data-p="${p}"]`).tap()
  await expect(page.locator('.open .verdict b')).toBeVisible({ timeout: 8000 })
  const got = await page.evaluate(async () => {
    // 재는 동안 표로 넘어가지 않게 복사본에서 잰다. 그림이 뜨기 전에는 폭이 0이라 꼭 기다린다.
    const open = document.querySelector('.party.open')!.cloneNode(true) as HTMLElement; document.body.replaceChildren(open)
    const $ = (s: string) => open.querySelector<HTMLElement>(s)!, came = $('.came')
    $('.q').textContent = '어른이 봐도 감동적인 애니메이션 영화 추천해 줘'; $('.title').textContent = '팔도 틈새라면 빨계떡'
    came.querySelectorAll('.bot').forEach(b => b.remove())
    came.insertAdjacentHTML('beforeend', [0, 1, 2, 3, 4, 5].map(k => `<span class="bot"><img src="/art/robot-${k}-up.webp" alt=""></span>`).join(''))
    await Promise.all([...came.querySelectorAll('img')].map(i => i.decode()))
    await Promise.all(open.getAnimations({ subtree: true }).map(a => a.finished.catch(() => 0)))
    const all = [...came.children].map(e => e.getBoundingClientRect()), film = $('.film').getBoundingClientRect()
    const cross = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
    return {
      hit: ['.q', '.title', '.verdict'].filter(s => all.some(a => cross(a, $(s).getBoundingClientRect()))),
      out: all.filter(a => a.left < film.left || a.right > film.right).length,
      rows: new Set([...came.querySelectorAll('.me')].map(e => Math.round(e.getBoundingClientRect().bottom))).size,
      small: [...came.querySelectorAll('img')].filter(i => i.getBoundingClientRect().height < 32).length,
    }
  })
  expect(got).toEqual({ hit: [], out: 0, rows: 1, small: 0 })
})
test('첫 화면은 어느 너비에서도 옆으로 넘치지 않는다. 게임을 받기 전도 같다', async ({ page }) => {
  await page.route(/\/assets\/play-[^/]+\.js$/, r => r.abort())
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/play/')
  await expect(page.locator('#stuck')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
test('판정은 건너뛸 수 있다', async ({ page }) => {
  await page.goto('/play/?together')
  await page.locator('[data-n="4"]').tap()
  await page.locator('.other summary').tap()
  await page.locator('[data-way=secret]').tap()
  await page.locator('#go').tap()
  for (let p = 0; p < 4; p++) { await page.locator('#look').tap(); await page.locator('.choices button').nth(p).tap() }
  await page.locator('#skip').tap()
  await expect(page.locator('.flipped')).toBeVisible({ timeout: 500 })
})
