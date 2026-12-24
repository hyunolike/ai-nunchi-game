import { expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { compare, where } from '../scripts/verify.mjs'
// @ts-expect-error 타입이 없는 스크립트
import { MODELS } from '../scripts/snapshot.mjs'

const pool = [{ slug: 'q', category: 'c' }]
/** texts는 AI 여섯의 원문, names는 그 원문에서 뽑힌 이름이다. */
const week = (w: string, texts: string[], names: string[][]) => ({
  snap: { week: w, questions: { q: { text: '질문', answers: Object.fromEntries(MODELS.map((id: string, k: number) => [id, names[k].map(n => ({ n, s: n }))])) } } },
  raw: new Map([['q', { responses: MODELS.map((id: string, k: number) => ({ model_id: id, status: 'ok', response_text: texts[k] })) }]]),
})
const run = (a: ReturnType<typeof week>, b: ReturnType<typeof week>) => compare(pool, [a.snap, b.snap], [a.raw, b.raw])
const six = <T,>(x: T) => Array.from({ length: 6 }, () => x)

it('원문에는 그대로 있는데 표기만 바뀐 이름은 변화로 세지 않는다', () => {
  const r = run(week('a', six('네스프레소 아르페지오가 좋아요'), six(['네스프레소 아르페지오'])), week('b', six('네스프레소 아르페지오가 좋아요'), six(['아르페지오'])))
  expect(r.moves).toEqual([])
  expect(r.firsts.every((f: { changed: number }) => f.changed === 0)).toBe(true)
  expect(r.seen.q['아르페지오']).toEqual([[6, 6], [6, 6]])
})
it('원문에서도 사라지고 나타난 이름만 변화로 센다', () => {
  const r = run(week('a', six('반올림피자 추천'), six(['반올림피자'])), week('b', six('도미노피자 추천'), six(['도미노피자'])))
  expect(r.moves).toEqual([{ slug: 'q', name: '도미노피자', from: 0, to: 6, of: 6 }, { slug: 'q', name: '반올림피자', from: 6, to: 0, of: 6 }])
  expect(r.firsts[0]).toMatchObject({ of: 1, changed: 1, unsure: 0 })
})
it('뽑힌 이름을 원문에서 찾을 수 없으면 가릴 수 없는 것으로 뺀다', () => {
  const r = run(week('a', six('좋아요'), six(['로리의 스토리큐브'])), week('b', six('도미노피자'), six(['도미노피자'])))
  expect(r.firsts[0]).toMatchObject({ of: 0, changed: 0, unsure: 1 })
})
it('짧은 영어 이름은 낱말로만 찾는다', () => {
  expect(where('Coffee cup과 focus', 'CU')).toBe(-1)
  expect(where('편의점은 CU가 좋아요', 'CU')).toBe(4)
  expect(where('이마트24의 Burger  King', 'Burger King')).toBeGreaterThan(0)
})
