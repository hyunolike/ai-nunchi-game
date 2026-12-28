import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { asOfText, begin, found, next, poolOf, realQuestion, realQuestions, standing, stop, story, strike, widest, worth, type Real, type Records, type Turn } from './real'
import book from './records.json'
import { question, seeded, shuffle, type Question } from './rules'

const source = { theme: 'food', of: '여섯 곳', when: '{} 회계연도', ask: '문제', measure: '매장 수', unit: '곳', about: '가맹점과 직영점을 더한 수', provider: '공정거래위원회', url: 'https://example.com' }
/** 이름마다 기록 하나씩. ids로 여러 이름을 같은 대상에 이을 수 있다. */
const records = (slug: string, values: Record<string, number>, ids: Record<string, string> = {}): Records => ({
  sources: { ftc: source },
  values: { ftc: Object.fromEntries(Object.entries(values).map(([n, value]) => [ids[n] ?? n, { value, asOf: '2025' }])) },
  questions: { [slug]: { source: 'ftc', names: Object.fromEntries([...Object.keys(values), ...Object.keys(ids)].map(n => [n, ids[n] ?? n])) } },
  more: {},
})
const ask = (said: (string[] | null)[], url = 'q'): Question => ({ ...question('질문', said.map(l => l ?? []), ['꽝'], url), said })
const names = (r: ReturnType<typeof realQuestion>) => r!.question.cards.map(c => c.name).sort()

// 가 6명, 나 5명, 다 4명, 라 3명, 마와 바 2명, 사 1명이 말했다.
const said = [['가', '나', '다', '라', '마', '바'], ['가', '나', '다', '라', '마', '바', '사'], ['가', '나', '다', '라'], ['가', '나', '다'], ['나', '가'], ['가']]
const values = { 가: 50, 나: 40, 다: 30, 라: 20, 마: 60, 바: 10, 사: 5 }
const real = realQuestion(ask(said), records('q', values))!
const at = (n: string, r = real) => r.question.cards.findIndex(c => c.name === n)
/** 이름을 차례로 지운다. */
const cut = (list: string[], boost = 1, r: Real = real) => list.reduce<Turn>((t, n) => strike(r, t, at(n, r), boost), begin(r, boost))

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
    expect(begin(r, 1).ais.slice(0, 4)).toEqual([i, i, i, i])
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
  // 다섯 로봇은 가(2위), 하나는 나(3위)에 서 있다. 마가 1위다.
  it('지울수록 1, 2, 3점씩 커지고 로봇이 선 이름은 두 배다', () => {
    expect([1, 2, 3, 4, 5].map(n => worth(n, 0))).toEqual([1, 2, 3, 4, 5])
    expect(worth(4, 1)).toBe(8)
    expect(next(cut(['바', '라']), at('가'), 1)).toBe(6)
    expect(cut(['바', '라', '다', '나'])).toMatchObject({ gain: 1 + 2 + 3 + 8, end: 'play' })
  })
  it('1위만 남기면 끝나고, 1위를 지우면 그 판은 0점이다', () => {
    expect(cut(['바', '라', '다', '나', '가'])).toMatchObject({ gain: 1 + 2 + 3 + 8 + 10, end: 'clear' })
    expect(cut(['바', '라', '다', '나', '마'])).toMatchObject({ gain: 0, end: 'bust' })
    expect(cut(['바', '가'], 2).gain).toBe(2 + 8)
  })
  it('한 장은 지워야 멈출 수 있고, 멈추거나 끝난 뒤에는 더 지울 수 없다', () => {
    expect(stop(begin(real, 1)).end).toBe('play')
    const t = stop(cut(['바', '라']))
    expect(t).toMatchObject({ gain: 3, end: 'stop' })
    expect(strike(real, t, at('마'), 1)).toBe(t)
    const once = cut(['바'])
    expect(strike(real, once, at('바'), 1)).toBe(once)
  })
  it('기록이 같은 1위가 둘이면 하나를 지워도 산다', () => {
    const tie = realQuestion(ask(said), records('q', { ...values, 가: 60 }))!
    expect(cut(['마'], 1, tie).end).toBe('play')
    expect(cut(['마', '가'], 1, tie).end).toBe('bust')
  })
  it('기록이 같으면 같은 순위이고 다음 순위는 건너뛴다', () => {
    const tie = realQuestion(ask(said), records('q', { ...values, 마: 60, 가: 60 }))!
    const place = (n: string) => tie.facts[tie.question.cards.findIndex(c => c.name === n)].place
    expect([place('마'), place('가'), place('나')]).toEqual([1, 1, 3])
  })
  it('로봇은 가장 먼저 말한 이름에 서고, 그보다 작은 이름을 모두 지운 점수를 받는다', () => {
    const t = begin(real, 1)
    expect(t.ais).toEqual([at('가'), at('가'), at('가'), at('가'), at('나'), at('가')])
    expect(t.aiGains).toEqual([10, 10, 10, 10, 6, 10])
    expect(begin(real, 2).aiGains[4]).toBe(12)
  })
  it('설 이름이 없는 로봇은 쉬고 0점이다', () => {
    const all = Object.keys(values), r = realQuestion(ask([all, all, all, all, null, []]), records('q', values))!
    expect(begin(r, 1).ais.slice(4)).toEqual([null, null])
    expect(begin(r, 1).aiGains.slice(4)).toEqual([0, 0])
  })
  it('합계로 등수를 매기고 비기면 내가 앞선다', () => {
    const t = (gain: number, aiGains: number[]) => ({ out: [], end: 'stop' as const, ais: [], gain, aiGains })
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
  const tell = (v: Record<string, number>, list = said) => { const r = realQuestion(ask(list), records('q', v))!; return story(r, source, begin(r, 1)) }
  it('로봇이 아무도 1위를 고르지 않았으면 그것부터 말하고, 가장 어긋난 이름이 그 1위면 한 문장으로 합친다', () => {
    expect(tell(values)).toEqual(['AI 2곳이 말한 「마」, 매장 수는 1위인데 로봇은 아무도 고르지 않았어요.'])
    expect(tell({ ...values, 가: 1, 나: 35, 다: 90, 마: 15 })).toEqual(['로봇은 아무도 1위 「다」를 고르지 않았어요.', 'AI 6곳이 모두 말한 「가」, 매장 수는 여섯 곳 중 6위예요.'])
    expect(tell({ ...values, 가: 1, 나: 90 })).toEqual(['AI 6곳이 모두 말한 「가」, 매장 수는 여섯 곳 중 6위예요.'])
  })
  it('어긋난 이름이 없으면 대체로 같았다고 한다', () => {
    expect(tell({ ...values, 마: 15 })).toEqual(['AI가 많이 말한 순서와 매장 수 순서가 대체로 같았어요.'])
  })
  it('다음 할 일에는 로봇이 서지 않은 1위를 먼저, 그다음은 내가 끝까지 남긴 1위를 쓴다', () => {
    const led = realQuestion(ask(said), records('q', { ...values, 가: 99 }))!, clear = (r: Real, ...n: string[]) => ({ real: r, turn: cut(n, 1, r) })
    expect(found([clear(led, '바'), clear(real, '바')])).toMatchObject({ name: '마', alone: true, kept: false })
    const nah = realQuestion(ask(said), records('q', { ...values, 나: 99 }))!
    expect(found([clear(led, '바'), clear(nah, '바', '라', '다', '가', '마')])).toMatchObject({ name: '나', alone: false, kept: true })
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
  it('1위가 서로 다른 셋을 먼저 뽑는다', () => {
    // a와 b는 1위가 같고 c와 d는 다르다.
    const mix = { ...book, sources: { ...book.sources, x: source, y: source }, values: { ...book.values, x: records('x', { ...values, 마: 61 }).values.ftc, y: records('y', { ...values, 마: 62 }).values.ftc }, questions: { ...book.questions, c: { ...book.questions.c, source: 'x' }, d: { ...book.questions.d, source: 'y' } } }
    for (let s = 0; s < 40; s++) {
      const got = realQuestions(pool, mix, `${s}`, new Set()).map(r => r.question.url)
      expect(got.filter(u => u === 'a' || u === 'b')).toHaveLength(1)
    }
  })
  it('한 게임에는 출처가 서로 다른 문제를 먼저 뽑는다', () => {
    const two: Records = { ...book, sources: { ...book.sources, x: { ...source, provider: '둘' }, y: { ...source, provider: '셋' } }, values: { ...book.values, x: book.values.ftc, y: book.values.ftc }, questions: { ...book.questions, c: { ...book.questions.c, source: 'x' }, d: { ...book.questions.d, source: 'y' } } }
    // 1위까지 모두 달라야 하는 첫 순서에서는 하나만 뽑히므로, 값도 출처마다 다르게 둔다.
    two.values.x = records('x', { ...values, 마: 61 }).values.ftc
    two.values.y = records('y', { ...values, 마: 62 }).values.ftc
    for (let s = 0; s < 40; s++) expect(new Set(realQuestions(pool, two, `${s}`, new Set()).map(r => two.sources[r.source].provider)).size).toBe(3)
  })
  it('오늘의 문제에 없는 질문도 그 주의 것만 더한다', () => {
    const extra = { ...book, more: { w1: [{ slug: 'z', text: '덧붙인 질문', said }] }, questions: { ...book.questions, z: book.questions.a } }
    expect(poolOf('w1', pool, extra).map(q => q.url)).toEqual(['a', 'b', 'c', 'd', 'z'])
    expect(poolOf('w2', pool, extra)).toHaveLength(4)
    expect(realQuestion(poolOf('w1', [], extra)[0], extra)!.question.cards).toHaveLength(6)
  })
})

/** 게임에 쓰는 진짜 기록으로 겨룬다. 세 판의 합이 로봇 여섯 가운데 가장 높은 점수 이상이면 이긴다. */
describe('모의 대결: 진짜 기록', () => {
  const pool = poolOf(LATEST.week, LATEST.questions, book as unknown as Records).flatMap(q => realQuestion(q, book as unknown as Records) ?? []), random = seeded('keep')
  type Way = (r: Real, t: Turn, i: number) => number
  const wins = (way: Way, keep = 1) => {
    let won = 0
    for (let g = 0; g < 1500; g++) {
      const turns = shuffle(pool, random).slice(0, 3).map((r, n) => {
        const boost = n === 2 ? 2 : 1, open = begin(r, boost), order = r.facts.map((_, i) => ({ i, v: way(r, open, i) + random() / 1e6 })).sort((a, b) => a.v - b.v)
        return stop(order.slice(0, 6 - keep).reduce((t, { i }) => strike(r, t, i, boost), open))
      })
      if (standing(turns).place === 1) won++
    }
    return won / 1500
  }
  const said: Way = (r, _, i) => r.question.cards[i].ais.length, bots: Way = (_, t, i) => t.ais.filter(x => x === i).length
  it('찍거나 화면의 숫자만 따라 하면 잘 이기지 못하고, 실제 크기를 알면 이긴다', () => {
    expect(pool.length).toBeGreaterThanOrEqual(3)
    expect(wins(() => random())).toBeLessThan(0.15)
    for (const way of [said, bots, (r, t, i) => -said(r, t, i), (r, t, i) => -bots(r, t, i)] as Way[]) expect(wins(way)).toBeLessThan(0.45)
    expect(wins((r, _, i) => -r.facts[i].place)).toBe(1)
  })
  it('모르는 사람은 두 장 남기고 멈추는 쪽이 평균 점수가 높다', () => {
    const mean = (keep: number) => { let sum = 0; for (let g = 0; g < 6000; g++) { const r = pool[g % pool.length]; sum += stop(shuffle([0, 1, 2, 3, 4, 5], random).slice(0, 6 - keep).reduce((t, i) => strike(r, t, i, 1), begin(r, 1))).gain } return sum }
    expect(mean(2)).toBeGreaterThan(mean(1))
  })
})

describe('출처마다 다른 말', () => {
  const film = { theme: 'drama', ask: '', of: '여섯 편', when: '{} 기준', measure: '관객 수', unit: '명', about: '', provider: '', url: '' }
  it('기준 시점을 회계연도와 날짜에 맞게 적는다', () => {
    expect(asOfText({ ...film, when: '{} 회계연도' }, '2024')).toBe('2024 회계연도')
    expect(asOfText(film, '2026-12-08')).toBe('2026년 12월 8일 기준')
  })
  it('영화는 여섯 편이라고 센다', () => {
    const r = realQuestion(ask(said), records('q', values))!, lines = story(r, film, begin(r, 1)).join(' ')
    expect(lines).not.toContain('여섯 곳')
  })
})
