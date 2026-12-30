// 소개 영상에 쓰는 「본 영화 지우기」와 「문방구 미니카」를 실제로 하며 찍는다. 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다.
// node --experimental-strip-types film/first.mjs erase
// node --experimental-strip-types film/first.mjs race 0 2   → 두 조각 가운데 0번째
import { camera } from './camera.mjs'
import { aimOf, drive, finger, nextFork, place, start, told, want } from './race-drive.mjs'
const [what, ...n] = process.argv.slice(2), [part = 0, parts = 1] = n.map(Number)
const { browser, page, begin, go, mark, end, tap, touch } = await camera(part, parts)
await begin(what)
if (what === 'erase') {
  await go(1.6)
  for (const [name, wait] of [['기생충', .7], ['살인의 추억', .7], ['8월의 크리스마스', 2.6]]) { await tap(name, `.erase [data-film="${name}"]`); await go(wait) }
  // 나온 영화도 봤다고 하면 다음 영화가 나온다.
  await tap('봤어요', '#saw'); await go(3); await end()
} else {
  /** race-drive.mjs가 찾은 판. 첫 갈림길에서 로봇 다섯이 「신라면 더 레드」로 몰리고 가운데 길이 빈다. */
  const DAY = 1798542000544
  await go(.6)
  await page.evaluate(d => { window.__day = d; window.__luck = Math.random; Math.random = () => .5 }, DAY); await tap('출발', '#race')
  // 경주 코드는 누른 뒤에 받아 오므로, 판이 만들어질 때까지 씨앗을 붙들어 둔다.
  await page.waitForSelector('.race canvas'); await page.evaluate(() => { delete window.__day; Math.random = window.__luck }); await page.waitForTimeout(300)
  // 게임과 같은 규칙으로 함께 달리며 손가락을 옮긴다. 카운트다운이 끝나면 움직인다.
  const r = start(`${DAY}/0.5`), speed = []; let px = 195, on = false, rank = 7, heard = ''
  await go(1 / 60); await touch('touchStart', [{ x: px, y: 560, id: 0 }]); mark('올림', { hold: { id: 0, x: px, y: 560 } })
  for (let i = 0; i < 3600 && !r.done; i++) {
    if (!on) { on = await page.evaluate(() => document.querySelector('#shout').textContent === '출발!'); if (on) { mark('시작'); on = 1 } }
    if (on) {
      const to = finger(px, want(r, aimOf(px))); if (to !== px) { px = to; await touch('touchMove', [{ x: px, y: 560, id: 0 }]) }
      for (const _ of [0, 1]) { drive(r, aimOf(px), 1 / 120); for (const e of r.events) if (e !== 'bump') mark(e, { place: place(r) }) }
      // 화면에서는 로봇이 길을 정할 때와 앞지를 때 소리가 난다.
      const f = nextFork(r), n = f ? told(r, f).length : 0, key = `${r.forks.indexOf(f)}/${n}`, now = place(r)
      if (n && key !== heard) mark('정함', { n }); heard = key
      if (now < rank && r.t > 1) mark('앞지름', { place: now }); rank = now
    }
    await go(1 / 60, r.t < 7.5 || r.t > 32.5); speed.push([Math.round(r.me.v), px])
    if (i % 300 === 299) { const seen = await page.evaluate(() => document.querySelector('#place').textContent + document.querySelector('#time').textContent); if (seen !== `${place(r)}등${r.t.toFixed(1)}초`) console.log('다름', seen, `${place(r)}등${r.t.toFixed(1)}초`) }
  }
  await touch('touchEnd', []); mark('뗌 0'); await go(3.5)
  console.log(await page.evaluate(() => document.querySelector('#panel').innerText.slice(0, 120))); await end({ speed })
}
await browser.close()
