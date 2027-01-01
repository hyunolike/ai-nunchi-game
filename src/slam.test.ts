import { describe, expect, it } from 'vitest'
import data from '../lab/slam.json'
import { BOSSES, HEARTS, HP, PERKS, TIME, advance, begin, count, judge, lesson, offers, peek, play, seeded, time, type Film, type Move, type Perk, type Run } from './slam'

const quiet: Film = data.missing[0], loud: Film = data.said.find(f => f.ais.length === 4)!
const at = (over: Partial<Run>): Run => ({ ...begin(data, 'a'), ...over })
/** 한 판을 끝까지 한다. 잡은 보스 수, 본 영화 수를 돌려준다. */
function whole(i: number, pick: (g: Run, r: () => number) => Move) {
  let g = begin(data, `판 ${i}`), cards = 0; const r = seeded(`손 ${i}`)
  for (;;) {
    g = play(g, pick(g, r), data); cards++
    if (!g.hearts) return { beat: g.boss, cards, g }
    if (!g.hp) { if (g.boss === BOSSES - 1) return { beat: BOSSES, cards, g }; const o = offers(g); g = advance(g, o[Math.floor(r() * o.length)], data) }
  }
}
const best = (g: Run): Move => (g.cards[0].ais.length ? 'right' : 'left'), other = (g: Run): Move => (g.cards[0].ais.length ? 'left' : 'right')
const knows = (p: number) => (g: Run, r: () => number) => (peek(g) || r() < p ? best(g) : other(g))
function rate(pick: (g: Run, r: () => number) => Move) {
  const all = Array.from({ length: 600 }, (_, i) => whole(i, pick)), mean = (f: (x: (typeof all)[number]) => number) => Math.round((all.reduce((n, x) => n + f(x), 0) / all.length) * 100) / 100
  return { first: mean(x => +(x.beat > 0)), beat: mean(x => x.beat), clear: mean(x => +(x.beat === BOSSES)), cards: mean(x => x.cards) }
}

describe('자료', () => {
  it('말한 영화와 말하지 않은 영화가 겹치지 않고 관객 수와 AI가 모두 있다', () => {
    const said = new Set(data.said.map(f => f.name)); expect(data.missing.filter(f => said.has(f.name))).toEqual([])
    expect(data.missing.every(f => f.value > 0 && !f.ais.length)).toBe(true); expect(data.said.every(f => f.ais.length > 0 && f.ais.every(k => k < data.models.length))).toBe(true)
  })
})
describe('한 번 고르기', () => {
  const pair = (f: Film): [Film, Film] => [f, loud]
  it('말하지 않은 영화를 고르면 관객 수에 공격력을 곱해 때리고 공격력이 1 는다', () => { const g = at({ cards: pair(quiet), mult: 3, hp: 1e9 }); expect(play(g, 'left', data)).toMatchObject({ hp: 1e9 - quiet.value * 3, mult: 4, hearts: HEARTS }) })
  it('말한 영화를 고르면 말한 AI 수만큼 맞고 공격력이 반으로 준다', () => { expect(play(at({ cards: pair(quiet), mult: 7 }), 'right', data)).toMatchObject({ mult: 4, hearts: HEARTS - 4, hp: HP[0] }) })
  it('시간이 지나면 한 대 맞는다', () => { expect(judge(at({}), 'late')).toMatchObject({ right: false, hurt: 1, damage: 0 }) })
  it('고른 능력이 쓰인 글대로 듣는다', () => {
    const big = { ...quiet, value: 8e6 }, small = { ...quiet, value: 5e6 }, hit = (perk: Perk, f: Film, over: Partial<Run> = {}) => judge(at({ perks: [perk], cards: pair(f), ...over }), 'left').damage
    expect(hit('big', big)).toBe(16e6); expect(hit('big', small)).toBe(5e6); expect(hit('small', small)).toBe(15e6); expect(hit('small', big)).toBe(8e6)
    expect(hit('last', big, { hearts: 4 })).toBe(24e6); expect(hit('last', big, { hearts: 5 })).toBe(8e6)
    expect(judge(at({ cards: pair(big), perks: ['combo'] }), 'left').gain).toBe(2); expect(play(at({ cards: pair(big), mult: 9, perks: ['keep'] }), 'right', data).mult).toBe(9)
    expect(time(at({ boss: 2, perks: ['slow'] }))).toBe(TIME[2] + 1000); expect(peek(at({ boss: 2, drawn: 1, perks: ['ear'] }))).toBe(true); expect(peek(at({ boss: 2, drawn: 1 }))).toBe(false)
  })
})
describe('한 판', () => {
  it('같은 씨앗은 같은 판이고, 한 판에 같은 영화가 다시 나오지 않는다', () => { expect(whole(3, best)).toEqual(whole(3, best)); for (let i = 0; i < 100; i++) { const { g } = whole(i, knows(0.9)); expect(new Set(g.used).size).toBe(g.used.length) } })
  it('늘 하나만 정답이고, 오답은 그 보스가 실제로 말한 것이고, 보스는 적게 말한 AI부터 나온다', () => {
    for (let i = 0; i < 100; i++) { const g = begin(data, `${i}`); const said = g.cards.filter(f => f.ais.length); expect(said).toHaveLength(1); expect(said[0].ais).toContain(g.order[0]) }
    const n = begin(data, 'a').order.map(k => count(data, k)); expect(n).toEqual([...n].sort((a, b) => a - b))
  })
  it('처음 두 번만 시간을 재지 않는다', () => { const a = begin(data, 'a'), b = play(a, best(a), data); expect([lesson(a), lesson(b)]).toEqual([true, true]); expect(time(a)).toBe(Infinity); expect(time(at({ drawn: 3 }))).toBe(TIME[0]) })
  it('보스를 잡으면 서로 다른 셋을 고르게 하고, 가진 것은 다시 주지 않는다', () => { const o = offers(at({ perks: ['big'], hearts: 3 })); expect(new Set(o).size).toBe(3); expect(o).not.toContain('big'); expect(offers(at({}))).not.toContain('heart'); expect(o.every(p => p in PERKS)).toBe(true) })
  it('다음 보스는 체력이 늘고 배수는 1에서 다시 쌓는다', () => { expect(advance(at({ mult: 9, hearts: 5 }), 'heart', data)).toMatchObject({ boss: 1, hp: HP[1], mult: 1, hearts: HEARTS, perks: [] }); expect(advance(at({ hearts: 5 }), 'big', data)).toMatchObject({ hearts: 7, perks: ['big'] }) })
  it('찍으면 금방 지고, 영화를 알아갈수록 멀리 간다', () => {
    const t = { 왼쪽만: rate(() => 'left'), 절반: rate(knows(0.5)), 칠할: rate(knows(0.7)), 팔할: rate(knows(0.8)), 구할: rate(knows(0.9)), 모두: rate(knows(1)) }
    console.table(t)
    expect(t.왼쪽만.clear).toBe(0); expect(t.절반.beat).toBeLessThan(1.5); expect(t.칠할.first).toBeGreaterThan(0.8); expect(t.모두.clear).toBe(1)
    expect(t.팔할.beat).toBeGreaterThan(t.칠할.beat + 0.5); expect(t.구할.beat).toBeGreaterThan(t.팔할.beat + 0.5); expect(t.구할.clear).toBeGreaterThan(0.2); expect(t.구할.clear).toBeLessThan(0.75); expect(t.팔할.clear).toBeLessThan(0.3)
  })
})
