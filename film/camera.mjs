// 게임을 실제로 하며 한 장면씩 찍는 카메라. finger.mjs와 first.mjs가 함께 쓴다. 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { clock } from './clock.mjs'
export const BASE = 'http://localhost:5183', W = 'film/work/v5'
/** 여러 조각을 함께 돌려 나눠 찍는다. part번째 조각만 그림을 남기고, 0번째가 기록도 남긴다. */
export async function camera(part = 0, parts = 1, { url = BASE, height = 660, work = W } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
  const context = await browser.newContext({ viewport: { width: 390, height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.on('pageerror', e => { console.log('오류', e.message); process.exit(1) })
  await page.addInitScript(() => { Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); Object.defineProperty(navigator, 'share', { value: undefined }) })
  await page.addInitScript(clock, '2026-12-29T11:00:00Z')
  const cdp = await context.newCDPSession(page)
  let clip = '', n = 0, tick = 0, marks = [], from = 0
  const begin = async id => { clip = id; n = tick = 0; marks = []; from = await page.evaluate(() => __now()); mkdirSync(`${work}/${id}`, { recursive: true }) }
  /** 시계를 넘긴다. clip이 있으면 찍고, 없으면 지나가기만 한다. shoot이 false면 자리만 비워 둔다. */
  const go = async (seconds, shoot = true) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      await page.evaluate(ms => __step(ms), 1000 / 60); tick++
      if (!clip) continue
      if (shoot && Math.floor(n / 30) % parts === part) await page.screenshot({ path: `${work}/${clip}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 })
      n++
    }
  }
  const until = async (f, arg, most = 12) => { for (let i = 0; i < most * 30; i++) { if (await page.evaluate(f, arg)) return; await go(1 / 30) } throw new Error('기다리던 장면이 나오지 않았습니다.') }
  const mark = (name, more = {}) => { marks.push({ name, at: tick / 60, ...more }); if (!part && clip) console.log(clip, name, (tick / 60).toFixed(2)) }
  const end = async (more = {}) => {
    const sound = (await page.evaluate(() => __sound)).map(e => ({ ...e, at: e.at - from / 1000 })).filter(e => e.at >= 0)
    if (!part) writeFileSync(`${work}/${clip}/meta.json`, JSON.stringify({ fps: 60, frames: n, marks, sound, ...more }, null, 1))
    clip = ''
  }
  const middle = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, s)
  const tap = async (name, s) => { mark(name, { tap: await middle(s) }); await page.evaluate(s => document.querySelector(s).click(), s) }
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await page.goto(url); await page.waitForTimeout(2500); await page.evaluate(() => __hold())
  return { browser, page, begin, go, until, mark, end, middle, tap, touch }
}
