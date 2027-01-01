import { expect, test } from '@playwright/test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const SITE = 'https://ai-nunchi-game.hyunolike.dev'
const urls = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1].replace(SITE, ''))
const html = (path: string) => readFileSync(`dist${decodeURI(path)}index.html`, 'utf8')
const pick = (s: string, re: RegExp) => s.match(re)?.[1] ?? ''
const text = (s: string) => s.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('모든 페이지가 스크립트 없이 본문, 고유한 제목과 설명, 정확한 주소를 갖는다', () => {
  expect(urls.length).toBeGreaterThan(90)
  const titles = new Set<string>(), descs = new Set<string>()
  for (const u of urls) {
    const s = html(u), title = pick(s, /<title>(.*?)<\/title>/), desc = pick(s, /name="description" content="(.*?)"/)
    expect(title.length, u).toBeGreaterThan(4)
    expect(desc.length, u).toBeGreaterThan(30)
    titles.add(title); descs.add(desc)
    expect(s.match(/<h1[ >]/g), u).toHaveLength(1)
    expect(text(s).length, u).toBeGreaterThan(u === '/' ? 150 : 400)
    expect(s, u).toContain('GenRank.com')
    expect(pick(s, /rel="canonical" href="(.*?)"/)).toBe(SITE + u)
    const og = pick(s, /property="og:image" content="(.*?)"/).replace(SITE, '')
    expect(existsSync(`dist${decodeURI(og)}`), og).toBe(true)
    if (!['/', '/play/', '/en/', '/ja/'].includes(u)) { const png = readFileSync(`dist${decodeURI(og)}`); expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]) }
    for (const [, json] of s.matchAll(/application\/ld\+json">(.*?)<\/script>/g)) expect(() => JSON.parse(json)).not.toThrow()
  }
  expect(titles.size).toBe(urls.length)
  expect(descs.size).toBe(urls.length)
})
test('안쪽 링크는 모두 살아 있고, 데이터가 있는 페이지에는 측정 주와 원문 링크가 있다', () => {
  for (const u of [...urls, '/weekly/']) {
    const s = html(u)
    for (const [, to] of s.matchAll(/href="(\/[^"?#]*)/g)) expect(existsSync(`dist${decodeURI(to)}${to.endsWith('/') ? 'index.html' : ''}`), `${u} → ${to}`).toBe(true)
    if (u.startsWith('/q/')) { expect(s).toContain(`https://www.genrank.com/ko-kr${u.slice(0, -1)}`); expect(s, u).toMatch(/ko-kr\/e\/[^"]+/); expect(s).toContain('측정 주:') }
    if (/^\/t\/./.test(u)) { expect(s, u).toContain(`https://www.genrank.com/ko-kr/e/${u.slice(3, -1)}`); expect(s).toContain('측정 주:') }
    if (u.startsWith('/c/')) { expect(s).toContain(`https://www.genrank.com/ko-kr${u.slice(0, -1)}`); expect(s).toContain('측정 주:') }
    for (const [, to] of s.matchAll(/href="(https:\/\/www\.genrank\.com[^"]*)/g)) expect(to).toMatch(u === '/tongues/' ? /^https:\/\/www\.genrank\.com\/(ko-kr|en-us|ja-jp)(\/q\/[^/ ]+)?$/ : u === '/en/' ? /^https:\/\/www\.genrank\.com\/en-us(\/q\/[^/ ]+)?$/ : u === '/ja/' ? /^https:\/\/www\.genrank\.com\/ja-jp(\/q\/[^/ ]+)?$/ : /^https:\/\/www\.genrank\.com\/ko-kr(\/(q|c|e)\/[^/ ]+)?$/)
  }
})
test('robots.txt와 sitemap이 이어지고, 배포 파일에 키나 원문 저장소가 없다', () => {
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain(`Sitemap: ${SITE}/sitemap.xml`)
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? files(`${dir}/${f.name}`) : [`${dir}/${f.name}`]))
  // .env의 모든 키를, 주소에 넣을 때 바뀌는 모양까지 본다. 실패해도 키는 출력하지 않는다.
  const keys = existsSync('.env') ? [...readFileSync('.env', 'utf8').matchAll(/^\w*_KEY\s*=\s*"?([^"\s]+)/gm)].flatMap(m => [m[1], encodeURIComponent(m[1])]) : []
  for (const f of files('dist').filter(f => /\.(html|js|json|css|xml|txt)$/.test(f))) {
    const s = readFileSync(f, 'utf8')
    expect(/grk_[A-Za-z0-9]{8,}/.test(s) || keys.some(k => s.includes(k)), f).toBe(false)
    expect(s.includes('response_text'), f).toBe(false)
  }
})
for (const [w, h] of [[360, 640], [390, 844], [1280, 900]]) test(`분석 페이지가 ${w}×${h}에서 넘치지 않고 스크립트가 꺼져도 읽힌다`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false, baseURL: process.env.E2E_BASE })).newPage()
  for (const u of ['/', '/play/', '/weekly/', '/questions/', '/about-data/', '/video/', urls.find(x => x.startsWith('/q/'))!, urls.find(x => x.startsWith('/c/'))!, '/t/', urls.find(x => /^\/t\/./.test(x))!]) {
    await page.goto(u)
    await expect(page.locator('h1')).toBeVisible()
    const box = await page.locator('article, .home').first().boundingBox()
    expect(box!.x + box!.width, u).toBeLessThanOrEqual(w)
  }
})
test('움직임 줄이기를 켜면 소개 영상은 누르기 전에는 멈춰 있고, 그 자리에서 재생된다', async ({ page }) => {
  expect(readFileSync('dist/video/intro.mp4').equals(readFileSync('docs/images/intro.mp4'))).toBe(true)
  expect(html('/video/')).toContain('측정 주:')
  expect(html('/video/')).toContain('href="https://www.youtube.com/shorts/mbb7lzvkuSM"')
  let downloads = 0
  page.on('download', () => downloads++)
  await page.goto('/video/')
  const film = page.locator('video.film')
  await expect(film).toBeInViewport()
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0)
  expect(await film.evaluate((v: HTMLVideoElement) => [v.paused, v.muted, v.controls, v.playsInline, Math.round(v.duration)])).toEqual([true, false, true, true, 46])
  await film.focus()
  await film.press('Space')
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.1)
  expect(new URL(page.url()).pathname).toBe('/video/')
  expect(downloads).toBe(0)
})
test('소개 영상은 소리 없이 저절로 시작하고, 버튼을 누르면 처음부터 소리와 함께 나온다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/video/')
  const film = page.locator('video.film'), sound = page.getByRole('button', { name: '소리 켜고 처음부터 보기' })
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(1)
  expect(await film.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true)
  await sound.click()
  await expect(sound).toBeHidden()
  const now = await film.evaluate((v: HTMLVideoElement) => ({ muted: v.muted, paused: v.paused, early: v.currentTime < 1 }))
  expect(now).toEqual({ muted: false, paused: false, early: true })
})
test('자동 재생이 막히면 소개 영상은 멈춘 채 소리가 켜져 있다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('막힘', 'NotAllowedError')) })
  await page.goto('/video/')
  await expect.poll(() => page.locator('video.film').evaluate((v: HTMLVideoElement) => [v.paused, v.muted])).toEqual([true, false])
  await expect(page.locator('.sound')).toBeHidden()
})

test('묻는 말에 따라 달라지는 답을 먼저 맞히고 확인하며, 스크립트가 꺼져도 읽는다', async ({ page, browser }) => {
  await page.goto('/tongues/')
  await expect(page.locator('.told')).toBeHidden()
  await page.locator('.guess button', { hasText: '사랑의 불시착' }).tap()
  await expect(page.locator('.guess .hint')).toHaveText('아쉬워요. 답은 「첫사랑」이에요.')
  await expect(page.locator('.told table')).toHaveCount(7)
  await expect(page.locator('.told')).toBeVisible()
  // 표마다 세 언어의 원문으로 간다.
  await expect(page.locator('.told a[href*="genrank.com"]')).toHaveCount(21)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const plain = await (await browser.newContext({ javaScriptEnabled: false, baseURL: process.env.E2E_BASE })).newPage()
  await plain.goto('/tongues/')
  await expect(plain.locator('.told')).toBeVisible()
  await expect(plain.locator('.guess')).toBeHidden()
})

test('시작하기 전에도 한 판의 결과와 다음에 할 일을 보고, 스크립트가 없어도 같다', async ({ browser }) => {
  for (const javaScriptEnabled of [true, false]) {
    const page = await (await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, locale: 'ko-KR', baseURL: process.env.E2E_BASE, javaScriptEnabled })).newPage()
    await page.goto('/play/')
    const box = page.locator('.sample')
    await expect(box.locator('.gift h2')).toHaveText('오늘은 이거!')
    await expect(box.locator('.gift div a').first()).toHaveAttribute('href', /kinolights\.com\/search/)
    await expect(box.locator('.gift a').last()).toHaveAttribute('href', '/play/?together')
    await expect(box.locator('.note')).toContainText('보기예요')
    await expect(box.locator('.note a')).toHaveAttribute('href', /genrank\.com\/ko-kr\/q\//)
    expect(await box.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    await page.close()
  }
})

test('한국 영화의 빈칸과 100선의 편수를 가리지 않고 보여 주며, 스크립트가 꺼져도 같다', async ({ browser }) => {
  for (const javaScriptEnabled of [true, false]) {
    const page = await (await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, javaScriptEnabled, baseURL: process.env.E2E_BASE })).newPage()
    await page.goto('/gap/')
    await expect(page.locator('.lead')).toContainText('15편 중 0편')
    await expect(page.locator('.lead')).toContainText('100편 중에서는 59편')
    await expect(page.locator('.years .none')).toHaveText('41년 동안 0편')
    // 한 주 뒤의 답이 달라졌으면 그것도 숨기지 않는다.
    await expect(page.locator('main')).toContainText('16편 중 3편')
    await expect(page.locator('main')).toContainText('8월의 크리스마스')
    await expect(page.locator('.canon-row')).toBeVisible()
    await expect(page.locator('.canon-row rect')).toHaveCount(100)
    await expect(page.locator('.source a[href^="https://www.kmdb.or.kr/"]')).toHaveCount(2)
    await expect(page.locator('.source a[href$="/q/korean-films-all-time-ko"]')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  }
})
