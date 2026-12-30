import { AIS, seeded, shuffle, type Question } from './rules.ts'

/** 문방구 미니카의 규칙. 거리는 점 단위이고 화면은 race-lab.ts가 맡는다. */
export type Fork = { q: Question; names: string[]; /** 로봇마다 가는 길 0~2 */ went: number[]; at: number; /** 로봇마다 길을 정하는 자리(갈림길까지 남은 거리) */ tell: number[] }
export type Thing = { at: number; lane: number; kind: 'eraser' | 'boost'; gone?: boolean }
export type Car = { x: number; d: number; v: number; lane: number }
export type Race = { forks: Fork[]; things: Thing[]; me: Car; bots: Car[]; t: number; hurt: number; fast: number; took: number[]; done: boolean; length: number; events: string[] }

export const LANE = 100, ROAD = LANE * 3, FORKS = 6, LEG = 2500, SPLIT = 875, CAR = { w: 34, h: 48 }
const FIRST = 1875, SPEED = 412, BOT = 440
/** 같은 길에 있는 다른 차의 수에 따른 빠르기 */
export const FLOW = [1.3, 1, 0.86, 0.74, 0.63, 0.54, 0.46]
export const middle = (lane: number) => (lane + 0.5) * LANE
export const laneOf = (x: number) => Math.max(0, Math.min(2, Math.floor(x / LANE)))

/** 로봇이 답변에서 세 이름 가운데 먼저 말한 것. 하나도 말하지 않은 로봇이 있으면 쓰지 않는다. */
export function split(q: Question, names: string[]) {
  const went = q.answers.map(list => names.indexOf(list.find(n => names.includes(n)) ?? ''))
  return went.length === AIS && went.every(l => l >= 0) ? went : null
}
/** 한쪽으로 몰리되 모두 한 길은 아닌 이름 셋 */
export function forkOf(q: Question, rnd: () => number) {
  const names = shuffle([...new Set(q.answers.flat())].filter(n => n.length <= 8), rnd)
  for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) for (let c = b + 1; c < names.length; c++) {
    const three = shuffle([names[a], names[b], names[c]], rnd), went = split(q, three)
    const most = went ? Math.max(...[0, 1, 2].map(l => went.filter(w => w === l).length)) : 0
    if (went && most >= 3 && most <= 5) return { names: three, went }
  }
  return null
}

export function race(pool: Question[], seed: string): Race {
  const rnd = seeded(seed), forks: Fork[] = [], things: Thing[] = []
  for (const q of shuffle(pool, rnd)) {
    if (forks.length === FORKS) break
    const f = q.text.length <= 26 ? forkOf(q, rnd) : null; if (!f) continue
    const order = shuffle([0, 1, 2, 3, 4, 5], rnd)
    forks.push({ q, ...f, at: FIRST + forks.length * LEG, tell: order.map(o => 525 + o * 137) })
  }
  forks.forEach((f, i) => {
    const from = i ? f.at - LEG + SPLIT : 375
    // 갈림길이 어려워질수록 지우개가 는다. 언제나 한 길은 비어 있다.
    for (const [n, gap] of [400, 950].entries()) {
      const lanes = shuffle([0, 1, 2], rnd), at = from + gap; if (at > f.at - 325) continue
      things.push({ at, lane: lanes[0], kind: 'eraser' }); if (i + n > 2) things.push({ at, lane: lanes[1], kind: 'eraser' })
      if (n === 0) things.push({ at: at + 250, lane: lanes[Math.floor(rnd() * 3)], kind: 'boost' })
    }
  })
  const bots = Array.from({ length: AIS }, (_, k) => ({ x: middle(k % 3) + (k < 3 ? -20 : 20), d: 70 - Math.floor(k / 3) * 70, v: 0, lane: k % 3 }))
  return { forks, things, me: { x: ROAD / 2, d: -90, v: 0, lane: 1 }, bots, t: 0, hurt: 0, fast: 0, took: [], done: false, length: FIRST + FORKS * LEG - 625, events: [] }
}

/** 지금 지나고 있거나 다음에 올 갈림길 */
export const nextFork = (r: Race, d = r.me.d) => r.forks.find(f => d < f.at + SPLIT)
export const inside = (f: Fork | undefined, d: number) => !!f && d >= f.at && d < f.at + SPLIT
/** 이미 길을 정한 로봇 */
export const told = (r: Race, f: Fork) => f.went.flatMap((_, k) => (r.bots[k].d > f.at - f.tell[k] || r.me.d > f.at - f.tell[k] ? [k] : []))
/** 1등부터 */
export const place = (r: Race) => 1 + r.bots.filter(b => b.d > r.me.d).length

/** aim은 가려는 가로 자리다. 일어난 일은 events에 담는다. */
export function drive(r: Race, aim: number, dt: number) {
  r.events = []; if (r.done) return
  r.t += dt; r.hurt = Math.max(0, r.hurt - dt); r.fast = Math.max(0, r.fast - dt)
  const me = r.me, f = nextFork(r), was = inside(f, me.d)
  if (was) aim = Math.max(me.lane * LANE + 20, Math.min(me.lane * LANE + LANE - 20, aim))
  me.x += Math.max(-560 * dt, Math.min(560 * dt, Math.max(20, Math.min(ROAD - 20, aim)) - me.x))
  if (!was) me.lane = laneOf(me.x)
  const crowd = was ? f!.went.filter(l => l === me.lane).length : 0
  let want = SPEED * (was ? FLOW[crowd] : 1) * (r.fast ? 1.35 : 1) * (r.hurt ? 0.45 : 1)
  // 앞차에 닿으면 앞차보다 빨리 갈 수 없다.
  const front = r.bots.find(b => Math.abs(b.x - me.x) < 28 && b.d > me.d && b.d - me.d < CAR.h + 2)
  if (front) { want = Math.min(want, front.v * 0.96); r.events.push('bump') }
  me.v += (want - me.v) * Math.min(1, dt * 7); const before = me.d; me.d += me.v * dt
  if (f && !was && inside(f, me.d)) { me.lane = laneOf(me.x); r.took.push(me.lane); const n = f.went.filter(l => l === me.lane).length; r.events.push(n === 0 ? 'alone' : n >= 3 ? 'jam' : 'enter') }
  for (const o of r.things) if (!o.gone && o.at > before - 10 && o.at <= me.d + 24 && Math.abs(middle(o.lane) - me.x) < 42) {
    o.gone = true
    if (o.kind === 'boost') { r.fast = 0.9; r.events.push('boost') } else { r.hurt = 0.8; me.v *= 0.4; r.events.push('hit') }
  }
  r.bots.forEach((b, k) => {
    const g = nextFork(r, b.d), split = inside(g, b.d), row = r.things.find(o => o.kind === 'eraser' && o.at > b.d - 30 && o.at < b.d + 275)
    if (g && (split || g.at - b.d < g.tell[k])) b.lane = g.went[k]
    else if (row) { const shut = r.things.filter(o => o.kind === 'eraser' && o.at === row.at).map(o => o.lane); if (shut.includes(b.lane)) b.lane = [0, 1, 2].filter(l => !shut.includes(l)).sort((p, q) => Math.abs(p - b.lane) - Math.abs(q - b.lane))[0] }
    const to = middle(b.lane) + (k % 2 ? 21 : -21); b.x += Math.max(-300 * dt, Math.min(300 * dt, to - b.x))
    const with_ = split ? g!.went.filter(l => l === b.lane).length - 1 + (was && me.lane === b.lane ? 1 : 0) : 0
    let go = BOT * (split ? FLOW[with_] : 1) * (1 + ((k * 7) % 5 - 2) * 0.006)
    // 너무 벌어지면 재미가 없으므로 조금 당긴다.
    const gap = b.d - me.d; if (gap > 230) go *= 0.9; else if (gap < -260) go *= 1.1
    const ahead = r.bots.find(o => o !== b && Math.abs(o.x - b.x) < 28 && o.d > b.d && o.d - b.d < CAR.h + 6); if (ahead) go = Math.min(go, ahead.v * 0.97)
    b.v += (go - b.v) * Math.min(1, dt * 5); b.d += b.v * dt
  })
  if (me.d >= r.length) { r.done = true; r.events.push('goal') }
}
