import { expect, test, type Page } from '@playwright/test'
import data from '../src/data.json' with { type: 'json' }
import { forkOf } from '../src/race'

const problems = (page: Page) => { const all: string[] = []; page.on('pageerror', e => all.push(e.message)); page.on('console', m => { if (m.type() === 'error') all.push(m.text()) }); return all }
const over = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const small = (page: Page) => page.evaluate(() => [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => ({ t: e.textContent!.trim().slice(0, 16), h: e.getBoundingClientRect().height })).filter(x => x.h < 44))
/** 화면에 나온 질문과 표지판이 실제 답과 맞는지 본다. */
const signs = (page: Page) => page.evaluate(() => ({ q: document.querySelector('#q')!.textContent!, all: [...document.querySelectorAll('.sign')].map(e => ({ name: e.querySelector('b')!.textContent!, bots: [...e.querySelectorAll('img')].map(i => Number(i.src.match(/robot-(\d)/)![1])), cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 })) }))

for (const [w, h] of [[320, 568], [360, 640], [390, 844], [1280, 800]]) test(`${w}×${h}에서 미니카를 끝까지 달리고 돌아온다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.clock.install()
  await page.goto('/play/')
  await page.locator('#race').tap()
  await expect(page.locator('.race canvas')).toBeInViewport({ ratio: 1 })
  for (const b of ['#mute', '#quit', '#item']) await expect(page.locator(b)).toBeInViewport({ ratio: 1 })
  expect(await small(page)).toEqual([])
  expect(await over(page)).toBeLessThanOrEqual(0)
  // 다른 화면의 모양이 큰 글자에 덧씌워지면 길을 가린다.
  expect(await page.locator('.race #shout').evaluate(e => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderTopWidth, c.borderImageSource, c.boxShadow] })).toEqual(['rgba(0, 0, 0, 0)', '0px', 'none', 'none'])
  const asked = new Set<string>(), opened = new Set<string>()
  for (let i = 0; i < 80 && await page.locator('.race #panel').isHidden(); i++) {
    await page.clock.runFor(800)
    const now = await signs(page), q = data.questions.find(x => x.text === now.q)
    if (!q) continue
    asked.add(now.q); if (now.all.some(s => s.bots.length)) { opened.add(now.q); expect(now.all.flatMap(s => s.bots).sort()).toEqual([0, 1, 2, 3, 4, 5]) }
    // 길이 정해지기 전에는 정답도 로봇도 보이지 않는다.
    else await expect(page.locator('.race .ans, .race .miss')).toHaveCount(0)
    for (const s of now.all) { expect(s.cut, s.name).toBe(false); for (const k of s.bots) expect(q.answers[k].find(n => now.all.some(x => x.name === n)), `${now.q} 로봇 ${k}`).toBe(s.name) }
  }
  expect(asked.size).toBe(6); expect(opened.size).toBeGreaterThan(3)
  await expect(page.locator('.race h1')).toHaveText(/^[1-7]등!$/)
  await expect(page.locator('.race h1')).toBeFocused()
  await expect(page.locator('.race .found')).toContainText(/AI [3-5]곳이/)
  await expect(page.locator('.race .note')).toContainText('출처: GenRank.com')
  await expect(page.locator('.race .note a')).toHaveAttribute('href', /genrank\.com\/ko-kr\/q\//i)
  for (const b of ['#again', '#home']) await expect(page.locator(b)).toBeInViewport({ ratio: 1 })
  expect(await small(page)).toEqual([])
  await page.locator('.race .rest summary').tap()
  await expect(page.locator('.race li')).toHaveCount(6)
  expect(await over(page)).toBeLessThanOrEqual(0)
  await page.locator('#again').tap()
  await expect(page.locator('.race #panel')).toBeHidden()
  await page.locator('#quit').tap()
  await expect(page.locator('.home')).toBeVisible()
  expect(await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true, bubbles: true }); document.body.dispatchEvent(e); return [e.defaultPrevented, getComputedStyle(document.body).overflow !== 'hidden'] })).toEqual([false, true])
  expect(errors).toEqual([])
})
test('가장 긴 질문과 이름도 좁은 화면에서 잘리거나 표지판을 밀어내지 않는다', async ({ page }) => {
  const usable = data.questions.filter(q => q.text.length <= 26).flatMap(q => { const f = forkOf(q as never, () => 0.5); return f ? [{ text: q.text, names: [...new Set(q.answers.flat())].filter(n => n.length <= 8) }] : [] })
  expect(usable.length).toBeGreaterThan(20)
  await page.clock.install()
  for (const w of [320, 360, 390]) {
    await page.setViewportSize({ width: w, height: 640 })
    await page.goto('/play/')
    await page.locator('#race').tap()
    await expect(page.locator('.race #q')).toBeVisible()
    const bad = await page.evaluate(all => {
      const q = document.querySelector<HTMLElement>('#q')!, box = document.querySelector<HTMLElement>('#signs')!, bots = '<img src="/art/robot-0.webp" alt="">'.repeat(5)
      return all.flatMap(f => {
        q.textContent = f.text
        const out = q.getBoundingClientRect().height > 25 ? [f.text] : []
        for (const n of f.names) {
          box.innerHTML = `<div class="sign on"><b></b><span>${bots}</span></div>`
          const sign = box.firstElementChild!, b = sign.querySelector('b')!; b.textContent = n
          const r = document.createRange(); r.selectNodeContents(b)
          const t = r.getBoundingClientRect(), s = sign.getBoundingClientRect()
          if (t.left < s.left + 4 || t.right > s.right - 4 || t.top < s.top + 3 || sign.scrollHeight > sign.clientHeight + 1) out.push(n)
        }
        return out
      })
    }, usable)
    expect(bad, `${w}px`).toEqual([])
  }
})
test('첫 화면에서 접지 않고 보이고, 앞의 단추들을 밀어내지 않는다', async ({ page }) => {
  await page.goto('/play/')
  await expect(page.locator('#race')).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('#race')).toBeInViewport({ ratio: 1 })
})
test('게임을 받지 못하면 그렇게 말하고 다시 누를 수 있다', async ({ page }) => {
  await page.goto('/play/')
  await expect(page.locator('#race')).toBeVisible()
  await page.route(/\/assets\/race-view-[^/]+\.js$/, r => r.abort())
  await page.locator('#race').tap()
  await expect(page.locator('#race small')).toContainText('받지 못했어요')
  await expect(page.locator('#race')).toBeEnabled()
})
test('다른 언어판에는 아직 나오지 않는다', async ({ page }) => {
  for (const p of ['/en/', '/ja/']) { await page.goto(p); await expect(page.locator('.home')).toBeVisible(); await expect(page.locator('#race')).toHaveCount(0) }
})
test('톡 누르기, 스페이스 바, 단추로 아이템을 쓰고, 밀 때는 쓰지 않는다', async ({ page }) => {
  const errors = problems(page)
  await page.clock.install(); await page.goto('/play/'); await page.locator('#race').tap()
  const slot = page.locator('.race #item'), key = (type: string, k: string) => page.evaluate(([t, k]) => { document.body.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true })) }, [type, k])
  const ways = [() => page.touchscreen.tap(120, 500), () => key('keydown', ' '), () => slot.dispatchEvent('pointerdown', { pointerId: 9 })]
  let used = 0
  // 어느 길이 정답인지 모르므로 판을 바꿔 가며 받은 아이템을 차례로 쓴다.
  for (let i = 0; i < 400 && used < 3; i++) {
    await page.clock.runFor(200)
    if (await page.locator('.race #again').isVisible()) { await page.locator('#again').tap(); continue }
    if (!(await slot.isEnabled())) continue
    const before = await slot.getAttribute('aria-label')
    await page.evaluate(() => { const b = document.body, p = (t: string, x: number) => b.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'touch', clientX: x, clientY: 500, bubbles: true })); p('pointerdown', 150); p('pointermove', 190); p('pointerup', 190) })
    await page.clock.runFor(34)
    if (await slot.getAttribute('aria-label') !== before) continue
    await ways[used](); await page.clock.runFor(50)
    // 맞아서 도는 동안에는 쓸 수 없다.
    if (await slot.getAttribute('aria-label') !== before) used++
  }
  expect(used).toBe(3); expect(errors).toEqual([])
})
