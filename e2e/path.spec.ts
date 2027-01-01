import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import data from '../src/data.json' with { type: 'json' }

/** 이번 주를 지난주 원문과 견준 기록. 원문이 없던 주는 firsts가 비어 있다. */
const news = JSON.parse(readFileSync(`data/changes/${data.week}.json`, 'utf8'))

test('첫 화면은 본 영화 지우기, 손가락 게임, 예언, 미니카만 앞세우고 나머지는 접어 둔다', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/play/')
  await expect(page.locator('.sheet').first().locator('.games')).toHaveCount(0)
  // 규칙을 읽지 않고도 첫 단추를 누를 수 있다.
  await expect(page.locator('.home .steps')).toHaveCount(0)
  const top = async (s: string) => (await page.locator(s).first().boundingBox())!.y
  const order = ['.erase', '.hero', '#foresee', '#race', '.more-films', '.ten-box', '.doors', '.answers']
  for (let i = 1; i < order.length; i++) expect(await top(order[i - 1]), order[i]).toBeLessThan(await top(order[i]))
  await expect(page.locator('.ten-box h2')).toHaveText('다른 놀이')
  await expect(page.locator('.games')).toBeHidden()
  await expect(page.locator('.spot.gap')).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(3431 * 0.6)
  await page.setViewportSize({ width: 360, height: 640 })
  // 편 곳은 놀이를 하고 돌아와도 펴져 있다.
  await page.locator('[data-fold=plays]').tap()
  await expect(page.locator('[data-fold=plays]')).toHaveAttribute('aria-expanded', 'true')
  await page.locator('#quiz').tap()
  await page.locator('#back').tap()
  await expect(page.locator('.games')).toBeVisible()
  await page.locator('[data-fold=answers]').tap()
  await expect(page.locator('.spot.gap')).toBeVisible()
  // 어두운 묶음 안의 종이에서도 글자가 종이 색에 묻히지 않는다.
  const ink = await page.locator('.erase h2').evaluate(e => getComputedStyle(e).color)
  for (const e of await page.locator('.answers :is(.lead, .flipped b, .gift p)').all()) expect(await e.evaluate(x => getComputedStyle(x).color)).toBe(ink)
  await expect(page.locator('.doors h2')).toHaveText('AI의 답 알아보기')
  await expect(page.locator('.doors a')).toHaveCount(3)
  for (const a of await page.locator('.doors a').all()) expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('분석 페이지는 저마다 이어서 볼 글을 권하고, 질문 페이지는 그 질문으로 하는 게임으로 간다', async ({ page }) => {
  for (const path of ['/weekly/', '/questions/', '/about-data/', '/gap/', '/tongues/', '/million/', '/steady/', '/agree/', '/on-time/', '/guide/', '/q/k-dramas-popular-globally-ko/', '/c/content-film-korean/']) {
    await page.goto(path)
    const links = page.locator('.next a')
    expect(await links.count(), path).toBeGreaterThan(1)
    await expect(page.locator(`.next a[href="${path}"]`), path).toHaveCount(0)
  }
  await page.goto('/q/k-dramas-popular-globally-ko/')
  await expect(page.locator('footer .play')).toHaveAttribute('href', '/play/?q=k-dramas-popular-globally-ko')
})

test('질문을 낱말과 분야로 찾고, 여러 주 기록이 있는 질문에만 표시한다', async ({ page }) => {
  await page.goto('/questions/')
  const shown = page.locator('.list li:visible'), all = await shown.count()
  await page.locator('#find').fill('라 면')
  const few = await shown.count()
  expect(few).toBeGreaterThan(0)
  expect(few).toBeLessThan(all)
  await expect(page.locator('.find [role=status]')).toHaveText(`질문 ${few}개를 찾았어요.`)
  await page.locator('#find').fill('없는낱말')
  await expect(shown).toHaveCount(0)
  await expect(page.locator('.find [role=status]')).toContainText('찾는 질문이 없어요')
  await page.locator('#jump').selectOption('content-webtoons')
  await expect(shown).toHaveCount(all)
  await expect(page.locator('#c-content-webtoons h2')).toBeInViewport()
  // 표시와 실제 표가 맞는지 두 질문을 열어 본다.
  const long = await page.locator('.list li:has(.long) > a').first().getAttribute('href')
  // 새로 더한 질문은 첫 주에만 기록이 하나다. 다음 주에는 이런 질문이 없을 수 있다.
  const fresh = page.locator('.list li:not(:has(.long)) > a'), short = (await fresh.count()) ? await fresh.first().getAttribute('href') : null
  await page.goto(long!)
  await expect(page.locator('table.weeks')).toHaveCount(1)
  if (short) {
    await page.goto(short)
    await expect(page.locator('table.weeks')).toHaveCount(0)
  }
})

test('주간 분석은 소식으로 시작하고, 지난주와 견주지 못했으면 그렇다고 밝히며, 표의 숫자가 두 줄로 끊기지 않는다', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/weekly/')
    await expect(page.locator('.news li')).toHaveCount(news.firsts ? 3 : 1)
    await expect(page.getByText('지난주와 견주지 못했어요')).toHaveCount(news.firsts ? 0 : 1)
    // 첫 줄과 셋째 줄은 서로 다른 질문을 말한다.
    const [first, , third] = (await page.locator('.news li').allInnerTexts()).map(t => t.match(/「(.*?)」/)?.[1])
    if (news.firsts) expect(first).not.toBe(third)
    expect(await page.locator('.traits .n').evaluateAll(all => all.every(e => e.getClientRects().length === 1))).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  }
})

test('분야를 고르면 어떻게 물을지 알려 주고, 스크립트가 없어도 모든 분야를 펼쳐 본다', async ({ page, browser }) => {
  await page.goto('/guide/')
  await page.locator('#what').selectOption('software-lifestyle-navigation')
  await expect(page.locator('.answer h3')).toHaveText('지도 및 내비게이션 앱: 의견이 모여요')
  await expect(page.locator('.answer')).toContainText('한 주 뒤 달라진 비율')
  await page.locator('#what').selectOption('content-webtoons')
  await expect(page.locator('.answer h3')).toHaveText('웹툰: 의견이 갈려요')
  // 견준 기록이 모자라면 모른다고 적고, 넉넉하면 달라진 비율을 보여 준다.
  const unknown = (await page.locator('.answer').innerText()).includes('아직 몰라요')
  await expect(page.locator('.answer .bars li')).toHaveCount(unknown ? 1 : 2)
  const bare = await (await browser.newContext({ javaScriptEnabled: false, baseURL: process.env.E2E_BASE })).newPage()
  await bare.goto('/guide/')
  await expect(bare.locator('.pick')).toBeHidden()
  await expect(bare.locator('.fold details')).toHaveCount(46)
  await expect(bare.locator('.fold').first().locator('summary').first()).not.toContainText('질문 1개')
  await bare.locator('#g-software-lifestyle-navigation summary').click()
  await expect(bare.locator('#g-software-lifestyle-navigation')).toContainText('첫 추천이 겹친 정도')
})

test('닮은 AI 결과를 그림으로 저장하고, 보낼 때 그림을 함께 보낸다', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => { (window as unknown as { sent: unknown }).sent = { text: d.text, files: d.files?.map(f => [f.name, f.type]) } } })
  })
  await page.goto('/twin/')
  while (await page.locator('.guess').isVisible()) await page.locator('.choices button').first().click()
  const save = page.locator('#save')
  await expect(save).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), save.click()])
  const png = readFileSync(await file.path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])
  await page.locator('#send').tap()
  await expect.poll(() => page.evaluate(() => (window as unknown as { sent?: { text: string; files: string[][] } }).sent?.files)).toEqual([['twin.png', 'image/png']])
})

test('공모전 기준이 빈말로 꼽은 낱말을 화면에 쓰지 않는다', async ({ request }) => {
  const map = await (await request.get('/sitemap.xml')).text(), paths = [...map.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map(m => m[1])
  expect(paths.length).toBeGreaterThan(200)
  const bad: string[] = []
  // 한꺼번에 부르면 로컬 서버가 연결을 끊는다.
  for (let i = 0; i < paths.length; i += 20) await Promise.all(paths.slice(i, i + 20).map(async p => { const word = (await (await request.get(p)).text()).match(/인사이트|한눈에|AI 기반|스마트한/); if (word) bad.push(`${p} ${word[0]}`) }))
  expect(bad).toEqual([])
})
