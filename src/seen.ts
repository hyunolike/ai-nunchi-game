import { chosen, type Shown } from './party.ts'
import { isDud, type Question } from './rules.ts'

/** 세 판이 끝난 뒤 「본 사람은 손 떼기」로 고르는 규칙. 화면과 시계는 모른다. 누가 무엇을 봤는지는 AI도 기록도 모르므로 사람에게만 묻는다. */
export type Candidate = { name: string; stars: number; by: number | null; question: Question }
/** 규칙은 이름만 알면 된다. */
export type Named = { name: string }
/** saw는 작품마다 봤다고 손을 뗀 사람, held는 지금 손을 올린 사람이다. */
export type Ask<T extends Named = Candidate> = { list: T[]; at: number; held: boolean[]; saw: number[][]; phase: 'ready' | 'run' | 'hold' | 'over' }
/** 묻는 일이 길어지지 않게 한 번에 여섯 편까지만 묻는다. */
export const MOST = 6

/** 원래 정해진 작품부터, 얻은 점수와 말한 AI 수 순서로 묻는다. 꽝은 AI가 말하지 않은 이름이라 뺀다. */
export function candidates(shown: Shown[], people: number, before: Set<string>): Candidate[] {
  const first = chosen(shown, people), best = new Map<string, Candidate & { gain: number }>()
  for (const s of shown) s.question.cards.forEach((c, i) => {
    if (isDud(c)) return
    const gain = Math.max(0, ...s.picks.map((x, p) => (x === i ? s.gains[p] : 0))), by = gain ? s.picks.findIndex((x, p) => x === i && s.gains[p] === gain) : null
    const old = best.get(c.name), one = { name: c.name, stars: c.ais.length, by, question: s.question, gain }
    if (!old || gain > old.gain || (gain === old.gain && one.stars > old.stars)) best.set(c.name, one)
  })
  const rest = [...best.values()].filter(c => c.name !== first.name).sort((a, b) => b.gain - a.gain || b.stars - a.stars).map(({ gain: _, ...c }) => c)
  const all = [{ name: first.name, stars: first.stars, by: first.by, question: first.question }, ...rest]
  return [...all.filter(c => !before.has(c.name)), ...all.filter(c => before.has(c.name))].slice(0, MOST)
}

export const asked = <T extends Named>(list: T[], people: number): Ask<T> => ({ list, at: 0, held: Array(people).fill(false), saw: list.map(() => []), phase: 'ready' })
const mark = (s: Ask<Named>, who: number[]) => s.saw.map((l, i) => (i === s.at ? who : l))
const hands = (s: Ask<Named>, p: number, up: boolean) => s.held.map((x, i) => (i === p ? up : x))

/** 손을 올린다. 모두 올리면 작품이 나온다. 지나가는 중에 다시 올리면 잘못 뗀 것으로 보고 없던 일로 한다. */
export function putOn<T extends Named>(s: Ask<T>, p: number): Ask<T> {
  if (s.phase === 'over') return s
  const next = { ...s, held: hands(s, p, true), saw: mark(s, s.saw[s.at].filter(x => x !== p)) }
  return s.phase !== 'run' && next.held.every((up, i) => up || (s.phase === 'hold' && next.saw[s.at].includes(i))) ? { ...next, phase: 'run' } : next
}
/** 작품이 나와 있을 때 떼면 그 작품을 본 것이다. */
export function letGo<T extends Named>(s: Ask<T>, p: number): Ask<T> {
  if (!s.held[p]) return s
  return { ...s, held: hands(s, p, false), saw: s.phase === 'run' ? mark(s, [...s.saw[s.at], p].sort()) : s.saw }
}
/** 전화나 알림이 끊은 것은 봤다고 치지 않는다. */
export const cutAsk = <T extends Named>(s: Ask<T>, p: number): Ask<T> => (s.held[p] ? { ...s, held: hands(s, p, false), phase: s.phase === 'run' ? 'hold' : s.phase } : s)
/** 작품이 다 지나갔다. 아무도 떼지 않았으면 끝나고, 누가 뗐으면 다음 작품을 위해 다시 손을 모은다. */
export function moveOn<T extends Named>(s: Ask<T>): Ask<T> {
  if (s.phase !== 'run') return s
  if (!s.saw[s.at].length || s.at === s.list.length - 1) return { ...s, phase: 'over' }
  return { ...s, at: s.at + 1, phase: 'ready' }
}
/** 눌러서 답할 때는 손을 올려 둘 필요가 없어 바로 이어 간다. */
export const again = <T extends Named>(s: Ask<T>): Ask<T> => (s.phase === 'over' ? s : { ...s, held: s.held.map(() => true), phase: 'run' })

/** clean이 거짓이면 물어본 것을 모두 누가 봤다는 뜻이다. 그때는 가장 적은 사람이 본 작품을 내민다. */
export type Settled<T extends Named = Candidate> = { pick: T; clean: boolean; passed: { name: string; who: number[] }[] }
export function settled<T extends Named>(s: Ask<T>): Settled<T> {
  const clean = !s.saw[s.at].length, few = s.saw.slice(0, s.at + 1).reduce((a, l, i, all) => (l.length < all[a].length ? i : a), 0)
  return { pick: s.list[clean ? s.at : few], clean, passed: s.saw.slice(0, s.at + 1).flatMap((who, i) => (who.length ? [{ name: s.list[i].name, who }] : [])) }
}

const KEY = 'ai-nunchi.seen.v1'
/** 이 기기에서 누가 봤다고 한 작품. 누구인지는 남기지 않는다. */
export function seenBefore(store: Pick<Storage, 'getItem'> | undefined): Set<string> {
  try { const raw = JSON.parse(store?.getItem(KEY) ?? '[]'); return new Set(Array.isArray(raw) ? raw.filter(x => typeof x === 'string') : []) } catch { return new Set() }
}
export function remember(store: Pick<Storage, 'getItem' | 'setItem'> | undefined, names: string[]) {
  if (!names.length) return
  try { store?.setItem(KEY, JSON.stringify([...new Set([...seenBefore(store), ...names])].slice(-300))) } catch { /* 저장 공간이 막혀 있으면 이번에만 쓴다 */ }
}
/** 잘못 누른 작품 하나만 되돌린다. */
export function unsee(store: Pick<Storage, 'getItem' | 'setItem'> | undefined, name: string) {
  try { store?.setItem(KEY, JSON.stringify([...seenBefore(store)].filter(x => x !== name))) } catch { /* 저장 공간이 막혀 있으면 이번에만 쓴다 */ }
}
export function forget(store: Pick<Storage, 'removeItem'> | undefined) { try { store?.removeItem(KEY) } catch { /* 지울 것이 없다 */ } }
