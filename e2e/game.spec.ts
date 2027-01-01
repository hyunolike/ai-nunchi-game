import { expect, test, type Page } from './unfolded.ts'
import data from '../src/data.json' with { type: 'json' }

const problems = (page: Page) => { const list: string[] = []; page.on('pageerror', e => list.push(e.message)); page.on('console', m => { if (m.type() === 'error') list.push(m.text()) }); return list }
/** 새 주의 문제가 열리는 화요일. 오늘 날짜에 따라 결과가 달라지지 않게 시계를 맞춘다. */
const opened = new Date(Date.parse(data.week) + 9 * 86_400_000)
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const THEMES = Object.keys(data.themes)
/** 첫 화면에서 오늘의 문제를 누르고 이야기를 고르는 화면으로 간다. 이미 이야기가 보이면 그대로 둔다. */
const topics = async (page: Page) => { await page.locator('.home').waitFor(); await page.waitForFunction(() => document.querySelector('#quiz, .themes')); if (await page.locator('#quiz').count()) await page.locator('#quiz').tap() }
/** 이야기를 골라 시작한다. */
const begin = async (page: Page, theme = 'food') => { await topics(page); await page.locator(`.themes [data-t=${theme}]`).tap() }
/** 결과의 접어 둔 부분을 연다. */
const more = (page: Page) => page.locator('.rest > summary').tap()
const act = (page: Page) => page.locator('#act')

/** 한 장 고르고, 더 고를 수 있으면 멈춰서 판을 끝낸다. */
async function round(page: Page) {
  await page.locator('.cards button:enabled').first().tap()
  await expect(act(page)).toHaveText(/멈추기|다음 판|결과 보기/, { timeout: 15_000 })
  await expect(act(page)).toBeEnabled({ timeout: 15_000 })
  if (await act(page).textContent().then(t => /멈추기/.test(t!))) { await act(page).tap(); await expect(act(page)).toHaveText(/다음 판|결과 보기/, { timeout: 15_000 }) }
}
/** 전에 해 본 사람으로 연다. */
const played = (page: Page) => page.addInitScript(() => localStorage.setItem('ai-nunchi.days.v1', '{"2026-12-01":{"score":9,"place":3,"marks":"⭐","name":"x"}}'))
/** 화면에 보이는 누를 것이 손가락으로 누를 만한지 본다. 글 속 링크는 뺀다. */
const small = (page: Page) => page.evaluate(() => [...document.querySelectorAll('button, summary, .line, .spot, footer nav a, .focus a')].filter(e => (e as HTMLElement).offsetParent).map(e => ({ t: e.textContent!.trim().slice(0, 16), h: e.getBoundingClientRect().height })).filter(x => x.h < 44))

for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) test(`${w}×${h}에서 테마를 골라 세 판을 하고 분석과 도전장으로 간다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/play/')
  // 바로 시작하는 인원 단추는 스크롤 없이 보이고, 다른 놀이는 한 묶음으로 그 아래에 있다.
  await expect(page.locator('.hero [data-people]')).toHaveCount(4)
  for (const b of await page.locator('.hero button').all()) await expect(b).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.games button')).toHaveCount(3)
  for (const b of await page.locator('.games button').all()) await expect(b.locator('small')).not.toBeEmpty()
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await topics(page)
  // 테마 여섯 개가 스크롤 없이 보인다.
  for (const t of THEMES) await expect(page.locator(`.themes [data-t=${t}]`)).toBeInViewport({ ratio: 1 })
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await begin(page)
  // 처음 온 사람에게는 지금 몰린 색을 짚어 말해 준다.
  await expect(page.locator('#say')).toContainText('AI가 말했을 이름')
  // 첫 판에는 고르기와 멈추기만 있다.
  await expect(page.locator('#peek')).toBeHidden()
  for (let n = 1; n <= 3; n++) {
    await expect(page.locator('#step')).toContainText(`${n} / 3판`)
    // 여덟 장과 버튼이 한 화면에 들어온다.
    await expect(act(page)).toBeInViewport({ ratio: 0.9 })
    // 엿보기는 둘째 판부터, 엄지가 닿는 화면 아래쪽에 있다.
    if (n > 1) { await expect(page.locator('#peek')).toBeInViewport({ ratio: 0.9 }); expect((await page.locator('#peek').boundingBox())!.y).toBeGreaterThan(h * 0.75) }
    await round(page)
    await expect(page.locator('#peek')).toBeHidden()
    const recap = page.locator('.recap')
    await expect(recap.locator('h3')).toHaveText(/\d점 얻었어요|꽝! 0점/)
    await expect(recap.locator('.lesson')).toContainText('「')
    // 처음 보는 사람이 모르는 말이 첫 화면에 없다.
    expect(await recap.innerText()).not.toMatch(/다홍|청록|노린|집중도|\d곳/)
    await expect(recap.locator('.talk li')).toHaveCount(6)
    await expect(recap.locator('.talk img').first()).toBeVisible()
    await expect(recap.locator('a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
    await expect(act(page)).toBeInViewport({ ratio: 1 })
    expect(await wide(page)).toBeLessThanOrEqual(0)
    if (n === 1) {
      await recap.locator('summary').tap()
      await expect(recap.locator('.order tbody tr')).toHaveCount(6)
      expect(await recap.locator('.order a[href^="https://www.genrank.com/ko-kr/e/"]').count()).toBeGreaterThan(0)
      expect(await wide(page)).toBeLessThanOrEqual(0)
      expect(await small(page)).toEqual([])
    }
    await act(page).tap()
  }
  await expect(page.locator('.score')).toContainText('등')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  // 먼저 보이는 것은 등수, 발견 하나, 새 스티커, 도전장뿐이다.
  await expect(page.locator('.gift')).toHaveCount(1)
  for (const s of ['.table', '.missed', '.mate', '.album', '.attend', '#retry']) await expect(page.locator(s).first()).toBeHidden()
  await expect(page.locator('#share')).toBeVisible()
  await more(page)
  await expect(page.locator('.missed')).toContainText('가장 아까운 순간')
  // 전체 순위를 펼쳐도 화면을 덮지 않는다.
  expect((await page.locator('.table').boundingBox())!.width).toBeLessThan(w)
  await expect(page.locator('.table')).toHaveCSS('position', 'static')
  // 밝은 종이 위에 밝은 글자가 없다.
  const pale = await page.locator('.rest').evaluate(root => [...root.querySelectorAll('*')].filter(e => (e as HTMLElement).checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim())).filter(e => { const [r, g, b] = getComputedStyle(e).color.match(/[\d.]+/g)!.map(Number); return r * .299 + g * .587 + b * .114 > 160 }).map(e => `${e.tagName} ${e.textContent!.trim().slice(0, 20)}`))
  expect(pale).toEqual([])
  await expect(page.locator('#retry')).toBeVisible()
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await page.locator('.next a').tap()
  await expect(page).toHaveURL(/\/insights\/$/)
  expect(errors).toEqual([])
})

test('로봇을 눌러 성격을 보고, 한 게임에 한 번 답안지를 엿본다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await played(page)
  await page.goto('/play/')
  await begin(page)
  await expect(page.locator('.play')).toHaveClass(/drawn/)
  await page.locator('#peek').tap()
  await expect(page.locator('#say')).toContainText('누구의 답안지')
  await page.locator('.peer').first().tap()
  const box = page.locator('#robot')
  await expect(box).toContainText('혼자만 꺼낸 이름')
  await expect(box).toContainText('이름을 말한 답')
  await expect(box.locator('h3')).toBeFocused()
  expect(await small(page)).toEqual([])
  await box.locator('#do').tap()
  await expect(box).toBeHidden()
  await expect(page.locator('.cards button[aria-label*="Claude 1번째"]')).toHaveCount(1)
  await expect(page.locator('#peek')).toBeHidden()
  await page.locator('.peer').nth(2).tap()
  await expect(box).toContainText('이미 썼어요')
  await page.locator('#shut').tap()
  await expect(box).toBeHidden()
})
test('같은 문제를 다시 하면 딱지 여덟 장이 모두 덮여 있다', async ({ page }) => {
  await page.goto('/play/')
  await begin(page)
  for (let n = 1; n <= 3; n++) { await round(page); await act(page).tap() }
  await more(page)
  await page.locator('#retry').tap()
  await expect(page.locator('.cards button:enabled')).toHaveCount(8)
  await expect(page.locator('#peek')).toBeEnabled()
})
test('딱지를 길게 누르면 고르지 않고 노리는 로봇만 보여 준다', async ({ page }) => {
  await page.goto('/play/')
  await begin(page)
  await expect(page.locator('.play')).toHaveClass(/drawn/)
  await page.waitForTimeout(1500)
  const b = (await page.locator('.cards button').first().boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  const n = await page.locator('.seats .hot').count(), color = await page.locator('.cards button').first().getAttribute('class')
  expect(n).toBe(await page.locator(`.aim .${color}`).count())
  await page.waitForTimeout(600)
  await page.mouse.up()
  await expect(page.locator('#say')).toContainText(/짧게 눌러|아무도 안 노려/)
  await expect(page.locator('.cards button:enabled')).toHaveCount(8)
  await expect(page.locator('.seats .hot')).toHaveCount(0)
})
test('멈추면 로봇끼리 마저 겨루고, 건너뛸 수 있다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await played(page)
  // 딱지 이름이 주마다 달라지므로 12월 20일 주로 고정한다.
  await page.clock.setSystemTime(new Date('2026-12-24T20:00:00+09:00'))
  await page.goto('/play/?q=video-streaming-apps-offer-value-subscription-price-ko')
  await page.locator('#start').tap()
  await page.locator('.cards button', { hasText: '디즈니+' }).tap()
  await expect(act(page)).toHaveText(/멈추기/, { timeout: 15_000 })
  await expect(page.locator('#say')).toContainText(/남은\s\d장 중 2장이 꽝/)
  const sum = () => page.locator('.seats li:not(.me) b').allTextContents().then(l => l.reduce((a, b) => a + Number(b), 0)), before = await sum()
  await act(page).tap()
  await expect(act(page)).toHaveText(/건너뛰기/)
  await act(page).tap()
  await expect(act(page)).toHaveText('다음 판', { timeout: 8_000 })
  expect(await sum()).toBeGreaterThan(before)
  await expect(page.locator('.seats .me b')).toHaveText('4')
})

test.describe('도전장', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'], isMobile: false, hasTouch: true })
  test('내가 만든 도전장을 친구가 열면 같은 문제와 내 점수가 나온다', async ({ page, browser }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }) })
    await page.clock.setSystemTime(opened)
    await page.goto('/play/')
    await begin(page)
    const mine = await page.locator('#question').textContent()
    for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
    const score = (await page.locator('.table .me b').textContent())!.replace('점', '')
    await page.locator('#share').tap()
    await expect(page.locator('#told')).toContainText('복사했어요')
    const url = (await page.evaluate(() => navigator.clipboard.readText())).split('\n').at(-1)!
    expect(url).toMatch(new RegExp(`w=${data.week}&t=food&p=[0-7]{1,3}(-[0-7]{1,3}){2}$`))
    const friend = await (await browser.newContext({ hasTouch: true, reducedMotion: 'reduce', viewport: { width: 360, height: 640 } })).newPage()
    await friend.clock.setSystemTime(opened)
    await friend.goto(url)
    await expect(friend.locator('.rival')).toHaveText(`친구가 「먹을 것」에서 ${score}점을 냈어요!`)
    await friend.locator('#start').click()
    await expect(friend.locator('#question')).toHaveText(mine!)
    // 친구의 선택은 내 판이 끝난 뒤에만 보인다.
    await expect(friend.locator('.duel')).toHaveCount(0)
    for (let n = 0; n < 3; n++) { await round(friend); await expect(friend.locator('.recap .duel')).toContainText('친구'); await expect(friend.locator('.recap h3')).toBeInViewport(); await act(friend).tap() }
    await expect(friend.locator('.duels .duel')).toHaveCount(3)
    // 같은 순서로 골랐으니 비긴다.
    await expect(friend.locator('.rival')).toHaveText('친구와 비겼어요!')
  })
})

const past = data.old.at(-2)!, challenge = `/play/?d=${new Date(Date.parse(past) + 3 * 86_400_000).toISOString().slice(0, 10)}&s=21&w=${past}`
test('테마가 없던 때의 도전장은 그 주의 다섯 문제로 열린다', async ({ page }) => {
  await page.goto(challenge)
  await expect(page.locator('.rival')).toHaveText('친구가 21점을 냈어요!')
  await page.locator('#start').tap()
  await expect(page.locator('#step')).toContainText('1 / 5판')
  await expect(page.locator('footer')).toContainText(`측정 주 ${past}`)
})
for (const [name, handle] of Object.entries({
  '서버 오류': (r: import('@playwright/test').Route) => r.fulfill({ status: 503, body: 'x' }),
  '빈 응답': (r: import('@playwright/test').Route) => r.fulfill({ status: 200, body: '{}' }),
  '연결 끊김': (r: import('@playwright/test').Route) => r.abort(),
  '느린 응답': async () => {},
})) test(`지난 주 데이터가 ${name}이면 알려 주고 실린 문제로 논다`, async ({ page }) => {
  await page.route(`**/data/${past}.json`, handle)
  await page.goto(challenge)
  await expect(page.locator('.trouble')).toContainText('친구가 푼 문제를 받지 못했어요', { timeout: 8000 })
  await expect(page.locator('.rival')).toHaveCount(0)
  await begin(page)
  await round(page)
  await expect(page.locator('.recap')).toBeVisible()
})
test('주가 적히지 않은 예전 도전장은 점수를 견주지 않는다고 알린다', async ({ page }) => {
  await page.goto('/play/?d=2026-12-23&s=21')
  await expect(page.locator('.trouble')).toContainText('점수를 견줄 수 없어요')
  await expect(page.locator('.themes button')).toHaveCount(THEMES.length)
})
test('고른 딱지가 없는 테마 도전장도 열리고, 망가진 도전장은 받지 않는다', async ({ page }) => {
  await page.goto(`/play/?d=2026-12-24&s=12&w=2026-12-20&t=travel`)
  await expect(page.locator('.rival')).toHaveText('친구가 「여행」에서 12점을 냈어요!')
  await page.goto(`/play/?d=2026-12-24&s=99&w=2026-12-20&t=travel&p=00-1-2`)
  await expect(page.locator('.trouble')).toContainText('망가져서')
  await expect(page.locator('.rival')).toHaveCount(0)
})
test('새 데이터가 늦으면 어느 주의 데이터인지 알린다', async ({ page }) => {
  await page.clock.setFixedTime(new Date(Date.parse(data.week) + 10 * 86_400_000))
  await page.goto('/play/')
  await expect(page.locator('.late')).toContainText('늦어지고 있어')
})
test('시작하자마자 딱지를 눌러도 멈추지 않는다', async ({ page }) => {
  await page.route(/assets\/scene-.*\.js/, async r => { await new Promise(done => setTimeout(done, 700)); await r.continue() })
  await page.goto('/play/')
  await begin(page)
  await round(page)
  await expect(page.locator('.play')).toHaveClass(/drawn/)
  await expect(page.locator('.recap')).toBeVisible()
})
test('그림 엔진이 아주 늦으면 그림 없이 이어 간다', async ({ page }) => {
  await page.route(/assets\/scene-.*\.js/, async r => { await new Promise(done => setTimeout(done, 6000)); await r.continue().catch(() => {}) })
  await page.goto('/play/')
  await begin(page)
  await round(page)
  await expect(page.locator('.recap')).toBeVisible()
  await page.waitForTimeout(3500)
  await expect(page.locator('.play')).not.toHaveClass(/drawn/)
  await act(page).tap()
  await round(page)
})
test('그림 엔진을 받지 못해도 버튼으로 끝까지 한다', async ({ page }) => {
  await page.route(/assets\/scene-.*\.js/, r => r.abort())
  await page.goto('/play/')
  await begin(page)
  await round(page)
  await expect(page.locator('.recap')).toContainText('이렇게 대답했어요')
})
test('질문 페이지에서 고른 질문으로 시작한다', async ({ page }) => {
  const q = data.questions[3]
  await page.goto(`/q/${q.slug}/`)
  await page.locator('article .play').tap()
  await page.locator('#start').tap()
  await expect(page.locator('#question')).toHaveText(q.text)
})
test('오늘 끝낸 테마는 등수가 찍히고, 다시 누르면 다른 문제가 나온다', async ({ page }) => {
  await page.goto('/play/')
  await begin(page, 'travel')
  const seen: string[] = []
  for (let n = 1; n <= 3; n++) { seen.push((await page.locator('#question').textContent())!); await round(page); await act(page).tap() }
  await page.locator('#again').tap()
  await topics(page)
  await expect(page.locator('.themes [data-t=travel]')).toContainText('등')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await begin(page, 'travel')
  expect(seen).not.toContain(await page.locator('#question').textContent())
  await page.goto('/play/')
  await topics(page)
  await page.locator('#any').tap()
  await expect(page.locator('.cards button:enabled')).toHaveCount(8)
})
test('글꼴이 늦게 와도 새 판에서 바로 고를 수 있다', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/play/')
  await begin(page)
  await expect(page.locator('.play')).toHaveClass(/drawn/)
  // 두 번째 판의 딱지를 그리기 전에 누른다.
  await round(page)
  await page.evaluate(() => { const load = document.fonts.load.bind(document.fonts); document.fonts.load = async (...a) => { await new Promise(done => setTimeout(done, 4000)); return load(...a) } })
  await act(page).tap()
  await round(page)
  await expect(page.locator('.recap')).toBeVisible()
  expect(errors).toEqual([])
})

test('게임을 끝내면 스티커를 받고, 다시 열어도 남으며, 같은 문제 다시로는 더 받지 못한다', async ({ page }) => {
  const errors = problems(page)
  const got = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ai-nunchi.stickers.v1') ?? '{}').got ?? {}).length)
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  // 처음 온 사람의 첫 화면에는 스티커판이 없다.
  await expect(page.locator('.album')).toHaveCount(0)
  await begin(page)
  for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
  const n = await page.locator('.fresh li').count()
  expect(n).toBeGreaterThan(0)
  expect(await got()).toBe(n)
  await more(page)
  await expect(page.locator('.album summary')).toContainText(`${n} / 24`)
  await expect(page.locator('.goal')).toContainText('받아요')
  await page.locator('.album summary').tap()
  await expect(page.locator('.album ul li')).toHaveCount(24)
  await page.locator('.album button').first().tap()
  await expect(page.locator('.album .how')).toContainText('첫 발도장')
  // 그림이 하나도 깨지지 않았다.
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.result img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.src))).toEqual([])
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await page.locator('#retry').tap()
  for (let k = 0; k < 3; k++) { await round(page); await act(page).tap() }
  await expect(page.locator('.result')).toBeVisible()
  await expect(page.locator('.fresh')).toHaveCount(0)
  expect(await got()).toBe(n)
  await page.reload()
  await expect(page.locator('.album summary')).toContainText(`${n} / 24`)
  expect(errors).toEqual([])
})

test.describe('움직임을 켠 화면', () => {
  test.use({ reducedMotion: 'no-preference' } as never)
  test('독차지, 시상대, 스티커가 나오는 동안에도 옆으로 넘치지 않는다', async ({ page }) => {
    const errors = problems(page)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/play/')
    await begin(page, 'drama')
    for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
    for (let n = 0; n < 12; n++) { expect(await wide(page)).toBeLessThanOrEqual(0); await page.waitForTimeout(200) }
    await expect(page.locator('.fresh li').first()).toBeVisible()
    expect(errors).toEqual([])
  })
})

test('처음 온 사람도 첫 화면에서 이번 주 발견과 그 질문의 원문을 본다', async ({ page, browser }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.clock.setFixedTime(opened)
  await page.goto('/play/')
  const spot = page.locator('.spot:not(.gap)'), gap = page.locator('.gap')
  // 발견은 센 횟수로 말하고, 무엇을 어떻게 셌는지 펼쳐 원문까지 볼 수 있다.
  await expect(gap.locator('li')).toHaveText([/150만 명 넘게 본 작품.*30번 가운데 적어도 23번/])
  await gap.locator('summary').tap()
  await expect(gap.locator('a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(5)
  await expect(gap.locator('a[href^="https://www.kobis.or.kr/"]')).toBeVisible()
  await expect(spot).toContainText('AI 6곳')
  await expect(spot).toContainText('주')
  await expect(spot.locator('a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
  const text = await spot.innerText()
  // 스크립트를 꺼도 같은 내용이 첫 HTML에 있다.
  const bare = await (await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })).newPage()
  await bare.goto('/play/')
  expect(await bare.locator('.spot:not(.gap)').innerText()).toBe(text)
  await bare.goto('/questions/')
  const asked = await bare.locator('.list li').count()
  expect(asked).toBeGreaterThan(100)
  await expect(bare.locator('.list a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(asked)
})

test('결과에서 아까운 판만 다르게 골라 보고, 기록은 그대로다', async ({ page }) => {
  const errors = problems(page), saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()))
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  await begin(page, 'drama')
  for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
  // 할 일 두 가지가 스크롤하지 않아도 보인다.
  await expect(page.locator('#redo')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#more')).toBeInViewport({ ratio: 1 })
  const before = await saved(), score = await page.locator('.table li.me b').textContent(), lost = await page.locator('.missed small').first().textContent()
  await page.locator('#redo').tap()
  await expect(page.locator('#step')).toContainText('다르게 골라 보기')
  await expect(page.locator('#question')).toHaveText(lost!)
  await expect(page.locator('#say')).toContainText('아까는')
  await expect(page.locator('#peek')).toBeHidden()
  await expect(page.locator('.cards button:enabled')).toHaveCount(8)
  await page.locator('.cards button:enabled').nth(3).tap()
  await expect(act(page)).toHaveText(/멈추기|돌아가기/, { timeout: 15_000 })
  await expect(act(page)).toBeEnabled({ timeout: 15_000 })
  if (/멈추기/.test((await act(page).textContent())!)) await act(page).tap()
  await expect(act(page)).toHaveText('결과로 돌아가기', { timeout: 15_000 })
  await expect(page.locator('.recap .whatif')).toContainText('다르게 고르니')
  await expect(page.locator('.recap .duel')).toContainText('아까')
  expect(await wide(page)).toBeLessThanOrEqual(0)
  await act(page).tap()
  await expect(page.locator('.missed .whatif')).toContainText('등')
  await expect(page.locator('.versus')).toContainText('오늘의 기록')
  await expect(page.locator('.result li.me b')).toHaveText(score!)
  await expect(page.locator('.fresh')).toHaveCount(0)
  expect(await saved()).toBe(before)
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  // 다음 이야기로 바로 넘어간다.
  await page.locator('#more').tap()
  await expect(page.locator('#step')).toContainText('1 / 3판')
  expect(errors).toEqual([])
})

test('이야기를 누르면 팝업 없이 바로 시작하고, 첫 판에서 하나씩 알려 준다', async ({ page }) => {
  const errors = problems(page), guide = page.locator('#guide'), say = page.locator('#say')
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  await page.locator('#quiz').tap()
  await expect(page.locator('h1')).toHaveText('오늘의 문제')
  await expect(page.locator('h1')).toBeFocused()
  await page.locator('.themes [data-t=food]').tap()
  await expect(guide).toHaveCount(0)
  await expect(page.locator('#step')).toContainText('1 / 3판')
  await expect(say).toContainText('머리 위 색')
  // 게임 방법은 누를 때만 나오고, 한 화면에 다 들어오며, 봐도 판은 그대로다.
  await page.locator('#how').tap()
  await expect(guide).toContainText('혼자면 2배')
  await expect(guide.locator('h2')).toBeInViewport({ ratio: 1 })
  await expect(guide.locator('#go')).toBeInViewport({ ratio: 1 })
  expect(await guide.evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  expect(await small(page)).toEqual([])
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#guide img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.src))).toEqual([])
  await guide.locator('#go').tap()
  await expect(guide).toHaveCount(0)
  await expect(page.locator('.cards button:enabled')).toHaveCount(8)
  // 꽝이 아닌 딱지를 고르면 점수가 나온 까닭, 그다음 꽝과 멈추기를 말한다.
  const text = await page.locator('#question').textContent(), q = data.questions.find(q => q.text === text)!
  const good = (await page.locator('.cards button').allTextContents()).findIndex(n => !q.duds.includes(n))
  await page.locator('.cards button').nth(good).tap()
  await expect(say).toContainText(/별 \d개/, { timeout: 15_000 })
  await expect(say).toContainText(/꽝 2장은 아무도/, { timeout: 15_000 })
  await expect(act(page)).toBeEnabled({ timeout: 15_000 })
  await expect(act(page)).toBeInViewport({ ratio: 0.9 })
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})
test('결과에서 도전장, 놓친 점수, 닮은 AI의 성향과 원문을 바로 본다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  await begin(page)
  for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
  await expect(page.locator('#share')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#redo')).toHaveText(/^놓친 \d+점 되찾기$/)
  const mate = page.locator('.mate')
  await more(page)
  await expect(mate).toContainText(/나와 가장 닮은 AI|오늘의 1등 로봇/)
  await expect(mate).toContainText(/답 \d+개를 직접 셌어요/)
  await expect(mate.locator('a[href^="https://www.genrank.com/ko-kr/q/"]')).toHaveCount(1)
  expect(await wide(page)).toBeLessThanOrEqual(0)
})
test('첫 화면에서 고양이 성장과 다른 언어로 물은 문제를 알린다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/play/')
  await expect(page.locator('.growing-bar')).toContainText('눈치냥까지 스티커 3장')
  await page.locator('.growing-bar').scrollIntoViewIfNeeded()
  await expect(page.locator('.growing-bar')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.abroad')).toContainText('70문제')
  await page.locator('.abroad a').first().tap()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('.abroad')).toHaveCount(0)
})

/** 스티커를 n장 모은 사람으로 연다. 이미 저장된 것이 있으면 그대로 둔다. */
const STICKERS = ['robot-0', 'robot-1', 'robot-2', 'robot-3', 'robot-4', 'robot-5', 'trophy', 'suitcase', 'blindfold', 'rocket', 'star', 'umbrella', 'flame', 'coins', 'clover', 'hug', 'ticket', 'paw']
const holding = (page: Page, n: number) => page.addInitScript(ids => { if (!localStorage.getItem('ai-nunchi.stickers.v1')) localStorage.setItem('ai-nunchi.stickers.v1', JSON.stringify({ got: Object.fromEntries(ids.map(id => [id, '2026-12-01'])), themes: [] })) }, STICKERS.slice(0, n))

test('스티커가 모이면 결과 맨 위의 고양이가 그 자리에서 자라고, 다음부터 어디서나 그 모습이다', async ({ page }) => {
  const errors = problems(page)
  // 날마다 문제가 달라 받는 스티커 수도 다르다. 여덟 장이 되는 날로 맞춘다.
  // 시계를 멈추면 게임이 넘어가지 않으므로 날짜만 옮기고 시간은 흐르게 둔다.
  await page.addInitScript(at => {
    const D = Date, off = at - D.now()
    globalThis.Date = class extends D { constructor(...a: unknown[]) { super(...((a.length ? a : [D.now() + off]) as [number])) } static now() { return D.now() + off } } as DateConstructor
  }, Date.parse('2026-12-30T12:00:00+09:00'))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 360, height: 640 })
  await played(page)
  // 첫 발도장은 세 판을 끝내면 반드시 받으므로 여덟 장이 된다.
  await holding(page, 7)
  await page.goto('/play/')
  await expect(page.locator('.crew .cat')).toHaveAttribute('src', /cat-1-bored/)
  await begin(page)
  await expect(page.locator('.seats .cat')).toHaveAttribute('src', /cat-1-/)
  for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
  const me = page.locator('.result .cat').first()
  await expect(me).toHaveAttribute('src', /cat-1-/)
  await expect(page.locator('.evolve')).toContainText('달라지려고')
  const top = await page.locator('.result .sheet').evaluate(e => (e as HTMLElement).offsetTop)
  await expect(page.locator('.evolve')).toHaveText('탐정냥으로 진화했어요!', { timeout: 8000 })
  await expect(me).toHaveAttribute('src', /cat-2-/)
  await expect(page.locator('.table .head')).toHaveAttribute('src', /me-2/)
  // 아래 종이가 밀리지 않는다.
  expect(await page.locator('.result .sheet').evaluate(e => (e as HTMLElement).offsetTop)).toBe(top)
  // 스크롤하지 않아도 보인다.
  await expect(me).toBeInViewport({ ratio: 0.9 })
  await expect(page.locator('.evolve')).toBeInViewport({ ratio: 1 })
  await more(page)
  await expect(page.locator('.goal em')).toHaveText(/^도사냥까지 스티커 [1-5]장$/)
  expect(await wide(page)).toBeLessThanOrEqual(0)
  await page.locator('.album summary').tap()
  await expect(page.locator('.stages .has')).toHaveCount(3)
  await expect(page.locator('.stages .now')).toContainText('탐정냥')
  expect(await wide(page)).toBeLessThanOrEqual(0)
  await page.locator('#again').tap()
  await expect(page.locator('.crew .cat')).toHaveAttribute('src', /cat-2-bored/)
  expect(errors).toEqual([])
})

test('움직임 줄이기에서는 바로 자란 모습을 보여 준다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await played(page)
  await holding(page, 17)
  await page.goto('/play/')
  await begin(page)
  for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
  await expect(page.locator('.evolve')).toHaveText('눈치왕으로 진화했어요!', { timeout: 500 })
  await expect(page.locator('.result .cat').first()).toHaveAttribute('src', /cat-4-/)
  await expect(page.locator('.grow')).toHaveText('눈치왕까지 다 자랐어요!')
})

for (const n of [3, 8, 13, 18]) test(`스티커 ${n}장의 고양이로도 작은 화면에서 첫 화면과 게임이 그대로 들어온다`, async ({ page }) => {
  const errors = problems(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await played(page)
  await holding(page, n)
  await page.goto('/play/')
  for (const b of await page.locator('.hero [data-people]').all()) await expect(b).toBeInViewport({ ratio: 1 })
  await topics(page)
  for (const t of THEMES) await expect(page.locator(`.themes [data-t=${t}]`)).toBeInViewport({ ratio: 1 })
  expect(await wide(page)).toBeLessThanOrEqual(0)
  await begin(page)
  await expect(page.locator('.play.drawn')).toBeVisible({ timeout: 15_000 })
  await expect(act(page)).toBeInViewport({ ratio: 0.9 })
  await round(page)
  expect(errors).toEqual([])
})

const WORDS = {
  en: { locale: 'en-US', go: /Stop|Next|results/, stop: /Stop/, done: /Next|results/, at: 'en-us', themes: 4, first: 'korea', accept: 'Accept the challenge', where: 'in Korea', album: 'My stickers', plays: [[360, 640, 'latin'], [390, 844, 'korea'], [360, 640, 'usa']] },
  ja: { locale: 'ja-JP', go: /やめて|次の回|結果を/, stop: /やめて/, done: /次の回|結果を/, at: 'ja-jp', themes: 6, first: 'anime', accept: '挑戦を受ける', where: 'アニメ・ゲーム', album: 'シール帳', plays: [[360, 640, 'shop'], [390, 844, 'anime'], [360, 640, 'travel']] },
} as const
for (const lang of ['en', 'ja'] as const) test.describe(`${lang} 언어판`, () => {
  const w8 = WORDS[lang]
  test.use({ locale: w8.locale })
  /** 언어를 바꾸는 링크 말고는 한글이 없어야 한다. */
  const korean = (page: Page) => page.evaluate(() => { const c = document.body.cloneNode(true) as HTMLElement; c.querySelectorAll('[lang=ko], script').forEach(e => e.remove()); return (c.innerHTML.match(/[^<>"]*[가-힣][^<>"]*/g) ?? []) })
  const turn = async (page: Page) => {
    await page.locator('.cards button:enabled').first().tap()
    await expect(act(page)).toHaveText(w8.go, { timeout: 15_000 })
    await expect(act(page)).toBeEnabled({ timeout: 15_000 })
    if (w8.stop.test((await act(page).textContent())!)) { await act(page).tap(); await expect(act(page)).toHaveText(w8.done, { timeout: 15_000 }) }
  }
  for (const [w, h, country] of w8.plays) test(`${w}×${h}에서 ${country}를 골라 끝까지 한글 없이 한다`, async ({ page }) => {
    const errors = problems(page)
    await page.setViewportSize({ width: w, height: h })
    await page.goto(`/${lang}/`)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('.themes button')).toHaveCount(w8.themes)
    for (const b of await page.locator('.themes button').all()) await expect(b).toBeInViewport({ ratio: 1 })
    expect(await korean(page)).toEqual([])
    expect(await wide(page)).toBeLessThanOrEqual(0)
    await page.locator(`.themes [data-t=${country}]`).tap()
    expect(await korean(page)).toEqual([])
    /** 아래 버튼의 글이 잘리지 않는다. */
    const cut = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.hands button')].filter(b => b.offsetParent && b.scrollWidth > b.clientWidth).map(b => b.textContent))
    for (let n = 0; n < 3; n++) {
      await expect(act(page)).toBeInViewport({ ratio: 0.9 })
      if (n) await expect(page.locator('#peek')).toBeInViewport({ ratio: 0.9 })
      expect(await cut()).toEqual([])
      await turn(page)
      await expect(page.locator(`.recap a[href^="https://www.genrank.com/${w8.at}/q/"]`)).toHaveCount(1)
      expect(await korean(page)).toEqual([])
      expect(await wide(page)).toBeLessThanOrEqual(0)
      await act(page).tap()
    }
    await expect(page.locator('.result')).toBeVisible()
    expect(await korean(page)).toEqual([])
    expect(await small(page)).toEqual([])
    expect(await wide(page)).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })
  test('도전장은 같은 언어로 열리고, 한국어판의 기록과 섞이지 않는다', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: async (d: { url: string }) => { (window as never as { link: string }).link = d.url } }) })
    await page.goto(`/${lang}/`)
    await page.locator(`.themes [data-t=${w8.first}]`).tap()
    for (let n = 0; n < 3; n++) { await turn(page); await act(page).tap() }
    await page.locator('#share').tap()
    const link = await page.evaluate(() => (window as never as { link: string }).link)
    expect(link).toContain(`/${lang}/?d=`)
    await page.goto(link)
    await expect(page.locator('#start')).toHaveText(w8.accept)
    await expect(page.locator('.rival')).toContainText(w8.where)
    await page.locator('.lang[hreflang=ko]').tap()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    await expect(page.locator('.album')).toHaveCount(0)
    await page.locator(`.lang[hreflang=${lang}]`).tap()
    await expect(page.locator('.album summary')).toContainText(w8.album)
  })
})

test('결과 첫 화면에서 오늘 고른 이름과 다음 할 일, 도전장까지 보인다', async ({ page }) => {
  const errors = problems(page)
  await page.goto('/play/')
  await begin(page, 'drama')
  for (let n = 0; n < 3; n++) { await round(page); await act(page).tap() }
  const gift = page.locator('.gift'), name = (await gift.locator('b').textContent())!
  // 꽝이 아니라 AI가 말한 이름이다.
  expect(data.questions.some(q => q.theme === 'drama' && q.answers.some((l: string[]) => l.includes(name)))).toBe(true)
  await expect(gift.locator('div a').first()).toHaveAttribute('href', `https://kinolights.com/search?keyword=${encodeURIComponent(name)}`)
  await expect(gift.locator('div a').last()).toHaveAttribute('href', `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} 예고편`)}`)
  for (const s of ['.score', '.gift div', '#ask', '#share']) await expect(page.locator(s)).toBeInViewport({ ratio: 1 })
  expect(await wide(page)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})
