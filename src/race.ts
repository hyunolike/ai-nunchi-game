import { AIS, seeded, shuffle, type Question } from './rules.ts'

/** 문방구 미니카의 규칙. 거리는 점 단위이고 화면은 race-view.ts가 맡는다. 명세: docs/features/race/spec.md */
export type Item = 'boost' | 'missile' | 'eraser' | 'shield'
/** went는 로봇마다 가는 길 0~2, answer는 가장 많이 몰린 길, at은 문의 자리 */
export type Fork = { q: Question; names: string[]; went: number[]; answer: number; at: number }
/** by는 놓은 차. 처음부터 길에 있던 것에는 없다. */
export type Thing = { at: number; x: number; kind: 'eraser' | 'boost'; by?: number; gone?: boolean }
export type Car = { x: number; d: number; v: number; lane: number; kick: number; hurt: number; fast: number; shield: number; safe: number; item: Item | null; n: number; hold: number }
/** 차의 번호는 로봇이 0~5, 내가 ME다. to가 -1이면 쫓는 차가 없다. */
export type Shot = { x: number; d: number; from: number; to: number; life: number }
export type Race = { forks: Fork[]; things: Thing[]; shots: Shot[]; me: Car; bots: Car[]; t: number; dash: number; took: number[]; done: boolean; length: number; events: string[]; /** 마지막으로 부딪힌 자리 */ spot: { x: number; d: number }; mad: { k: number; until: number; next: number }; peace: number; knock: number; rnd: () => number }

export const ME = AIS, LANE = 100, ROAD = LANE * 3, FORKS = 6, LEG = 2500, CAR = { w: 42, h: 56 }
/** 문 앞 LOCK에서 길이 정해지고, 문을 지나 SPLIT까지 결과를 보여 준다. */
export const LOCK = 420, SPLIT = 330
const FIRST = 1900, SPEED = 396, BOT = 436, WAIT = 110
export const middle = (lane: number) => (lane + 0.5) * LANE
export const laneOf = (x: number) => Math.max(0, Math.min(2, Math.floor(x / LANE)))
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

/** 로봇이 답변에서 세 이름 가운데 먼저 말한 것. 하나도 말하지 않은 로봇이 있으면 쓰지 않는다. */
export function split(q: Question, names: string[]) {
  const went = q.answers.map(list => names.indexOf(list.find(n => names.includes(n)) ?? ''))
  return went.length === AIS && went.every(l => l >= 0) ? went : null
}
export const crowd = (went: number[]) => [0, 1, 2].map(l => went.filter(w => w === l).length)
/** 한쪽으로 몰리되 모두 한 길은 아니고, 공동 1위도 없는 이름 셋 */
export function forkOf(q: Question, rnd: () => number) {
  const names = shuffle([...new Set(q.answers.flat())].filter(n => n.length <= 8), rnd)
  for (let a = 0; a < names.length; a++) for (let b = a + 1; b < names.length; b++) for (let c = b + 1; c < names.length; c++) {
    const three = shuffle([names[a], names[b], names[c]], rnd), went = split(q, three); if (!went) continue
    const n = crowd(went), most = Math.max(...n)
    if (most >= 3 && most <= 5 && n.filter(x => x === most).length === 1) return { names: three, went, answer: n.indexOf(most) }
  }
  return null
}

export function race(pool: Question[], seed: string): Race {
  const rnd = seeded(seed), forks: Fork[] = [], things: Thing[] = []
  for (const q of shuffle(pool, rnd)) {
    if (forks.length === FORKS) break
    const f = q.text.length <= 26 ? forkOf(q, rnd) : null
    if (f) forks.push({ q, ...f, at: FIRST + forks.length * LEG })
  }
  forks.forEach((f, i) => {
    // 뒤로 갈수록 지우개가 는다. 언제나 한 길은 비어 있다.
    for (const [n, gap] of [480, 1000, 1480].entries()) {
      const at = (i ? f.at - LEG : 120) + gap, lanes = shuffle([0, 1, 2], rnd); if (at > f.at - LOCK - 180) continue
      things.push({ at, x: middle(lanes[0]), kind: 'eraser' }); if (i + n > 2) things.push({ at, x: middle(lanes[1]), kind: 'eraser' })
      if (n === 1) things.push({ at: at + 240, x: middle(lanes[Math.floor(rnd() * 3)]), kind: 'boost' })
    }
  })
  const car = (x: number, d: number, lane: number): Car => ({ x, d, v: 0, lane, kick: 0, hurt: 0, fast: 0, shield: 0, safe: 0, item: null, n: 0, hold: 0 })
  const bots = Array.from({ length: AIS }, (_, k) => car(middle(k % 3), 90 - Math.floor(k / 3) * 80, k % 3))
  return { forks, things, shots: [], me: car(ROAD / 2, -90, 1), bots, t: 0, dash: 0, took: [], done: false, length: FIRST + FORKS * LEG - 1300, events: [], spot: { x: 0, d: 0 }, mad: { k: -1, until: 0, next: 5 }, peace: 7, knock: 0, rnd }
}

/** 지금 고르고 있거나 막 지난 문 */
export const nextFork = (r: Race, d = r.me.d) => r.forks.find(f => d < f.at + SPLIT)
/** 길이 정해져 바꿀 수 없는 곳 */
export const inside = (f: Fork | undefined, d: number) => !!f && d >= f.at - LOCK && d < f.at
/** 내 길이 정해져 로봇의 길을 공개해도 되는가 */
export const shown = (r: Race, f: Fork) => r.me.d >= f.at - LOCK
/** 1등부터 */
export const place = (r: Race) => 1 + r.bots.filter(b => b.d > r.me.d).length
const at = (r: Race, k: number) => (k === ME ? r.me : r.bots[k])
/** 나를 쫓는 미사일 */
export const hunted = (r: Race) => r.shots.find(s => s.to === ME)

/** 앞선 차에는 지키는 것이, 뒤처진 차에는 따라잡는 것이 잘 나온다. */
export function draw(rank: number, luck: number): Item {
  if (rank <= 2) return luck < 0.4 ? 'eraser' : luck < 0.75 ? 'shield' : luck < 0.9 ? 'boost' : 'missile'
  return luck < 0.5 ? 'boost' : luck < 0.9 ? 'missile' : 'shield'
}
/** 맞은 차를 돌게 한다. 방어막이 있으면 대신 깨진다. */
function strike(r: Race, k: number) {
  const c = at(r, k); if (c.safe) return
  if (c.shield) { c.shield = 0; c.safe = 0.6; if (k === ME) r.events.push('guard'); return }
  c.hurt = 0.85; c.v *= 0.4; c.fast = 0; c.safe = 2.2; if (k === ME) r.events.push('hit')
}
export function fire(r: Race, k: number) {
  const c = at(r, k); if (!c.item || c.hurt) return false
  const kind = c.item
  if (kind === 'boost') c.fast = 1.3
  if (kind === 'shield') c.shield = 6
  if (kind === 'eraser') r.things.push({ at: c.d - 64, x: c.x, kind: 'eraser', by: k })
  if (kind === 'missile') {
    const ahead = [...r.bots.keys(), ME].filter(i => i !== k && at(r, i).d > c.d + 20 && at(r, i).d < c.d + 900).sort((a, b) => at(r, a).d - at(r, b).d)[0] ?? -1
    r.shots.push({ x: c.x, d: c.d + 40, from: k, to: ahead, life: 3 })
    if (ahead === ME) { r.events.push('alarm'); r.peace = r.t + 5 }
  }
  if (--c.n <= 0) { c.item = null; c.n = 0 }
  if (k === ME) r.events.push(`use-${kind}`)
  return true
}

/** aim은 가려는 가로 자리, use는 아이템을 쓰는지. 일어난 일은 events에 담는다. */
export function drive(r: Race, aim: number, dt: number, use = false) {
  r.events = []; if (r.done) return
  r.t += dt; r.knock = Math.max(0, r.knock - dt)
  const me = r.me, all = [...r.bots, me], before = all.map(c => c.d)
  for (const c of all) { for (const k of ['hurt', 'fast', 'shield', 'safe'] as const) c[k] = Math.max(0, c[k] - dt); c.kick *= Math.exp(-7 * dt) }
  if (use) fire(r, ME)

  // 나
  const f = nextFork(r)
  if (inside(f, me.d)) aim = clamp(aim, me.lane * LANE + 24, me.lane * LANE + LANE - 24)
  const grip = me.hurt ? 90 : Math.abs(me.kick) > 60 ? 240 : 560
  me.x += clamp(clamp(aim, 24, ROAD - 24) - me.x, -grip * dt, grip * dt) + me.kick * dt
  if (inside(f, me.d)) me.x = clamp(me.x, me.lane * LANE + 18, me.lane * LANE + LANE - 18); else me.lane = laneOf(me.x)
  me.v += (SPEED * (me.fast ? 1.38 : 1) * (me.hurt ? 0.4 : 1) - me.v) * Math.min(1, dt * 6); me.d += me.v * dt
  if (f && before[ME] < f.at - LOCK && me.d >= f.at - LOCK) { me.lane = laneOf(me.x); r.events.push('lock') }

  // 로봇
  if (r.t > r.mad.next) {
    const k = [...r.bots.keys()].filter(i => Math.abs(r.bots[i].d - me.d) < 150).sort((a, b) => Math.abs(r.bots[a].d - me.d) - Math.abs(r.bots[b].d - me.d))[0]
    if (k !== undefined) r.mad = { k, until: r.t + 1.1, next: r.t + 4.5 + r.rnd() * 3 }
  }
  r.bots.forEach((b, k) => {
    const g = nextFork(r, b.d), open = !g || shown(r, g), near = !!g && b.d < g.at && b.d > g.at - LOCK
    const row = r.things.find(o => o.kind === 'eraser' && !o.gone && o.by === undefined && o.at > b.d - 30 && o.at < b.d + 260)
    if (near && open) b.lane = g!.went[k]
    else if (row) { const shut = r.things.filter(o => o.kind === 'eraser' && o.at === row.at).map(o => laneOf(o.x)); if (shut.includes(b.lane)) b.lane = [0, 1, 2].filter(l => !shut.includes(l)).sort((p, q) => Math.abs(p - b.lane) - Math.abs(q - b.lane))[0] }
    const angry = r.mad.k === k && r.t < r.mad.until && !near
    // 몸싸움을 걸 때가 아니면 나를 비켜 간다.
    const home = middle(b.lane) + (k % 2 ? 24 : -24), close = Math.abs(b.d - me.d) < 130 && Math.abs(home - me.x) < CAR.w + 6
    const to = angry ? me.x : close ? me.x + (home === me.x ? 1 : Math.sign(home - me.x)) * (CAR.w + 10) : home, turn = near ? 560 : angry ? 260 : 300
    b.x = clamp(b.x + (b.hurt ? 0 : clamp(to - b.x, -turn * dt, turn * dt)) + b.kick * dt, 20, ROAD - 20)
    let go = BOT * (1 + ((k * 7) % 5 - 2) * 0.008) * (b.fast ? 1.25 : 1) * (b.hurt ? 0.4 : 1)
    // 너무 벌어지면 재미가 없으므로 조금 당긴다.
    const gap = b.d - me.d; if (gap > 260) go *= 0.9; else if (gap < -300) go *= 1.12
    const ahead = r.bots.find(o => o !== b && Math.abs(o.x - b.x) < CAR.w && o.d > b.d && o.d - b.d < CAR.h + 14); if (ahead) go = Math.min(go, ahead.v * 0.97)
    b.v += (go - b.v) * Math.min(1, dt * 5); b.d += b.v * dt
    // 내가 길을 정하기 전에는 앞선 로봇도 문을 지나지 않는다.
    if (g && !open && b.d > g.at - WAIT) { b.d = Math.max(before[k], g.at - WAIT); b.v = Math.min(b.v, me.v) }
    if (b.item && (b.hold -= dt) <= 0) {
      const rear = all.some(c => c !== b && c.d < b.d - 60 && c.d > b.d - 320), front = [...r.bots.keys(), ME].filter(i => i !== k && at(r, i).d > b.d + 20).sort((p, q) => at(r, p).d - at(r, q).d)[0]
      if (b.item === 'missile' ? front !== undefined && !near && (front !== ME || (r.t > r.peace && !hunted(r))) : b.item !== 'eraser' || rear) fire(r, k); else b.hold = 0.4
    }
  })

  bounce(r, all)

  // 문
  r.forks.forEach((g, i) => all.forEach((c, k) => {
    if (before[k] >= g.at || c.d < g.at) return
    const mine = k === ME, lane = mine ? c.lane : g.went[k]
    if (mine) { if (r.took.length > i) return; r.took.push(lane) }
    const right = lane === g.answer, n = crowd(g.went)[g.answer]
    if (mine) r.events.push(right ? 'right' : 'wrong')
    if (!right) return
    const rank = 1 + all.filter(o => o.d > c.d).length
    if (mine) { c.fast = Math.max(c.fast, 2.1); c.item = draw(rank, r.rnd()); c.n = n >= 4 ? 2 : 1 }
    else if (!c.item) { c.item = draw(rank, r.rnd()); c.n = 1; c.hold = 0.6 + r.rnd() * 3.5 }
  }))

  // 길에 놓인 것
  for (const o of r.things) if (!o.gone) all.forEach((c, k) => {
    if (o.gone || o.by === k || o.at <= before[k] - 10 || o.at > c.d + 26 || Math.abs(o.x - c.x) >= (o.by === undefined ? 46 : 40)) return
    if (o.kind === 'boost') { if (k !== ME) return; o.gone = true; c.fast = Math.max(c.fast, 0.9); r.events.push('boost') }
    else if (k === ME || o.by !== undefined) { o.gone = true; strike(r, k); if (k !== ME && o.by === ME) r.events.push('got') }
  })

  // 미사일
  for (const s of r.shots) {
    const goal = s.to < 0 ? null : at(r, s.to), was = s.d; s.life -= dt
    s.d += (goal ? Math.max(660, goal.v + 190) : 800) * dt
    if (goal) s.x += clamp(goal.x - s.x, -(s.to === ME ? 150 : 320) * dt, (s.to === ME ? 150 : 320) * dt)
    const wall = r.things.find(o => o.kind === 'eraser' && !o.gone && o.by !== undefined && o.by !== s.from && o.at > was - 10 && o.at <= s.d && Math.abs(o.x - s.x) < 36)
    if (wall) { wall.gone = true; s.life = 0; if (s.to === ME) r.events.push('guard'); continue }
    if (!goal) continue
    if (s.d > goal.d - 24 && s.d < goal.d + 40 && Math.abs(goal.x - s.x) < 30) { s.life = 0; strike(r, s.to); if (s.from === ME) { r.spot = { x: goal.x, d: goal.d }; r.events.push('got') } }
    else if (s.d >= goal.d + 40) { if (s.to === ME) r.events.push('dodge'); s.to = -1; s.life = Math.min(s.life, 0.5) }
  }
  r.shots = r.shots.filter(s => s.life > 0)

  // 스치듯 추월
  r.bots.forEach((b, k) => {
    const side = Math.abs(b.x - me.x); if (before[k] <= before[ME] || b.d > me.d || side < CAR.w || side > CAR.w + 26 || r.knock || me.hurt) return
    if (++r.dash >= 3) { r.dash = 0; me.fast = Math.max(me.fast, 1); r.events.push('burst') } else r.events.push('close')
  })
  if (me.d >= r.length) { r.done = true; r.events.push('goal') }
}

/** 겹친 차를 떼어 놓는다. 옆이면 서로 튕기고, 뒤에서 받으면 앞차가 밀려 나간다. */
function bounce(r: Race, all: Car[]) {
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], x = a.x - b.x, d = a.d - b.d, inX = CAR.w - Math.abs(x), inD = CAR.h - Math.abs(d)
    if (inX <= 0 || inD <= 0) continue
    const mine = b === r.me, side = inX / CAR.w < inD / CAR.h
    if (side) {
      const way = x < 0 ? -1 : 1; a.x = clamp(a.x + way * inX / 2, 20, ROAD - 20); b.x = clamp(b.x - way * inX / 2, 20, ROAD - 20)
      if (mine) { a.kick = way * 300; b.kick = -way * 260 }
    } else {
      const [front, rear] = d > 0 ? [a, b] : [b, a]; rear.d -= Math.min(inD, 6); if (mine) { front.v = Math.min(front.v + 60, 560) } rear.v = Math.min(rear.v, front.v * 0.92)
    }
    if (mine && !r.knock) { r.knock = 0.45; r.spot = { x: (a.x + b.x) / 2, d: (a.d + b.d) / 2 }; r.events.push(side ? 'bump' : d > 0 ? 'ram' : 'rammed') }
  }
}
