import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { asOfText, found, realQuestion, realQuestions, reveal, standing, story, widest, worth, type Records } from './real'
import { aiPicks, question, seeded, type Question, type Round } from './rules'

const source = { of: '여섯 곳', when: '{} 회계연도', ask: '문제', measure: '매장 수', unit: '곳', about: '가맹점과 직영점을 더한 수', provider: '공정거래위원회', url: 'https://example.com' }
/** 이름마다 기록 하나씩. ids로 여러 이름을 같은 대상에 이을 수 있다. */
const records = (slug: string, values: Record<string, number>, ids: Record<string, string> = {}): Records => ({
  sources: { ftc: source },
  values: { ftc: Object.fromEntries(Object.entries(values).map(([n, value]) => [ids[n] ?? n, { value, asOf: '2025' }])) },
  questions: { [slug]: { source: 'ftc', names: Object.fromEntries([...Object.keys(values), ...Object.keys(ids)].map(n => [n, ids[n] ?? n])) } },
})
const ask = (said: (string[] | null)[], url = 'q'): Question => ({ ...question('질문', said.map(l => l ?? []), ['꽝'], url), said })
const names = (r: ReturnType<typeof realQuestion>) => r!.question.cards.map(c => c.name).sort()

// 가 6명, 나 5명, 다 4명, 라 3명, 마와 바 2명, 사 1명이 말했다.
const said = [['가', '나', '다', '라', '마', '바'], ['가', '나', '다', '라', '마', '바', '사'], ['가', '나', '다', '라'], ['가', '나', '다'], ['나', '가'], ['가']]
const values = { 가: 50, 나: 40, 다: 30, 라: 20, 마: 60, 바: 10, 사: 5 }
const real = realQuestion(ask(said), records('q', values))!
const at = (n: string) => real.question.cards.findIndex(c => c.name === n)

describe('딱지 고르기', () => {
  it('AI가 많이 말한 여섯을 쓰고 꽝은 넣지 않는다', () => {
    expect(names(real)).toEqual(['가', '나', '다', '라', '마', '바'])
  })
  it('실제 기록의 크기가 바뀌어도 같은 여섯 장을 같은 자리에 놓는다', () => {
    const flipped = realQuestion(ask(said), records('q', { 가: 1, 나: 2, 다: 3, 라: 999, 마: 5, 바: 6, 사: 7 }))!
    expect(flipped.question.cards).toEqual(real.question.cards)
  })
  it('연결표에 없는 이름과 값이 없는 이름은 나오지 않는다', () => {
    const { 바: _, ...rest } = values
    expect(names(realQuestion(ask(said), records('q', rest)))).not.toContain('바')
    const lost = records('q', values)
    delete lost.values.ftc['바']
    expect(names(realQuestion(ask(said), lost))).not.toContain('바')
  })
  it('같은 대상을 다르게 적은 이름은 한 장으로 합치고, 한 AI는 한 번만 센다', () => {
    const list = [['광해', '광해, 왕이 된 남자', '가'], ['광해, 왕이 된 남자', '나'], ['광해', '다'], ['광해', '라'], ['마'], ['바']]
    const r = realQuestion(ask(list), records('q', { 광해: 9, 가: 1, 나: 2, 다: 3, 라: 4, 마: 5 }, { '광해, 왕이 된 남자': '광해' }))!
    expect(names(r)).toEqual(['가', '광해', '나', '다', '라', '마'])
    const i = r.question.cards.findIndex(c => c.name === '광해')
    expect(r.question.cards[i].ais).toEqual([0, 1, 2, 3])
    expect(reveal(r, null, 1).ais.slice(0, 4)).toEqual([i, i, i, i])
  })
  it('화면에 다 들어가지 않는 11자 넘는 표기는 쓰지 않는다', () => {
    const long = '열한자를훌쩍넘어가는아주긴이름'
    const list = said.map(l => l.map(n => (n === '바' ? long : n)))
    expect(names(realQuestion(ask(list), records('q', { ...values, [long]: 5 })))).toEqual(['가', '나', '다', '라', '마', '사'])
  })
  it('여섯 장이 안 되거나, 고를 이름이 있는 로봇이 넷보다 적거나, 기록이 없는 문제는 쓰지 않는다', () => {
    expect(realQuestion(ask(said), records('q', { 가: 1, 나: 2, 다: 3, 라: 4, 마: 5 }))).toBeNull()
    const all = Object.keys(values)
    expect(realQuestion(ask([all, all, all, null, [], []]), records('q', values))).toBeNull()
    expect(realQuestion(ask([all, all, all, all, null, []]), records('q', values))).not.toBeNull()
    expect(realQuestion(ask(said, 'other'), records('q', values))).toBeNull()
  })
})

describe('점수', () => {
  it('1위 6점부터 6위 1점까지이고 혼자면 두 배다. 겹쳐도 깎이지 않는다', () => {
    expect([1, 2, 3, 4, 5, 6].map(p => worth(p, 2))).toEqual([6, 5, 4, 3, 2, 1])
    expect([1, 6].map(p => worth(p, 1))).toEqual([12, 2])
    expect(worth(1, 7)).toBe(6)
  })
  it('기록이 같으면 같은 순위이고 다음 순위는 건너뛴다', () => {
    const tie = realQuestion(ask(said), records('q', { ...values, 마: 60, 가: 60 }))!
    const place = (n: string) => tie.facts[tie.question.cards.findIndex(c => c.name === n)].place
    expect([place('마'), place('가'), place('나')]).toEqual([1, 1, 3])
  })
  it('로봇은 여섯 장 가운데 가장 먼저 말한 이름을 고르고, 나와 겹치면 둘 다 혼자가 아니다', () => {
    // 다섯은 가를, 하나는 나를 먼저 말했다. 가는 2위, 나는 3위, 마는 1위다.
    const alone = reveal(real, at('마'), 1)
    expect(alone.ais).toEqual([at('가'), at('가'), at('가'), at('가'), at('나'), at('가')])
    expect([alone.gain, alone.aiGains[0], alone.aiGains[4]]).toEqual([12, 5, 8])
    const same = reveal(real, at('나'), 2)
    expect([same.gain, same.aiGains[4]]).toEqual([8, 8])
  })
  it('고를 이름이 없는 로봇은 쉬고 0점이다', () => {
    const all = Object.keys(values), r = realQuestion(ask([all, all, all, all, null, []]), records('q', values))!
    expect(reveal(r, 0, 1).ais.slice(4)).toEqual([null, null])
    expect(reveal(r, 0, 1).aiGains.slice(4)).toEqual([0, 0])
  })
  it('합계로 등수를 매기고 비기면 내가 앞선다', () => {
    const t = (gain: number, aiGains: number[]) => ({ me: 0, ais: [], gain, aiGains })
    expect(standing([t(5, [9, 1, 0, 0, 0, 0]), t(4, [0, 9, 0, 0, 0, 0])])).toEqual({ me: 9, ais: [9, 10, 0, 0, 0, 0], place: 2 })
  })
})

describe('가장 어긋난 이름', () => {
  const gap = (v: Record<string, number>) => { const r = realQuestion(ask(said), records('q', v))!, w = widest(r); return w && [r.question.cards[w.card].name, w.side] }
  it('덜 말했는데 기록이 큰 이름과, 많이 말했는데 기록이 작은 이름을 찾는다', () => {
    expect(gap(values)).toEqual(['마', 'less'])
    expect(gap({ ...values, 가: 1, 마: 25 })).toEqual(['가', 'more'])
  })
  it('AI 수가 같은 이름은 평균 순위로 견줘, 순서가 대체로 같으면 없다고 한다', () => {
    expect(gap({ ...values, 마: 15 })).toBeNull()
  })
  it('차이가 같으면 기록이 큰 이름을 쓴다', () => {
    // 가는 1위에서 4위로, 라는 4위에서 1위로 똑같이 셋씩 어긋난다.
    expect(gap({ ...values, 가: 25, 라: 60, 마: 15 })).toEqual(['라', 'less'])
  })
})

describe('결과의 말', () => {
  const tell = (v: Record<string, number>, list = said) => { const r = realQuestion(ask(list), records('q', v))!; return story(r, source, reveal(r, null, 1)) }
  it('로봇이 아무도 1위를 고르지 않았으면 그것부터 말하고, 가장 어긋난 이름이 그 1위면 한 문장으로 합친다', () => {
    expect(tell(values)).toEqual(['AI 2곳이 말한 「마」, 매장 수는 1위인데 로봇은 아무도 고르지 않았어요.'])
    expect(tell({ ...values, 가: 1, 나: 35, 다: 90, 마: 15 })).toEqual(['로봇은 아무도 1위 「다」를 고르지 않았어요.', 'AI 6곳이 모두 말한 「가」, 매장 수는 여섯 곳 중 6위예요.'])
    expect(tell({ ...values, 가: 1, 나: 90 })).toEqual(['AI 6곳이 모두 말한 「가」, 매장 수는 여섯 곳 중 6위예요.'])
  })
  it('어긋난 이름이 없으면 대체로 같았다고 한다', () => {
    expect(tell({ ...values, 마: 15 })).toEqual(['AI가 많이 말한 순서와 매장 수 순서가 대체로 같았어요.'])
  })
  it('다음 할 일에는 혼자 고른 것 가운데 가장 순위가 높은 이름을, 없으면 고른 것 가운데 가장 높은 이름을 쓴다', () => {
    const pick = (...n: string[]) => found(n.map(x => ({ real, turn: reveal(real, at(x), 1) })))
    expect(pick('가', '바', '다')).toMatchObject({ name: '다', place: 4, alone: true })
    expect(pick('나', '가', '나')).toMatchObject({ name: '가', place: 2, alone: false })
  })
})

describe('세 문제 뽑기', () => {
  const pool = ['a', 'b', 'c', 'd'].map(u => ask(said, u)), all = pool.map(q => records(q.url!, values))
  const book: Records = { ...all[0], questions: Object.assign({}, ...all.map(r => r.questions)) }
  const urls = (seed: string, skip: string[] = []) => realQuestions(pool, book, seed, new Set(skip)).map(r => r.question.url)
  it('서로 다른 세 문제를 뽑고 같은 씨앗이면 같은 문제다', () => {
    expect(new Set(urls('1')).size).toBe(3)
    expect(urls('1')).toEqual(urls('1'))
  })
  it('오늘의 공식 문제는 빼고, 남은 문제가 셋보다 적으면 아무것도 내지 않는다', () => {
    expect(urls('1', ['a']).sort()).toEqual(['b', 'c', 'd'])
    expect(urls('1', ['a', 'b'])).toEqual([])
  })
})

/** 실제 AI 답변에 가상의 기록을 넣는다. tie는 AI가 말한 수와 기록이 닮은 정도다. */
describe.each([0, 0.5, 0.8])('모의 대결: 언급과 기록의 연결 %s', tie => {
  const random = seeded(`real${tie}`), sum: Record<string, number> = {}
  let count = 0
  for (let day = 0; day < 40; day++) for (const q of LATEST.questions) {
    const list = (q.said ?? q.answers).map(l => l ?? []), all = [...new Set(list.flat())]
    const r = realQuestion(q, records(q.url!, Object.fromEntries(all.map(n => [n, tie * list.filter(l => l.includes(n)).length / 6 + (1 - tie) * random()]))))
    if (!r) continue
    const { cards } = r.question, bots = aiPicks({ question: r.question, turns: [], over: false, boost: 1 } as Round)
    const best = (f: (i: number) => number) => { const v = cards.map((_, i) => f(i)), top = v.flatMap((x, i) => (x === Math.max(...v) ? [i] : [])); return top[Math.floor(random() * top.length)] }
    const picks = { 아는사람: best(i => -r.facts[i].place), 많이말한것: best(i => cards[i].ais.length), 적게말한것: best(i => -cards[i].ais.length), 로봇없는곳: best(i => -bots.filter(b => b === i).length), 무작위: Math.floor(random() * 6) }
    for (const [k, i] of Object.entries(picks)) sum[k] = (sum[k] ?? 0) + reveal(r, i, 1).gain
    count++
  }
  it('실제 1위를 아는 사람이 모르고 고르는 어떤 방법보다 많이 얻는다', () => {
    expect(count).toBeGreaterThan(1000)
    const { 아는사람, ...blind } = sum
    expect(아는사람).toBeGreaterThan(Math.max(...Object.values(blind)))
  })
})

describe('출처마다 다른 말', () => {
  const film = { ask: '', of: '여섯 편', when: '{} 기준', measure: '관객 수', unit: '명', about: '', provider: '', url: '' }
  it('기준 시점을 회계연도와 날짜에 맞게 적는다', () => {
    expect(asOfText({ ...film, when: '{} 회계연도' }, '2024')).toBe('2024 회계연도')
    expect(asOfText(film, '2026-12-08')).toBe('2026년 12월 8일 기준')
  })
  it('영화는 여섯 편이라고 센다', () => {
    const r = realQuestion(ask(said), records('q', values))!, lines = story(r, film, reveal(r, null, 1)).join(' ')
    expect(lines).not.toContain('여섯 곳')
  })
})
