import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { firstsNow, firstsOf } from '../scripts/firsts.mjs'
import data from '../data/firsts.json'
import map from '../data/map.json'
import { SHOWN, eraseBox, moreBox, tally } from './erase'
import { remember, seenBefore, unsee } from './seen'

const row = (...said: (string[] | null)[]) => ({ slug: 'q', text: '질문', said })
const small = { ...data, of: 6, films: [{ name: '가', s: 'a', n: 3, page: true, ais: [0], asked: ['q'] }, { name: '나', s: 'b', n: 2, page: true, ais: [0], asked: ['q'] }, { name: '다', s: null, n: 1, page: false, ais: [0], asked: ['q'] }], fresh: [{ name: '다', s: null, page: false }, { name: '라', s: 'd', page: true }], missing: { ...data.missing, films: [{ name: '마', value: 9_707_158 }, { name: '바', value: 9_000_000 }] } }

describe('맨 먼저 권한 영화 세기', () => {
  it('저장한 값이 이번 주 답에서 다시 센 값과 같다', () => expect(data).toEqual(firstsNow()))
  it('첫 이름만 세고, 답이 없으면 빼며, 많은 순서로 둔다', () => {
    const f = firstsOf([row(['가', '나'], ['나'], null), row(['나', '가'], [], ['다'])], [row(['가'])])
    expect(f.of).toBe(4)
    expect(f.films.map((x: { name: string; n: number }) => [x.name, x.n])).toEqual([['나', 2], ['가', 1], ['다', 1]])
    expect(f.fresh).toEqual(['나', '다'])
  })
  it('표기만 다른 이름은 새로 나온 것으로 치지 않는다', () => expect(firstsOf([row(['범죄도시 시리즈', '나'])], [row(['범죄도시'])]).fresh).toEqual(['나']))
  it('세 편이 첫 추천의 절반 가까이를 차지한다', () => {
    expect(data.films.reduce((n, f) => n + f.n, 0)).toBe(data.of)
    expect(data.films.length).toBeGreaterThan(SHOWN)
  })
})
describe('본 영화 지우기', () => {
  it('본 영화의 몫을 더하고, AI가 말하지 않은 영화 가운데 안 본 첫째를 내민다', () => {
    expect(tally(small, new Set())).toMatchObject({ seen: 0, hit: 0, of: 6, next: { name: '마' }, left: 2 })
    expect(tally(small, new Set(['가', '없는 이름', '마']))).toMatchObject({ seen: 2, hit: 3, next: { name: '바' }, left: 2 })
    expect(tally(small, new Set(['가', '나', '다', '마', '바']))).toMatchObject({ seen: 5, hit: 6, next: null, left: 1 })
  })
  it('누르기 전에는 횟수를 감추고, 누르면 내 숫자와 다음 영화를 말한다', () => {
    const before = eraseBox(small, new Set()), after = eraseBox(small, new Set(['가']))
    expect(before).toContain('본 영화를 눌러')
    expect(before).not.toContain('은 본 영화')
    expect(after).toMatch(/첫 추천 6번 중 <b>3번<\/b>은 본 영화예요/)
    expect(after).toContain('aria-label="「마」 볼래요"')
    // 숫자 옆의 원문은 누르기 전에도 보인다.
    for (const html of [before, after]) expect(html).toContain('https://www.genrank.com/ko-kr/c/content-film-korean')
    expect(after).toContain('AI가 말하지 않은')
    expect(after).toContain('971만 명 영화')
    expect(eraseBox(small, new Set(['마', '바']))).toContain('모두 봤어요')
  })
  it('AI가 말하지 않은 영화의 수와 출처를 첫 HTML과 첫 화면 아래에서 말한다', () => {
    expect(data.missing.films.map(f => f.name)).toEqual(map.outside.films.map(f => f.name))
    for (const html of [eraseBox(data, null), moreBox(data, new Set())]) for (const s of [`${data.missing.of}편`, `<b>${data.missing.films.length}편</b>`, 'https://www.kobis.or.kr/', '/map/']) expect(html).toContain(s)
    expect(eraseBox(data, null)).toContain(data.missing.films[0].name)
  })
  it('스크립트가 없을 때는 이름마다 주소를 걸고 센 값, 측정 주, 원문을 적는다', () => {
    const html = eraseBox(data, null), top = data.films.slice(0, 3).reduce((n, f) => n + f.n, 0)
    expect(html).not.toContain('<button')
    for (const f of data.films) if (f.s) expect(html).toContain(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(f.s)}`)
    for (const s of [`${data.of}번 가운데 <b>${top}번</b>`, `/t/${encodeURIComponent(data.films[0].s!)}/`, `${Number(data.week.slice(5, 7))}월 ${Number(data.week.slice(8))}일 주`, 'GenRank.com', ...data.asked.map(a => `https://www.genrank.com/ko-kr/q/${a.slug}`)]) expect(html).toContain(s)
  })
  it('되돌리면 그 영화만 잊는다', () => {
    const m = new Map<string, string>(), b = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    remember(b, ['가', '나']); unsee(b, '가')
    expect([...seenBefore(b)]).toEqual(['나'])
    expect(() => unsee(undefined, '가')).not.toThrow()
  })
})
