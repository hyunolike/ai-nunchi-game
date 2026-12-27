import type { Pick } from './party.ts'

/** 손가락을 떼서 고르는 판. 화면과 시계를 모르고, 지금 몇 번째 작품이 지나가는지와 누가 뗐는지만 안다. */
export type Lift = { at: number; cards: number; picks: Pick[]; held: boolean[]; phase: 'ready' | 'run' | 'hold' | 'over' }

export const lift = (people: number, cards: number): Lift => ({ at: 0, cards, picks: Array(people).fill(null), held: Array(people).fill(false), phase: 'ready' })
const waiting = (s: Lift) => s.picks.some((x, p) => x === null && !s.held[p])
const put = <T>(l: T[], p: number, v: T) => l.map((x, i) => (i === p ? v : x))

/** 손가락을 올린다. 끊겼던 사람이 모두 돌아오면 이어 간다. */
export function touch(s: Lift, p: number): Lift {
  if (s.phase === 'over' || s.picks[p] !== null) return s
  const next = { ...s, held: put(s.held, p, true) }
  return s.phase === 'hold' && !waiting(next) ? { ...next, phase: 'run' } : next
}
/** 모두 올렸으면 첫 작품부터 지나간다. */
export const start = (s: Lift): Lift => (s.phase === 'ready' && !waiting(s) ? { ...s, phase: 'run' } : s)
/** 손을 뗀다. 작품이 지나가는 중이면 그 작품을 고른 것이고, 시작 전이면 다시 올릴 수 있다. */
export function release(s: Lift, p: number): Lift {
  if (!s.held[p]) return s
  const held = put(s.held, p, false)
  return s.phase === 'run' ? { ...s, held, picks: put(s.picks, p, s.at) } : { ...s, held }
}
/** 전화나 알림이 터치를 끊었다. 고른 것으로 치지 않고, 다시 올릴 때까지 멈춘다. */
export const cut = (s: Lift, p: number): Lift => (!s.held[p] ? s : { ...s, held: put(s.held, p, false), phase: s.phase === 'run' ? 'hold' : s.phase })
/** 다음 작품으로 넘긴다. 모두 뗐거나 마지막 작품이 지나가면 끝난다. */
export function pass(s: Lift): Lift {
  if (s.phase !== 'run') return s
  return s.at === s.cards - 1 || s.picks.every(x => x !== null) ? { ...s, phase: 'over' } : { ...s, at: s.at + 1 }
}
