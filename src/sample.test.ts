import { describe, expect, it } from 'vitest'
import raw from './data.json'
import { question } from './rules'
import { sampleBox, sampleRound } from './sample'

const all = raw.questions.map(q => ({ ...question(q.text, q.answers as string[][], q.duds, q.slug), theme: q.theme })), names = ['Claude', 'Gemini', 'GPT-6', '구글', '네이버', '브리핑']
describe('첫 화면에 보이는 한 판의 결과', () => {
  it('몰린 이름은 나누고 혼자 고른 이름은 두 배다', () => {
    const s = sampleRound(all.find(q => q.url === 'k-dramas-popular-globally-ko')!)!, stars = (p: number) => s.question.cards[s.picks[p]!].ais.length
    expect(s.gains[1]).toBe(stars(1) * 2)
    expect(s.ais).not.toContain(s.picks[1])
    const crowd = 2 + s.ais.filter(i => i === s.picks[0]).length
    expect(s.gains[0]).toBe(Math.max(1, Math.floor(stars(0) / crowd)))
  })
  it('다음 행동, 측정 주, 원문과 보기라는 말을 함께 보인다', () => {
    const html = sampleBox(all, raw.week, names)
    for (const s of ['오늘은 이거!', 'youtube.com/results', '/play/?together', '고른 것은 보기예요', 'https://www.genrank.com/ko-kr/q/k-dramas-popular-globally-ko', `${Number(raw.week.slice(8))}일 주`]) expect(html).toContain(s)
  })
  it('오늘 풀 문제의 답은 보여 주지 않고, 남은 문제가 없으면 아무것도 보이지 않는다', () => {
    expect(sampleBox(all, raw.week, names, new Set(['k-dramas-popular-globally-ko']))).not.toContain('k-dramas-popular-globally-ko')
    expect(sampleBox(all, raw.week, names, new Set(all.map(q => q.url!)))).toBe('')
  })
})
