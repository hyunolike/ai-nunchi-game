import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { AIS, seeded } from './rules'
import { FLOW, FORKS, LANE, SPLIT, drive, forkOf, middle, nextFork, place, race, split, told, type Race } from './race'

const pool = LATEST.questions
describe('갈림길', () => {
  it('로봇은 세 이름 가운데 답변에서 먼저 말한 길로 간다', () => {
    for (let s = 0; s < 40; s++) for (const f of race(pool, `s${s}`).forks) f.went.forEach((l, k) => {
      const first = f.q.answers[k].find(n => f.names.includes(n)); expect(f.names[l]).toBe(first)
    })
  })
  it('세 이름을 하나도 말하지 않은 로봇이 있으면 쓰지 않는다', () => expect(split({ text: '', cards: [], answers: [['가'], ['나'], ['다'], ['가'], ['가'], ['라']] }, ['가', '나', '다'])).toBeNull())
  it('여섯이 모두 한 길로 가는 갈림길은 내지 않는다', () => { for (const q of pool) { const f = forkOf(q, seeded('a')); if (f) expect(new Set(f.went).size).toBeGreaterThan(1) } })
  it('한 판은 서로 다른 질문 여섯 개이고, 같은 씨앗이면 같다', () => {
    const r = race(pool, 'a'); expect(r.forks).toHaveLength(FORKS); expect(new Set(r.forks.map(f => f.q.url)).size).toBe(FORKS)
    expect(race(pool, 'a').forks.map(f => f.names)).toEqual(r.forks.map(f => f.names))
  })
  it('지우개가 세 길을 모두 막지 않는다', () => { for (let s = 0; s < 40; s++) { const r = race(pool, `s${s}`); for (const o of r.things) expect(r.things.filter(p => p.kind === 'eraser' && p.at === o.at).length).toBeLessThan(3) } })
  it('차가 많은 길일수록 느리다', () => FLOW.slice(1).forEach((v, i) => expect(v).toBeLessThan(FLOW[i])))
})
describe('달리기', () => {
  it('갈림길 안에서는 옆길로 넘어가지 못한다', () => {
    const r = race(pool, 'a'), f = r.forks[0]; while (r.me.d < f.at + 20) drive(r, middle(0), 1 / 60)
    while (r.me.d < f.at + SPLIT - 20) { drive(r, middle(2), 1 / 60); expect(r.me.x).toBeLessThan(LANE) }
  })
  /** 사람 흉내. 지우개는 가끔 놓친다. */
  const run = (seed: string, style: 'avoid' | 'late' | 'random' | 'crowd', miss: number) => {
    const r: Race = race(pool, seed), rnd = seeded(seed + style); let aim = r.me.x, seen = '', guess = 1
    while (!r.done && r.t < 120) {
      const f = nextFork(r)!, row = r.things.find(o => o.kind === 'eraser' && !o.gone && o.at > r.me.d && o.at < r.me.d + 325), key = row ? `${row.at}` : ''
      if (row && key !== seen) { seen = key; if (rnd() > miss) { const shut = r.things.filter(o => o.kind === 'eraser' && o.at === row.at).map(o => o.lane); const free = [0, 1, 2].filter(l => !shut.includes(l)); aim = middle(free.includes(r.me.lane) ? r.me.lane : free[0]) } }
      if (f && !row && r.me.d < f.at && f.at - r.me.d < (style === 'late' ? 412 : 650)) {
        const n = [0, 0, 0]; for (const k of told(r, f)) n[f.went[k]]++
        aim = middle(style === 'random' ? guess : n.indexOf(style === 'crowd' ? Math.max(...n) : Math.min(...n)))
      } else if (f && r.me.d > f.at) guess = Math.floor(rnd() * 3)
      drive(r, aim, 1 / 60)
    }
    return { place: place(r), t: r.t }
  }
  it('로봇을 보고 피하면 앞서고, 따라가면 뒤처지며, 한 판은 1분 안에 끝난다', () => {
    const show: Record<string, string> = {}, mean = (style: Parameters<typeof run>[1], miss: number) => { const a = Array.from({ length: 40 }, (_, i) => run(`m${i}`, style, miss)); const p = a.reduce((s, x) => s + x.place, 0) / 40; show[`${style} ${miss}`] = `${p.toFixed(1)}등, 1등 ${a.filter(x => x.place === 1).length}/40, ${(a.reduce((s, x) => s + x.t, 0) / 40).toFixed(0)}초`; expect(a.every(x => x.t < 60)).toBe(true); return p }
    const good = mean('avoid', 0.1), late = mean('late', 0.3), dull = mean('random', 0.3), crowd = mean('crowd', 0.3); console.log(show)
    expect(good).toBeLessThan(dull); expect(dull).toBeLessThan(crowd); expect(late).toBeLessThan(crowd); expect(AIS).toBe(6)
  })
})
