// 실제 게임 화면을 한 장면씩 멈춰 가며 찍는다. 배포용 dist를 vite preview로 띄운 뒤 실행한다.
// 예: node film/capture.mjs play 12, next 12, stills, world
import { chromium } from '@playwright/test'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { clock } from './clock.mjs'
const [clip, fps = '12'] = process.argv.slice(2), BASE = process.env.BASE ?? 'http://localhost:5183', OUT = `film/work/v3/${clip}`
const STEP = 1000 / 60, every = Math.round(60 / Number(fps))

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
const page = await context.newPage()
page.on('pageerror', e => console.log('오류', e.message))
await page.addInitScript(clock, '2026-12-24T03:30:00Z')
const still = async (name, options = {}) => { await page.screenshot({ path: `film/work/v3/${name}.png`, ...options }); console.log(name) }

/** 멈추지 않는 시계로 정해 둔 딱지를 실제로 눌러 게임을 한다. last면 마지막 결과 보기는 누르지 않는다. */
const run = async (p, play, last = false) => {
  const ready = re => p.waitForFunction(re => { const b = document.querySelector('#act'); b.classList.contains('skip') && b.click(); return !b.disabled && new RegExp(re).test(b.textContent) }, re, { polling: 100, timeout: 20000 })
  for (const names of play) {
    await p.waitForTimeout(700)
    for (const name of names) {
      if (/다음 판|결과/.test(await p.evaluate(() => document.querySelector('#act').textContent))) break
      await p.evaluate(n => [...document.querySelectorAll('.cards button')].find(b => b.firstChild.textContent === n).click(), name)
      await p.waitForTimeout(400); await ready('멈추기|다음 판|결과')
    }
    if (await p.evaluate(() => /멈추기/.test(document.querySelector('#act').textContent))) { await p.evaluate(() => document.querySelector('#act').click()); await p.waitForTimeout(200) }
    await ready('다음 판|결과'); if (last && names === play.at(-1)) return; await p.evaluate(() => document.querySelector('#act').click())
  }
}
/** 영상에 나오는 한 게임. 아깝게 2등을 하고, 마지막 판만 바꾸면 1등이 된다. */
const GAME = [['오징어 게임', '이상한 변호사 우영우', '지금 우리 학교는'], ['너의 이름은.'], ['늑대아이']]

if (clip === 'play' || clip === 'next') {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
  const marks = [], start = { t: 0 }
  let n = 0, tick = 0
  const frames = async seconds => { for (let i = 0; i < Math.round(seconds * 60); i++) { await page.evaluate(ms => __step(ms), STEP); if (tick++ % every === 0) await page.screenshot({ path: `${OUT}/${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 }) } }
  const mark = name => { marks.push({ name, at: tick / 60 }); console.log(name, (tick / 60).toFixed(2)) }
  const idle = async () => { for (let i = 0; i < 80; i++) if (!(await page.evaluate(() => document.querySelector('#act').disabled))) return; else await frames(1 / 10); throw new Error('8초가 지나도 끝나지 않음') }
  const at = async selector => page.evaluate(s => { const e = typeof s === 'string' ? document.querySelector(s) : [...document.querySelectorAll('.cards button')].find(b => b.firstChild.textContent === s.name), r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height } }, selector)
  const tap = async (name, selector) => { marks.push({ name, at: tick / 60, tap: await at(selector) }); console.log(name, (tick / 60).toFixed(2)); await page.evaluate(s => { (typeof s === 'string' ? document.querySelector(s) : [...document.querySelectorAll('.cards button')].find(b => b.firstChild.textContent === s.name)).click() }, selector) }
  await page.goto(BASE); await page.waitForTimeout(3200)
  if (clip === 'next') { await page.evaluate(() => document.querySelector('#quiz').click()); await page.waitForTimeout(500); await page.evaluate(() => document.querySelector('.themes [data-t="drama"]').click()); await page.waitForTimeout(800); await run(page, GAME, true); await page.waitForTimeout(300) }
  await page.evaluate(() => __hold())
  start.t = await page.evaluate(() => __now())
  if (clip === 'play') {
  // 첫 화면에서 「오늘의 문제」와 테마를 누르는 것부터 한 번에 찍는다. 게임 엔진은 미리 받아 둔다.
  await frames(2.4)
  await tap('오늘의 문제', '#quiz'); await page.waitForTimeout(200); await frames(1.6)
  await tap('테마', '.themes [data-t="drama"]'); await page.waitForTimeout(400)
  await frames(3.6)
  await tap('첫 딱지', { name: '오징어 게임' }); await frames(1); await idle(); mark('첫 결과 끝'); await frames(1.5)
  await tap('둘째 딱지', { name: '이상한 변호사 우영우' }); await frames(1); await idle(); mark('둘째 결과 끝'); await frames(1.3)
  await tap('셋째 딱지', { name: '지금 우리 학교는' }); await frames(1)
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!document.querySelector('.recap'))); i++) await frames(1 / 10)
  mark('복기'); await frames(5.6)
  } else {
  // 결과가 뜨는 순간부터, 아까운 판을 다르게 골라 비교를 보는 데까지
  await page.evaluate(() => document.querySelector('#act').click()); mark('결과')
  // 새 스티커가 붙고 고양이가 자란 모습까지 찍는다.
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!document.querySelector('.evolve.done'))); i++) await frames(1 / 20)
  mark('진화'); await frames(3.8)
  await tap('다르게', '#redo'); await page.waitForTimeout(400); await frames(2)
  await tap('다시 고른 딱지', { name: '인사이드 아웃' }); await frames(1); await idle(); mark('다시 고른 결과'); await frames(.7)
  await tap('멈추기', '#act'); await frames(.3)
  for (let i = 0; i < 60 && !(await page.evaluate(() => !!document.querySelector('.recap'))); i++) { await page.evaluate(() => document.querySelector('#act.skip')?.click()); await frames(1 / 10) }
  mark('비교'); await frames(3.6)
  }
  const places = await page.evaluate(() => Object.fromEntries(['.sheet', '.seats', '#say', '#recap', '.talk', '.whatif', '.duel'].map(s => { const r = document.querySelector(s)?.getBoundingClientRect(); return [s, r && { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }] })))
  const sound = (await page.evaluate(() => __sound)).map(e => ({ ...e, at: e.at - start.t / 1000 })).filter(e => e.at >= 0)
  writeFileSync(`${OUT}/meta.json`, JSON.stringify({ fps: 60 / every, frames: n, marks, places, sound }, null, 1))
  console.log('장면', n, '소리', sound.length)
} else if (clip === 'world') {
  // README의 영어판, 일본어판 그림. 12월 25일 문제로 실제 세 판을 하며 고른 직후, 한 판 정리, 결과를 찍는다.
  await browser.close()
  await Promise.all([['en', 'korea', 'Stray Kids'], ['ja', 'anime', 'NANA']].map(async ([lang, theme, name]) => {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] }), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'Asia/Seoul' })).newPage()
    p.on('pageerror', e => console.log('오류', e.message)); p.setDefaultTimeout(20000)
    const shot = k => p.screenshot({ path: `film/work/v3/${lang}-${k}.png` }), ready = () => p.waitForFunction(() => { const b = document.querySelector('#act'); b.classList.contains('skip') && b.click(); return !b.disabled }, null, { polling: 100 }), over = () => p.evaluate(() => !!document.querySelector('.recap'))
    await p.addInitScript(() => { const D = Date, gap = D.parse('2026-12-25T12:30:00+09:00') - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + gap) } static now() { return D.now() + gap } } })
    await p.goto(`${BASE}/${lang}/`); await p.locator(`.themes [data-t="${theme}"]`).tap(); await p.locator('.play.drawn').waitFor(); await p.waitForTimeout(900)
    for (let r = 0; r < 3; r++) {
      await (r ? p.locator('.cards button:enabled').nth(r) : p.locator('.cards button', { hasText: name })).tap(); await p.waitForTimeout(300); await ready(); await p.waitForTimeout(400); if (!r) await shot(1)
      if (!(await over())) { await p.locator('#act').tap(); await p.waitForTimeout(300); await ready(); await p.locator('.recap').waitFor() }
      await p.waitForTimeout(900); if (!r) await shot(2); await p.locator('#act').tap(); await p.waitForTimeout(900)
    }
    await p.locator('.result').waitFor(); await p.waitForTimeout(5000); await p.evaluate(() => scroll(0, 0)); await shot(3); await b.close(); console.log(lang)
  }))
} else {
  // 멈춘 화면들. 결과는 실제로 세 판을 해서 얻는다.
  const go = async (path, ms = 1500) => { await page.goto(BASE + path); await page.waitForTimeout(ms) }
  await go('/'); await page.evaluate(() => document.querySelector('#quiz').click()); await page.waitForTimeout(500); await page.evaluate(() => document.querySelector('.themes [data-t="drama"]').click()); await page.waitForTimeout(800)
  // 12월 24일 드라마·영화 문제로 나올 수 있는 한 게임. 실제로 눌러서 결과를 얻는다.
  await run(page, GAME)
  await page.waitForTimeout(5000); await page.evaluate(() => scroll(0, 0)); await still('result', { fullPage: true })
  // 실제로 보내는 도전장 주소를 받아, 친구가 다르게 고른 결과를 찍는다.
  await page.evaluate(() => { navigator.share = async d => { window.__link = d.url; window.__text = d.text } }); await page.evaluate(() => document.querySelector('#share').click()); await page.waitForTimeout(200)
  const link = await page.evaluate(() => window.__link); console.log(link, await page.evaluate(() => document.querySelector('.score').textContent + ' ' + document.querySelector('.result li.me b').textContent + ' ' + document.querySelector('.result h1').textContent))
  writeFileSync('film/work/v3/share.json', JSON.stringify(await page.evaluate(() => window.__text)))
  const friend = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' }), f = await friend.newPage()
  await f.addInitScript(clock, '2026-12-24T03:30:00Z'); await f.goto(link); await f.waitForTimeout(1200); await f.evaluate(() => document.querySelector('#start').click())
  await run(f, [['사랑의 불시착'], ['더 퍼스트 슬램덩크', '스즈메의 문단속'], ['클라우스']])
  await f.waitForTimeout(2500); await f.evaluate(() => { const r = document.querySelector('.duels').getBoundingClientRect(); scroll(0, scrollY + r.top - 60) }); await f.screenshot({ path: 'film/work/v3/friend.png' })
  const boxes = {}
  const rect = async (key, list) => { boxes[key] = await page.evaluate(l => l.flatMap(([s, i = 0]) => { const e = document.querySelectorAll(s)[i]; if (!e) return []; const r = e.getBoundingClientRect(); return [{ s, i, x: r.x, y: r.y + scrollY, w: r.width, h: r.height, text: e.textContent.trim().slice(0, 60), href: e.href }] }), list) }
  await go('/weekly/', 700); await rect('weekly', [['h1'], ['main h2', 0], ['main h2', 1], ['main h2', 2], ['main li', 0]]); await still('weekly', { fullPage: true })
  await go('/q/k-dramas-popular-globally-ko/', 700); await rect('q', [['h1'], ['main h2', 0], ['main h2', 1], ['main h2', 2], ['main h2', 3], ['main ol a', 0], ['a[href*="genrank.com"]', 0], ['a[href*="genrank.com/ko-kr/q"]', 0]]); await still('q', { fullPage: true })
  writeFileSync('film/work/v3/boxes.json', JSON.stringify(boxes, null, 1)); console.log(JSON.stringify(boxes))
}
if (browser.isConnected()) await browser.close()
