import { describe, expect, it } from 'vitest'
import data from '../lab/slam.json'
import { COMBO, FLOOR, HEARTS, Knock, LEVELS, QUIET, TURNS, answer, begin, damage, ended, seeded, tune, type Fight, type Turn } from './slam'

const at = (i: number) => begin(data.said, data.missing, `판 ${i}`)
const play = (i: number, hit: (t: Turn, r: () => number) => boolean) => { let g: Fight = at(i); const r = seeded(`손 ${i}`); while (!ended(g)) g = answer(g, hit(g.turns[g.at], r)); return ended(g) }
const wins = (hit: (t: Turn, r: () => number) => boolean) => { let n = 0; for (let i = 0; i < 1000; i++) n += play(i, hit) === 'won' ? 1 : 0; return n / 1000 }
const knows = (p: number) => (t: Turn, r: () => number) => (t.hint || r() < p ? !t.ais.length : !!t.ais.length)

describe('영화', () => {
  it('말한 영화와 말하지 않은 영화가 겹치지 않는다', () => { const said = new Set(data.said.map(f => f.name)); expect(data.missing.filter(f => said.has(f.name))).toEqual([]) })
  it('공격력은 관객 수, 반격은 말한 AI 수다', () => { expect(data.missing.every(f => f.value > 0 && !f.ais.length)).toBe(true); expect(data.said.every(f => f.ais.length > 0 && f.ais.every(k => k < data.models.length))).toBe(true) })
})
describe('보스전', () => {
  it('같은 씨앗은 같은 보스이고 영화가 되풀이되지 않는다', () => { expect(at(3)).toEqual(at(3)); for (let i = 0; i < 200; i++) expect(new Set(at(i).turns.map(t => t.name)).size).toBe(TURNS) })
  it('알려 주는 세 편에 둘이 섞이고 마지막은 공격할 수 있다', () => { for (let i = 0; i < 200; i++) { const t = at(i).turns; expect(new Set(t.slice(0, LEVELS[0].hints).map(x => !x.ais.length)).size).toBe(2); expect(t.at(-1)!.ais).toEqual([]); expect(t.filter(x => !x.ais.length)).toHaveLength(QUIET) } })
  it('치면 관객 수만큼 깎고, AI가 말한 영화면 그 수만큼 맞고, 안 치면 그대로다', () => {
    const g = at(1), i = g.turns.findIndex(t => t.ais.length), j = g.turns.findIndex(t => !t.ais.length)
    expect(answer({ ...g, at: i }, true)).toMatchObject({ hp: g.hp, hearts: HEARTS - g.turns[i].ais.length })
    expect(answer({ ...g, at: j }, true)).toMatchObject({ hp: g.hp - damage(g.turns[j]), hearts: HEARTS })
    expect(answer(g, false)).toMatchObject({ hp: g.hp, hearts: HEARTS, at: 1 })
  })
  it('잇달아 맞히면 세지고, 한 번 틀리면 끊긴다', () => {
    const g = at(1), j = g.turns.findIndex(t => !t.ais.length), i = g.turns.findIndex(t => t.ais.length)
    expect(answer({ ...g, at: j, streak: COMBO }, true).hp).toBe(Math.max(0, g.hp - Math.round(damage(g.turns[j]) * 1.5)))
    expect(answer({ ...g, at: i, streak: 2 }, false).streak).toBe(3)
    expect(answer({ ...g, at: i, streak: 5 }, true).streak).toBe(0); expect(answer({ ...g, at: j, streak: 5 }, false).streak).toBe(0)
  })
  it('단계가 오르면 생각할 시간과 힌트가 줄기만 한다', () => { LEVELS.slice(1).forEach((l, i) => { expect(l.think).toBeLessThan(LEVELS[i].think); expect(l.hints).toBeLessThanOrEqual(LEVELS[i].hints) }); expect(begin(data.said, data.missing, 'a', 9).turns.some(t => t.hint)).toBe(false) })
  it('잘 아는 사람은 대체로 이기고, 무턱대고 치거나 가만히 있으면 진다', () => {
    const rate = { all: wins(() => true), none: wins(() => false), coin: wins(knows(0.5)), good: wins(knows(0.8)), sure: wins(knows(1)) }
    console.log('이긴 비율', rate)
    expect(rate.none).toBe(0); expect(rate.sure).toBe(1); expect(rate.all).toBeLessThan(0.15); expect(rate.good).toBeGreaterThan(0.5); expect(rate.good).toBeGreaterThan(rate.coin + 0.25)
  })
})
describe('두드림', () => {
  const still = (k: Knock, from: number, n: number, noise = 0.03) => { let hits = 0; for (let i = 0; i < n; i++) hits += k.feed([noise * Math.sin(i * 2), noise * Math.cos(i * 3), -9.81], from + i * 16) ? 1 : 0; return hits }
  it('가만히 두면 울리지 않는다', () => expect(still(new Knock(), 0, 1000)).toBe(0))
  it('한 번 친 떨림을 한 번으로 센다', () => {
    const k = new Knock(); still(k, 0, 60)
    let n = 0; [3, -2.4, 1.6, -1, 0.6, -0.3].forEach((d, i) => (n += k.feed([0, 0, -9.81 + d], 1000 + i * 16) ? 1 : 0))
    expect(n + still(k, 1100, 40)).toBe(1)
    expect(k.feed([0, 0, -6.8], 2000)).toBe(true)
  })
  it('폰을 천천히 기울이는 것은 두드림이 아니다', () => { const k = new Knock(); let n = 0; for (let i = 0; i < 300; i++) { const a = (i / 300) * 0.5; n += k.feed([9.81 * Math.sin(a), 0, -9.81 * Math.cos(a)], i * 16) ? 1 : 0 } expect(n).toBe(0) })
  it('약하게 친 것에 맞추고, 스피커 떨림이 가까우면 말이 끝난 뒤에만 듣는다', () => {
    expect(tune([4, 3, 5], 0.05, 0.2)).toEqual({ limit: 1.5, early: true })
    expect(tune([4, 3, 5], 0.05, 1.2)).toEqual({ limit: 1.5, early: false })
    expect(tune([0.6, 0.7, 0.8], 0.05, 0.1).limit).toBe(FLOOR)
  })
})
