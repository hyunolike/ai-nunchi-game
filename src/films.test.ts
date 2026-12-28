import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { answersOf, filmsOf, gapOf, within } from '../scripts/films.mjs'
import data from '../data/films.json'
import { gapBox } from './spot'

describe('한국 영화 41년의 빈칸', () => {
  it('양 끝 작품이 나온 해를 빼고 가장 긴 빈칸을 센다', () => {
    expect(gapOf([2003, 1961, 1960, 2003, 2010])).toEqual({ from: 1962, to: 2002, years: 41 })
    expect(gapOf([2000, 2001]).years).toBe(0)
    expect(within({ 1961: 2, 1962: 1, 2002: 3, 2003: 4 }, { from: 1962, to: 2002 })).toBe(4)
  })
  it('같은 작품은 한 번만 세고, 연도를 모르는 작품은 넘어가지 않는다', () => {
    expect(filmsOf([['하녀', '하녀'], ['하녀'], null])).toEqual([['하녀', 1960, 2]])
    expect(() => filmsOf([['없는 영화']])).toThrow('없는 영화')
  })
  it('저장한 값이 주별 데이터에서 다시 센 값과 같다', () => {
    const films = filmsOf(answersOf())
    expect(data.films).toEqual(films)
    expect(data.gap).toEqual(gapOf(films.map((f: [string, number]) => f[1])))
    expect(Object.values(data.canon).reduce((a, b) => a + b)).toBe(100)
    expect(data.inCanon).toBe(within(data.canon, data.gap))
  })
  it('첫 화면에 두 목록의 편수와 측정 주, 두 원문을 함께 보인다', () => {
    const html = gapBox(data)
    for (const s of ['1962~2002년', '41년', 'AI 6곳', `${data.films.length}편 중 <b>0편</b>`, `100편 중 <b>${data.inCanon}편</b>`, '12월 20일 주', 'https://www.genrank.com/ko-kr/q/korean-films-all-time-ko', 'https://www.kmdb.or.kr/', 'href="/gap/"']) expect(html).toContain(s)
    // 빈칸의 양 끝 작품은 GenRank의 작품 페이지로 잇는다.
    expect(data.edge.map(e => [e.name, e.year])).toEqual([['오발탄', data.gap.from - 1], ['살인의 추억', data.gap.to + 1]])
    for (const e of data.edge) expect(html).toContain(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(e.slug)}`)
  })
})
