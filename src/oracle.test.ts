import { describe, expect, it } from 'vitest'
import { opensOn, predict, said, settle, predictions } from './oracle'
import { question } from './rules'

const q = (lists: (string[] | null)[], url = 'q1') => ({ ...question('뭐 볼까?', lists.map(l => l ?? []), [], url), said: lists })
const shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
const A = q([['가'], ['가', '나'], ['나'], null, [], ['가']])

describe('다음 주 예언', () => {
  it('그 이름을 말한 AI 수와 답한 AI 수를 센다', () => { expect(said(A, '가')).toEqual({ n: 3, of: 5 }) })
  it('새 문제가 나오는 날은 다음 측정 주의 화요일이다', () => { expect(opensOn('2026-12-20')).toBe('2026-12-29') })
  it('같은 주에는 기다리고, 다음 주에는 실제 답으로 채점한다', () => {
    const s = shelf(), p = predict(s, { slug: 'q1', name: '가', week: '2026-12-20', n: 3, bet: 'more' })
    expect(settle(p, '2026-12-20', [A])).toEqual({ state: 'wait' })
    expect(settle(p, '2026-12-27', [q([['가'], ['가'], ['가'], ['가'], [], []])])).toEqual({ state: 'hit', n: 4, of: 6 })
    expect(settle(p, '2026-12-27', [q([['가'], [], [], [], [], []])])).toEqual({ state: 'miss', n: 1, of: 6 })
  })
  it('그대로와 더 적게도 채점하고, 질문이 없으면 확인하지 못했다고 한다', () => {
    const p = { slug: 'q1', name: '가', week: '2026-12-20', n: 3 }
    expect(settle({ ...p, bet: 'same' }, '2026-12-27', [A]).state).toBe('hit')
    expect(settle({ ...p, bet: 'less' }, '2026-12-27', [A]).state).toBe('miss')
    expect(settle({ ...p, bet: 'less' }, '2026-12-27', []).state).toBe('gone')
  })
  it('한 주에 같은 작품은 한 번만 걸고, 망가진 저장은 버린다', () => {
    const s = shelf(), p = { slug: 'q1', name: '가', week: '2026-12-20', n: 3 }
    predict(s, { ...p, bet: 'more' }); predict(s, { ...p, bet: 'less' })
    expect(predictions(s).map(x => x.bet)).toEqual(['less'])
    s.setItem('ai-nunchi.oracle.v1', '{"a":'); expect(predictions(s)).toEqual([])
    s.setItem('ai-nunchi.oracle.v1', '[{"slug":1},null]'); expect(predictions(s)).toEqual([])
    expect(predictions(undefined)).toEqual([])
  })
})
