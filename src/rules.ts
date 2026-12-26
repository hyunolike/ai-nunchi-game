import { t as L } from './lang.ts'

export type Card = { name: string; ais: number[] }
/** answers[k]는 AI k가 말한 브랜드 이름을 말한 순서대로 담는다. */
/** said는 답변에 나온 전체 이름, links는 이름마다 GenRank 브랜드 페이지 주소다. */
export type Question = { text: string; cards: Card[]; answers: string[][]; url?: string; said?: (string[] | null)[]; links?: Record<string, string>; theme?: string }
/** 한 번의 동시 선택. AI가 더 고를 것이 없으면 null이다. */
export type Turn = { me: number; ais: (number | null)[]; gain: number; aiGains: number[] }
/** 내가 멈추거나 꽝을 뽑은 뒤 로봇끼리 고른 차례 */
export type Rest = { ais: (number | null)[]; aiGains: number[] }
/** boost는 이 판에서 얻는 점수의 배수, bonus는 꽝 없이 끝까지 고르면 받는 점수다. 예전 도전장에는 bonus가 없다. */
export type Round = { question: Question; turns: Turn[]; over: boolean; boost: number; rest?: Rest[]; bonus?: number }

export const AIS = 6
/** 테마가 없던 때의 도전장은 다섯 판, 테마 하나는 세 판이다. */
export const ROUNDS = 5
export const THEME_ROUNDS = 3
export const TURNS = 3
export const BONUS = 3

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

const DAY = 86_400_000
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)
/** 측정은 일요일에 하고, 그 데이터로는 화요일부터 논다. 새 데이터가 들어온 날에도 그날 문제는 바뀌지 않는다. */
export const PLAY_FROM = 2

/** 그날 쓰는 측정 주. 아직 새 주가 없으면 가진 것 중 가장 최근 주를 이어 쓴다. */
export const weekFor = (day: string, weeks: string[]) => weeks.filter(w => daysBetween(w, day) >= PLAY_FROM).sort().at(-1) ?? [...weeks].sort()[0]

/** 그날 나왔어야 할 측정 주보다 데이터가 늦었는지 본다. */
export const isLate = (day: string, week: string) => daysBetween(week, day) >= PLAY_FROM + 7

const deal = (list: Question[], random: () => number): Round[] =>
  list.map((q, i) => ({ question: { ...q, cards: shuffle(q.cards, random) }, turns: [], over: false, boost: i === list.length - 1 ? 2 : 1, bonus: list.length === THEME_ROUNDS ? BONUS : 0 }))

/** 같은 날에는 누구나 같은 문제를 받는다. 문제를 다 쓸 때까지는 날마다 겹치지 않는다. */
export function dailyRounds(pool: Question[], day: string, week: string, count = ROUNDS): Round[] {
  const n = Math.max(0, daysBetween(week, day) - PLAY_FROM), lap = Math.floor(n / 7), at = (n % 7) * count
  const order = shuffle(pool, seeded(`${week}/${lap}`))
  return deal(Array.from({ length: count }, (_, i) => order[(at + i) % order.length]), seeded(day))
}

/** 오늘의 문제를 뺀 나머지로 연습한다. first가 있으면 그 질문부터 시작한다. */
export function practiceRounds(pool: Question[], seed: string, today: Round[], first?: string, count = ROUNDS): Round[] {
  const random = seeded(seed), used = new Set(today.map(r => r.question.url))
  const rest = shuffle(pool.filter(q => !used.has(q.url) && q.url !== first), random), head = pool.filter(q => first && q.url === first)
  return deal([...head, ...rest].slice(0, count), random)
}

export const opened = (r: Round) => new Set([...r.turns.flatMap(t => [t.me, ...t.ais]), ...(r.rest ?? []).flatMap(t => t.ais)].filter(i => i !== null))

/** AI는 자기 답변에서 먼저 말한 순서대로, 아직 뜯지 않은 딱지를 고른다. */
export function aiPicks(r: Round) {
  const seen = opened(r)
  return r.question.answers.map(list => {
    const i = list.map(name => r.question.cards.findIndex(c => c.name === name)).find(i => !seen.has(i))
    return i ?? null
  })
}

/** 로봇 머리 위에 띄우는 단서. 노리는 딱지의 색만 알려 준다. */
export const aims = (r: Round) => aiPicks(r).map(i => (i === null ? null : colorOf(i)))

/** 혼자 고르면 두 배, 겹치면 나눠 갖는다. 별이 있으면 적어도 1점은 받는다. */
export const share = (stars: number, people: number) => (!stars ? 0 : people === 1 ? stars * 2 : Math.max(1, Math.floor(stars / people)))

export const busted = (r: Round) => r.turns.some(t => isDud(r.question.cards[t.me]))

/** 내 차례가 끝난 판에서 로봇은 세 번째 차례까지 마저 고른다. 일찍 멈춘다고 로봇이 손해 보지 않게 한다. */
function settle(r: Round): Round {
  let now: Round = { ...r, over: true, rest: [] }
  for (let t = r.turns.length; t < TURNS; t++) {
    const ais = aiPicks(now)
    if (ais.every(i => i === null)) break
    const aiGains = ais.map(i => (i === null ? 0 : share(r.question.cards[i].ais.length, ais.filter(x => x === i).length) * r.boost))
    now = { ...now, rest: [...now.rest!, { ais, aiGains }] }
  }
  return now
}
/** 지금까지 얻은 점수를 챙기고 멈춘다. */
export const stop = (r: Round) => (r.over || !r.turns.length ? r : settle(r))

export function play(r: Round, me: number): Round {
  if (r.over || opened(r).has(me)) return r
  const ais = aiPicks(r)
  const people = (i: number) => ais.filter(x => x === i).length + (me === i ? 1 : 0)
  const worth = (i: number | null) => (i === null ? 0 : share(r.question.cards[i].ais.length, people(i)) * r.boost)
  const next = { ...r, turns: [...r.turns, { me, ais, gain: worth(me), aiGains: ais.map(worth) }] }
  const seen = opened(next)
  const left = next.question.cards.some((c, i) => !isDud(c) && !seen.has(i))
  return busted(next) || next.turns.length === TURNS || !left ? settle(next) : next
}

/** 꽝 없이 세 장을 골랐거나, 남은 딱지가 꽝뿐일 때까지 골랐으면 받는 보너스 */
export function reward(r: Round) {
  if (!r.bonus || !r.turns.length || busted(r)) return 0
  const seen = new Set(r.turns.flatMap(t => [t.me, ...t.ais]))
  return r.turns.length === TURNS || r.question.cards.every((c, i) => isDud(c) || seen.has(i)) ? r.bonus * r.boost : 0
}
export const points = (r: Round) => (busted(r) ? 0 : r.turns.reduce((sum, t) => sum + t.gain, 0) + reward(r))
export const total = (rounds: Round[]) => rounds.reduce((sum, r) => sum + points(r), 0)
export const aiTotals = (rounds: Round[]) =>
  Array.from({ length: AIS }, (_, k) => rounds.reduce((sum, r) => sum + [...r.turns, ...(r.rest ?? [])].reduce((s, t) => s + (t.aiGains[k] ?? 0), 0), 0))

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
  if (busts === rounds.length) return L('꽝 수집가', 'Dud Collector', 'ハズレ収集家')
  if (place === 1) return L('AI보다 눈치 빠른 사람', 'Sharper Than AI', 'AIより空気が読める人')
  if (busts * 2 > rounds.length) return L('한 장만 더 중독자', 'One-More-Card Addict', 'もう1枚がやめられない人')
  return place <= 3 ? L('눈치 백 단', 'Nunchi Master', 'ヌンチの達人') : place <= 5 ? L('눈치 수련생', 'Nunchi Trainee', 'ヌンチ修行中') : L('로봇에게 당한 사람', 'Outplayed by Robots', 'ロボットにやられた人')
}

/**
 * 도전장 주소를 읽는다. 누구나 고칠 수 있는 값이라 하나씩 확인한다.
 * 어느 주의 문제였는지 알 수 없으면 같은 문제가 아닐 수 있어 점수를 견주지 않고 broken으로 알린다.
 */
export function readChallenge(search: string, today: string, weeks: string[], themed: { weeks: string[]; ids: string[] }) {
  const q = new URLSearchParams(search), mine = { day: today, week: weekFor(today, themed.weeks), theme: null as string | null, rival: null as number | null, picks: null as number[][] | null, broken: false }
  if (!q.has('d')) return mine
  const day = q.get('d')!, week = q.get('w') ?? '', score = Number(q.get('s'))
  const real = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && day <= today
  // 테마가 없으면 예전 다섯 문제의 도전장이다.
  const theme = q.get('t'), right = theme === null || themed.ids.includes(theme)
  const known = right && (theme === null ? weeks : themed.weeks).includes(week) && real && daysBetween(week, day) >= PLAY_FROM
  const fair = /^\d{1,3}$/.test(q.get('s') ?? '') && score <= 300
  // 친구가 고른 딱지. 없으면 점수만 아는 예전 도전장이다.
  const p = q.get('p'), clean = p === null || (theme !== null && /^[0-7]{1,3}(-[0-7]{1,3}){2}$/.test(p))
  return known && fair && clean ? { day, week, theme, rival: score, picks: p ? p.split('-').map(s => [...s].map(Number)) : null, broken: false } : { ...mine, broken: true }
}

/** 고른 딱지를 주소에 담는 글자로. 판마다 딱지 번호를 고른 순서대로 적는다. */
export const packPicks = (rounds: Round[]) => rounds.map(r => r.turns.map(t => t.me).join('')).join('-')
/** 친구가 고른 대로 같은 문제를 다시 둔다. 둘 수 없는 순서면 null이다. */
export function ghost(rounds: Round[], picks: number[][]): Round[] | null {
  if (picks.length !== rounds.length) return null
  const out = rounds.map((r, i) => picks[i].reduce((now, me) => play(now, me), r))
  return out.every((r, i) => r.turns.length === picks[i].length) ? out.map(stop) : null
}
