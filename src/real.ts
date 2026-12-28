import { aiPicks, seeded, shuffle, type Question, type Round } from './rules.ts'
import { josa } from './words.ts'

/** 「진짜 1등 찾기」의 규칙. AI의 답이 문제와 로봇의 선택을 만들고, 공공데이터의 기록은 채점만 한다. */
export const REAL_ROUNDS = 3
export const REAL_CARDS = 6
/** 한 화면에 다 들어가는 이름의 길이와, 눈치 싸움이 되는 로봇 수 */
const NAME = 11, BOTS = 4

/** 무엇을 센 숫자인지. ask는 문제의 말, of는 여섯을 세는 말, about은 화면에 붙이는 설명, when은 기준 시점을 넣을 자리다. */
export type Source = { ask: string; of: string; when: string; measure: string; unit: string; about: string; provider: string; url: string }
/** src/records.json. questions에는 사람이 확인한 이름만 있고, 같은 대상을 다르게 적은 이름은 같은 관리번호로 이어진다. */
export type Records = {
  sources: Record<string, Source>
  values: Record<string, Record<string, { value: number; asOf: string }>>
  questions: Record<string, { source: string; names: Record<string, string> }>
}
/** facts[i]는 딱지 i의 실제 기록이다. place는 여섯 장 안의 순위다. */
export type Real = { question: Question; source: string; facts: { value: number; asOf: string; place: number }[] }
export type Reveal = { me: number | null; ais: (number | null)[]; gain: number; aiGains: number[] }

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

/** 낼 수 있는 문제에서 셋을 뽑는다. skip은 답을 미리 알려 주면 안 되는 오늘의 공식 문제다. 셋이 안 되면 비운다. */
export function realQuestions(pool: Question[], records: Records, seed: string, skip: Set<string>): Real[] {
  const list = pool.filter(q => !skip.has(q.url ?? '')).flatMap(q => realQuestion(q, records) ?? [])
  return list.length < REAL_ROUNDS ? [] : shuffle(list, seeded(seed)).slice(0, REAL_ROUNDS)
}

/** 1위 6점부터 6위 1점까지. 혼자면 두 배이고, 겹쳐도 깎지 않아 실제 1위를 맞힌 사람이 손해 보지 않는다. */
export const worth = (place: number, people: number) => (REAL_CARDS + 1 - place) * (people === 1 ? 2 : 1)

/** 나와 로봇이 동시에 한 장씩 고른다. 여섯 장 가운데 말한 이름이 없는 로봇은 쉰다. */
export function reveal(r: Real, me: number | null, boost: number): Reveal {
  const ais = aiPicks({ question: r.question, turns: [], over: false, boost } as Round), all = [me, ...ais]
  const gain = (i: number | null) => (i === null ? 0 : worth(r.facts[i].place, all.filter(x => x === i).length) * boost)
  return { me, ais, gain: gain(me), aiGains: ais.map(gain) }
}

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
export function standing(turns: Reveal[]) {
  const me = turns.reduce((n, t) => n + t.gain, 0), ais = turns[0].aiGains.map((_, k) => turns.reduce((n, t) => n + t.aiGains[k], 0))
  return { me, ais, place: 1 + ais.filter(n => n > me).length }
}

/** 공개한 뒤에 할 말. 로봇이 모두 1위를 놓쳤으면 그것부터, 그다음에 가장 크게 어긋난 이름 하나를 말한다. 둘이 같으면 한 문장으로 합친다. */
export function story(r: Real, s: Source, t: Reveal): string[] {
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

/** 끝난 뒤 내미는 이름 하나. 로봇이 고르지 않은 것 가운데 순위가 가장 높은 이름, 없으면 고른 것 가운데 가장 높은 이름이다. */
export function found(list: { real: Real; turn: Reveal }[]) {
  const all = list.flatMap(({ real, turn: { me, ais } }) => (me === null ? [] : [{ name: real.question.cards[me].name, place: real.facts[me].place, alone: !ais.includes(me), real }]))
  return all.sort((a, b) => Number(b.alone) - Number(a.alone) || a.place - b.place)[0] ?? null
}
