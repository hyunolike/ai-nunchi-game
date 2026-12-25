import { expect, it } from 'vitest'
import { GUIDE, SAMPLE } from './guide'
import { play, question, type Round } from './rules'

it('안내에 적은 점수는 게임 규칙과 같다', () => {
  // 별 4개짜리 이름을 셋이 고르면 나누고, 혼자 고르면 2배다.
  expect(Math.max(1, Math.floor(SAMPLE.stars / SAMPLE.crowd))).toBe(SAMPLE.shared)
  expect(GUIDE).toContain(`${SAMPLE.shared}점`)
  // 네 AI가 「나」를 두 번째로 말해 아무도 노리지 않는 판을 실제 규칙으로 돌린다.
  const q = question('', [['가', '나'], ['가', '나'], ['다', '나'], ['다', '나'], ['라'], ['라']], ['마', '바'], 'x'), i = q.cards.findIndex(c => c.name === '나')
  const r = play({ question: q, turns: [], over: false, boost: 1 } as Round, i)
  expect(q.cards[i].ais).toHaveLength(SAMPLE.stars)
  expect(r.turns[0].gain).toBe(SAMPLE.alone)
})
