import { expect, it } from 'vitest'
import { question, play, stop, type Round } from './rules'
import { GOALS, IDS, award, book, collect, earned, hot, next, run } from './stickers'

const box = (start: Record<string, string> = {}) => ({ data: start, getItem(k: string) { return this.data[k] ?? null }, setItem(k: string, v: string) { this.data[k] = v } })
// 로봇 여섯이 모두 가부터 말한다. 마는 한 명, 바는 두 명만 말했고 꽝은 둘이다.
const q = question('시험', [['가', '나', '다'], ['가', '나', '다'], ['가', '나', '바'], ['가', '나', '바'], ['가', '나', '마'], ['가', '나', '라']], ['꽝1', '꽝2'])
const at = (name: string) => q.cards.findIndex(c => c.name === name)
const round = (names: string[], boost = 1): Round => stop(names.reduce((r, n) => play(r, at(n)), { question: q, turns: [], over: false, boost, bonus: 3 } as Round))
const game = (...rounds: Round[]) => ({ rounds, peeked: false, themes: ['food'], all: 6 })

it('혼자 맞힌 것이 이어지면 세고, 겹치거나 꽝이면 끊긴다', () => {
  const solo = round(['나']), shared = round(['가']), dud = round(['꽝1'])
  expect([run([solo, solo, shared, solo]), hot([solo, shared]), hot([shared, solo]), hot([solo, solo]), hot([solo, dud])]).toEqual([2, 0, 1, 2, 0])
})
it('세 판을 끝내야 스티커를 주고, 다섯 판이던 예전 도전장에는 주지 않는다', () => {
  const r = round(['가'])
  expect(earned(game(r, r, r))).toContain('paw')
  expect(earned(game(r, r))).toEqual([])
  expect(earned(game(r, r, r, r, r))).toEqual([])
  expect(earned(game(r, r, { ...r, over: false }))).toEqual([])
})
it('꽝만 뽑아도 첫 발도장과 꽝 스티커는 받고, 로봇이나 1등은 받지 못한다', () => {
  const r = round(['꽝1'])
  expect(earned(game(r, r, r))).toEqual(['paw', 'ticket'])
})
it('엿보기를 쓰면 눈 감고 1등은 받지 못한다', () => {
  const r = round(['나', '다', '라']), g = game(r, r, r)
  expect(earned(g)).toEqual(expect.arrayContaining(['trophy', 'blindfold', 'umbrella']))
  expect(earned({ ...g, peeked: true })).toContain('trophy')
  expect(earned({ ...g, peeked: true })).not.toContain('blindfold')
})
it('로봇 스티커는 한 게임에 하나이고, 같은 스티커를 다시 주지 않는다', () => {
  const s = box(), r = round(['나', '다', '라']), g = { rounds: [r, r, r], peeked: false, all: 6 }, robots = (x: string[]) => x.filter(id => id.startsWith('robot-'))
  const one = collect(s, '2026-12-25', 'food', g), two = collect(s, '2026-12-26', 'food', g)
  expect(robots(one.fresh)).toHaveLength(1)
  expect(robots(two.fresh)).toHaveLength(1)
  expect(two.fresh.filter(id => one.fresh.includes(id))).toEqual([])
  expect(book(s).got.paw).toBe('2026-12-25')
})
it('여섯 이야기를 여러 날에 나눠 해도 여행 스티커를 받는다', () => {
  const s = box(), r = round(['가']), g = { rounds: [r, r, r], peeked: false, all: 6 }
  const got = ['food', 'food', 'drama', 'variety', 'travel', 'apps', 'play'].map(t => collect(s, '2026-12-25', t, g).fresh.includes('suitcase'))
  expect(got).toEqual([false, false, false, false, false, false, true])
})
it('다음 목표는 쉬운 것부터이고, 다 모으면 없다', () => {
  const all = Object.fromEntries(IDS.map(id => [id, 'd'])), { [GOALS[2].id]: _, ...rest } = all, { 'robot-3': __, ...robots } = all
  expect(next({ got: rest, themes: [] })?.id).toBe(GOALS[2].id)
  expect(next({ got: robots, themes: [] })?.id).toBe('robot-3')
  expect(next({ got: all, themes: [] })).toBeNull()
  expect(new Set(IDS).size).toBe(24)
})
it('망가진 기록이나 막힌 저장소에서도 멈추지 않는다', () => {
  for (const bad of ['{oops', 'null', '[]', '{"got":[],"themes":3}', '{"got":{"paw":1,"없는것":"d"}}']) expect(book(box({ 'ai-nunchi.stickers.v1': bad }))).toEqual({ got: {}, themes: [] })
  const locked = { getItem: () => null, setItem: () => { throw new Error('막힘') } }, r = round(['가'])
  expect(collect(locked, '2026-12-25', 'food', { rounds: [r, r, r], peeked: false, all: 6 }).fresh).toContain('paw')
})
it('다른 게임도 끝까지 하면 스티커를 주고, 같은 것을 다시 주지 않는다', () => {
  const s = box(), one = award(s, '2026-12-27', ['finger']), two = award(s, '2026-12-28', ['finger', 'solo'])
  expect([one.fresh, two.fresh]).toEqual([['finger'], ['solo']])
  expect(book(s).got).toEqual({ finger: '2026-12-27', solo: '2026-12-28' })
  expect(award(s, '2026-12-28', ['없는것']).fresh).toEqual([])
})
it('다른 게임의 스티커는 오늘의 문제로는 받지 못한다', () => {
  const r = round(['나', '다', '라'])
  expect(earned(game(r, r, r)).filter(id => ['finger', 'solo', 'shop', 'crown', 'soil', 'lord'].includes(id))).toEqual([])
})
it('스티커마다 그림이 있다', () => {
  const files = Object.keys(import.meta.glob('../public/art/st-*.webp'))
  for (const id of IDS) expect(files).toContain(`../public/art/st-${id}.webp`)
})
