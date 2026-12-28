import { describe, expect, it } from 'vitest'
import { chosen, show, type Shown } from './party'
import type { Question } from './rules'
import { again, asked, candidates, cutAsk, forget, letGo, moveOn, putOn, remember, seenBefore, settled, MOST } from './seen'

const q = (id: string, cards: [string, number][]): Question => ({ text: id, url: id, answers: [], cards: cards.map(([name, n]) => ({ name, ais: Array.from({ length: n }, (_, k) => k) })) }) as unknown as Question
const shown = (): Shown[] => [
  { question: q('a', [['가', 5], ['나', 3], ['꽝', 0]]), boost: 1, picks: [0, 1], ais: [], gains: [2, 6] },
  { question: q('b', [['다', 4], ['가', 2], ['라', 1]]), boost: 2, picks: [0, 2], ais: [], gains: [8, 0] },
]
const names = (l: { name: string }[]) => l.map(c => c.name)
const film = (name: string) => ({ name, stars: 3, by: null, question: q('x', []) })
/** 모두 손을 올린 상태 */
const ready = (people: number, ...list: string[]) => Array.from({ length: people }, (_, p) => p).reduce((s, p) => putOn(s, p), asked(list.map(film), people))

describe('다 같이 볼 후보', () => {
  it('원래 정해진 작품이 맨 앞이고, 얻은 점수와 말한 AI 수 순서로 잇는다', () => {
    const s = shown()
    expect(names(candidates(s, 2, new Set()))[0]).toBe(chosen(s, 2).name)
    expect(names(candidates(s, 2, new Set()))).toEqual(['다', '나', '가', '라'])
  })
  it('꽝과 같은 이름은 넣지 않고 여섯 편까지만 묻는다', () => {
    const long = [{ question: q('a', [...'abcdefgh'].map((n, i) => [n, 6 - (i % 6)] as [string, number])), boost: 1, picks: [null], ais: [], gains: [0] }]
    expect(candidates(long, 1, new Set())).toHaveLength(MOST)
    expect(names(candidates(shown(), 2, new Set()))).not.toContain('꽝')
  })
  it('전에 봤다고 한 작품은 빼지 않고 뒤로 민다', () => {
    expect(names(candidates(shown(), 2, new Set(['다', '나'])))).toEqual(['가', '라', '다', '나'])
  })
  it('진짜 게임의 판에서도 AI가 말한 이름만 나온다', () => {
    const s = show(q('a', [['가', 5], ['꽝', 0]]), [1], 1)
    expect(names(candidates([s], 1, new Set()))).toEqual(['가'])
  })
})
describe('본 사람은 손 떼기', () => {
  it('모두 올려야 시작하고, 아무도 떼지 않으면 그 작품이다', () => {
    const one = putOn(asked([film('가')], 2), 0)
    expect(one.phase).toBe('ready')
    const s = moveOn(ready(2, '가', '나'))
    expect(s.phase).toBe('over')
    expect(settled(s)).toMatchObject({ pick: { name: '가' }, clean: true, passed: [] })
  })
  it('누가 떼면 다음 작품으로 가고, 뗀 사람이 다시 올릴 때까지 기다린다', () => {
    let s = moveOn(letGo(ready(2, '가', '나'), 1))
    expect([s.at, s.phase]).toEqual([1, 'ready'])
    s = moveOn(putOn(s, 1))
    expect(settled(s)).toMatchObject({ pick: { name: '나' }, clean: true, passed: [{ name: '가', who: [1] }] })
  })
  it('잘못 뗐으면 지나가기 전에 다시 올려 없던 일로 한다', () => {
    const s = moveOn(putOn(letGo(ready(2, '가', '나'), 0), 0))
    expect(settled(s).pick.name).toBe('가')
  })
  it('터치가 끊긴 것은 봤다고 치지 않고 같은 작품에서 기다린다', () => {
    let s = cutAsk(ready(2, '가', '나'), 0)
    expect([s.phase, s.saw[0]]).toEqual(['hold', []])
    expect(moveOn(s)).toBe(s)
    s = putOn(s, 0)
    expect([s.phase, s.at]).toEqual(['run', 0])
  })
  it('봤다고 뗀 사람이 있어도 끊긴 사람만 돌아오면 이어 간다', () => {
    expect(putOn(cutAsk(letGo(ready(3, '가'), 0), 1), 1).phase).toBe('run')
  })
  it('시작 전에 뗀 것은 아무 일도 아니다', () => {
    expect(letGo(putOn(asked([film('가')], 2), 0), 0).saw).toEqual([[]])
  })
  it('모두 누가 본 것뿐이면 가장 적은 사람이 본 작품을 내민다', () => {
    let s = letGo(letGo(ready(2, '가', '나'), 0), 1)
    s = moveOn(s); s = putOn(putOn(s, 0), 1); s = moveOn(letGo(s, 1))
    expect(s.phase).toBe('over')
    expect(settled(s)).toMatchObject({ pick: { name: '나' }, clean: false, passed: [{ name: '가', who: [0, 1] }, { name: '나', who: [1] }] })
  })
  it('눌러서 답할 때는 손을 다시 올리지 않고 이어 간다', () => {
    const s = again(moveOn(letGo(ready(2, '가', '나'), 0)))
    expect([s.at, s.phase]).toEqual([1, 'run'])
  })
})
describe('이 기기에 남기는 본 작품', () => {
  const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
  it('겹치지 않게 모으고 지운다', () => {
    const b = box()
    remember(b, ['가', '나']); remember(b, ['나', '다'])
    expect([...seenBefore(b)]).toEqual(['가', '나', '다'])
    forget(b)
    expect(seenBefore(b).size).toBe(0)
  })
  it('본 작품이 없으면 아무것도 남기지 않고, 망가진 값과 막힌 저장소에서도 멈추지 않는다', () => {
    const b = box()
    remember(b, [])
    expect(b.getItem('ai-nunchi.seen.v1')).toBeNull()
    b.setItem('ai-nunchi.seen.v1', '{"a":1}')
    expect(seenBefore(b).size).toBe(0)
    expect(() => remember({ getItem: () => null, setItem: () => { throw new Error('막힘') } }, ['가'])).not.toThrow()
    expect(seenBefore(undefined).size).toBe(0)
  })
})
