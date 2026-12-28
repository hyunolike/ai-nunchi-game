import { aiPicks, isDud, seeded, share, shuffle, type Question, type Round } from './rules.ts'

/** 여럿이 휴대폰 하나로 하는 판. 한 판에 한 번만 고르고, 세 판째는 점수가 두 배다. */
export const PARTY_ROUNDS = 3
export const PARTY_CARDS = 6
export type Pick = number | null
/** picks는 사람마다 고른 딱지, ais는 로봇이 고른 딱지다. 고르지 않았으면 null이다. */
export type Shown = { question: Question; boost: number; picks: Pick[]; ais: Pick[]; gains: number[] }

/** 여섯 장만 남긴다. 많은 AI가 말한 이름 다섯과 꽝 하나다. */
export function trim(q: Question, random: () => number): Question {
  const said = q.cards.filter(c => !isDud(c)).sort((a, b) => b.ais.length - a.ais.length), duds = q.cards.filter(isDud)
  const cards = shuffle([...said.slice(0, PARTY_CARDS - 1), ...duds].slice(0, PARTY_CARDS), random), left = new Set(cards.map(c => c.name))
  return { ...q, cards, answers: q.answers.map(l => l.filter(n => left.has(n))) }
}
/** 오늘의 문제는 혼자 할 때를 위해 남겨 두고 나머지에서 뽑는다. */
export function partyQuestions(pool: Question[], seed: string, skip: Set<string>): Question[] {
  const random = seeded(seed), rest = pool.filter(q => !skip.has(q.url ?? ''))
  return shuffle(rest.length >= PARTY_ROUNDS ? rest : pool, random).slice(0, PARTY_ROUNDS).map(q => trim(q, random))
}
/** 모두 함께 딱지를 뒤집는다. 겹친 수에는 사람과 로봇을 모두 센다. */
export function show(question: Question, picks: Pick[], boost: number): Shown {
  const ais = aiPicks({ question, turns: [], over: false, boost } as Round), all = [...picks, ...ais]
  const gains = picks.map(i => (i === null ? 0 : share(question.cards[i].ais.length, all.filter(x => x === i).length) * boost))
  return { question, boost, picks, ais, gains }
}
/** 고른 작품을 하나씩 여는 장면. 가장 큰 점수를 마지막에 연다. */
export type Scene = { i: number; cats: number[]; bots: number[]; end: 'solo' | 'shared' | 'dud'; gain: number }
export function scenes(s: Shown): Scene[] {
  const on = (l: Pick[], i: number) => l.flatMap((x, n) => (x === i ? [n] : []))
  return [...new Set(s.picks.filter(i => i !== null))].map(i => {
    const cats = on(s.picks, i), bots = on(s.ais, i)
    return { i, cats, bots, end: isDud(s.question.cards[i]) ? 'dud' as const : cats.length + bots.length === 1 ? 'solo' as const : 'shared' as const, gain: s.gains[cats[0]] }
  }).sort((a, b) => a.gain - b.gain)
}
export const sums = (shown: Shown[], people: number) => Array.from({ length: people }, (_, p) => shown.reduce((n, s) => n + s.gains[p], 0))
/** 점수가 가장 높은 사람들. 비기면 함께 이긴다. */
export const winners = (totals: number[]) => totals.flatMap((t, p) => (t === Math.max(...totals) ? [p] : []))

/** 「오늘은 이거」가 될 이름. 이긴 사람이 가장 크게 얻은 것, 없으면 누구든 가장 크게 얻은 것, 그것도 없으면 가장 많은 AI가 말한 것 */
export function chosen(shown: Shown[], people: number): { name: string; stars: number; by: number | null; question: Question } {
  const win = winners(sums(shown, people))
  const got = shown.flatMap(s => s.picks.flatMap((i, p) => (i !== null && s.gains[p] > 0 ? [{ name: s.question.cards[i].name, stars: s.question.cards[i].ais.length, by: p as number | null, gain: s.gains[p], question: s.question }] : [])))
  const best = [got.filter(g => win.includes(g.by!)), got].find(l => l.length)?.reduce((a, b) => (b.gain > a.gain ? b : a))
  if (best) return best
  return shown.flatMap(s => s.question.cards.map(c => ({ name: c.name, stars: c.ais.length, by: null, question: s.question }))).reduce((a, b) => (b.stars > a.stars ? b : a))
}
