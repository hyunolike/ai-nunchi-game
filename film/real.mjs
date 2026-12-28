// README의 docs/images/real.jpg, phone.jpg와 screens.jpg의 첫 화면을 찍는다. 실제로 눌러서 얻은 화면이고 점수를 만들어 넣지 않는다.
// 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다: node film/real.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
const OUT = 'film/work/v3', BASE = process.env.BASE ?? 'http://localhost:5183', book = JSON.parse(readFileSync('src/records.json', 'utf8'))
/** 12월 27일 주의 문제가 열려 있는 날 */
const DAY = '2026-12-30T12:30:00+09:00'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const open = async () => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', reducedMotion: 'reduce' })).newPage()
  page.on('pageerror', e => { throw e })
  await page.addInitScript(day => { const D = Date, gap = D.parse(day) - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + gap) } static now() { return D.now() + gap } } }, DAY)
  return page
}
/** 바라는 질문이 첫 판에 나올 때까지 다시 연다. */
const until = async (page, text) => {
  for (let n = 0; n < 150; n++) {
    await page.goto(BASE); await page.locator('#real').tap()
    if ((await page.locator('.asked-ai').textContent()).includes(`“${text}”`)) return page.evaluate(() => document.fonts.ready)
  }
  throw new Error(`「${text}」가 나오지 않았습니다.`)
}
/** 실제 기록이 작은 이름부터 n장을 지운다. */
const strike = async (page, slug, n) => {
  const { source, names } = book.questions[slug], value = name => book.values[source][names[name]].value
  const left = (await page.locator('.choices button:not(.gone) b').allTextContents()).sort((a, b) => value(a) - value(b)).slice(0, n)
  for (const name of left) { await page.locator('.choices button', { has: page.getByText(name, { exact: true }) }).tap(); await page.locator('#keep:enabled, .flipped').first().waitFor(); await page.waitForTimeout(400) }
}
const shot = async (page, name) => { await page.screenshot({ path: `${OUT}/${name}.png` }); console.log(name) }

await Promise.all([
  (async () => {
    const page = await open(), slug = 'airlines-overall-ko'
    await until(page, '최고의 항공사는 어디인가요?')
    await strike(page, slug, 3); await shot(page, 'real-1')
    await strike(page, slug, 2); await page.locator('.flipped').waitFor(); await page.waitForTimeout(500); await shot(page, 'real-2')
  })(),
  (async () => {
    const page = await open()
    await until(page, '겨울에 따뜻하게 여행할 수 있는 나라 어디야?')
    await strike(page, 'travel-countries-best-general-5', 4); await shot(page, 'real-3')
  })(),
  (async () => { const page = await open(); await page.goto(BASE); await page.waitForTimeout(1500)
    // 첫 추천이 가장 많은 세 편을 지운 모습
    for (const n of [0, 1, 2]) await page.locator('.erase [data-film]').nth(n).tap()
    await shot(page, 'home')
    // 「이번 주 발견」이 다 보이게 내린다.
    await page.getByText('이번 주 발견').first().evaluate(e => { let box = e; while (!/출처/.test(box.textContent)) box = box.parentElement; scrollTo({ top: scrollY + box.getBoundingClientRect().bottom - innerHeight + 16, behavior: 'instant' }) }); await page.waitForTimeout(400); await shot(page, 'home-week')
  })(),
])
await browser.close()
