import { describe, expect, it } from 'vitest'
import { alike, bestLine, changes, focus, lesson, pairs, profiles, replay, splits, type Row } from './insight'
import { LATEST } from './data'
const QUESTIONS = LATEST.questions
import { dailyRounds, play, points, question, type Round } from './rules'

// AI 셋은 가, 둘은 나, 하나는 다를 첫째로 말한다. 라, 마는 꽝.
const said = [['가', '나'], ['가', '다'], ['가'], ['나', '가'], ['나'], ['다', '가']]
const round = (boost = 1): Round => ({ question: question('시험', said, ['라', '마']), turns: [], over: false, boost })
const at = (r: Round, name: string) => r.question.cards.findIndex(c => c.name === name)
const color = (i: number) => i % 4
const names = (r: Round, picks: number[]) => picks.map(i => r.question.cards[i].name)

describe('최선의 수', () => {
  it('손으로 센 답과 같다', () => {
    const r = round()
    // 별은 가 5, 나 3, 다 3. AI는 가 3명, 나 2명, 다 1명이 첫 차례에 몰려 모두 열린다.
    // 가: 5를 넷이 나눠 1점, 나: 3을 셋이 1점, 다: 3을 둘이 1점. 모두 1점이라 앞선 딱지를 고른다.
    expect(bestLine(r).score).toBe(1)
    expect(names(r, bestLine(r).picks)).toEqual(['가'])
    expect(bestLine(round(2)).score).toBe(2)
  })
  it('실제 문제에서 어떤 진행도 최선을 넘지 못하고, 최선의 수를 따라 하면 그 점수가 나온다', () => {
    for (const day of ['2026-12-20', '2026-12-24', '2026-12-26']) for (const r of dailyRounds(QUESTIONS, day, LATEST.week)) {
      const best = bestLine(r)
      expect(points(best.picks.reduce(play, r))).toBe(best.score)
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) expect(points([i, j].reduce(play, r))).toBeLessThanOrEqual(best.score)
    }
  })
  it('차례마다 다른 딱지를 골랐을 때의 점수를 돌려주고, 이미 열린 딱지는 비운다', () => {
    const first = (r: Round) => r.question.cards.findIndex(c => c.ais.length)
    const r = dailyRounds(QUESTIONS, '2026-12-24', LATEST.week).find(r => !play(r, first(r)).over)!, me = first(r), one = play(r, me)
    const rows = replay(one)
    expect(rows[0].gains[me]).toBe(one.turns[0].gain)
    expect(rows[0].gains.every(g => g !== null)).toBe(true)
    const next = one.question.cards.findIndex((c, i) => c.ais.length && i !== me && !one.turns[0].ais.includes(i))
    const two = replay(play(one, next))
    expect(two[1].gains[me]).toBeNull()
    expect(two[1].top).toBeGreaterThanOrEqual(two[1].gains[next]!)
  })
})

describe('한 문장 복기', () => {
  it('꽝을 고른 차례를 먼저 짚고, 같은 색을 노린 AI 수를 센다', () => {
    const r = play(round(), at(round(), '라')), x = lesson(r, color)!
    // 딱지 순서: 가 나 다 라 마. 라(색 3)를 노린 AI는 없다.
    expect(x).toMatchObject({ dud: true, gain: 0, near: 0, top: 1 })
  })
  it('겹친 사람 수에는 나도 들어간다', () => {
    const r = play(round(), at(round(), '가'))
    expect(lesson(r, color)).toMatchObject({ dud: false, people: 4, near: 3, missed: 0 })
    expect(lesson(round(), color)).toBeNull()
  })
})

describe('집중도와 성향', () => {
  const row = (slug: string, s: Row['said']): Row => ({ slug, text: slug, category: 'c', said: s })
  it('첫 선택이 몰린 수와 답한 수를 센다', () => {
    expect(focus(said)).toMatchObject({ n: 3, of: 6 })
    expect(focus(said).groups.map(g => [g.name, g.ais])).toEqual([['가', [0, 1, 2]], ['나', [3, 4]], ['다', [5]]])
    expect(focus([null, [], ['가'], null, null, null])).toMatchObject({ n: 1, of: 1 })
  })
  it('닮은 정도는 겹치는 이름 ÷ 합친 이름이다', () => {
    expect(alike(['가', '나'], ['가', '다'])).toBeCloseTo(1 / 3)
    expect(alike([], [])).toBe(0)
  })
  it('성향은 답한 질문만 세고, 대세가 없는 질문은 뺀다', () => {
    const p = profiles([row('a', said), row('b', [['가'], ['나'], null, null, null, null])])
    expect(p[0]).toMatchObject({ answered: 2, asked: 2, names: 3, length: 1.5 })
    // a에서 0번을 빼면 가 2, 나 2로 동률이라 세지 않는다. b는 남은 한 곳뿐이라 대세가 아니다.
    expect(p[0]).toMatchObject({ judged: 0, follow: 0 })
    // a에서 5번을 빼면 가 3, 나 2라 대세는 가인데 5번의 첫째는 다다.
    expect(p[5]).toMatchObject({ judged: 1, follow: 0, lone: 0 })
    expect(p[1].lone).toBe(1)
  })
  it('두 곳 모두 답한 질문으로만 짝을 견준다', () => {
    const all = pairs([row('a', [['가'], ['가'], null, ['나'], null, null])])
    expect(all[0]).toEqual({ a: 0, b: 1, value: 1, of: 1 })
    expect(all.find(p => p.a === 0 && p.b === 2)!.of).toBe(0)
  })
  it('첫 선택이 갈린 질문을 앞에 둔다', () => {
    const apart = row('apart', [['가'], ['나'], ['다'], ['라'], ['마'], ['바']])
    expect(splits([row('a', said), apart]).map(s => s.row.slug)).toEqual(['apart', 'a'])
  })
  it('주별 변화는 두 주 모두 답한 AI만 센다', () => {
    const was = row('a', [['가'], ['가'], ['가'], null, ['나'], ['나']]), now = row('a', [['나'], ['가'], ['가', '나'], ['나'], null, ['나']])
    const { ais, moves } = changes([was], [now, row('new', said)])
    expect(ais.map(a => a.of)).toEqual([1, 1, 1, 0, 0, 1])
    expect(ais[0].first).toBe(1)
    expect(ais[2].kept).toBeCloseTo(0.5)
    expect(moves).toEqual([{ row: now, name: '나', from: 1, to: 3, of: 4 }, { row: now, name: '가', from: 3, to: 2, of: 4 }])
  })
})
