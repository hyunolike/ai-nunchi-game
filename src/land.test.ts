import { describe, expect, it } from 'vitest'
import fixed from '../data/themes/2026-12-20.json'
import { LATEST } from './data'
import { question } from './rules'
import { H, SPEED, TICKS, W, at, burst, field, finding, flagFor, share, step, think, usable, type Dir, type Land } from './land'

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
  it('깃발에는 그 이름을 말한 AI의 수가 적히고, 많이 말한 깃발일수록 보너스 땅이 넓다', () => {
    for (const x of pool) for (const f of field(x, 'a').flags) expect(f.ais).toBe(x.said!.filter(l => l?.includes(f.name)).length)
    const size = [1, 2, 3, 4, 5, 6].map(burst)
    expect(size).toEqual([...size].sort((a, b) => a - b))
    expect(size[5]).toBeGreaterThan(size[0])
  })
  it('깃발을 새로 차지하면 둘레까지 내 땅이 되고, 이미 가진 깃발로는 다시 받지 않는다', () => {
    const w = alone(), { x, y } = w.bodies[0]
    w.flags = [{ name: '가', ais: 6, x: x + 4, y: y - 6 }]
    const loop = () => { const seen = []; for (const [d, n] of [['up', 7], ['right', 5], ['down', 7], ['left', 5]] as [Dir, number][]) for (let i = 0; i < n; i++) { w.bodies[0].dir = d; seen.push(...step(w)) } return seen }
    const got = loop().filter(e => e.kind === 'take')
    expect(got.flatMap(e => e.flags)).toEqual([0])
    const r = burst(6)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) expect(w.owner[at(x + 4 + dx, y - 6 + dy)]).toBe(1)
    expect(loop().filter(e => e.kind === 'take').flatMap(e => e.flags)).toEqual([])
  })
  it('발견 한 줄은 AI가 실제로 가장 먼저 말한 이름만 말한다', () => {
    for (const x of pool) {
      const w = field(x, 'a'), f = finding(x, w)
      expect(f.firsts.map(t => t.ai)).toEqual(w.bodies.slice(1).map(b => b.ai))
      for (const t of f.firsts) expect(t.name).toBe(x.said![t.ai]![0])
      expect(f.most.ais).toBe(Math.max(...w.flags.map(t => t.ais)))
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
  // 규칙의 균형을 보는 시험이라 문제를 한 주로 고정한다. 매주 바뀌는 답으로 겨루면 승률이 흔들려 새 데이터 수집까지 막는다.
  const pool = fixed.questions.map(q => ({ ...question(q.text, q.answers, q.duds, q.slug), said: q.said })).filter(usable)
  type Style = { depth: number; care: number; hunt: number; read?: boolean }
  /** 내 땅에서 가까운 깃발 가운데, 로봇이 먼저 닿을 것은 빼고 값진 것을 고른다. */
  const pick = (w: Land) => {
    const gap = w.flags.map(() => 99)
    w.owner.forEach((o, c) => { if (o === 1) w.flags.forEach((f, k) => { gap[k] = Math.min(gap[k], Math.abs((c % W) - f.x) + Math.abs(Math.floor(c / W) - f.y)) }) })
    const near = gap.map((d, f) => ({ f, d })).filter(({ f, d }) => d > 0 && d <= 6 && w.bodies.every((b, k) => !k || b.wait || flagFor(w, k) !== f || Math.abs(b.x - w.flags[f].x) + Math.abs(b.y - w.flags[f].y) > d))
    return near.sort((a, b) => burst(w.flags[b.f].ais) ** 2 / (b.d + 4) - burst(w.flags[a.f].ais) ** 2 / (a.d + 4)).slice(0, 1).map(x => x.f)
  }
  const play = (s: Style | null, i: number, level: number) => {
    const w = field(pool[i % pool.length], `${i}`, level)
    let cuts = 0
    while (!w.over) {
      if (s?.read && w.tick % 3 === 0) w.bodies[0].order = pick(w)
      if (s) w.bodies[0].dir = think(w, 0, s)
      for (const e of step(w)) if (e.kind === 'cut' && !e.who) cuts++
    }
    const all = w.bodies.map((_, k) => share(w, k))
    return { land: all[0], first: all.every((n, k) => !k || n < all[0]), cuts }
  }
  const styles: Record<string, Style | null> = { 가만히: null, '크게, 막무가내': { depth: 14, care: 0, hunt: 0 }, '깃발 무시, 조심': { depth: 7, care: 1, hunt: 0 }, '깃발 무시, 공격': { depth: 7, care: 1, hunt: 1 }, '깃발 읽기, 공격': { depth: 7, care: 1, hunt: 1, read: true } }
  const table = (level: number) => Object.fromEntries(Object.entries(styles).map(([n, s]) => { // 서로 견주는 두 방법은 차이가 작아 두 배로 겨룬다.
    const N = s?.hunt ? 120 : 60, a = Array.from({ length: N }, (_, i) => play(s, i, level)); return [n, { land: Math.round(a.reduce((t, x) => t + x.land, 0) / N / 12.6), first: Math.round((a.filter(x => x.first).length / N) * 100), cuts: Math.round((a.reduce((t, x) => t + x.cuts, 0) / N) * 10) / 10 }] }))
  const easy = table(1), hard = table(4)
  if (import.meta.env.VITE_SHOW) { console.table(easy); console.table(table(2)); console.table(table(3)); console.table(hard) }
  it('가만히 있거나 막무가내로 크게 돌면 거의 진다', () => {
    expect(easy['가만히'].first).toBeLessThan(5)
    expect(easy['크게, 막무가내'].first).toBeLessThan(25)
    expect(easy['크게, 막무가내'].cuts).toBeGreaterThan(2)
  })
  it('깃발을 읽는 쪽이 무시하는 쪽보다 넓은 땅을 얻고 더 자주 이긴다', () => {
    for (const t of [easy, hard]) {
      expect(t['깃발 읽기, 공격'].land).toBeGreaterThan(t['깃발 무시, 공격'].land)
      expect(t['깃발 읽기, 공격'].first).toBeGreaterThan(t['깃발 무시, 공격'].first)
    }
  })
  it('잘하면 1단계는 절반 넘게 이기고, 4단계는 더 어렵지만 이길 수 있다', () => {
    expect(easy['깃발 읽기, 공격'].first).toBeGreaterThan(50)
    expect(easy['깃발 읽기, 공격'].first).toBeLessThan(85)
    expect(hard['깃발 읽기, 공격'].first).toBeLessThan(easy['깃발 읽기, 공격'].first)
    expect(hard['깃발 읽기, 공격'].first).toBeGreaterThan(20)
  })
})
