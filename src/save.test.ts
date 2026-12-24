import { expect, it } from 'vitest'
import { keep, keepTheme, load, themes, shift, streak } from './save'

const box = (start: Record<string, string> = {}) => ({ data: start, getItem(k: string) { return this.data[k] ?? null }, setItem(k: string, v: string) { this.data[k] = v } })
const r = (score: number) => ({ score, place: 1, marks: '⭐', name: '눈치' })

it('하루의 첫 결과만 남긴다', () => {
  const s = box()
  keep(s, '2026-12-24', r(10))
  expect(keep(s, '2026-12-24', r(99))['2026-12-24'].score).toBe(10)
})
it('이어진 날을 세고, 오늘 안 했으면 어제까지 센다', () => {
  const s = box()
  for (const d of ['2026-12-30', '2026-12-31', '2027-01-01']) keep(s, d, r(5))
  expect([streak(load(s), '2027-01-01'), streak(load(s), '2027-01-02'), streak(load(s), '2027-01-03')]).toEqual([3, 3, 0])
  expect(shift('2027-01-01', -1)).toBe('2026-12-31')
})
it('테마마다 하루의 첫 결과를 남기고 다음 날에는 비우되 최고 점수는 잇는다', () => {
  const s = box()
  keepTheme(s, '2026-12-24', 'food', r(10))
  keepTheme(s, '2026-12-24', 'food', r(99))
  expect(keepTheme(s, '2026-12-24', 'play', r(14))).toMatchObject({ done: { food: { score: 10 }, play: { score: 14 } }, top: 14 })
  expect(themes(s, '2026-12-25')).toEqual({ day: '2026-12-25', done: {}, top: 14 })
  expect(themes(box({ 'ai-nunchi.themes.v1': '{oops' }), '2026-12-25').done).toEqual({})
})
it('망가진 기록이나 막힌 저장소에서도 멈추지 않는다', () => {
  expect(load(box({ 'ai-nunchi.days.v1': '{oops' }))).toEqual({})
  expect(load(box({ 'ai-nunchi.days.v1': '[]' }))).toEqual({})
  expect(load(undefined)).toEqual({})
  const locked = { getItem: () => null, setItem: () => { throw new Error('막힘') } }
  expect(keep(locked, '2026-12-24', r(7))['2026-12-24'].score).toBe(7)
})
