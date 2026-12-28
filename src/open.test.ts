import { describe, expect, test } from 'vitest'
import { scenes, type Shown } from './party'

const card = (name: string, n: number) => ({ name, ais: Array.from({ length: n }, (_, k) => k) })
const shown = (picks: (number | null)[], ais: (number | null)[], gains: number[]) => ({ question: { text: 'q', cards: [card('가', 5), card('나', 2), card('다', 0)], answers: [] }, boost: 1, picks, ais, gains }) as unknown as Shown

describe('고른 작품을 하나씩 여는 순서', () => {
  test('혼자 고른 작품은 solo, 로봇이 함께 고른 작품은 shared다', () => {
    expect(scenes(shown([0], [1, 1, null, null, null, null], [10]))).toEqual([{ i: 0, cats: [0], bots: [], end: 'solo', gain: 10 }])
    expect(scenes(shown([1], [1, 0, 1, null, null, null], [1]))).toEqual([{ i: 1, cats: [0], bots: [0, 2], end: 'shared', gain: 1 }])
  })
  test('고양이끼리 겹쳐도 shared이고 한 번만 연다', () => {
    expect(scenes(shown([0, 0], [null], [2, 2]))).toEqual([{ i: 0, cats: [0, 1], bots: [], end: 'shared', gain: 2 }])
  })
  test('AI가 말하지 않은 이름은 dud다', () => {
    expect(scenes(shown([2], [0], [0]))[0].end).toBe('dud')
  })
  test('점수가 큰 작품을 마지막에 열고, 아무도 고르지 않은 작품은 열지 않는다', () => {
    expect(scenes(shown([0, 2, null], [1], [10, 0, 0])).map(s => s.i)).toEqual([2, 0])
    expect(scenes(shown([null], [0], [0]))).toEqual([])
  })
})
