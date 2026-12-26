import { AIS, TURNS, isDud, opened, play, points, type Round } from './rules.ts'
import { t as L } from './lang.ts'

/** AI마다 말한 이름을 말한 순서대로. 답이 없으면 null이다. */
export type Said = (string[] | null)[]
export type Row = { slug: string; text: string; category: string; said: Said }

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** 이 판에서 가능했던 최고 점수. AI의 순서가 정해져 있어 내 선택만 모두 해 보면 된다. */
export function bestLine(r: Round): { picks: number[]; score: number } {
  let best = { picks: [] as number[], score: 0 }
  const go = (now: Round, picks: number[]) => {
    const score = points(now)
    if (score > best.score || (score === best.score && picks.length && picks.length < best.picks.length)) best = { picks, score }
    if (now.over || picks.length === TURNS) return
    const seen = opened(now)
    now.question.cards.forEach((c, i) => { if (!isDud(c) && !seen.has(i)) go(play(now, i), [...picks, i]) })
  }
  go({ ...r, turns: [], rest: [], over: false }, [])
  return best
}

/** 차례마다 다른 딱지를 골랐다면 얻었을 점수. 이미 열린 딱지는 null이다. */
export function replay(r: Round) {
  let now: Round = { ...r, turns: [], rest: [], over: false }
  return r.turns.map(t => {
    const seen = opened(now)
    const gains = now.question.cards.map((_, i) => (seen.has(i) ? null : play(now, i).turns.at(-1)!.gain))
    const row = { me: t.me, gains, top: Math.max(...gains.map(g => g ?? 0)) }
    now = play(now, t.me)
    return row
  })
}

/** 첫째로 말한 이름이 얼마나 한곳에 몰렸는지. n / of 가 첫 선택 집중도다. */
export function focus(said: Said) {
  const firsts = new Map<string, number[]>()
  said.forEach((l, k) => { if (l?.length) firsts.set(l[0], [...(firsts.get(l[0]) ?? []), k]) })
  const groups = [...firsts].map(([name, ais]) => ({ name, ais })).sort((a, b) => b.ais.length - a.ais.length)
  return { groups, n: groups[0]?.ais.length ?? 0, of: groups.reduce((s, g) => s + g.ais.length, 0) }
}

/** 앞의 세 이름끼리 겹치는 수 ÷ 합친 수. 길게 말하는 AI가 불리하지 않게 세 개만 본다. */
export function alike(x: string[], y: string[]) {
  const a = x.slice(0, 3), b = y.slice(0, 3)
  const all = new Set([...a, ...b])
  return all.size ? a.filter(n => b.includes(n)).length / all.size : 0
}

/** AI별 성향. 비율마다 센 질문 수를 함께 돌려준다. */
export function profiles(rows: Row[]) {
  return Array.from({ length: AIS }, (_, k) => {
    const mine = rows.filter(r => r.said[k]?.length)
    let follow = 0, judged = 0, lone = 0, names = 0
    for (const r of mine) {
      const list = r.said[k]!, others = r.said.map((l, i) => (i === k ? null : l))
      const { groups } = focus(others)
      // 나머지 AI의 첫 선택이 동률이면 대세가 없는 질문이라 세지 않는다.
      if (groups.length && groups[0].ais.length > 1 && groups[0].ais.length > (groups[1]?.ais.length ?? 0)) { judged++; if (groups[0].name === list[0]) follow++ }
      names += list.length
      lone += list.filter(n => !others.some(l => l?.includes(n))).length
    }
    return { k, answered: mine.length, asked: rows.length, names, length: mine.length ? names / mine.length : 0, follow, judged, lone }
  })
}

/** 여섯 곳 가운데 가장 두드러진 점 하나로 붙이는 별명 */
export function trait(all: ReturnType<typeof profiles>, k: number) {
  const marks = [
    { of: (p: typeof all[number]) => p.length, more: L('수다쟁이', 'The chatterbox', 'おしゃべり'), less: L('할 말만 하는 로봇', 'Straight to the point', '必要なことだけ言うロボット') },
    { of: (p: typeof all[number]) => p.follow / Math.max(1, p.judged), more: L('대세를 따르는 로봇', 'Goes with the crowd', '多数派についていくロボット'), less: L('첫마디가 남다른 로봇', 'Always a surprising opener', '最初のひと言が個性的なロボット') },
    { of: (p: typeof all[number]) => p.lone / Math.max(1, p.names), more: L('혼자만 아는 이름이 많은 로봇', 'Knows names no one else does', '自分だけが知る名前の多いロボット'), less: L('다들 아는 이름을 대는 로봇', 'Sticks to the famous names', 'みんなが知る名前を挙げるロボット') },
  ].map(m => {
    const xs = all.map(m.of), mid = mean(xs), wide = Math.sqrt(mean(xs.map(x => (x - mid) ** 2))) || 1, z = (xs[k] - mid) / wide
    return { z: Math.abs(z), text: z > 0 ? m.more : m.less }
  })
  return marks.reduce((a, b) => (b.z > a.z ? b : a)).text
}

/** AI 두 곳씩 짝지어 답이 얼마나 닮았는지. 닮은 순서로 준다. */
export function pairs(rows: Row[]) {
  const out: { a: number; b: number; value: number; of: number }[] = []
  for (let a = 0; a < AIS; a++) for (let b = a + 1; b < AIS; b++) {
    const both = rows.filter(r => r.said[a]?.length && r.said[b]?.length)
    out.push({ a, b, value: mean(both.map(r => alike(r.said[a]!, r.said[b]!))), of: both.length })
  }
  return out.sort((x, y) => y.value - x.value)
}

/** 첫 선택이 가장 갈린 질문부터. 답한 AI가 5곳 이상인 질문만 본다. */
export function splits(rows: Row[]) {
  return rows.map(row => ({ row, ...focus(row.said) })).filter(x => x.of >= 5).sort((a, b) => a.n / a.of - b.n / b.of || b.groups.length - a.groups.length || a.row.slug.localeCompare(b.row.slug))
}

/** 지난주와 견준 변화. 두 주 모두 답한 같은 AI와 같은 질문만 센다. */
export function changes(before: Row[], now: Row[]) {
  const old = new Map(before.map(r => [r.slug, r]))
  const ais = Array.from({ length: AIS }, (_, k) => ({ k, of: 0, first: 0, kept: [] as number[] }))
  const moves: { row: Row; name: string; from: number; to: number; of: number }[] = []
  for (const row of now) {
    const was = old.get(row.slug)
    if (!was) continue
    const both = ais.filter(({ k }) => row.said[k]?.length && was.said[k]?.length)
    for (const x of both) {
      x.of++
      if (row.said[x.k]![0] !== was.said[x.k]![0]) x.first++
      x.kept.push(alike(row.said[x.k]!, was.said[x.k]!))
    }
    const say = (r: Row, name: string) => both.filter(({ k }) => r.said[k]!.includes(name)).length
    for (const name of new Set(both.flatMap(({ k }) => [...row.said[k]!, ...was.said[k]!]))) {
      const from = say(was, name), to = say(row, name)
      if (from !== to) moves.push({ row, name, from, to, of: both.length })
    }
  }
  moves.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from) || b.to - a.to || a.row.slug.localeCompare(b.row.slug) || a.name.localeCompare(b.name))
  return { ais: ais.map(({ k, of, first, kept }) => ({ k, of, first, kept: mean(kept) })), moves }
}

/**
 * 그때 보이던 단서로 하는 복기. 가장 많이 놓친 차례 하나를 고른다.
 * near는 내가 고른 색을 노리던 AI 수, people은 실제로 그 딱지에 모인 사람 수(나 포함)다.
 */
export function lesson(r: Round, colorOf: (i: number) => number) {
  if (!r.turns.length) return null
  let now: Round = { ...r, turns: [], rest: [], over: false }
  const rows = replay(r).map((row, turn) => {
    const t = r.turns[turn], gain = row.gains[row.me]!, better = row.gains.indexOf(row.top)
    const near = t.ais.filter(i => i !== null && colorOf(i) === colorOf(row.me)).length
    const out = { turn, me: row.me, gain, better, top: row.top, missed: row.top - gain, near, people: 1 + t.ais.filter(i => i === row.me).length, dud: isDud(now.question.cards[row.me]) }
    now = play(now, row.me)
    return out
  })
  return rows.find(x => x.dud) ?? rows.reduce((a, b) => (b.missed > a.missed ? b : a))
}
