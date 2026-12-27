import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { ASKED, MODELS, WEEK, count, firstOf } from '../scripts/tongues.mjs'
import data from '../data/tongues.json'
import { tongueBox } from './spot'

describe('묻는 말에 따라 달라지는 답', () => {
  it('언어마다 다른 표기에서 맨 먼저 나온 작품을 찾는다', () => {
    expect(firstOf('**Seven Samurai** tops the poll, then Tokyo Story')).toBe('7인의 사무라이')
    expect(firstOf('1位は「東京物語」、2位は「七人の侍」')).toBe('동경 이야기')
    expect(firstOf('정답은 없지만 **《첫사랑》**이 가장 높습니다')).toBe('첫사랑')
    // 드라마 제목이 아닌 낱말은 세지 않는다.
    expect(firstOf('가족과 첫사랑을 그린 《응답하라 1988》')).toBe('응답하라 1988')
    expect(firstOf('모르는 작품')).toBeNull()
  })
  it('세 언어의 답이 하나라도 다르면 달라진 것으로 센다', () => {
    expect(count([{ firsts: [['가', '가', '가'], ['가', '나', '가']] }, { firsts: [['가', '나', '다']] }])).toEqual({ asked: 3, changed: 2 })
  })
  it('저장한 수가 저장한 답과 맞고, 질문과 AI가 빠지지 않았다', () => {
    expect(data.week).toBe(WEEK)
    expect(count(data.questions)).toEqual({ asked: data.asked, changed: data.changed })
    expect(data.questions.map(q => q.asked.en.slug)).toEqual(Object.keys(ASKED))
    for (const q of data.questions) for (const f of [...q.firsts, ...(q.firsts.length === MODELS.length ? [] : [[]])]) expect(f).toHaveLength(3)
  })
  it('첫 화면에 센 수와 측정 주, 원문을 함께 보인다', () => {
    const html = tongueBox(data)
    for (const s of ['영어로는 「응답하라 1988」', '한국어로는 「비밀의 숲」', `${data.asked}번 중 ${data.changed}번`, '11월 29일 주', 'https://www.genrank.com/ko-kr/q/korean-dramas-all-time-ko']) expect(html).toContain(s)
  })
})
