import { aiPicks, seeded, shuffle, type Question, type Round } from './rules.ts'
import { josa } from './words.ts'

/** 「진짜 1등 찾기」의 규칙. AI의 답이 문제와 로봇의 선택을 만들고, 공공데이터의 기록은 채점만 한다. */
export const REAL_ROUNDS = 3
export const REAL_CARDS = 6
/** 한 화면에 다 들어가는 이름의 길이와, 눈치 싸움이 되는 로봇 수 */
const NAME = 11, BOTS = 4

/** 무엇을 센 숫자인지. ask는 문제의 말, of는 여섯을 세는 말, about은 화면에 붙이는 설명, when은 기준 시점을 넣을 자리, theme은 끝난 뒤 이름을 찾을 곳(지도, 영상, 검색)을 정한다. */
export type Source = { theme: string | null; ask: string; of: string; when: string; measure: string; unit: string; about: string; provider: string; url: string }
/** src/records.json. questions에는 사람이 확인한 이름만 있고, 같은 대상을 다르게 적은 이름은 같은 관리번호로 이어진다. */
export type Records = {
  sources: Record<string, Source>
  values: Record<string, Record<string, { value: number; asOf: string }>>
  questions: Record<string, { source: string; names: Record<string, string> }>
  /** 오늘의 문제에는 없지만 이 모드에는 낼 수 있는 질문. 측정 주마다 있다. */
  more: Record<string, { slug: string; text: string; said: (string[] | null)[] }[]>
}
/** facts[i]는 딱지 i의 실제 기록이다. place는 여섯 장 안의 순위다. */
export type Real = { question: Question; source: string; facts: { value: number; asOf: string; place: number }[] }
/** out은 지운 차례다. clear는 1위만 남김, stop은 멈춰서 챙김, bust는 1위를 지움이다. */
export type Turn = { out: number[]; end: 'play' | 'clear' | 'stop' | 'bust'; ais: (number | null)[]; gain: number; aiGains: number[] }

/** 기록이 있는 이름 가운데 AI가 많이 말한 여섯 장을 쓴다. 실제 순위는 고르는 데 쓰지 않는다. 문제로 쓸 수 없으면 null이다. */
export function realQuestion(q: Question, records: Records): Real | null {
  const known = records.questions[q.url ?? '']
  if (!known) return null
  const values = records.values[known.source] ?? {}, said = (q.said ?? q.answers).map(l => l ?? [])
  // 대상마다 표기별로 말한 AI를 모은다. 화면에는 가장 많은 AI가 쓴 표기를 보인다.
  const spelled = new Map<string, Map<string, number[]>>()
  said.forEach((list, k) => new Set(list).forEach(name => {
    const id = known.names[name]
    if (!id || !values[id]) return
    const names = spelled.get(id) ?? spelled.set(id, new Map()).get(id)!
    names.set(name, [...(names.get(name) ?? []), k])
  }))
  const all = [...spelled].flatMap(([id, names]) => {
    const label = [...names].filter(([n]) => n.length <= NAME).sort((a, b) => b[1].length - a[1].length)[0]?.[0]
    return label ? [{ id, name: label, ais: [...new Set([...names.values()].flat())].sort((a, b) => a - b) }] : []
  })
  if (all.length < REAL_CARDS) return null
  const random = seeded(q.url!), sorted = shuffle(all, random).sort((a, b) => b.ais.length - a.ais.length)
  const picked = shuffle(sorted.slice(0, REAL_CARDS), random), label = new Map(picked.map(c => [c.id, c.name]))
  const answers = said.map(list => [...new Set(list.flatMap(n => label.get(known.names[n]) ?? []))])
  if (answers.filter(l => l.length).length < BOTS) return null
  const facts = picked.map(c => ({ ...values[c.id], place: 1 + picked.filter(o => values[o.id].value > values[c.id].value).length }))
  return { question: { ...q, cards: picked.map(({ name, ais }) => ({ name, ais })), answers }, source: known.source, facts }
}

/** 그 주에 이 모드가 살펴볼 질문 전부 */
export const poolOf = (week: string, questions: Question[], records: Records): Question[] => [...questions, ...(records.more[week] ?? []).map(q => ({ text: q.text, url: q.slug, said: q.said, cards: [], answers: [] }))]

const topOf = (r: Real) => Math.max(...r.facts.map(f => f.value))
/** 낼 수 있는 문제에서 출처와 1위가 서로 다른 셋을 뽑는다. 그렇게 셋이 안 되면 출처, 그다음은 1위가 겹쳐도 채운다. 한 게임이 나라나 항공사 문제로만 채워지지 않게 한다. skip은 답을 미리 알려 주면 안 되는 오늘의 공식 문제와 이미 한 문제다. 셋이 안 되면 비운다. */
export function realQuestions(pool: Question[], records: Records, seed: string, skip: Set<string>): Real[] {
  const list = pool.filter(q => !skip.has(q.url ?? '')).flatMap(q => realQuestion(q, records) ?? [])
  if (list.length < REAL_ROUNDS) return []
  const mixed = shuffle(list, seeded(seed)), got: Real[] = []
  const clash = (key: (r: Real) => unknown) => (r: Real) => got.some(o => key(o) === key(r)), sameTop = clash(topOf), sameKind = clash(r => records.sources[r.source].provider)
  for (const bad of [(r: Real) => sameTop(r) || sameKind(r), sameTop, () => false]) for (const r of mixed) if (got.length < REAL_ROUNDS && !got.includes(r) && !bad(r)) got.push(r)
  return got
}

/** n번째로 지우면 n점이고, 로봇이 서 있던 이름이면 두 배다. */
export const worth = (nth: number, robots: number) => nth * (robots ? 2 : 1)
/** 로봇은 자기가 선 이름보다 작은 이름을 모두 지운 셈으로 센다. 1위 15점, 2위 10점, 6위 0점 */
const stood = (place: number) => ((REAL_CARDS - place) * (REAL_CARDS - place + 1)) / 2

/** 로봇이 자기 자리에 선 채로 한 판을 연다. 여섯 장 가운데 말한 이름이 없는 로봇은 쉰다. */
export function begin(r: Real, boost: number): Turn {
  const ais = aiPicks({ question: r.question, turns: [], over: false, boost } as Round)
  return { out: [], end: 'play', ais, gain: 0, aiGains: ais.map(i => (i === null ? 0 : stood(r.facts[i].place) * boost)) }
}
/** 지금 이 이름을 지우면 받을 점수 */
export const next = (t: Turn, card: number, boost: number) => worth(t.out.length + 1, t.ais.filter(x => x === card).length) * boost
/** 이름 하나를 지운다. 남은 것 가운데 가장 큰 기록이 사라지면 그 판은 0점이다. */
export function strike(r: Real, t: Turn, card: number, boost: number): Turn {
  if (t.end !== 'play' || t.out.includes(card)) return t
  const out = [...t.out, card], left = r.facts.filter((_, i) => !out.includes(i))
  if (left.every(f => f.value < r.facts[card].value)) return { ...t, out, gain: 0, end: 'bust' }
  return { ...t, out, gain: t.gain + next(t, card, boost), end: left.length === 1 ? 'clear' : 'play' }
}
export const stop = (t: Turn): Turn => (t.end === 'play' && t.out.length ? { ...t, end: 'stop' } : t)

/** 「2024 회계연도」, 「2026년 12월 28일 기준」처럼 언제의 숫자인지 */
export const asOfText = (s: Source, asOf: string) => s.when.replace('{}', asOf.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1년 $2월 $3일'))

/** 크기 순서에서의 자리. 같은 값은 평균 자리로 센다. */
const spot = (all: number[], v: number) => all.filter(x => x > v).length + (all.filter(x => x === v).length + 1) / 2

/** AI가 말한 수와 실제 기록의 순서가 가장 크게 어긋난 딱지. less는 덜 말했는데 기록이 큰 쪽이다. 두 자리 이상 어긋난 것이 없으면 null이다. */
export function widest(r: Real): { card: number; side: 'less' | 'more' } | null {
  const said = r.question.cards.map(c => c.ais.length), values = r.facts.map(f => f.value)
  const gaps = said.map((n, card) => ({ card, gap: spot(said, n) - spot(values, values[card]) }))
  const [top] = gaps.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || values[b.card] - values[a.card])
  return Math.abs(top.gap) < 2 ? null : { card: top.card, side: top.gap > 0 ? 'less' : 'more' }
}

/** 세 판의 합계와 내 등수. 비기면 내가 앞선다. */
export function standing(turns: Turn[]) {
  const me = turns.reduce((n, t) => n + t.gain, 0), ais = turns[0].aiGains.map((_, k) => turns.reduce((n, t) => n + t.aiGains[k], 0))
  return { me, ais, place: 1 + ais.filter(n => n > me).length }
}

/** 공개한 뒤에 할 말. 로봇이 모두 1위를 놓쳤으면 그것부터, 그다음에 가장 크게 어긋난 이름 하나를 말한다. 둘이 같으면 한 문장으로 합친다. */
export function story(r: Real, s: Source, t: Turn): string[] {
  const cards = r.question.cards, tops = r.facts.flatMap((f, i) => (f.place === 1 ? [i] : [])), gap = widest(r), out: string[] = []
  const missed = !t.ais.some(i => i !== null && tops.includes(i))
  if (missed && gap && tops.includes(gap.card)) return [`AI ${cards[gap.card].ais.length}곳이 말한 「${cards[gap.card].name}」, ${s.measure}는 1위인데 로봇은 아무도 고르지 않았어요.`]
  if (missed) out.push(`로봇은 아무도 1위 ${tops.map(i => `「${cards[i].name}」`).join(', ')}${josa(cards[tops.at(-1)!].name, '을', '를')} 고르지 않았어요.`)
  if (gap) {
    const { name, ais } = cards[gap.card]
    out.push(`AI ${ais.length}곳이 ${ais.length === r.question.answers.length ? '모두 ' : ''}말한 「${name}」, ${s.measure}는 ${s.of} 중 ${r.facts[gap.card].place}위예요.`)
  } else if (!out.length) out.push(`AI가 많이 말한 순서와 ${s.measure} 순서가 대체로 같았어요.`)
  return out
}

/** 끝난 뒤 내미는 이름 하나. 세 판의 진짜 1위 가운데 로봇이 아무도 서지 않은 이름, 그다음은 내가 끝까지 남긴 이름이 먼저다. */
export function found(list: { real: Real; turn: Turn }[]) {
  const all = list.map(({ real, turn }) => { const i = real.facts.findIndex(f => f.place === 1); return { name: real.question.cards[i].name, alone: !turn.ais.includes(i), kept: turn.end === 'clear', real } })
  return all.sort((a, b) => Number(b.alone) - Number(a.alone) || Number(b.kept) - Number(a.kept))[0]
}
