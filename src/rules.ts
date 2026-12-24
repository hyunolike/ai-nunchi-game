export type Card = { name: string; ais: number[] }
/** answers[k]는 AI k가 말한 브랜드 이름을 말한 순서대로 담는다. */
export type Question = { text: string; cards: Card[]; answers: string[][]; url?: string }
/** 한 번의 동시 선택. AI가 더 고를 것이 없으면 null이다. */
export type Turn = { me: number; ais: (number | null)[]; gain: number; aiGains: number[] }
/** boost는 이 판에서 얻는 점수의 배수다. */
export type Round = { question: Question; turns: Turn[]; over: boolean; boost: number }

export const AIS = 6
export const ROUNDS = 5
export const TURNS = 3

/** 딱지 색은 네 가지이고 색마다 두 장씩이다. */
export const colorOf = (i: number) => (i * 3 + (i >> 2)) % 4

export const isDud = (card: Card) => card.ais.length === 0

/** 글자에서 씨앗을 만들어 같은 날에는 누구나 같은 순서를 받는다. */
export function seeded(text: string) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: T[], random: () => number) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** AI마다 말한 브랜드 목록에서 딱지를 만든다. 꽝은 아무도 말하지 않은 이름이다. */
export function question(text: string, answers: string[][], duds: string[], url?: string): Question {
  const names = [...new Set(answers.flat())]
  return { text, answers, url, cards: [...names, ...duds].map(name => ({ name, ais: answers.flatMap((list, k) => (list.includes(name) ? [k] : [])) })) }
}

export function dailyRounds(pool: Question[], day: string): Round[] {
  const random = seeded(day)
  return shuffle(pool, random).slice(0, ROUNDS).map((q, i) => ({ question: { ...q, cards: shuffle(q.cards, random) }, turns: [], over: false, boost: i === ROUNDS - 1 ? 2 : 1 }))
}

export const opened = (r: Round) => new Set(r.turns.flatMap(t => [t.me, ...t.ais.filter(i => i !== null)]))

/** AI는 자기 답변에서 먼저 말한 순서대로, 아직 뜯지 않은 딱지를 고른다. */
export function aiPicks(r: Round) {
  const seen = opened(r)
  return r.question.answers.map(list => {
    const i = list.map(name => r.question.cards.findIndex(c => c.name === name)).find(i => !seen.has(i))
    return i ?? null
  })
}

/** 혼자 고르면 두 배, 겹치면 나눠 갖는다. 별이 있으면 적어도 1점은 받는다. */
/** 로봇 머리 위에 띄우는 단서. 노리는 딱지의 색만 알려 준다. */
export const aims = (r: Round) => aiPicks(r).map(i => (i === null ? null : colorOf(i)))

export const share = (stars: number, people: number) => (!stars ? 0 : people === 1 ? stars * 2 : Math.max(1, Math.floor(stars / people)))

export const busted = (r: Round) => r.turns.some(t => isDud(r.question.cards[t.me]))

export function play(r: Round, me: number): Round {
  if (r.over || opened(r).has(me)) return r
  const ais = aiPicks(r)
  const people = (i: number) => ais.filter(x => x === i).length + (me === i ? 1 : 0)
  const worth = (i: number | null) => (i === null ? 0 : share(r.question.cards[i].ais.length, people(i)) * r.boost)
  const next = { ...r, turns: [...r.turns, { me, ais, gain: worth(me), aiGains: ais.map(worth) }] }
  const seen = opened(next)
  const left = next.question.cards.some((c, i) => !isDud(c) && !seen.has(i))
  return { ...next, over: busted(next) || next.turns.length === TURNS || !left }
}

export const points = (r: Round) => (busted(r) ? 0 : r.turns.reduce((sum, t) => sum + t.gain, 0))
export const total = (rounds: Round[]) => rounds.reduce((sum, r) => sum + points(r), 0)
export const aiTotals = (rounds: Round[]) =>
  Array.from({ length: AIS }, (_, k) => rounds.reduce((sum, r) => sum + r.turns.reduce((s, t) => s + (t.aiGains[k] ?? 0), 0), 0))

/** 나보다 점수가 높은 AI 수로 등수를 정한다. 비기면 내가 앞선다. */
export const rank = (rounds: Round[]) => 1 + aiTotals(rounds).filter(s => s > total(rounds)).length

/** 나와 가장 자주 같은 딱지를 고른 AI. 한 번도 겹치지 않았으면 null이다. */
export function twin(rounds: Round[]) {
  const same = Array.from({ length: AIS }, (_, k) => rounds.flatMap(r => r.turns).filter(t => t.ais[k] === t.me).length)
  const most = Math.max(...same)
  return most ? { k: same.indexOf(most), times: most } : null
}

export function nickname(rounds: Round[]) {
  const place = rank(rounds), busts = rounds.filter(busted).length
  if (busts === rounds.length) return '꽝 수집가'
  if (place === 1) return 'AI보다 눈치 빠른 사람'
  if (busts >= 3) return '한 장만 더 중독자'
  return place <= 3 ? '눈치 백 단' : place <= 5 ? '눈치 수련생' : '로봇에게 당한 사람'
}

/** 도전장 주소에서 읽은 값은 누구나 고칠 수 있으므로 범위를 확인한다. */
export function readChallenge(search: string, today: string) {
  const q = new URLSearchParams(search)
  const day = q.get('d') ?? ''
  const real = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && day <= today
  const score = Number(q.get('s'))
  if (!real) return { day: today, rival: null }
  return { day, rival: q.has('s') && Number.isInteger(score) && score >= 0 && score <= 300 ? score : null }
}
