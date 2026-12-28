import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { agreement, grouped, guide, steady, twins } from '../src/findings'
import { changed, kept, rowsOf, weeks } from '../scripts/facts.mjs'

const row = (slug: string, category: string, ...firsts: (string | null)[]) => ({ slug, category, text: slug, said: firsts.map(f => (f ? [f] : null)) })

describe('한 주 뒤에도 같은 말을 할까', () => {
  const week = (of: number, changed: number, unsure: number) => ({ firsts: [{ of, changed, unsure }, { of: 10, changed: 1, unsure: 0 }] })
  it('확인한 주만 더하고, 가릴 수 없던 것은 따로 센다', () => {
    expect(steady([{ firsts: null }, week(10, 4, 2), week(30, 6, 1)])).toEqual({ weeks: 2, of: 60, changed: 12, unsure: 3, ais: [{ k: 0, of: 40, changed: 10 }, { k: 1, of: 20, changed: 2 }] })
  })
})
describe('의견이 모이는 질문', () => {
  const rows = [row('a', 'x', '가', '가', '가', '가', '가', '가'), row('b', 'x', '가', '가', '가', '나', '다', '라'), row('c', 'y', '가', '나', '다', '라', '마', '바'), row('d', 'y', '가', '가', null, null, null, null)]
  it('답한 AI가 다섯 곳이 안 되는 질문은 세지 않는다', () => {
    expect(agreement(rows).total).toBe(3)
    expect(agreement(rows).all).toBe(1)
    expect(agreement(rows).none).toBe(1)
  })
  it('분야마다 가장 많이 겹친 첫 이름의 비율을 평균 낸다', () => {
    expect(agreement(rows, 1).cats).toEqual([{ category: 'x', of: 2, value: 0.75 }, { category: 'y', of: 1, value: 1 / 6 }])
    expect(agreement(rows, 2).cats.map(c => c.category)).toEqual(['x'])
  })
})
describe('나와 닮은 AI', () => {
  const firsts = [['가', '나', '가'], ['가', '나', '다']]
  it('첫 대답이 같은 횟수로 줄 세운다', () => {
    expect(twins(['나', '나'], firsts).map(x => [x.k, x.n, x.top])).toEqual([[1, 2, true], [0, 0, false], [2, 0, false]])
    expect(twins(['가', '다'], firsts).map(x => [x.k, x.n, x.top])).toEqual([[2, 2, true], [0, 1, false], [1, 0, false]])
  })
  it('횟수가 같으면 다른 AI가 덜 말한 답이 겹친 쪽이 앞선다', () => {
    expect(twins(['가', '나'], firsts).map(x => [x.k, x.n, x.top])).toEqual([[1, 1, true], [0, 1, false], [2, 1, false]])
  })
  it('그래도 같으면 함께 1등이다', () => {
    expect(twins(['가'], firsts).filter(x => x.top).map(x => x.k)).toEqual([0, 2])
  })
})
describe('항공사를 말한 AI', () => {
  const { grades, also } = JSON.parse(readFileSync('data/records/ontime.json', 'utf8')) as { grades: Record<string, string>; also: Record<string, string[]> }
  const said = rowsOf('2026-12-20').find(r => r.slug === 'travel-airlines-best-general')!.said
  it('평가표는 국적사 11곳과 외항사 44곳이다', () => expect(Object.keys(grades)).toHaveLength(55))
  it('다른 표기를 묶고, 한 AI는 한 번만 센다', () => {
    const by = grouped(said, also)
    expect(by.get('델타항공')).toBe(4)
    expect(by.get('제주항공')).toBe(4)
    expect(by.get('전일본공수')).toBe(1)
    expect(by.has('델타 항공')).toBe(false)
    expect(by.has('에어마카오항공')).toBe(false)
  })
})

describe('질문마다 한 주 뒤에도 같았는지', () => {
  it('질문별로 나눠 세도 AI별 합계와 같다', () => {
    const all = [...kept().values()], total = steady(weeks.map(changed)), sum = (k: 'of' | 'changed' | 'unsure') => all.reduce((n, x) => n + x[k], 0)
    expect([sum('of'), sum('changed'), sum('unsure')]).toEqual([total.of, total.changed, total.unsure])
  })
})
describe('분야별 사용법', () => {
  const rows = [row('a', 'x', '가', '가', '가', '가', '나', '다'), row('b', 'y', '가', '가', '가', '나', '다', '라'), row('c', 'z', '가', '가', '나', '다', '라', '마'), row('d', 'w', '가', null, null, null, null, null)]
  const past = new Map([['a', { of: 20, changed: 4, unsure: 1 }], ['b', { of: 10, changed: 4, unsure: 0 }], ['c', { of: 9, changed: 9, unsure: 3 }]])
  const by = Object.fromEntries(guide(rows, past).map(g => [g.category, g]))
  it('겹친 정도로 모임, 반반, 갈림을 나눈다', () => expect([by.x.kind, by.y.kind, by.z.kind]).toEqual(['모임', '반반', '갈림']))
  it('비교가 열 번이 안 되면 바뀌는 정도를 말하지 않는다', () => expect([by.x.turn, by.y.turn, by.z.turn]).toEqual(['같음', '자주', null]))
  it('답한 AI가 다섯 곳이 안 되는 질문만 있으면 빼고, 많이 모인 분야부터 놓는다', () => expect(guide(rows, past).map(g => g.category)).toEqual(['x', 'y', 'z']))
})
