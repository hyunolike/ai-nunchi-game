import { describe, expect, it } from 'vitest'
import data from '../tests/fixtures/slam-2026-12-27.json'
import now from '../data/slam.json'
// @ts-expect-error 데이터를 만드는 스크립트라 타입 선언이 없다.
import { slamNow } from '../scripts/slam.mjs'
// @ts-expect-error 위와 같다.
import { changed, weekly } from '../scripts/facts.mjs'
import { BOSSES, HEARTS, HP, PERKS, TIME, advance, almost, better, begin, count, grade, judge, lesson, offers, peek, pin, play, seeded, time, type Card, type Film, type Move, type Perk, type Run } from './slam'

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
  it('저장한 값이 이번 주 답에서 다시 센 값과 같다', () => expect(now).toEqual(slamNow()))
  // 모의 대결은 매주 바뀌는 답에 흔들리지 않게 2026-12-27 주로 재고, 이번 주는 놀 수 있는지만 본다.
  it('이번 주에도 말한 영화와 말하지 않은 영화가 겹치지 않고, 모든 AI와 한 판씩 겨룰 만큼 있다', () => {
    const said = new Set(now.said.map(f => f.name)); expect(now.missing.filter(f => said.has(f.name))).toEqual([])
    expect(now.missing.every(f => f.value > 0 && !f.ais.length)).toBe(true); expect(now.said.every(f => f.ais.length > 0 && f.ais.every(k => k < now.models.length))).toBe(true)
    expect(now.models).toHaveLength(BOSSES); for (let k = 0; k < BOSSES; k++) expect(count(now, k), now.models[k]).toBeGreaterThan(5)
    expect(now.missing.length).toBeGreaterThan(30)
  })
  it('AI가 말한 영화는 그 답이 나온 질문을, 달라진 답은 원문과 대조한 기록을 가리킨다', () => {
    const week = weekly(now.week), moves = changed(now.week).moves ?? []
    for (const f of now.said) { expect(f.asked.length, f.name).toBeGreaterThan(0); for (const q of f.asked) expect(Object.values(week.questions[now.asked[q].slug].answers as Record<string, { n: string }[] | null>).some(l => l?.some(x => x.n === f.name)), f.name).toBe(true) }
    for (const m of now.moves) expect(moves).toContainEqual(expect.objectContaining({ slug: now.asked[m.asked].slug, name: m.name, from: m.from, to: m.to }))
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
describe('다시 도전할 이유', () => {
  it('전에 놓친 영화가 다시 나오고, 맞히면 두 배로 때린 뒤 빚이 없어진다', () => {
    const owed = data.missing.slice(0, 5).map(f => f.name); let seen = 0
    for (let i = 0; i < 200; i++) { const g = begin(data, `${i}`, owed); if (g.cards.some(f => owed.includes(f.name))) seen++ }
    expect(seen).toBeGreaterThan(50); expect(seen).toBeLessThan(110)
    const g = at({ cards: [quiet, loud], mult: 3, hp: 1e9, grudges: [quiet.name, '다른 영화'] })
    expect(judge(g, 'left')).toMatchObject({ revenge: true, damage: quiet.value * 6 }); expect(play(g, 'left', data).grudges).toEqual(['다른 영화']); expect(play(g, 'right', data).grudges).toHaveLength(2)
  })
  it('아깝다는 말은 이번 보스에게서 놓친 대미지가 남은 체력 이상일 때만 한다', () => {
    const g = at({ boss: 1, hp: 2e7 }), m = (damage: number, boss = 1) => ({ film: quiet, damage, boss })
    expect(almost(g, [m(1.9e7), m(9e7, 0)])).toBeNull(); expect(almost(g, [m(2e7), m(3e7)])).toEqual(m(3e7))
  })
  it('카드 등급은 잡은 로봇 수로만 정하고, 더 나은 카드만 최고로 남긴다', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(grade)).toEqual([0, 0, 1, 1, 2, 2, 3])
    const c = (n: number, sum: number): Card => ({ beat: Array.from({ length: n }, (_, i) => i), films: 1, sum, best: '', hit: 0, week: '' })
    expect([better(c(1, 1), null), better(c(2, 1), c(1, 9)), better(c(1, 9), c(1, 1)), better(c(1, 1), c(1, 1)), better(c(0, 9), c(1, 1))]).toEqual([true, true, true, false, false])
    const none = [null, null, null, null], gold = c(4, 1), paper = c(1, 5)
    expect(pin(none, gold)).toEqual([gold, gold, gold, null]); expect(pin([paper, null, null, null], gold)).toEqual([paper, gold, gold, null]); expect(pin([paper, null, c(5, 1), null], gold)[2]).toEqual(c(5, 1))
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
