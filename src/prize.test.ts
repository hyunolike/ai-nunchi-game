import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { nextStep, prize, steps } from './prize'
import { dailyRounds, isDud, play, question, stop, type Round } from './rules'

const round = (answers: string[][], duds = ['꽝1', '꽝2']): Round => ({ question: question('q', answers, duds), turns: [], over: false, boost: 1, bonus: 3 })
const at = (r: Round, name: string) => r.question.cards.findIndex(c => c.name === name)
// 여섯 모두 가를 먼저 말하고, 나는 셋이, 다는 둘이 이어서 말했다.
const Q = [['가', '나'], ['가', '나'], ['가', '나'], ['가', '다'], ['가', '다'], ['가']]

describe('오늘은 이거', () => {
  it('혼자 맞힌 이름 가운데 가장 많은 AI가 말한 것을 고른다', () => {
    const a = round(Q), b = round(Q)
    expect(prize([stop(play(a, at(a, '다'))), stop(play(b, at(b, '나')))])).toMatchObject({ name: '나', stars: 3, alone: true })
  })
  it('겹친 이름만 골랐으면 아깝게 놓친 이름을 내민다', () => {
    const r = round(Q)
    expect(prize([stop(play(r, at(r, '가')))])).toMatchObject({ name: '나', alone: false })
  })
  it('꽝만 골라도 꽝을 권하지 않는다', () => {
    const r = round(Q)
    expect(prize([play(r, at(r, '꽝1'))])).toMatchObject({ name: '나', alone: false })
  })
  it('실제 문제에서 무엇을 골라도 AI가 말한 이름만 나온다', () => {
    for (const theme of ['food', 'drama', 'travel']) {
      const rounds = dailyRounds(LATEST.questions.filter(q => q.theme === theme), '2026-12-23', LATEST.week, 3)
      for (let i = 0; i < 8; i++) {
        const p = prize(rounds.map(r => stop(play(r, i))))!
        expect(isDud(p.round.question.cards.find(c => c.name === p.name)!)).toBe(false)
      }
    }
  })
  it('이야기에 맞는 곳에서 찾고, 이름을 주소에 안전하게 넣는다', () => {
    expect(nextStep('drama', '나의 아저씨').url).toBe('https://www.youtube.com/results?search_query=%EB%82%98%EC%9D%98%20%EC%95%84%EC%A0%80%EC%94%A8')
    expect(nextStep('travel', 'A&B').url).toBe('https://www.google.com/maps/search/?api=1&query=A%26B')
    expect(nextStep('apps', '당근').label).toBe('검색해 보기')
  })
  it('드라마와 영화는 볼 수 있는 곳을 먼저, 예고편을 그다음에 준다', () => {
    expect(steps('drama', '살인의 추억').map(x => [x.label, new URL(x.url).host])).toEqual([['볼 수 있는 곳', 'kinolights.com'], ['예고편 보기', 'www.youtube.com']])
    expect(steps('food', '떡볶이')).toEqual([nextStep('food', '떡볶이')])
  })
})
