import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { titlesOf } from '../scripts/titles.mjs'

const list = titlesOf() as { name: string; s: string; answers: number; first: number; where: { slug: string; at: [number, number][] }[]; near: string[] }[]
describe('작품별 페이지', () => {
  it('답 두 개 이상에 나온 작품만, 주소가 겹치지 않게 만든다', () => {
    expect(list.length).toBeGreaterThan(200)
    expect(list.every(t => t.answers >= 2)).toBe(true)
    expect(new Set(list.map(t => t.s)).size).toBe(list.length)
    // 폴더 이름과 주소로 써도 안전하다.
    expect(list.filter(t => !/^[\p{L}\p{N}-]+$/u.test(t.s)).map(t => t.s)).toEqual([])
  })
  it('방송사, 회사와 보는 곳은 작품이 아니다', () => { for (const n of ['ENA', 'SBS Plus', 'Pixar', '디즈니', '유튜브']) expect(list.map(t => t.name)).not.toContain(n) })
  it('나온 답과 맨 먼저 나온 답의 수가 질문별 순서와 맞는다', () => {
    for (const t of list) {
      expect(t.where.flatMap(w => w.at)).toHaveLength(t.answers)
      expect(t.where.flatMap(w => w.at).filter(([, i]) => i === 1)).toHaveLength(t.first)
      expect(t.near).not.toContain(t.name)
    }
  })
})
