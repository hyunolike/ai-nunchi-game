import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { PARTY_CARDS, chosen, partyQuestions, show, sums, trim, winners } from './party'
import { isDud, question, seeded } from './rules'

// 가는 여섯, 나는 셋, 다는 둘이 말했고 로봇은 모두 가로 몰린다.
const q = question('q', [['가', '나'], ['가', '나'], ['가', '나'], ['가', '다'], ['가', '다'], ['가']], ['꽝'])
const at = (n: string) => q.cards.findIndex(c => c.name === n)

describe('여럿이 하는 판', () => {
  it('혼자면 두 배, 사람끼리 겹쳐도 나누고, 로봇과 겹치면 로봇까지 센다', () => {
    expect(show(q, [at('나'), at('다'), at('가')], 1).gains).toEqual([6, 4, 1])
    expect(show(q, [at('나'), at('나')], 1).gains).toEqual([1, 1])
    expect(show(q, [at('나'), at('다')], 2).gains).toEqual([12, 8])
  })
  it('꽝이거나 딱지 밖에 있으면 0점이다', () => {
    expect(show(q, [at('꽝'), null], 1).gains).toEqual([0, 0])
  })
  it('비기면 함께 이긴다', () => {
    const s = [show(q, [at('나'), at('다'), null], 1), show(q, [at('다'), at('나'), null], 1)]
    expect(sums(s, 3)).toEqual([10, 10, 0])
    expect(winners(sums(s, 3))).toEqual([0, 1])
  })
  it('이긴 사람이 가장 크게 얻은 이름을 내밀고, 아무도 못 얻으면 많이 말한 이름을 내민다. 꽝은 아니다', () => {
    expect(chosen([show(q, [at('나'), at('다')], 1)], 2)).toMatchObject({ name: '나', stars: 3, by: 0 })
    expect(chosen([show(q, [at('꽝'), null], 1)], 2)).toMatchObject({ name: '가', stars: 6, by: null })
  })
  it('실제 문제는 여섯 장이고 꽝은 하나이며, 로봇의 순서를 지어내지 않는다', () => {
    for (const x of LATEST.questions) {
      const t = trim(x, seeded('a')), names = t.cards.map(c => c.name)
      expect(names).toHaveLength(PARTY_CARDS)
      expect(t.cards.filter(isDud)).toHaveLength(1)
      t.answers.forEach((l, k) => expect(l).toEqual(x.answers[k].filter(n => names.includes(n))))
    }
  })
  it('오늘의 문제를 빼고 서로 다른 세 문제를 낸다', () => {
    const drama = LATEST.questions.filter(x => x.theme === 'drama'), skip = new Set(drama.slice(0, 3).map(x => x.url!))
    const got = partyQuestions(drama, 's', skip).map(x => x.url!)
    expect(new Set(got).size).toBe(3)
    expect(got.some(u => skip.has(u))).toBe(false)
  })
})
