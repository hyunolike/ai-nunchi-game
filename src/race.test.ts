import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import week from '../data/themes/2026-12-27.json'
import type { Question } from './rules'
import { AIS, seeded } from './rules'
import { CAR, FORKS, LANE, LOCK, ME, ROAD, crowd, draw, drive, fire, forkOf, hunted, laneOf, middle, nextFork, place, race, shown, split, type Race } from './race'

const pool = LATEST.questions, step = 1 / 60
/** 로봇을 멀리 치우고 길을 비운 판 */
const empty = () => { const r = race(pool, 'a'); r.things = []; r.bots.forEach((b, k) => { b.d = -4000 - k * 200; b.x = middle(k % 3) }); r.mad.next = r.peace = 1e9; return r }
const until = (r: Race, ok: (r: Race) => boolean, aim = () => r.me.x) => { const all: string[] = []; for (let i = 0; i < 6000 && !ok(r); i++) { drive(r, aim(), step); all.push(...r.events) } return all }

describe('문', () => {
  it('로봇은 세 이름 가운데 답변에서 먼저 말한 길로 가고, 정답은 가장 많이 몰린 하나뿐이다', () => {
    for (let s = 0; s < 40; s++) for (const f of race(pool, `s${s}`).forks) {
      f.went.forEach((l, k) => expect(f.names[l]).toBe(f.q.answers[k].find(n => f.names.includes(n))))
      const n = crowd(f.went); expect(n[f.answer]).toBeGreaterThanOrEqual(3); expect(n.filter(x => x >= n[f.answer])).toHaveLength(1); expect(n[f.answer]).toBeLessThan(AIS)
    }
  })
  it('세 이름을 하나도 말하지 않은 로봇이 있으면 쓰지 않는다', () => expect(split({ text: '', cards: [], answers: [['가'], ['나'], ['다'], ['가'], ['가'], ['라']] }, ['가', '나', '다'])).toBeNull())
  it('셋씩 갈린 문은 내지 않는다', () => expect(forkOf({ text: '', cards: [], answers: [['가'], ['가'], ['가'], ['나'], ['나'], ['나', '다']] }, seeded('a'))).toBeNull())
  it('한 판은 서로 다른 질문 여섯 개이고, 같은 씨앗이면 같다', () => {
    const r = race(pool, 'a'); expect(r.forks).toHaveLength(FORKS); expect(new Set(r.forks.map(f => f.q.url)).size).toBe(FORKS)
    expect(race(pool, 'a').forks.map(f => f.names)).toEqual(r.forks.map(f => f.names))
  })
  it('지우개가 세 길을 모두 막지 않는다', () => { for (let s = 0; s < 40; s++) { const r = race(pool, `s${s}`); for (const o of r.things) expect(r.things.filter(p => p.kind === 'eraser' && p.at === o.at).length).toBeLessThan(3) } })
  it('내 길이 정해지기 전에는 앞선 로봇도 문을 지나지 않고 정답 길로 먼저 비키지 않는다', () => {
    for (let s = 0; s < 12; s++) {
      // 같은 판에서 정답만 바꿔도, 공개하기 전까지는 로봇의 움직임이 똑같아야 한다.
      const a = race(pool, `h${s}`), b = race(pool, `h${s}`); b.forks[0].went = a.forks[0].went.map(l => (l + 1) % 3)
      while (!shown(a, a.forks[0])) { drive(a, 150, step); drive(b, 150, step); if (!shown(a, a.forks[0])) expect(a.bots.map(c => [c.x, c.d])).toEqual(b.bots.map(c => [c.x, c.d])) }
      for (const c of a.bots) expect(c.d).toBeLessThan(a.forks[0].at)
    }
  })
  it('노란 줄을 넘으면 옆길로 가지 못한다', () => {
    const r = empty(), f = r.forks[0]; until(r, r => r.me.d > f.at - LOCK, () => middle(0)); expect(r.me.lane).toBe(0)
    until(r, r => r.me.d >= f.at - 10, () => { expect(laneOf(r.me.x)).toBe(0); return middle(2) })
  })
  it('정답이면 아이템을 받고 오답이면 받지 못한다. 네 곳 이상 몰리면 두 개다', () => {
    for (const lane of [0, 1, 2]) for (let s = 0; s < 8; s++) {
      const r = race(pool, `g${s}`), f = r.forks[0]; r.things = []; r.mad.next = r.peace = 1e9; r.bots.forEach((b, k) => { b.d = -4000 - k * 200 })
      const all = until(r, r => r.took.length === 1, () => middle(lane)); expect(r.took).toEqual([lane]); expect(all.includes('right')).toBe(lane === f.answer)
      expect(r.me.n).toBe(lane === f.answer ? (crowd(f.went)[lane] >= 4 ? 2 : 1) : 0)
    }
  })
})
describe('아이템과 충돌', () => {
  const ready = () => { const r = empty(); until(r, r => r.t > 1); return r }
  const give = (r: Race, k: number, item: 'boost' | 'missile' | 'eraser' | 'shield') => { const c = k === ME ? r.me : r.bots[k]; c.item = item; c.n = 1; return c }
  it('앞선 차에는 지키는 것이, 뒤처진 차에는 따라잡는 것이 잘 나온다', () => {
    const count = (rank: number) => { const all = Array.from({ length: 100 }, (_, i) => draw(rank, i / 100)); return all.filter(i => i === 'boost' || i === 'missile').length }
    expect(count(1)).toBeLessThan(40); expect(count(6)).toBeGreaterThan(80)
  })
  it('내 미사일은 앞차를 쫓아가 맞히고, 아이템은 하나 줄어든다', () => {
    const r = ready(); r.bots[2].d = r.me.d + 300; r.bots[2].x = middle(2); give(r, ME, 'missile'); drive(r, r.me.x, step, true); expect(r.me.item).toBeNull()
    expect(until(r, r => r.bots[2].hurt > 0 || r.t > 5)).toContain('got'); expect(r.bots[2].hurt).toBeGreaterThan(0)
  })
  /** 로봇이 뒤에서 나를 쏜다. */
  const shot = (swerve: boolean, set?: (r: Race) => void) => { const r = ready(); r.bots[0].d = r.me.d - 400; r.bots[0].x = r.me.x; r.bots[0].hold = 1e9; give(r, 0, 'missile'); set?.(r); fire(r, 0); expect(hunted(r)).toBeDefined(); const x = r.me.x; return { r, all: until(r, r => !hunted(r) || r.t > 6, () => (swerve && r.me.d - hunted(r)!.d < 120 ? x + 120 : x)) } }
  it('가만히 있으면 미사일에 맞고, 가까이 왔을 때 비키면 피한다', () => { expect(shot(false).all).toContain('hit'); const s = shot(true).all; expect(s).toContain('dodge'); expect(s).not.toContain('hit') })
  it('방어막과 뒤에 놓은 지우개는 미사일을 한 번 막는다', () => {
    const a = shot(false, r => { give(r, ME, 'shield'); fire(r, ME) }); expect(a.all).toContain('guard'); expect(a.all).not.toContain('hit'); expect(a.r.me.shield).toBe(0)
    const b = shot(false, r => { give(r, ME, 'eraser'); fire(r, ME) }); expect(b.all).toContain('guard'); expect(b.all).not.toContain('hit')
  })
  it('내가 놓은 지우개는 나를 막지 않고 뒤따르는 로봇을 돌게 한다', () => {
    const r = ready(); r.bots[1].d = r.me.d - 200; r.bots[1].x = r.me.x; give(r, ME, 'eraser'); r.bots[1].v = 430
    const o = r.me.x; fire(r, ME); r.things[0].x = 60; r.bots[1].lane = 0; r.bots[1].x = 60; expect(until(r, r => r.bots[1].hurt > 0 || r.t > 6, () => o)).toContain('got')
  })
  it('옆에서 부딪히면 서로 튕기고, 뒤에서 받으면 앞차가 밀려 나간다', () => {
    const r = ready(), b = r.bots[0]; b.d = r.me.d; b.v = r.me.v; b.x = r.me.x + 30; drive(r, r.me.x, step); expect(r.events).toContain('bump'); expect(r.me.kick).toBeLessThan(0); expect(b.kick).toBeGreaterThan(0)
    const q = ready(), c = q.bots[0]; c.d = q.me.d + 50; c.x = q.me.x; c.v = 200; const was = q.me.v; drive(q, q.me.x, step); expect(q.events).toContain('ram'); expect(q.me.v).toBeLessThan(was); expect(c.v).toBeGreaterThan(200)
  })
  it('스치듯 추월하면 한 칸씩 차고 세 번째에 부스터가 나간다', () => {
    const r = ready(), all: string[] = []
    for (let i = 0; i < 3; i++) { const b = r.bots[i]; b.d = r.me.d + 1; b.v = 100; b.x = r.me.x + (r.me.x > 150 ? -1 : 1) * (CAR.w + 14); b.hurt = 0.5; drive(r, r.me.x, step); all.push(...r.events); b.d = -4000 - i * 200 }
    expect(all.filter(e => e === 'close')).toHaveLength(2); expect(all).toContain('burst'); expect(r.me.fast).toBeGreaterThan(0)
  })
})
// 새 주의 답으로 난이도가 조금 흔들려도 주간 갱신이 멈추지 않게 한 주로 고정해 잰다.
describe('균형', () => {
  const fixed = week.questions as unknown as Question[]
  /** 사람 흉내. know는 정답을 맞힐 확률이고 null이면 질문을 보지 않는다. 지우개는 가끔 놓친다. */
  const run = (seed: string, know: number | null) => {
    const r = race(fixed, seed), rnd = seeded(seed + know); let aim = r.me.x, seen = 0, asked = 0, pick = 1, held = 0
    while (!r.done && r.t < 90) {
      const f = nextFork(r), me = r.me, row = r.things.find(o => o.kind === 'eraser' && !o.gone && o.at > me.d && o.at < me.d + 300)
      if (row && row.at !== seen) { seen = row.at; if (rnd() > 0.15) { const shut = r.things.filter(o => o.kind === 'eraser' && Math.abs(o.at - row.at) < 60).map(o => laneOf(o.x)), free = [0, 1, 2].filter(l => !shut.includes(l)); if (free.length) aim = middle(free.includes(me.lane) ? me.lane : free[0]) } }
      if (f && f.at !== asked) { asked = f.at; const no = [0, 1, 2].filter(l => l !== f.answer); pick = know !== null && rnd() < know ? f.answer : no[Math.floor(rnd() * 2)] }
      if (f && !row && know !== null && me.d > f.at - LOCK - 450 && me.d < f.at) aim = middle(pick)
      const front = r.bots.find(b => b.d > me.d && b.d - me.d < 150 && Math.abs(b.x - aim) < 44)
      held = me.item ? held + step : 0
      drive(r, front ? front.x + (front.x > middle(laneOf(aim)) || front.x > 250 ? -50 : 50) : aim, step, held > 0.7)
      for (const c of [me, ...r.bots]) if (!(c.x >= 0 && c.x <= ROAD && Number.isFinite(c.d))) throw new Error('길을 벗어났다')
    }
    return { place: place(r), t: r.t }
  }
  const mean = (know: number | null) => { const a = Array.from({ length: 120 }, (_, i) => run(`m${i}`, know)); expect(Math.max(...a.map(x => x.t))).toBeLessThan(60); return a.reduce((s, x) => s + x.place, 0) / a.length }
  it('정답을 아는 쪽이 이기고, 피하기만 하거나 늘 틀리면 뒤처진다', () => {
    const all = mean(1), most = mean(0.75), dodge = mean(null), none = mean(0); console.log({ 정답만: all, 넷에셋: most, 피하기만: dodge, 늘오답: none })
    expect(all).toBeLessThan(2.5); expect(most).toBeLessThan(dodge - 0.8); expect(dodge).toBeGreaterThanOrEqual(4); expect(none).toBeGreaterThan(dodge); expect(LANE * 3).toBe(ROAD)
  }, 30_000)
})
