// 소개 영상에 쓰는 손가락 눈치게임을 실제로 하며 한 장면씩 찍는다. 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다.
// node film/finger.mjs 0 3   → 세 조각 가운데 0번째만 찍는다. 여러 개를 함께 돌리면 빠르다. 인자가 없으면 모두 찍는다.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { clock } from './clock.mjs'
const [part = 0, parts = 1] = process.argv.slice(2).map(Number), BASE = 'http://localhost:5183', W = 'film/work/v4', STEP = 1000 / 60
/** 12월 27일 주의 문제에서 이 이야기가 나오는 씨앗. 첫 판: 더 글로리, 오징어 게임, 사랑의 불시착 순서로 지나간다. */
const SEED = 1798542000096, FIRST = '글로벌하게 가장 인기 있는 K-드라마는?'
/** 판마다 [작품, 손을 떼는 사람들, 작품이 나오고 떼기까지의 초]. 둘째와 셋째 판은 셋 다 AI가 말하지 않은 이름을 골라 0점이고, 영상에는 나오지 않는다. */
const ROUNDS = [[['오징어 게임', [0, 2], 1.1], ['사랑의 불시착', [1], 1.7]], [['코코', [0, 1, 2], .3]], [['갯마을 차차차', [0, 1, 2], .3]]]

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const context = await browser.newContext({ viewport: { width: 390, height: 660 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['clipboard-read', 'clipboard-write'] })
const page = await context.newPage()
page.on('pageerror', e => { console.log('오류', e.message); process.exit(1) })
await page.addInitScript(() => { Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); Object.defineProperty(navigator, 'share', { value: undefined }) })
await page.addInitScript(clock, '2026-12-29T11:00:00Z')
const cdp = await context.newCDPSession(page)

let clip = '', n = 0, tick = 0, marks = [], from = 0
const begin = async id => { clip = id; n = tick = 0; marks = []; from = await page.evaluate(() => __now()); mkdirSync(`${W}/${id}`, { recursive: true }) }
/** 시계를 넘긴다. clip이 있으면 찍고, 없으면 지나가기만 한다. */
const go = async seconds => {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    await page.evaluate(ms => __step(ms), STEP); tick++
    if (!clip) continue
    if (Math.floor(n / 30) % parts === part) await page.screenshot({ path: `${W}/${clip}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 })
    n++
  }
}
const until = async (f, arg, most = 12) => { for (let i = 0; i < most * 30; i++) { if (await page.evaluate(f, arg)) return; await go(1 / 30) } throw new Error('기다리던 장면이 나오지 않았습니다.') }
const mark = (name, more = {}) => { marks.push({ name, at: tick / 60, ...more }); if (!part && clip) console.log(clip, name, (tick / 60).toFixed(2)) }
const end = async () => {
  const sound = (await page.evaluate(() => __sound)).map(e => ({ ...e, at: e.at - from / 1000 })).filter(e => e.at >= 0)
  if (!part) writeFileSync(`${W}/${clip}/meta.json`, JSON.stringify({ fps: 60, frames: n, marks, sound }, null, 1))
  clip = ''
}
const middle = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, s)
const tap = async (name, s) => { mark(name, { tap: await middle(s) }); await page.evaluate(s => document.querySelector(s).click(), s) }
const title = name => [name => document.querySelector('b.title:not(.flip)')?.textContent === name, name]

await page.goto(BASE); await page.waitForTimeout(2500)
await page.evaluate(() => __hold())
await begin('play')
await go(1.4)
await page.evaluate(x => { window.__day = x }, SEED); await tap('3명', '[data-people="3"]'); await page.evaluate(() => { delete window.__day }); await page.waitForTimeout(300)
if (await page.locator('p.q:not(.flip)').textContent() !== FIRST) throw new Error('첫 질문이 다릅니다.')
for (const [r, turns] of ROUNDS.entries()) {
  await go(.5)
  const at = await Promise.all([0, 1, 2].map(async id => ({ ...await middle(`[data-p="${id}"]`), id })))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at })
  at.forEach(({ id, x, y }) => mark(`올림 ${id}`, { hold: { id, x, y } }))
  for (const [name, who, after] of turns) {
    await until(...title(name), 20); mark(name); await go(after)
    for (const p of who) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [at[p]] }); mark(`뗌 ${p}`); await go(.18) }
  }
  if (!r) {
    await until(() => !!document.querySelector('.open')); mark('공개')
    await until(() => !!document.querySelector('.film.shared')); mark('겹침')
    await until(() => !!document.querySelector('.film.solo')); mark('혼자')
    await until(() => !!document.querySelector('.flipped')); mark('표'); await go(4); await end()
  } else await until(() => !!document.querySelector('.flipped'), null, 40)
  if (r < 2) await page.evaluate(() => document.querySelector('#on').click())
}
// 본 사람은 손 떼기. 두 편은 누가 봤고 셋째 편은 아무도 안 봤다.
await begin('seen')
await page.evaluate(() => document.querySelector('#on').click()); await go(.5)
const paws = await Promise.all([0, 1, 2].map(async id => ({ ...await middle(`[data-p="${id}"]`), id })))
const press = async who => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: who.map(p => paws[p]) }); who.forEach(p => mark(`올림 ${p}`, { hold: { id: p, x: paws[p].x, y: paws[p].y } })) }
await press([0, 1, 2])
for (const [who, after] of [[[2], .9], [[0, 1], .7], [[], 0]]) {
  await until(() => document.querySelector('b.title:not(.flip)').textContent !== '?'); mark(await page.locator('b.title:not(.flip)').textContent()); await go(after)
  for (const p of who) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [paws[p]] }); mark(`뗌 ${p}`); await go(.15) }
  if (!who.length) break
  await until(() => document.querySelector('b.title:not(.flip)').textContent === '?'); mark('다음 후보'); await go(.5); await press(who)
}
await until(() => !!document.querySelector('.film.solo')); mark('아무도'); await until(() => !!document.querySelector('.gift')); mark('끝'); await end()
await begin('gift')
mark('결과')
await go(2.6); await tap('보내기', '#ask'); await page.waitForTimeout(200); await go(2.6); await end()
if (!part) {
  // 첫 화면의 발견을 화면 가운데에 두고 찍는다.
  const still = await (await browser.newContext({ viewport: { width: 390, height: 660 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR' })).newPage()
  await still.goto(BASE); await still.locator('.spot.gap').waitFor(); await still.evaluate(() => document.fonts.ready); await still.waitForTimeout(1500)
  await still.evaluate(() => { const r = document.querySelector('.spot.gap').getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }) }); await still.waitForTimeout(300); await still.screenshot({ path: `${W}/fact.png` })
}
await browser.close()
