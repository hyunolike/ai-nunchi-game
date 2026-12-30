import { seeded, shuffle } from './rules.ts'

/** AI 예언의 규칙. 지난 어느 주에 같은 수의 AI가 말한 두 이름 가운데 다음 주에 더 많이 말한 쪽을 고른다. */
type Two = [number, number]
/** week는 두 이름의 수가 같았던 주. past는 weeks마다 두 이름을 말한 AI 수이고, 그 주에 질문이 없었으면 null */
export type Open = { slug: string; text: string; week: string; weeks: string[]; names: [string, string]; past: (Two | null)[]; /** 0 작품, 1 익숙한 것 */ kind?: number }
/** to는 채점한 주, said는 그 주에 이름마다 말한 로봇의 번호 */
export type Pair = Open & { to?: string; next: Two; said: [number[], number[]] }
type Count = [number, number] | null
type Change = { week: string; prev: string | null; weeks: string[]; seen: Record<string, Record<string, Count[]>> }
type Week = { models: { id: string }[]; questions: Record<string, { text: string; answers: Record<string, { n: string }[] | null> }> }

export const ROUNDS = 5
const AIS = 6, LONG = 11, GAP = 2
const flat = (s: string) => s.replace(/[\s:·\-_.,]/g, '').toLowerCase()
const full = (c: Count | undefined) => (c?.[1] === AIS ? c[0] : null)

/** 표기만 다른 같은 작품끼리 붙지 않는 두 이름씩 */
function* couples(seen: Record<string, Count[]>) {
  const list = Object.entries(seen).filter(([n]) => n.length <= LONG)
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) {
    const [a, b] = [flat(list[i][0]), flat(list[k][0])]
    if (!a.includes(b) && !b.includes(a)) yield [list[i], list[k]] as const
  }
}
const both = (a: Count[], b: Count[], i: number): Two | null => {
  const x = full(a[i]), y = full(b[i])
  return x === null || y === null ? null : [x, y]
}

/** 지난주에 같은 수였다가 이번 주에 두 곳 이상 갈린 쌍. 로봇별로 센 수가 원문과 대조한 수와 다르면 뺀다. */
export function pairsOf(c: Change, w: Week): Pair[] {
  const out: Pair[] = [], last = c.weeks.length - 1
  if (last < 1) return out
  for (const [slug, seen] of Object.entries(c.seen)) for (const [[a, x], [b, y]] of couples(seen)) {
    const before = both(x, y, last - 1), next = both(x, y, last), q = w.questions[slug]
    if (!q || !before || !next || before[0] !== before[1] || !before[0] || Math.abs(next[0] - next[1]) < GAP) continue
    const who = (name: string) => w.models.flatMap((m, k) => (q.answers[m.id]?.some(e => e.n === name) ? [k] : []))
    const said: [number[], number[]] = [who(a), who(b)]
    if (said[0].length !== next[0] || said[1].length !== next[1]) continue
    out.push({ slug, text: q.text, week: c.weeks[last - 1], to: c.week, weeks: c.weeks.slice(0, last), names: [a, b], past: c.weeks.slice(0, last).map((_, i) => both(x, y, i)), next, said })
  }
  return out
}
/** 이번 주에 수가 같고 그 전 기록은 다른 쌍. 답은 다음 주에 나온다. */
export function openPairs(c: Change, texts: Record<string, string>): Open[] {
  const out: Open[] = [], last = c.weeks.length - 1
  for (const [slug, seen] of Object.entries(c.seen)) for (const [[a, x], [b, y]] of couples(seen)) {
    const now = both(x, y, last)
    if (!texts[slug] || !now || now[0] !== now[1] || now[0] < 2 || now[0] >= AIS) continue
    const p: Open = { slug, text: texts[slug], week: c.week, weeks: c.weeks, names: [a, b], past: c.weeks.map((_, i) => both(x, y, i)) }
    if (clue(p)) out.push(p)
  }
  return out
}

/** 단서의 세기: 수가 같아지기 전 주들의 평균 차이. 채점 결과는 보지 않는다. */
export function clue(p: Open) {
  const old = p.past.slice(0, -1).filter(v => v !== null)
  return old.length ? Math.abs(old.reduce((s, [a, b]) => s + a - b, 0) / old.length) : 0
}
const turned = (p: Pair): Pair => ({ ...p, names: [p.names[1], p.names[0]], past: p.past.map(v => v && [v[1], v[0]]), next: [p.next[1], p.next[0]], said: [p.said[1], p.said[0]] })

/** 뚜렷한 단서 둘, 약한 단서 하나, 거의 없는 것 둘. 같은 단서라면 작품이 먼저다. 질문은 겹치지 않고, 모자라면 남은 것으로 채운다. */
export function game(pool: Pair[], seed: string, skip = new Set<string>()): Pair[] {
  const rnd = seeded(seed), left = shuffle(pool.filter(p => !skip.has(p.slug)), rnd).sort((a, b) => (a.kind ?? 1) - (b.kind ?? 1)), got: Pair[] = []
  const take = (n: number, ok: (c: number) => boolean) => {
    for (const p of left) { if (!n || got.length === ROUNDS) return; if (ok(clue(p)) && got.every(g => g.slug !== p.slug)) { got.push(p); n-- } }
  }
  take(2, c => c >= 1.5); take(1, c => c >= 0.5 && c < 1.5); take(2, c => c < 0.5); take(ROUNDS, () => true)
  return got.map(p => (rnd() < 0.5 ? turned(p) : p)).sort((a, b) => clue(b) - clue(a))
}

/** 작품 0, 누구나 아는 간식, 식당, 여행, 앱, 게임 1, 나머지 2. 2는 싣지 않는다. */
export const kindOf = (category: string) => (/^content-(film|tv|manga|webtoons)/.test(category) ? 0 : /^(products-food|services-restaurant|services-travel|places|software-entertainment|content-gaming)/.test(category) ? 1 : 2)

/** 다음 주에 건 것. n은 걸 때 두 이름을 말한 AI 수. 이 기기에만 남는다. */
export type Bet = { slug: string; week: string; names: [string, string]; pick: number; n: number }
export type Verdict = { state: 'wait' | 'gone' } | { state: 'hit' | 'miss' | 'tie'; n: Two }
type Shelf = Pick<Storage, 'getItem' | 'setItem'> | undefined
const KEY = 'ai-nunchi.foresee.v1', KEEP = 20
const idOf = (week: string, slug: string, names: string[]) => [week, slug, ...[...names].sort()].join('/')

const sound = (b: Partial<Bet> | null): b is Bet => !!b && typeof b.slug === 'string' && /^\d{4}-\d\d-\d\d$/.test(b.week ?? '') && Array.isArray(b.names) && b.names.length === 2 && b.names.every(n => typeof n === 'string') && (b.pick === 0 || b.pick === 1) && Number.isInteger(b.n)
export function bets(store: Shelf): Bet[] {
  try { const raw = JSON.parse(store?.getItem(KEY) ?? '[]'); return Array.isArray(raw) ? raw.filter(sound) : [] } catch { return [] }
}
export function bet(store: Shelf, b: Bet) {
  try { store?.setItem(KEY, JSON.stringify([...bets(store).filter(x => x.slug !== b.slug || x.week !== b.week), b].slice(-KEEP))) } catch { /* 저장 공간이 막혀 있으면 이번만 보여 준다 */ }
}
/** 지난주에 낸 쌍마다 이번 주에 말한 AI 수. 이름은 가나다순이다. 여덟째 밖으로 밀려나 대조한 수가 없는 이름은 뽑힌 이름으로 센다. */
export function countsOf(open: Open[], c: Change, w: Week): Record<string, Two> {
  const out: Record<string, Two> = {}
  for (const p of open) {
    const q = w.questions[p.slug]
    if (!q || w.models.filter(m => q.answers[m.id]?.length).length !== AIS) continue
    const n = [...p.names].sort().map(name => full(c.seen[p.slug]?.[name]?.at(-1)) ?? w.models.filter(m => q.answers[m.id]!.some(e => e.n === name)).length) as Two
    out[idOf(p.week, p.slug, p.names)] = n
  }
  return out
}
export function verdict(b: Bet, week: string, results: Record<string, Two>): Verdict {
  if (week <= b.week) return { state: 'wait' }
  const r = results[idOf(b.week, b.slug, b.names)]
  if (!r) return { state: 'gone' }
  const n: Two = b.names[0] <= b.names[1] ? [r[0], r[1]] : [r[1], r[0]]
  return { state: n[0] === n[1] ? 'tie' : n[b.pick] > n[1 - b.pick] ? 'hit' : 'miss', n }
}
