import { expect, test } from 'vitest'
import { backway } from './back'

/** 뒤로 가기는 브라우저처럼 나중에 일어난다. */
function browser(state: unknown = null) {
  const list: unknown[] = [state], later: (() => void)[] = []
  let heard = () => {}
  const h = { get state() { return list.at(-1) }, pushState: (s: unknown) => { list.push(s) }, back: () => { later.push(() => { list.pop(); heard() }) } }
  return { h, list, hear: (f: () => void) => { heard = f }, run: () => { while (later.length) later.shift()!() } }
}

test('게임 중에 뒤로 가면 첫 화면이 되고, 기록은 처음 하나만 남는다', () => {
  const b = browser(); let homes = 0
  const way = backway(b.h, b.hear, () => { homes++; way.leave() })
  way.enter(); way.enter()
  expect(b.list).toHaveLength(2)
  b.h.back(); b.run()
  expect([homes, b.list.length]).toEqual([1, 1])
})
test('단추로 첫 화면에 오면 쌓아 둔 기록을 지운다', () => {
  const b = browser(); let homes = 0
  const way = backway(b.h, b.hear, () => { homes++ })
  way.enter(); way.leave(); b.run()
  expect([homes, b.list.length]).toEqual([0, 1])
})
test('기록을 지우는 사이에 다시 들어가도 게임에 머문다', () => {
  const b = browser(); let homes = 0
  const way = backway(b.h, b.hear, () => { homes++ })
  way.enter(); way.leave(); way.enter(); b.run()
  expect([homes, b.list.length]).toEqual([0, 2])
  b.h.back(); b.run()
  expect([homes, b.list.length]).toEqual([1, 1])
})
test('게임 중에 새로 고쳤으면 남은 기록을 지운다', () => {
  const b = browser(); b.h.pushState({ game: true })
  backway(b.h, b.hear, () => {}); b.run()
  expect(b.list).toHaveLength(1)
})
