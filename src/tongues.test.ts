import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { ASKED, WEEK, tally } from '../scripts/tongues.mjs'
import data from '../data/tongues.json'
import { tongueBox } from './spot'

const body = (said: Record<string, string>) => ({ question: { text: 'q', slug: 's' }, models: Object.keys(said).map(id => ({ model_id: id, name: id.toUpperCase() })), responses: Object.entries(said).map(([model_id, response_text]) => ({ model_id, response_text, status: response_text ? 'ok' : 'empty' })) })
describe('묻는 말에 따라 달라지는 답', () => {
  it('세 언어에 모두 답한 AI만 세고, 언어마다 다른 표기를 찾는다', () => {
    const t = tally({ en: body({ a: 'Crash Landing on You', b: 'Sandglass', c: 'x' }), ja: body({ a: '『愛の不時着』', b: '', c: '砂時計' }), ko: body({ a: '모래시계', c: '사랑의 불시착', d: '사랑의 불시착' }) })
    expect(t.ais).toEqual(['A', 'C'])
    expect(t.titles).toEqual([{ name: '사랑의 불시착', said: { en: [0], ja: [0], ko: [1] } }, { name: '모래시계', said: { en: [], ja: [1], ko: [0] } }])
  })
  it('저장한 수는 같은 주의 답이고, 첫 화면이 그 수와 원문을 보인다', () => {
    expect(data.week).toBe(WEEK)
    expect(Object.values(data.questions).map(q => q.slug)).toEqual(Object.values(ASKED as Record<string, string[]>).map(a => a[1]))
    const [love] = data.titles, html = tongueBox(data)
    expect(html).toContain(`AI ${data.ais.length}곳`)
    expect(html).toContain(`한국어로는 ${love.said.ko.length}곳`)
    expect(html).toContain('11월 29일 주')
    expect(html).toContain('https://www.genrank.com/ko-kr/q/korean-dramas-all-time-ko')
  })
})
