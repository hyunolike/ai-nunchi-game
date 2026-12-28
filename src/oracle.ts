import type { Question } from './rules'

/** 다음 측정 주에 그 이름을 말하는 AI가 더 많을지, 그대로일지, 더 적을지 거는 예언. 이 기기에만 남는다. */
export type Bet = 'more' | 'same' | 'less'
export type Prediction = { slug: string; name: string; week: string; n: number; bet: Bet }
export type Outcome = { state: 'wait' | 'gone' } | { state: 'hit' | 'miss'; n: number; of: number }
type Shelf = Pick<Storage, 'getItem' | 'setItem'> | undefined
const KEY = 'ai-nunchi.oracle.v1', KEEP = 20
export const BETS: Record<Bet, string> = { more: '더 많이', same: '그대로', less: '더 적게' }

/** 그 이름을 말한 AI 수와 답을 준 AI 수 */
export function said(q: Question, name: string) {
  const lists = q.said ?? q.answers
  return { n: lists.filter(l => l?.includes(name)).length, of: lists.filter(Boolean).length }
}
/** 측정 주는 일요일에 시작하고, 그 주의 문제는 화요일부터 나온다. */
export const opensOn = (week: string) => new Date(Date.parse(week) + 9 * 86_400_000).toISOString().slice(0, 10)

const sound = (p: Partial<Prediction> | null): p is Prediction => !!p && typeof p.slug === 'string' && typeof p.name === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.week ?? '') && Number.isInteger(p.n) && Object.hasOwn(BETS, p.bet ?? '')
export function predictions(store: Shelf): Prediction[] {
  try { const raw = JSON.parse(store?.getItem(KEY) ?? '[]'); return Array.isArray(raw) ? raw.filter(sound) : [] } catch { return [] }
}
/** 같은 주의 같은 작품은 마지막에 건 것만 남긴다. */
export function predict(store: Shelf, p: Prediction): Prediction {
  const rest = predictions(store).filter(x => x.slug !== p.slug || x.name !== p.name || x.week !== p.week)
  try { store?.setItem(KEY, JSON.stringify([...rest, p].slice(-KEEP))) } catch { /* 저장 공간이 막혀 있으면 이번만 보여 준다 */ }
  return p
}
/** 새 주의 실제 답으로 채점한다. 그 질문이 새 주에 없으면 채점하지 않는다. */
export function settle(p: Prediction, week: string, questions: Question[]): Outcome {
  if (week <= p.week) return { state: 'wait' }
  const q = questions.find(x => x.url === p.slug)
  if (!q) return { state: 'gone' }
  const { n, of } = said(q, p.name), real: Bet = n > p.n ? 'more' : n < p.n ? 'less' : 'same'
  return { state: real === p.bet ? 'hit' : 'miss', n, of }
}
