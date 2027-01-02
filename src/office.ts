/** 탕비실 채우기의 규칙. 화면과 저장은 office-view.ts에 있다. 명세: docs/features/office/spec.md */
export type Item = { id: string; name: string; ask: number; n: number; of: number; log?: number[]; pic?: { file: string; size?: string } }
export type Old = { id: string; name: string; ask: number }
export type Office = { week: string; prev?: string; span: number; models: number; kinds: { id: string; name: string }[]; asked: { slug: string; text: string; kind: string; word: string; art: string }[]; dropped: number; moves: { name: string; from: number; to: number; asked: number }[]; items: Item[]; old: Old[] }
export const SLOTS = 12, SAFE = 8, MANY = 2, PEOPLE = 30, PICKS = 6, GOALS = [3, 5, 10]

/** 이름마다 늘 같은 일곱 글자 번호(FNV-1a). 주가 바뀌어도 같아서 지난 링크를 열 수 있다. */
export function idOf(key: string) {
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(key)) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return h.toString(36).padStart(7, '0')
}
const flat = (s: string) => s.toLowerCase().replace(/\s/g, '')
const alike = (a: string, b: string) => flat(a).includes(flat(b)) || flat(b).includes(flat(a))
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32 }
const many = (i: Item) => i.n >= MANY

/** 고른 종류를 번갈아 가며 12칸을 채운다. keep은 그대로 두고, avoid는 다른 것이 모자랄 때만 쓴다. */
export function fill(d: Office, kinds: string[], seed: number, keep: string[] = [], avoid: string[] = []): string[] {
  const roll = dice(seed), score = new Map(d.items.map(i => [i.id, i.n + roll() * 2])), no = new Set(avoid)
  const on = d.items.filter(i => keep.includes(i.id)), pool = d.items.filter(i => kinds.includes(d.asked[i.ask].kind))
  let turn = 0
  const add = (ok: (i: Item) => boolean, until: () => boolean) => {
    for (let dry = 0; dry < kinds.length && on.length < SLOTS && !until();) {
      const kind = kinds[turn++ % kinds.length]
      // 한 질문의 답만 몰리지 않게, 이미 놓인 질문은 뒤로 미룬다.
      const rank = (i: Item) => score.get(i.id)! - 2 * on.filter(o => o.ask === i.ask).length
      const next = pool.filter(i => d.asked[i.ask].kind === kind && ok(i) && !on.some(o => alike(o.name, i.name))).sort((a, b) => rank(b) - rank(a))[0]
      if (next) { on.push(next); dry = 0 } else dry++
    }
  }
  const fresh = (i: Item) => !no.has(i.id), never = () => false
  add(i => many(i) && fresh(i), () => on.filter(many).length >= SAFE)
  add(i => !many(i) && fresh(i), () => on.filter(i => !many(i)).length >= SLOTS - SAFE)
  add(fresh, never); add(() => true, never)
  return sorted(on).map(i => i.id)
}
/** 여러 AI가 말한 것을 앞에 둔다. */
const sorted = (l: Item[]) => l.map((i, k) => ({ i, k })).sort((a, b) => Number(many(b.i)) - Number(many(a.i)) || a.k - b.k).map(x => x.i)

/** 한 칸을 같은 종류, 같은 묶음의 다른 것으로 바꾼다. 바꿀 것이 없으면 null이다. */
export function swap(d: Office, shelf: string[], id: string, passed: string[]): string | null {
  const at = d.items.find(i => i.id === id); if (!at) return null
  const rest = d.items.filter(i => shelf.includes(i.id) && i.id !== id)
  const can = d.items.filter(i => i.id !== id && !shelf.includes(i.id) && many(i) === many(at) && d.asked[i.ask].kind === d.asked[at.ask].kind && !rest.some(o => alike(o.name, i.name)))
  // 아직 안 본 것부터, 다 보았으면 가장 오래전에 본 것부터 다시 보여 준다.
  return can.sort((a, b) => passed.lastIndexOf(a.id) - passed.lastIndexOf(b.id) || b.n - a.n)[0]?.id ?? null
}

/** 한 사람의 표. who는 이 투표에서만 쓰는 임의의 네 글자, rev는 고친 횟수, no는 뺀 칸이다. */
export type Vote = { who: string; rev: number; no: number }
/** 신입이 고른 간식과 개표할 인원, 모인 표. room은 표가 모이는 방, n은 서버가 센 인원이다. */
export type Round = { goal: number; shelf: string[]; votes: Vote[]; room?: string; n?: number }
const b36 = (n: number, w: number) => n.toString(36).padStart(w, '0')
export const keyOf = (r: Round) => b36(r.goal, 1) + r.shelf.join('')
export const pack = (r: Round) => `v2-${keyOf(r)}${r.votes.length ? `-${r.votes.map(v => v.who + b36(v.rev, 2) + b36(v.no, 2)).join('')}` : ''}${r.room ? `~${r.room}` : ''}`
/** 링크를 읽는다. 모양이 다르면 null이다. */
export function unpack(hash: string): Round | null {
  const m = new RegExp(`^#?v2-([0-9a-z])((?:[0-9a-z]{7}){${PICKS}})(?:-((?:[0-9a-z]{8})+))?(?:~([0-9a-z]{12}))?$`).exec(hash); if (!m) return null
  const goal = parseInt(m[1], 36), shelf = m[2].match(/.{7}/g)!; if (!GOALS.includes(goal) || new Set(shelf).size !== PICKS) return null
  return { goal, shelf, ...(m[4] ? { room: m[4] } : {}), votes: merge((m[3]?.match(/.{8}/g) ?? []).map(s => ({ who: s.slice(0, 4), rev: parseInt(s.slice(4, 6), 36), no: parseInt(s.slice(6), 36) & (2 ** PICKS - 1) }))) }
}
/** 같은 사람의 표는 더 나중에 고친 것 하나만 남긴다. */
export function merge(...lists: Vote[][]): Vote[] {
  const by = new Map<string, Vote>()
  for (const v of lists.flat()) if (!by.has(v.who) || by.get(v.who)!.rev < v.rev) by.set(v.who, v)
  return [...by.values()].sort((a, b) => (a.who < b.who ? -1 : 1)).slice(0, PEOPLE)
}
export const cast = (votes: Vote[], who: string, no: number) => merge(votes, [{ who, rev: Math.min((votes.find(v => v.who === who)?.rev ?? -1) + 1, 1295), no }])
export type Fate = { id: string; no: number; out: boolean }
/** 개표. 투표한 사람의 절반 이상이 빼면 탈락한다. 아슬아슬한 것일수록 뒤에 부른다. */
export function count(r: Round): Fate[] {
  const all = r.votes.length, gap = (f: Fate) => Math.abs(f.no * 2 - all)
  return r.shelf.map((id, k) => { const no = r.votes.filter(v => v.no & (1 << k)).length; return { id, no, out: all > 0 && no * 2 >= all } }).sort((a, b) => gap(b) - gap(a))
}
export const RANKS = [[0, '인턴'], [4, '사원'], [12, '대리'], [24, '과장'], [40, '부장'], [60, '탕비실장']] as const
/** 살아남은 간식마다 1점, AI 한 곳만 말한 것이면 「발굴」로 1점 더 */
export const points = (d: Office, fates: Fate[]) => fates.filter(f => !f.out).reduce((n, f) => n + 1 + Number(d.items.find(i => i.id === f.id)?.n === 1), 0)
export const rankOf = (p: number) => RANKS.findLastIndex(([need]) => p >= need)
