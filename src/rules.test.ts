import { describe, expect, it } from 'vitest'
import { ROUNDS, SWEEP, busted, dailyRounds, isDud, nickname, open, points, readChallenge, swept, total } from './rules'
import { SAMPLE } from './sample'

const fresh = () => dailyRounds(SAMPLE, '2026-12-24')
const hits = (r: ReturnType<typeof fresh>[0]) => r.question.cards.flatMap((c, i) => (isDud(c) ? [] : [i]))
const dud = (r: ReturnType<typeof fresh>[0]) => r.question.cards.findIndex(isDud)

describe('규칙', () => {
  it('같은 날은 같은 문제, 다른 날은 다른 문제다', () => {
    expect(fresh()).toEqual(fresh())
    expect(fresh()).not.toEqual(dailyRounds(SAMPLE, '2026-12-25'))
    expect(new Set(fresh().map(r => r.question.text)).size).toBe(ROUNDS)
  })
  it('예시 문제는 모두 카드 여덟 장에 꽝이 두 장이다', () => {
    for (const q of SAMPLE) {
      expect(q.cards).toHaveLength(8)
      expect(q.cards.filter(isDud)).toHaveLength(2)
      for (const c of q.cards) expect(new Set(c.ais).size).toBe(c.ais.length)
    }
  })
  it('말한 AI 수만큼 점수가 쌓이고 같은 카드는 두 번 세지 않는다', () => {
    const r = fresh()[0], [a, b] = hits(r)
    const next = open(open(open(r, a), a), b)
    expect(points(next)).toBe(r.question.cards[a].ais.length + r.question.cards[b].ais.length)
    expect(next.over).toBe(false)
  })
  it('꽝이면 점수가 사라지고 판이 끝난다', () => {
    const r = fresh()[0], end = open(open(r, hits(r)[0]), dud(r))
    expect([points(end), busted(end), end.over]).toEqual([0, true, true])
    expect(open(end, hits(r)[1])).toBe(end)
  })
  it('꽝 없이 모두 열면 보너스를 받고 끝난다', () => {
    const r = fresh()[0], end = hits(r).reduce(open, r)
    expect([points(end), swept(end), end.over]).toEqual([21 + SWEEP, true, true])
  })
  it('별명은 결과를 따른다', () => {
    const all = fresh().map(r => open(r, dud(r)))
    expect(total(all)).toBe(0)
    expect(nickname(all)).toBe('꽝 수집가')
    expect(nickname(fresh().map(r => hits(r).reduce(open, r)))).toBe('AI 속마음 탐지기')
  })
  it('도전장 주소의 이상한 값은 버린다', () => {
    const read = (s: string) => readChallenge(s, '2026-12-24')
    expect(read('?d=2026-12-20&s=31')).toEqual({ day: '2026-12-20', rival: 31 })
    expect(read('')).toEqual({ day: '2026-12-24', rival: null })
    expect(read('?d=2027-01-01&s=31')).toEqual({ day: '2026-12-24', rival: null })
    expect(read('?d=2026-12-20&s=9999').rival).toBeNull()
    expect(read('?d=2026-12-20&s=<b>').rival).toBeNull()
    expect(read('?d=2026-13-99&s=1').rival).toBeNull()
  })
})
