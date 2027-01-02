import { expect, test as base, type BrowserContext, type Page } from '@playwright/test'
// @ts-expect-error 타입이 없는 시험용 모듈
import { memory } from '../server/memory.mjs'
import server from '../server/vote.ts'

/** 진짜 서버에는 묻지 않는다. net이 없으면 서버가 멈춘 것이고, 있으면 server/vote.ts를 그대로 돌린다. */
type Net = { env: never; down: boolean }
const wire = (c: BrowserContext, net?: Net) => c.route('**/*.workers.dev/**', async r => {
  if (!net || net.down) return r.abort()
  const a = await server.fetch(new Request(r.request().url(), { method: 'POST', body: r.request().postData(), headers: { origin: 'http://localhost:1' } }), net.env)
  return r.fulfill({ status: a.status, body: await a.text(), headers: { 'access-control-allow-origin': '*' } })
})
const test = base.extend({ context: async ({ context }, use) => { await wire(context); await use(context) } })

// 탕비실 채우기. 신입과 동료 셋이 서로 다른 기기에서 쓰는 것처럼 눌러 본다.
const S = process.env.SHOTS, shot = (page: Page, name: string, fullPage = true) => (S ? page.screenshot({ path: `${S}/${name}.png`, fullPage }) : undefined)
const errors = (page: Page) => { const list: string[] = []; page.on('pageerror', e => list.push(`${e}`)); return list }
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const names = (page: Page) => page.locator('.slot b').allTextContents()
/** 선반에서 앞의 넷과 뒤의 둘(AI 한 곳만 말한 것)을 고른다. */
const begin = async (page: Page) => { await page.goto('/office/'); await page.locator('#start').tap(); await expect(page.locator('.pick')).toHaveCount(12) }
const order = async (page: Page) => { await page.locator('#pass').tap(); await page.locator('[data-goal="3"]').tap() }
async function pick(page: Page) { await expect(page.locator('.pick').first()).toBeEnabled(); for (const k of [0, 1, 2, 3, 10, 11]) await page.locator('.pick').nth(k).tap() }
const open = async (page: Page, url: string) => { await page.goto('about:blank'); await page.goto(url) }

test('신입이 여섯을 고르고, 동료 셋의 표로 개표해 승진한다', async ({ page, browser, baseURL }) => {
  const bad = errors(page); await page.goto('/office/'); await expect(page.locator('#start')).toBeInViewport({ ratio: 1 }); await expect(page.locator('.pick:visible')).toHaveCount(0); await shot(page, 'o1-start', false); await begin(page); await expect(page.locator('[aria-current=step]')).toHaveText('1 고르기'); await expect(page.locator('#pass')).toBeDisabled()
  await pick(page); await page.locator('.pick').nth(5).tap(); await expect(page.locator('.toast')).toContainText('다 골랐어요'); await expect(page.locator('.pick[aria-pressed=true]')).toHaveCount(6); await shot(page, 'o2-picked', false)
  await page.locator('#pass').tap(); await shot(page, 'o2b-team', false); await page.locator('#undo').tap(); await expect(page.locator('.tray img')).toHaveCount(6); await order(page); await expect(page.locator('h1')).toHaveText('동료의 표를 기다려요'); await expect(page.locator('.count')).toHaveText('0 / 3명 투표'); const link = page.url(), six = await names(page); expect(six).toHaveLength(6); await shot(page, 'o3-wait')
  const back: string[] = []
  // 첫 간식은 둘이, 둘째는 하나가 뺀다.
  for (const [n, no] of [[0, 1], [0], []].entries()) {
    const c = await browser.newContext({ baseURL, hasTouch: true, reducedMotion: 'reduce', viewport: { width: 320, height: 568 } }); await wire(c); const p = await c.newPage(); await p.goto(link)
    await expect(p.locator('h1')).toHaveText('신입의 첫 간식 주문'); expect(await names(p)).toEqual(six); for (const k of no) await p.locator(`[data-k="${k}"]`).tap()
    expect(p.url()).toBe(link); expect(await wide(p)).toBe(0); if (!n) await shot(p, 'o4-vote')
    await p.locator('#send').tap(); await expect(p.locator('h1')).toHaveText('투표했어요!'); await expect(p.locator('.count')).toHaveText('1 / 3명 투표'); expect(await p.locator('main').textContent()).not.toMatch(/탈락|생존/); if (!n) await shot(p, 'o5-voted'); back.push(p.url())
    // 고쳐도 한 표다.
    if (n === 2) { await p.locator('#edit').tap(); await p.locator('[data-k="5"]').tap(); await p.locator('#send').tap(); await expect(p.locator('.count')).toHaveText('1 / 3명 투표'); back.push(p.url()) }
    await c.close()
  }
  await open(page, back[0]); await open(page, back[1]); await expect(page.locator('.count')).toHaveText('2 / 3명 투표'); await expect(page.locator('#open')).toContainText('2표로'); for (const u of back.slice(2)) await open(page, u)
  await expect(page.locator('h1')).toHaveText('표가 다 모였어요!'); await shot(page, 'o6-ready'); await page.locator('#open').tap()
  await expect(page.locator('h1')).toHaveText('간식 5개 생존!'); await expect(page.locator('.lost b')).toHaveText(six[0]); await expect(page.locator('.safe', { hasText: '발굴!' })).toHaveCount(2); await expect(page.locator('.up')).toHaveText('승진! 인턴 → 사원'); await expect(page.locator('.card')).toContainText('이번 +7'); await shot(page, 'o7-result')
  // 다시 열어도 점수를 또 받지 않고, 늦은 표로 결과가 바뀌지 않는다.
  await page.reload(); await expect(page.locator('.card')).toContainText('모은 점수 7점'); await expect(page.locator('.up')).toHaveCount(0); await open(page, back[0]); await expect(page.locator('h1')).toHaveText('간식 5개 생존!')
  await page.locator('#list').tap(); await expect(page.locator('h1')).toHaveText('살 것 5가지'); await expect(page.locator('.buy')).not.toContainText(six[0]); await shot(page, 'o8-list')
  await page.locator('#done').tap(); const next = await names(page); expect(next).toHaveLength(12); expect(next).not.toContain(six[0]); await open(page, '/office/'); await expect(page.locator('.rank')).toContainText('사원'); expect(bad).toEqual([])
})
test('움직이는 개표가 하나씩 밝혀지고, 목록을 복사한다', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ baseURL, hasTouch: true, reducedMotion: 'no-preference', viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] }); await wire(c); const page = await c.newPage(), bad = errors(page)
  await begin(page); await expect(page.locator('.go')).toContainText('골라라'); await page.waitForTimeout(500); await shot(page, 'o1b-go', false); await pick(page); await order(page); const url = page.url()
  await open(page, url.replace('~', '-aaaa0003bbbb0001cccc0000~')); await page.locator('#open').tap(); await expect(page.locator('.now')).toHaveCount(1); await expect(page.locator('.out')).toHaveCount(1, { timeout: 15_000 }); await page.waitForTimeout(350); await shot(page, 'o9-reveal', false)
  await expect(page.locator('h1')).toHaveText('간식 5개 생존!', { timeout: 15_000 }); await page.locator('#list').tap(); await page.locator('#copy').tap(); await expect(page.locator('.toast')).toContainText('복사했어요')
  const text = await page.evaluate(() => navigator.clipboard.readText()); expect(text.match(/^- /gm)).toHaveLength(5); expect(text).toContain('출처: GenRank.com'); expect(text).toContain('포장지'); expect(bad).toEqual([]); await c.close()
})
test('종류를 더하고, 사진을 보고 바꾸고, 망가진 링크도 열린다', async ({ page }) => {
  const bad = errors(page); await page.setViewportSize({ width: 320, height: 568 }); await page.goto('/office/'); await expect(page.locator('#start')).toBeInViewport({ ratio: 1 }); await begin(page)
  await page.locator('.tag').first().tap(); await expect(page.locator('dialog')).toContainText('곳이 말했어요'); await expect(page.locator('dialog a').first()).toHaveAttribute('href', /genrank\.com\/ko-kr\/q\//); if (await page.locator('figure img').count()) await expect.poll(() => page.locator('figure img').evaluate(i => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(50); await shot(page, 'o10-look', false)
  const was = await names(page); await page.locator('#swap').tap(); await expect(page.locator('dialog')).toHaveCount(0); expect(await names(page)).not.toContain(was[0])
  await page.locator('.pick').first().tap(); const kept = (await names(page))[0]
  for (const k of ['sweet', 'drink', 'coffee', 'meal', 'ice']) await page.locator(`[data-kind="${k}"]`).tap()
  await expect(page.locator('.pick')).toHaveCount(12); expect(await names(page)).toContain(kept); await expect(page.locator('.pick[aria-pressed=true]')).toHaveCount(1); expect(await wide(page)).toBe(0); await shot(page, 'o11-mix')
  expect(await page.locator('main button, main a').evaluateAll(l => l.filter(b => b.checkVisibility() && (b.getBoundingClientRect().height < 44 || b.scrollWidth > b.clientWidth + 1)).map(b => b.textContent))).toEqual([])
  expect(await page.locator('.slot img').evaluateAll(l => l.every(i => (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
  const shelf = await names(page); await page.reload(); expect(await names(page)).toEqual(shelf)
  await open(page, '/office/#v2-abc'); await expect(page.locator('#start')).toBeVisible(); await expect(page.locator('.toast')).toContainText('링크가 잘려서')
  await open(page, `/office/#v2-3${[0, 1, 2, 3, 4, 5].map(k => `zzzzzz${k}`).join('')}`); await expect(page.locator('.slot')).toHaveCount(6); await expect(page.locator('.slot').first()).toContainText('지난 답'); expect(bad).toEqual([])
})
test('키보드로 고르고 본다', async ({ page }) => {
  await page.goto('/office/'); await page.locator('#start').focus(); await page.keyboard.press('Enter'); await page.locator('.pick').nth(2).focus(); await page.keyboard.press('Enter'); await expect(page.locator('.pick:focus')).toHaveAttribute('aria-pressed', 'true'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await expect(page.locator('dialog')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.locator('.tag').nth(2)).toBeFocused()
  await page.keyboard.press('Enter'); await page.locator('#swap').focus(); await page.keyboard.press('Enter'); await expect(page.locator('.tag:focus')).toHaveCount(1); await expect(page.locator('#live')).toContainText('대신')
})

const guest = async (browser: import('@playwright/test').Browser, baseURL: string | undefined, net: Net, width = 320) => { const c = await browser.newContext({ baseURL, hasTouch: true, reducedMotion: 'reduce', viewport: { width, height: 640 } }); await wire(c, net); return c.newPage() }
test('링크로 투표하면 표가 저절로 모이고, 개표하면 모두의 화면에 결과가 나온다', async ({ browser, baseURL }) => {
  const net = { env: memory() as never, down: false }, host = await guest(browser, baseURL, net, 390), bad = errors(host)
  await begin(host); await pick(host); await order(host); await expect(host.locator('h1')).toHaveText('동료의 표를 기다려요'); await shot(host, 'v1-wait', false); const link = host.url(), six = await names(host), mates: Page[] = []
  for (const k of [0, 1, 2]) {
    const p = await guest(browser, baseURL, net); mates.push(p); await p.goto(link); if (k < 2) await p.locator('[data-k="0"]').tap(); await p.locator('#send').tap()
    await expect(p.locator('h1')).toHaveText('투표했어요!'); expect(p.url()).toBe(link); await expect(host.locator('.count')).toHaveText(`${k + 1} / 3명 투표`, { timeout: 8000 }); expect(await wide(p)).toBe(0)
    if (!k) { await shot(p, 'v2-voted'); expect(await p.locator('main').textContent()).not.toMatch(/탈락|생존/) }
  }
  await expect(host.locator('h1')).toHaveText('표가 다 모였어요!'); await host.locator('#open').tap(); await expect(host.locator('h1')).toHaveText('간식 5개 생존!'); await expect(host.locator('.lost b')).toHaveText(six[0]); await expect(host.locator('.up')).toBeVisible()
  for (const p of mates) { await expect(p.locator('h1')).toHaveText('간식 5개 생존!', { timeout: 8000 }); await expect(p.locator('.lost b')).toHaveText(six[0]) }
  // 늦게 연 사람은 투표 대신 결과를 본다.
  const late = await guest(browser, baseURL, net); await late.goto(link); await expect(late.locator('h1')).toHaveText('간식 5개 생존!'); expect(bad).toEqual([])
  for (const p of [host, late, ...mates]) await p.context().close()
})
test('한 화면을 돌려 가며 투표하고, 링크로 온 표와 함께 센다', async ({ browser, baseURL }) => {
  const net = { env: memory() as never, down: false }, host = await guest(browser, baseURL, net); await begin(host); await pick(host); await order(host); await expect(host.locator('#here')).toBeVisible(); const link = host.url(); await host.locator('#here').tap()
  for (const k of [1, 2]) {
    await expect(host.locator('h1')).toHaveText(`${k}번째 동료 차례`); if (k === 1) await shot(host, 'v3-turn', false); await host.locator('#mine').tap(); await expect(host.locator('[aria-pressed=true].slot')).toHaveCount(0); await host.locator('[data-k="1"]').tap(); await host.locator('#send').tap()
  }
  await expect(host.locator('h1')).toHaveText('3번째 동료 차례'); await host.locator('#stop').tap(); const mate = await guest(browser, baseURL, net); await mate.goto(link); await mate.locator('#send').tap()
  await expect(host.locator('h1')).toHaveText('표가 다 모였어요!', { timeout: 8000 }); await host.locator('#open').tap(); await expect(host.locator('h1')).toHaveText('간식 5개 생존!'); await expect(host.locator('.lost span:last-child')).toContainText('2명'); for (const p of [host, mate]) await p.context().close()
})
test('서버가 멈춰도 한 화면으로 투표하고, 살아나면 링크로 온 표까지 합친다', async ({ browser, baseURL }) => {
  const net = { env: memory() as never, down: true }, host = await guest(browser, baseURL, net); await begin(host); await pick(host); await order(host); await expect(host.locator('.hint').first()).toContainText('자동으로 모으지 못해요'); const link = host.url()
  await host.locator('#here').tap(); await host.locator('#mine').tap(); await host.locator('#send').tap(); await expect(host.locator('h1')).toHaveText('2번째 동료 차례')
  const mate = await guest(browser, baseURL, net); await mate.goto(link); await mate.locator('#send').tap(); await expect(mate.locator('#send')).toHaveText('내 표가 담긴 링크 보내기'); const back = mate.url(); expect(back).not.toBe(link)
  await open(host, back); await expect(host.locator('.count')).toHaveText('2 / 3명 투표'); net.down = false; const third = await guest(browser, baseURL, net); await expect(host.locator('.hint').first()).toContainText('저절로 모여요', { timeout: 8000 })
  await third.goto(link); await third.locator('#send').tap(); await expect(third.locator('.count')).toHaveText('3 / 3명 투표'); await third.locator('#open').tap(); await expect(third.locator('h1')).toHaveText('간식 6개 생존!'); await expect(host.locator('h1')).toHaveText('간식 6개 생존!', { timeout: 8000 }); for (const p of [host, mate, third]) await p.context().close()
})
