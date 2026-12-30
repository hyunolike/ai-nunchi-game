// 소개 영상에 쓰는 손가락 눈치게임을 실제로 하며 한 장면씩 찍는다. 배포용 dist를 vite preview --port 5183으로 띄운 뒤 실행한다.
// node film/finger.mjs 0 3   → 세 조각 가운데 0번째만 찍는다. 여러 개를 함께 돌리면 빠르다. 인자가 없으면 모두 찍는다.
import { camera } from './camera.mjs'
const [part = 0, parts = 1] = process.argv.slice(2).map(Number)
/** 12월 27일 주의 문제에서 이 이야기가 나오는 씨앗. 첫 판: 더 글로리, 오징어 게임, 사랑의 불시착 순서로 지나간다. */
const SEED = 1798542000096, FIRST = '글로벌하게 가장 인기 있는 K-드라마는?'
/** 판마다 [작품, 손을 떼는 사람들, 작품이 나오고 떼기까지의 초]. 둘째와 셋째 판은 셋 다 AI가 말하지 않은 이름을 골라 0점이고, 영상에는 나오지 않는다. */
const ROUNDS = [[['오징어 게임', [0, 2], 1.1], ['사랑의 불시착', [1], 1.7]], [['코코', [0, 1, 2], .3]], [['갯마을 차차차', [0, 1, 2], .3]]]

const { browser, page, begin, go, until, mark, end, middle, tap, touch } = await camera(part, parts)
const title = name => [name => document.querySelector('b.title:not(.flip)')?.textContent === name, name]

await begin('play')
await go(1.4)
await page.evaluate(x => { window.__day = x }, SEED); await tap('3명', '[data-people="3"]'); await page.evaluate(() => { delete window.__day }); await page.waitForTimeout(300)
if (await page.locator('p.q:not(.flip)').textContent() !== FIRST) throw new Error('첫 질문이 다릅니다.')
for (const [r, turns] of ROUNDS.entries()) {
  await go(.5)
  const at = await Promise.all([0, 1, 2].map(async id => ({ ...await middle(`[data-p="${id}"]`), id })))
  await touch('touchStart', at)
  at.forEach(({ id, x, y }) => mark(`올림 ${id}`, { hold: { id, x, y } }))
  for (const [name, who, after] of turns) {
    await until(...title(name), 20); mark(name); await go(after)
    for (const p of who) { await touch('touchEnd', [at[p]]); mark(`뗌 ${p}`); await go(.18) }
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
const press = async who => { await touch('touchStart', who.map(p => paws[p])); who.forEach(p => mark(`올림 ${p}`, { hold: { id: p, x: paws[p].x, y: paws[p].y } })) }
await press([0, 1, 2])
for (const [who, after] of [[[2], .9], [[0, 1], .7], [[], 0]]) {
  await until(() => document.querySelector('b.title:not(.flip)').textContent !== '?'); mark(await page.locator('b.title:not(.flip)').textContent()); await go(after)
  for (const p of who) { await touch('touchEnd', [paws[p]]); mark(`뗌 ${p}`); await go(.15) }
  if (!who.length) break
  await until(() => document.querySelector('b.title:not(.flip)').textContent === '?'); mark('다음 후보'); await go(.5); await press(who)
}
await until(() => !!document.querySelector('.film.solo')); mark('아무도'); await until(() => !!document.querySelector('.gift')); mark('끝'); await go(1.6); await end()
await browser.close()
