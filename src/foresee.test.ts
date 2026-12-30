import { describe, expect, it } from 'vitest'
import { bet, bets, clue, countsOf, game, kindOf, openPairs, pairsOf, verdict, type Bet, type Pair } from './foresee'

const ids = ['a', 'b', 'c', 'd', 'e', 'f']
const answers = (x: number, y: number) => Object.fromEntries(ids.map((id, k) => [id, [...(k < x ? [{ n: '가' }] : []), ...(k >= 6 - y ? [{ n: '나' }] : []), { n: '다' }]]))
const week = (x: number, y: number) => ({ week: 'w', models: ids.map(id => ({ id })), questions: { q: { text: '질문', answers: answers(x, y) } } })
const change = (a: ([number, number] | null)[], b: ([number, number] | null)[]) => ({ week: '2026-12-27', prev: '2026-12-20', weeks: ['2026-12-13', '2026-12-20', '2026-12-27'], seen: { q: { 가: a, 나: b } } })

describe('문제 만들기', () => {
  it('같은 수였다가 두 곳 이상 갈린 쌍을 로봇별 답과 함께 낸다', () => {
    const [p] = pairsOf(change([[4, 6], [3, 6], [5, 6]], [[1, 6], [3, 6], [2, 6]]), week(5, 2))
    expect(p).toMatchObject({ slug: 'q', names: ['가', '나'], past: [[4, 1], [3, 3]], next: [5, 2] })
    expect(p.said).toEqual([[0, 1, 2, 3, 4], [4, 5]])
  })
  it('지난주에 수가 달랐거나, 한 곳만 갈렸거나, 여섯 곳이 다 답하지 않았으면 쓰지 않는다', () => {
    expect(pairsOf(change([[4, 6], [4, 6], [5, 6]], [[1, 6], [3, 6], [2, 6]]), week(5, 2))).toEqual([])
    expect(pairsOf(change([[4, 6], [3, 6], [3, 6]], [[1, 6], [3, 6], [2, 6]]), week(3, 2))).toEqual([])
    expect(pairsOf(change([[4, 6], [3, 5], [5, 6]], [[1, 6], [3, 5], [2, 6]]), week(5, 2))).toEqual([])
  })
  it('원문에서 센 수와 로봇별로 센 수가 다르면 쓰지 않는다', () => {
    expect(pairsOf(change([[4, 6], [3, 6], [5, 6]], [[1, 6], [3, 6], [2, 6]]), week(4, 2))).toEqual([])
  })
  it('질문이 없던 주는 비워 둔다', () => {
    expect(pairsOf(change([null, [3, 6], [5, 6]], [null, [3, 6], [2, 6]]), week(5, 2))[0].past).toEqual([null, [3, 3]])
  })
})

describe('한 판', () => {
  const pair = (slug: string, before: [number, number] | null): Pair => ({ slug, text: slug, week: '2026-12-20', weeks: ['2026-12-13', '2026-12-20'], names: [`${slug}1`, `${slug}2`], past: [before, [3, 3]], next: [5, 1], said: [[0, 1, 2, 3, 4], [0]] })
  const pool = [pair('a', [5, 0]), pair('b', [4, 0]), pair('c', [4, 2]), pair('d', [3, 3]), pair('e', null), pair('f', [5, 1]), pair('a', [1, 0])]
  it('단서의 세기는 앞선 주들의 평균 차이다. 이번 주 결과는 쓰지 않는다', () => {
    expect(clue(pool[0])).toBe(5)
    expect(clue(pool[4])).toBe(0)
    expect(clue({ ...pool[0], next: [0, 6] } as Pair)).toBe(5)
  })
  it('다섯 문제의 질문이 겹치지 않고 단서가 뚜렷한 것부터 나온다', () => {
    const g = game(pool, 'seed')
    expect(g).toHaveLength(5)
    expect(new Set(g.map(p => p.slug)).size).toBe(5)
    expect(g.map(clue)).toEqual([...g.map(clue)].sort((a, b) => b - a))
  })
  it('이긴 쪽의 자리가 한쪽으로 쏠리지 않고, 자리를 바꿔도 수가 이름을 따라간다', () => {
    const left = Array.from({ length: 200 }, (_, i) => game(pool, `${i}`)).flat()
    const share = left.filter(p => p.next[0] > p.next[1]).length / left.length
    expect(share).toBeGreaterThan(0.4)
    expect(share).toBeLessThan(0.6)
    for (const p of left) expect(p.names[p.next[0] > p.next[1] ? 0 : 1]).toMatch(/1$/)
    for (const p of left) expect(p.said.map(s => s.length)).toEqual(p.next)
  })
})

describe('아직 답이 없는 다음 주', () => {
  it('이번 주에 수가 같고 앞선 기록이 다른 쌍만 내고, 결과 칸은 없다', () => {
    const [p] = openPairs(change([[5, 6], [4, 6], [3, 6]], [[1, 6], [2, 6], [3, 6]]), { q: '질문' })
    expect(p).toMatchObject({ slug: 'q', week: '2026-12-27', names: ['가', '나'], past: [[5, 1], [4, 2], [3, 3]] })
    expect(p).not.toHaveProperty('next')
    expect(openPairs(change([[5, 6], [4, 6], [3, 6]], [[1, 6], [2, 6], [4, 6]]), { q: '질문' })).toEqual([])
    expect(openPairs(change([null, null, [6, 6]], [null, null, [6, 6]]), { q: '질문' })).toEqual([])
  })
})

describe('문제 고르기', () => {
  it('작품을 먼저, 익숙한 것을 다음으로 내고 나머지는 싣지 않는다', () => {
    expect(['content-film-korean', 'content-webtoons', 'software-entertainment-videostreaming', 'products-food-snacks', 'products-pets-cat-food', 'products-baby-toys'].map(kindOf)).toEqual([0, 0, 1, 1, 2, 2])
  })
  it('같은 단서라면 작품이 익숙한 것보다 먼저 뽑힌다', () => {
    const p = (slug: string, kind: number): Pair => ({ slug, kind, text: slug, week: 'w', weeks: ['v', 'w'], names: ['가', '나'], past: [[5, 1], [3, 3]], next: [5, 1], said: [[0, 1, 2, 3, 4], [0]] })
    const pool = [...'abcdefgh'].map(s => p(s, 1)).concat(p('film', 0))
    for (let i = 0; i < 20; i++) expect(game(pool, `${i}`).map(x => x.slug)).toContain('film')
  })
})

describe('내가 건 다음 주', () => {
  const shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }
  const mine: Bet = { slug: 'q', week: '2026-12-20', names: ['나', '가'], pick: 1, n: 3 }
  it('새 주의 수로 채점하고, 같으면 비긴 것으로, 기록이 없으면 확인하지 못했다고 한다', () => {
    const id = '2026-12-20/q/가/나'
    expect(verdict(mine, '2026-12-20', {})).toEqual({ state: 'wait' })
    expect(verdict(mine, '2026-12-27', { [id]: [5, 2] })).toEqual({ state: 'hit', n: [2, 5] })
    expect(verdict(mine, '2026-12-27', { [id]: [2, 5] })).toEqual({ state: 'miss', n: [5, 2] })
    expect(verdict(mine, '2026-12-27', { [id]: [4, 4] })).toEqual({ state: 'tie', n: [4, 4] })
    expect(verdict(mine, '2026-12-27', {})).toEqual({ state: 'gone' })
  })
  it('지난주에 낸 쌍을 이번 주 수로 센다. 원문과 대조한 수가 없으면 뽑힌 이름으로 세고, 여섯 곳이 다 답하지 않았으면 뺀다', () => {
    const open = [{ slug: 'q', text: '', week: '2026-12-20', weeks: [], names: ['가', '나'] as [string, string], past: [] }]
    expect(countsOf(open, change([null, null, [5, 6]], [null, null, [2, 6]]), week(4, 2))).toEqual({ '2026-12-20/q/가/나': [5, 2] })
    const gone = change([null, null, [5, 6]], [null, null, [2, 6]]); delete (gone.seen.q as Record<string, unknown>)['나']
    expect(countsOf(open, gone, week(5, 1))).toEqual({ '2026-12-20/q/가/나': [5, 1] })
    const few = week(5, 1); few.questions.q.answers.f = []
    expect(countsOf(open, gone, few)).toEqual({})
  })
  it('한 주의 같은 질문에는 마지막에 건 것만 남고, 망가진 저장은 버린다', () => {
    const s = shelf(); bet(s, mine); bet(s, { ...mine, pick: 0 })
    expect(bets(s)).toEqual([{ ...mine, pick: 0 }])
    s.setItem('ai-nunchi.foresee.v1', '[{"slug":1},null,{"slug":"q","week":"x"}]'); expect(bets(s)).toEqual([])
    s.setItem('ai-nunchi.foresee.v1', '{'); expect(bets(s)).toEqual([]); expect(bets(undefined)).toEqual([])
  })
})
