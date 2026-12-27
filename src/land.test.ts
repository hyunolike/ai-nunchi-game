import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { H, SPEED, TICKS, W, at, field, flagFor, share, step, think, usable, type Dir, type Land } from './land'

const pool = LATEST.questions.filter(usable), q = pool[0]
/** 로봇을 치우고 고양이만 둔다. */
const alone = () => { const w = field(q, 'a'); w.bodies.length = 1; for (let i = 0; i < w.owner.length; i++) if (w.owner[i] > 1) w.owner[i] = 0; return w }
const go = (w: Land, dir: Dir, n: number, who = 0) => { for (let i = 0; i < n; i++) { w.bodies[who].dir = dir; step(w) } }

describe('땅따먹기의 규칙', () => {
  it('쓸 수 있는 질문이 넉넉하고, 넷이 같은 넓이로 시작한다', () => {
    expect(pool.length).toBeGreaterThan(20)
    const w = field(q, 'a')
    expect(w.bodies).toHaveLength(4)
    expect(new Set(w.bodies.map((_, i) => share(w, i))).size).toBe(1)
  })
  it('나갔다가 내 땅으로 돌아오면 선과 그 안이 모두 내 땅이 된다', () => {
    const w = alone(), before = share(w, 0), { x, y } = w.bodies[0]
    go(w, 'up', 7); go(w, 'right', 5)
    expect(share(w, 0)).toBe(before)
    go(w, 'down', 7); go(w, 'left', 5)
    expect(w.owner[at(x + 2, y - 5)]).toBe(1)
    expect(share(w, 0)).toBeGreaterThan(before)
    expect(w.trail.every(t => t === 0)).toBe(true)
  })
  it('선을 밟히면 그 선과 땅의 절반을 밟은 쪽에게 빼앗기고, 2초 뒤 남은 땅에서 다시 시작한다', () => {
    const w = field(q, 'a'), [me, bot] = w.bodies, land = share(w, 0), theirs = share(w, 1)
    w.bodies.length = 2
    go(w, 'up', 6)
    const line = [...me.out], cut = me.out[2]
    bot.x = (cut % W) - 1; bot.y = Math.floor(cut / W); bot.dir = 'right'; bot.out = []
    me.dir = null
    const lost = Math.floor(land / 2)
    expect(step(w, false)).toContainEqual({ kind: 'cut', who: 0, by: 1, lost })
    expect(share(w, 0)).toBe(land - lost)
    expect(share(w, 1)).toBe(theirs + lost + line.length)
    expect(w.trail.some(t => t === 1)).toBe(false)
    bot.dir = null
    expect(me.wait).toBeGreaterThan(SPEED)
    for (let i = 0; i < 2 * SPEED; i++) step(w, false)
    expect(me.wait).toBe(0)
    expect(w.owner[at(me.x, me.y)]).toBe(1)
  })
  it('로봇은 상대가 집에 닿기 전에 끊을 수 있는 선만 쫓고, 누구를 쫓는지 알려 준다', () => {
    const set = (gap: number) => {
      const w = field(q, 'a'), [me, bot] = w.bodies
      w.bodies.length = 2
      go(w, 'up', 9)
      Object.assign(bot, { x: me.x + gap, y: me.y + 4, out: [], plan: [], dir: null })
      w.tick = 2
      const dir = think(w, 1, { depth: 7, care: 1, hunt: 1, reach: 20 })
      return { dir, chase: bot.chase }
    }
    expect(set(5)).toEqual({ dir: 'left', chase: 0 })
    expect(set(14).chase).toBe(null)
  })
  it('내 선은 내가 밟아도 괜찮고, 벽에서는 멈출 뿐이다', () => {
    const w = alone()
    go(w, 'up', 5); go(w, 'down', 2)
    expect(w.bodies[0].wait).toBe(0)
    go(w, 'left', W + 5)
    expect(w.bodies[0].x).toBe(0)
    expect(w.bodies[0].wait).toBe(0)
  })
  it('로봇은 자기 AI가 말한 순서대로 깃발을 향하고, 이미 가진 깃발은 건너뛴다', () => {
    for (const x of pool) {
      const w = field(x, 'a')
      w.bodies.slice(1).forEach((b, i) => {
        const said = [...new Set(x.said![b.ai] ?? [])].filter(n => w.flags.some(f => f.name === n))
        expect(b.order.map(f => w.flags[f].name)).toEqual(said)
        const first = b.order.find(f => w.owner[at(w.flags[f].x, w.flags[f].y)] !== i + 2)
        expect(flagFor(w, i + 1)).toBe(first)
        w.owner[at(w.flags[first!].x, w.flags[first!].y)] = i + 2
        expect(flagFor(w, i + 1)).toBe(b.order.filter(f => f !== first).find(f => w.owner[at(w.flags[f].x, w.flags[f].y)] !== i + 2) ?? null)
      })
    }
  })
  it('60초가 지나면 끝나고, 땅의 주인은 늘 넷 중 하나거나 비어 있다', () => {
    const w = field(q, 'a')
    for (let i = 0; i < TICKS + 5; i++) step(w)
    expect(w.over).toBe(true)
    expect(w.owner).toHaveLength(W * H)
    expect(w.owner.every(o => o >= 0 && o <= 4)).toBe(true)
  })
})

describe('모의 대결', () => {
  const N = 60
  const play = (style: { depth: number; care: number; hunt: number } | null, i: number, level: number) => {
    const w = field(pool[i % pool.length], `${i}`, level)
    let cuts = 0
    while (!w.over) { if (style) w.bodies[0].dir = think(w, 0, style); for (const e of step(w)) if (e.kind === 'cut' && !e.who) cuts++ }
    const all = w.bodies.map((_, k) => share(w, k))
    return { land: all[0], first: all.every((n, k) => !k || n < all[0]), cuts }
  }
  const styles = { 가만히: null, '조금씩, 조심': { depth: 3, care: 1, hunt: 0 }, '알맞게, 조심': { depth: 7, care: 1, hunt: 0 }, '알맞게, 공격': { depth: 7, care: 1, hunt: 1 }, '크게, 조심': { depth: 14, care: 1, hunt: 0 }, '크게, 막무가내': { depth: 14, care: 0, hunt: 0 } }
  const table = (level: number) => Object.fromEntries(Object.entries(styles).map(([n, s]) => { const a = Array.from({ length: N }, (_, i) => play(s, i, level)); return [n, { land: Math.round(a.reduce((t, x) => t + x.land, 0) / N / 12.6), first: a.filter(x => x.first).length / N, cuts: a.reduce((t, x) => t + x.cuts, 0) / N }] }))
  const easy = table(1), hard = table(4), best = (t: typeof easy) => Math.max(...Object.values(t).map(x => x.first))
  if (import.meta.env.VITE_SHOW) { console.table(easy); console.table(hard) }
  it('막무가내로 크게 돌면 거의 진다', () => {
    expect(easy['가만히'].first).toBeLessThan(0.05)
    expect(easy['크게, 막무가내'].first).toBeLessThan(0.25)
    expect(easy['크게, 막무가내'].cuts).toBeGreaterThan(2)
  })
  it('살피면서 하면 이길 수 있고, 단계가 오르면 더 어렵다', () => {
    expect(best(easy)).toBeGreaterThan(0.4)
    expect(best(easy)).toBeLessThan(0.8)
    expect(best(hard)).toBeLessThan(best(easy))
    expect(best(hard)).toBeGreaterThan(0.15)
  })
})
