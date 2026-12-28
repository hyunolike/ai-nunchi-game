import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { crowdNow, crowdOf } from '../scripts/crowd.mjs'
import data from '../data/crowd.json'
import { crowdBox } from './spot'

describe('AI가 맨 먼저 권한 한국 영화의 관객 수', () => {
  it('저장한 값이 원문에서 다시 센 값과 같다', () => expect(data).toEqual(crowdNow()))
  it('기록에 없거나 이름이 같은 영화가 둘이면 세지 않는다', () => {
    const c = crowdOf([{ said: [['가'], ['나'], ['다'], null, []] }], [{ name: '가', year: 2000, value: 5 }, { name: '나', year: 1960, value: 1 }, { name: '나', year: 2010, value: 9 }])
    expect(c).toMatchObject({ of: 3, known: 1, low: { name: '가', value: 5 }, unknown: ['나', '다'] })
  })
  it('화면의 숫자는 센 값보다 크지 않고, 모르는 작품이 있으니 적어도라고 적는다', () => {
    const html = crowdBox(data), n = Number(html.match(/(\d+)만 명/)![1])
    expect(n * 10_000).toBeLessThanOrEqual(data.low.value)
    for (const s of ['적어도', `${data.of}번 가운데`, `${data.known}번`, '12월 27일 주', data.source.url, ...data.asked.map(a => `https://www.genrank.com/ko-kr/q/${a.slug}`)]) expect(html).toContain(s)
    // 답을 미리 알려 주지 않는다.
    for (const name of ['기생충', '클래식', '명량']) expect(html).not.toContain(name)
  })
})
