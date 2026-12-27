import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { buildRecords, storeCount, unknownNames } from '../scripts/records.mjs'

const row = (areaNm: string, all: number | null, acntgYr = '2024') => ({ areaNm, acntgYr, allFrcsDmsCnt: all, frcsCnt: all, dmsCnt: 0 })

describe('매장 수 세기', () => {
  it('전체 줄이 있으면 그 값을 쓰고 지역과 두 번 더하지 않는다', () => {
    expect(storeCount([row('전체', 30), row('서울', 20), row('부산', 10)])).toEqual({ value: 30, asOf: '2024' })
  })
  it('비었거나 0이면 기록이 없는 것으로 본다. 아직 내지 않은 정보공개서가 0으로 온다', () => {
    expect(storeCount([])).toBeNull()
    expect(storeCount([row('전체', 0), row('서울', 0)])).toBeNull()
    expect(storeCount([row('전체', null), row('서울', null)])).toBeNull()
  })
  it('전체 줄이 없거나 회계연도가 섞이면 멈춘다', () => {
    expect(() => storeCount([row('서울', 20)])).toThrow('전체')
    expect(() => storeCount([row('전체', 20), row('서울', 20, '2023')])).toThrow('회계연도')
  })
})

describe('게임에 싣는 기록', () => {
  const file = { source: { measure: '매장 수', unit: '곳', provider: '공정거래위원회', url: 'u' }, values: { a: { name: '가', value: 5, asOf: '2024' }, b1: { name: '나', value: 3, asOf: '2024' }, b2: { name: '나', value: 4, asOf: '2024' }, z: { name: '안 씀', value: 9, asOf: '2024' } } }
  const match = (checked: string | null, names: object) => ({ q: { source: 'ftc', checked, names } })
  it('사람이 확인한 문제만 싣고, 쓰지 않기로 한 이름과 안 쓰는 값은 뺀다', () => {
    const names = { 가: 'a', 다: null }
    expect(buildRecords(match('2026-12-27', names), { ftc: file })).toEqual({ sources: { ftc: file.source }, values: { ftc: { a: { value: 5, asOf: '2024' } } }, questions: { q: { source: 'ftc', names: { 가: 'a' } } } })
    expect(buildRecords(match(null, names), { ftc: file })).toEqual({ sources: {}, values: {}, questions: {} })
  })
  it('본사가 둘로 나뉘어 등록된 브랜드는 더한다', () => {
    const r = buildRecords(match('2026-12-27', { 나: ['b1', 'b2'] }), { ftc: file })
    expect(r.questions.q.names).toEqual({ 나: 'b1+b2' })
    expect(r.values.ftc['b1+b2']).toEqual({ value: 7, asOf: '2024' })
  })
  it('기록을 받지 못한 이름은 뺀다. 둘 중 하나만 없어도 반쪽 숫자를 쓰지 않는다', () => {
    expect(buildRecords(match('2026-12-27', { 가: 'a', 라: 'none', 나: ['b1', 'none'] }), { ftc: file }).questions.q.names).toEqual({ 가: 'a' })
  })
})

describe('새로 나온 이름', () => {
  it('확인한 문제의 답에 연결표에 없는 이름이 있으면 알려 준다. 안 쓰기로 정한 이름은 빼고, 확인 전 문제는 보지 않는다', () => {
    const names = { 가: 'a', 다: null }, questions = [{ slug: 'q', said: [['가', '나'], null, ['나', '다']] }, { slug: 'other', said: [['라']] }]
    expect(unknownNames({ q: { source: 'ftc', checked: '2026-12-27', names } }, questions)).toEqual({ q: ['나'] })
    expect(unknownNames({ q: { source: 'ftc', checked: null, names } }, questions)).toEqual({})
  })
})
