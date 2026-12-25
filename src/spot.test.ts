import { describe, expect, it } from 'vitest'
import { LATEST, SPOTS } from './data'
import { pickSpot, spotBox } from './spot'

const playable = new Set(LATEST.questions.map(q => q.url!))
describe('첫 화면의 발견', () => {
  it('게임에 나오지 않는 질문을 먼저 고르고, 없으면 오늘 문제가 아닌 것을 고른다', () => {
    expect(playable.has(pickSpot(SPOTS, playable)!.slug)).toBe(false)
    const only = SPOTS.filter(s => playable.has(s.slug))
    expect(only.length).toBeGreaterThan(1)
    expect(pickSpot(only, playable, new Set([only[0].slug]))).toBe(only[1])
    expect(pickSpot(only, playable)).toBeUndefined()
  })
  it('측정 주, 견준 AI 수, 그 질문의 원문을 함께 보인다', () => {
    const s = pickSpot(SPOTS, playable)!, html = spotBox(s, LATEST.week)
    expect(html).toContain(`https://www.genrank.com/ko-kr/q/${s.slug}"`)
    expect(html).toContain(`AI ${s.of}곳`)
    expect(html).toMatch(/\d+월 \d+일 주/)
  })
})
