export type Card = { name: string; ais: number[] }
export type Question = { text: string; cards: Card[]; url?: string }
export type Round = { question: Question; opened: number[]; over: boolean }

export const AIS = 6
export const ROUNDS = 5
export const SWEEP = 5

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

function shuffle<T>(items: T[], random: () => number) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function dailyRounds(pool: Question[], day: string): Round[] {
  const random = seeded(day)
  return shuffle(pool, random).slice(0, ROUNDS).map(q => ({
    question: { ...q, cards: shuffle(q.cards, random) }, opened: [], over: false,
  }))
}

export const busted = (r: Round) => r.opened.some(i => isDud(r.question.cards[i]))
export const swept = (r: Round) => r.question.cards.every((c, i) => isDud(c) || r.opened.includes(i)) && !busted(r)

export function points(r: Round) {
  if (busted(r)) return 0
  return r.opened.reduce((sum, i) => sum + r.question.cards[i].ais.length, 0) + (swept(r) ? SWEEP : 0)
}

export function open(r: Round, i: number): Round {
  if (r.over || r.opened.includes(i)) return r
  const next = { ...r, opened: [...r.opened, i] }
  return { ...next, over: busted(next) || swept(next) }
}

export const total = (rounds: Round[]) => rounds.reduce((sum, r) => sum + points(r), 0)

export function nickname(rounds: Round[]) {
  const busts = rounds.filter(busted).length
  const score = total(rounds)
  if (busts === rounds.length) return '꽝 수집가'
  if (score >= 70) return 'AI 속마음 탐지기'
  if (busts === 0) return '멈출 줄 아는 사람'
  if (busts >= 3) return '한 장만 더 중독자'
  if (score >= 40) return '눈치 백 단'
  return '눈치 수련생'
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
