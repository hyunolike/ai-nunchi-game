import { seeded, shuffle, type Question } from './rules.ts'

/** 「땅따먹기」 시제품의 규칙. 화면을 모른다. 한 번에 모두 한 칸씩 움직인다. */
export const W = 30, H = 42, SPEED = 9, SECONDS = 60, TICKS = SPEED * SECONDS
const BOTS = 3, FLAGS = 7, START = 2, REST = SPEED * 2
/** 단계마다 로봇의 버릇: 한 번에 나가는 거리, 위험을 살피는 정도, 남의 선을 노리는 정도와 거리. 이길 때마다 한 단계 오른다. */
export const LEVELS = [{ depth: 6, care: 0.4, hunt: 0.4, reach: 8 }, { depth: 7, care: 0.7, hunt: 0.6, reach: 10 }, { depth: 8, care: 0.85, hunt: 0.8, reach: 14 }, { depth: 10, care: 1, hunt: 1, reach: 22 }]

export type Dir = 'up' | 'down' | 'left' | 'right'
const MOVE: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
/** ais는 그 이름을 말한 AI의 수다. */
export type Flag = { name: string; ais: number; x: number; y: number }
/** bodies[0]은 고양이다. i번의 땅은 owner에 i + 1로 적는다. chase는 지금 선을 끊으러 쫓는 상대다. ai는 어느 AI인지, order는 그 AI가 말한 순서의 깃발이다. */
export type Body = { ai: number; x: number; y: number; dir: Dir | null; out: number[]; wait: number; order: number[]; plan: { x: number; y: number }[]; chase: number | null }
export type Land = { owner: number[]; trail: number[]; bodies: Body[]; flags: Flag[]; tick: number; over: boolean; level: number; random: () => number }
export type Happen = { kind: 'take'; who: number; gain: number; flags: number[] } | { kind: 'cut'; who: number; by: number; lost: number }
type Style = { depth: number; care: number; hunt: number; reach?: number }

export const at = (x: number, y: number) => y * W + x
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H
const far = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by)
const clamp = (n: number, max: number) => Math.max(0, Math.min(max - 1, n))
const lists = (q: Question) => (q.said ?? q.answers).map(l => [...new Set(l ?? [])])

/** AI가 많이 말한 이름 일곱 */
function top(q: Question) {
  const seen = new Map<string, number>()
  lists(q).flat().forEach(n => seen.set(n, (seen.get(n) ?? 0) + 1))
  return [...seen].filter(([n]) => n.length <= 8).sort((a, b) => b[1] - a[1]).slice(0, FLAGS)
}
/** 깃발을 새로 차지하면 둘레로 이만큼이 함께 내 땅이 된다. 여섯 곳이 모두 말한 이름이 가장 넓다. */
export const burst = (ais: number) => (ais >= 5 ? 6 : ais >= 3 ? 4 : 2)
/** 깃발을 많이 말한 AI부터 셋이 나온다. */
const cast = (q: Question) => { const names = top(q).map(([n]) => n); return lists(q).map((l, ai) => ({ ai, said: l.filter(n => names.includes(n)) })).sort((a, b) => b.said.length - a.said.length || a.ai - b.ai).slice(0, BOTS) }
export const usable = (q: Question) => top(q).length === FLAGS && cast(q).length === BOTS && cast(q).every(c => c.said.length >= 3)

const HOMES = [[15, 35], [15, 6], [5, 18], [24, 18]]
const SPOTS = [[7, 7], [22, 6], [15, 14], [15, 24], [6, 28], [24, 28], [6, 37], [24, 37]]
export function field(q: Question, seed: string, level = 1): Land {
  const random = seeded(seed), spots = shuffle(SPOTS, random), names = top(q).map(([n]) => n)
  const flags = top(q).map(([name, ais], i) => ({ name, ais, x: spots[i][0], y: spots[i][1] }))
  const w: Land = { owner: Array(W * H).fill(0), trail: Array(W * H).fill(0), bodies: [], flags, tick: 0, over: false, level: Math.min(LEVELS.length, level), random }
  const who = [{ ai: -1, said: [] as string[] }, ...cast(q)]
  who.forEach(({ ai, said }, i) => { const [x, y] = HOMES[i]; w.bodies.push({ ai, x, y, dir: null, out: [], wait: 0, order: said.map(n => names.indexOf(n)), plan: [], chase: null }); patch(w, i, x, y) })
  return w
}
function patch(w: Land, i: number, x: number, y: number) { for (let dy = -START; dy <= START; dy++) for (let dx = -START; dx <= START; dx++) if (inside(x + dx, y + dy)) w.owner[at(x + dx, y + dy)] = i + 1 }

/** 가진 칸의 수 */
export const share = (w: Land, i: number) => w.owner.reduce((n, o) => n + (o === i + 1 ? 1 : 0), 0)
/** 로봇이 다음에 향할 깃발. 이미 가진 것은 건너뛴다. */
export const flagFor = (w: Land, i: number) => w.bodies[i].order.find(f => w.owner[at(w.flags[f].x, w.flags[f].y)] !== i + 1) ?? null

/** 한 판 뒤에 보여 줄 발견: 겨룬 AI 셋이 가장 먼저 말한 이름과, 가장 많은 AI가 말한 깃발 */
export function finding(q: Question, w: Land) {
  const all = lists(q)
  return { firsts: w.bodies.slice(1).map(b => ({ ai: b.ai, name: all[b.ai][0] })), most: w.flags.reduce((p, f) => (f.ais > p.ais ? f : p)) }
}

/** 선을 땅으로 바꾸고, 바깥에서 닿지 않는 칸을 모두 채운다. */
function take(w: Land, i: number) {
  const me = i + 1, b = w.bodies[i], before = share(w, i), had = w.flags.map(f => w.owner[at(f.x, f.y)] === me)
  for (const c of b.out) { w.owner[c] = me; w.trail[c] = 0 }
  b.out = []
  const open = new Uint8Array(W * H), stack: number[] = []
  const visit = (x: number, y: number) => { if (inside(x, y) && !open[at(x, y)] && w.owner[at(x, y)] !== me) { open[at(x, y)] = 1; stack.push(at(x, y)) } }
  for (let x = 0; x < W; x++) { visit(x, 0); visit(x, H - 1) }
  for (let y = 0; y < H; y++) { visit(0, y); visit(W - 1, y) }
  while (stack.length) { const c = stack.pop()!, x = c % W, y = Math.floor(c / W); visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1) }
  for (let c = 0; c < open.length; c++) if (!open[c]) w.owner[c] = me
  const flags = w.flags.flatMap((f, k) => (!had[k] && w.owner[at(f.x, f.y)] === me ? [k] : []))
  for (const k of flags) { const f = w.flags[k], r = burst(f.ais); for (let y = f.y - r; y <= f.y + r; y++) for (let x = f.x - r; x <= f.x + r; x++) if (inside(x, y)) w.owner[at(x, y)] = me }
  return { gain: share(w, i) - before, flags }
}
/** 선이 끊긴다. 그 선과, 끊긴 자리에서 가까운 땅의 절반이 밟은 쪽의 땅이 된다. */
function fall(w: Land, i: number, by: number, x: number, y: number) {
  const b = w.bodies[i], mine = w.owner.flatMap((o, c) => (o === i + 1 ? [c] : [])).sort((p, q) => far(p % W, Math.floor(p / W), x, y) - far(q % W, Math.floor(q / W), x, y)), lost = Math.floor(mine.length / 2)
  for (const c of b.out) { w.trail[c] = 0; w.owner[c] = by + 1 }
  for (const c of mine.slice(0, lost)) w.owner[c] = by + 1
  Object.assign(b, { out: [], plan: [], wait: REST, dir: null, chase: null })
  return lost
}
/** 남은 내 땅 가운데 상대와 가장 먼 칸에서 다시 시작한다. 땅이 없으면 빈 곳에 새로 받는다. */
function rise(w: Land, i: number) {
  const b = w.bodies[i], room = (c: number) => Math.min(...w.bodies.map((o, k) => (k === i || o.wait ? 99 : far(o.x, o.y, c % W, Math.floor(c / W)))))
  const mine = w.owner.flatMap((o, c) => (o === i + 1 ? [c] : [])), list = mine.length ? mine : w.owner.map((_, c) => c).filter(c => c % W > 2 && c % W < W - 3 && c > W * 3 && c < W * (H - 3))
  const best = list.reduce((p, c) => (room(c) > room(p) ? c : p), list[0])
  b.x = best % W; b.y = Math.floor(best / W)
  if (!mine.length) patch(w, i, b.x, b.y)
}

/** 모두 한 칸씩 움직인다. bots가 false면 로봇이 스스로 생각하지 않는다. */
export function step(w: Land, bots = true): Happen[] {
  if (w.over) return []
  const seen: Happen[] = []
  // 먼저 움직이는 쪽이 늘 같으면 유리하므로 차례를 돌린다.
  for (let n = 0; n < w.bodies.length; n++) {
    const i = (n + w.tick) % w.bodies.length, b = w.bodies[i]
    if (b.wait) { if (--b.wait === 0) rise(w, i); continue }
    if (i && bots) b.dir = think(w, i, LEVELS[w.level - 1])
    if (!b.dir) continue
    const [dx, dy] = MOVE[b.dir], x = b.x + dx, y = b.y + dy
    if (!inside(x, y)) continue
    b.x = x; b.y = y
    const c = at(x, y), line = w.trail[c]
    if (line && line !== i + 1) seen.push({ kind: 'cut', who: line - 1, by: i, lost: fall(w, line - 1, i, x, y) })
    if (w.owner[c] === i + 1) { if (b.out.length) seen.push({ kind: 'take', who: i, ...take(w, i) }) }
    else if (w.trail[c] !== i + 1) { w.trail[c] = i + 1; b.out.push(c) }
  }
  if (++w.tick >= TICKS) w.over = true
  return seen
}

const toward = (b: Body, x: number, y: number): Dir | null => {
  const dx = x - b.x, dy = y - b.y
  if (!dx && !dy) return null
  return Math.abs(dx) > Math.abs(dy) || !dy ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}
function nearest(w: Land, b: Body, ok: (c: number) => boolean) {
  let best = -1, d = 999
  for (let c = 0; c < w.owner.length; c++) if (ok(c)) { const n = far(b.x, b.y, c % W, Math.floor(c / W)); if (n < d) { d = n; best = c } }
  return { c: best, d }
}
/** 끊을 수 있는 가장 가까운 선 */
function hunt(w: Land, i: number, reach: number) {
  const b = w.bodies[i]
  let best: { who: number; c: number } | null = null, near = reach + 1
  w.bodies.forEach((o, k) => {
    if (k === i || !o.out.length) return
    const time = nearest(w, o, c => w.owner[c] === k + 1).d
    for (const c of o.out) { const d = far(b.x, b.y, c % W, Math.floor(c / W)); if (d < near && d <= time) { near = d; best = { who: k, c } } }
  })
  return best as { who: number; c: number } | null
}
/** 다음에 갈 쪽을 정한다. 향하는 깃발은 AI의 답변에서 오고, 달리고 피하는 방법은 이 규칙이다. */
export function think(w: Land, i: number, s: Style): Dir | null {
  const b = w.bodies[i], me = i + 1, home = nearest(w, b, c => w.owner[c] === me)
  const back = () => { b.plan = []; return toward(b, home.c % W, Math.floor(home.c / W)) }
  // 정한 길은 칸마다 따르지만, 둘레를 살피는 것은 세 칸에 한 번이다. 사람 손보다 빠르게 반응하지 않는다.
  const look = (w.tick + i) % 3 === 0
  if (look && b.out.length && w.random() < s.care) {
    const near = Math.min(...w.bodies.map((o, k) => (k === i || o.wait ? 99 : Math.min(...b.out.map(c => far(o.x, o.y, c % W, Math.floor(c / W)))))))
    if (near <= home.d + 2) { b.chase = null; return back() }
  }
  // 상대가 집에 닿기 전에 끊을 수 있는 선만 쫓는다. 한번 쫓으면 가망이 없어질 때까지 따라간다.
  if (b.chase !== null || (look && w.random() < s.hunt)) {
    const prey = hunt(w, i, s.reach ?? 8)
    b.chase = prey?.who ?? null
    if (prey) { b.plan = []; return toward(b, prey.c % W, Math.floor(prey.c / W)) }
  }
  while (b.plan.length && b.plan[0].x === b.x && b.plan[0].y === b.y) b.plan.shift()
  if (b.plan.length) return toward(b, b.plan[0].x, b.plan[0].y)
  if (b.out.length) return back()
  // 내 땅에서 목표 쪽으로 네모나게 돌고 온다.
  const f = flagFor(w, i), goal = f === null ? (() => { const n = nearest(w, b, c => w.owner[c] !== me && w.random() < 0.1); return n.c < 0 ? { x: W >> 1, y: H >> 1 } : { x: n.c % W, y: Math.floor(n.c / W) } })() : w.flags[f]
  const start = nearest(w, { ...b, x: goal.x, y: goal.y }, c => w.owner[c] === me).c, sx = start % W, sy = Math.floor(start / W)
  const dx = goal.x - sx, dy = goal.y - sy, wide = 2 + Math.floor(w.random() * s.depth * 0.8), side = w.random() < 0.5 ? -1 : 1
  const flat = Math.abs(dx) > Math.abs(dy), go = Math.min(s.depth, Math.max(3, Math.abs(flat ? dx : dy) + 1)) * (Math.sign(flat ? dx : dy) || 1)
  const turn = (flat ? dy : dx) ? Math.sign(flat ? dy : dx) : side
  const p = flat ? [[sx + go, sy], [sx + go, sy + turn * wide], [sx, sy + turn * wide]] : [[sx, sy + go], [sx + turn * wide, sy + go], [sx + turn * wide, sy]]
  b.plan = [[sx, sy], ...p].map(([x, y]) => ({ x: clamp(x, W), y: clamp(y, H) }))
  while (b.plan.length && b.plan[0].x === b.x && b.plan[0].y === b.y) b.plan.shift()
  return b.plan.length ? toward(b, b.plan[0].x, b.plan[0].y) : null
}
