import { describe, expect, it } from 'vitest'
import old from '../data/games/2026-12-20.json'
import { AIS, ROUNDS, THEME_ROUNDS, TURNS, aiPicks, aiTotals, aims, colorOf, busted, dailyRounds, ghost, isDud, nickname, opened, packPicks, play, points, practiceRounds, question, rank, readChallenge, reward, seeded, share, stop, isLate, total, twin, weekFor, type Round } from './rules'
import { AI_NAMES, LATEST, THEMES } from './data'
import { shift } from './save'
const { questions: QUESTIONS, week: WEEK, names: AI_FULL } = LATEST

const fresh = () => dailyRounds(QUESTIONS, '2026-12-24', WEEK)
// AI 셋은 가, 둘은 나를 먼저 말했고 다는 아무도 먼저 말하지 않았다. 라는 꽝이다.
const small = (): Round => ({ question: question('?', [['가', '다'], ['가', '다'], ['가'], ['나', '가'], ['나'], []], ['라']), turns: [], over: false, boost: 1 })
const at = (r: Round, name: string) => r.question.cards.findIndex(c => c.name === name)

describe('문제', () => {
  it('같은 날은 같은 문제, 다른 날은 다른 문제다', () => {
    expect(fresh()).toEqual(fresh())
    expect(fresh()).not.toEqual(dailyRounds(QUESTIONS, '2026-12-25', WEEK))
    expect(new Set(fresh().map(r => r.question.text)).size).toBe(ROUNDS)
  })
  it('모든 문제는 딱지 여덟 장, 꽝 두 장이고 답변과 별 수가 맞는다', () => {
    for (const q of QUESTIONS) {
      expect(q.cards).toHaveLength(8)
      expect(q.answers).toHaveLength(AIS)
      expect(q.cards.filter(isDud)).toHaveLength(2)
      for (const c of q.cards) expect(c.ais.length).toBe(q.answers.filter(a => a.includes(c.name)).length)
      for (const a of q.answers) expect(new Set(a).size).toBe(a.length)
    }
  })
})

it('실제 데이터에 이름표와 측정 주가 있고, 딱지 이름이 겹치지 않는다', () => {
  expect(AI_NAMES).toHaveLength(AIS)
  expect(AI_FULL.every(Boolean)).toBe(true)
  expect(WEEK).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(QUESTIONS.length).toBeGreaterThanOrEqual(30)
  for (const q of QUESTIONS) {
    expect(q.url).toMatch(/^[a-z0-9-]+$/)
    expect(new Set(q.cards.map(c => c.name)).size).toBe(8)
  }
})

describe('눈치 싸움', () => {
  it('AI는 먼저 말한 순서대로 고르고, 고를 것이 없으면 쉰다', () => {
    const r = small()
    expect(aiPicks(r).map(i => i === null ? null : r.question.cards[i].name)).toEqual(['가', '가', '가', '나', '나', null])
    const next = play(r, at(r, '가'))
    expect(aiPicks(next).map(i => i === null ? null : r.question.cards[i].name)).toEqual(['다', '다', null, null, null, null])
  })
  it('같은 딱지를 고르면 나눠 갖고, 혼자 고르면 두 배다', () => {
    const r = small()
    expect(play(r, at(r, '가')).turns[0]).toMatchObject({ gain: 1, aiGains: [1, 1, 1, 1, 1, 0] }) // 별 4개를 넷이
    expect(play(r, at(r, '다')).turns[0].gain).toBe(4)
    expect([share(6, 1), share(6, 4), share(1, 3), share(0, 1)]).toEqual([12, 1, 1, 0])
  })
  it('꽝이면 내 점수만 사라지고 판이 끝난다', () => {
    const r = fresh()[0], one = play(r, aiPicks(r)[0]!)
    expect(points(one)).toBeGreaterThan(0)
    const end = play(one, r.question.cards.findIndex(isDud))
    expect([points(end), busted(end), end.over]).toEqual([0, true, true])
    expect(Math.max(...aiTotals([end]))).toBeGreaterThan(0)
    expect(play(end, 0)).toBe(end)
  })
  it('뜯은 딱지는 다시 못 고르고, 세 번이면 끝난다', () => {
    const r = small(), one = play(r, at(r, '다'))
    expect(play(one, at(r, '가'))).toBe(one)
    for (const q of fresh()) {
      let x = q
      while (!x.over) x = play(x, x.question.cards.findIndex((c, i) => !isDud(c) && !opened(x).has(i)))
      expect(x.turns.length).toBeLessThanOrEqual(TURNS)
      expect(busted(x)).toBe(false)
    }
  })
  it('색마다 딱지가 두 장이고, 단서는 AI가 실제로 노리는 딱지의 색이다', () => {
    const colors = Array.from({ length: 8 }, (_, i) => colorOf(i))
    for (const c of [0, 1, 2, 3]) expect(colors.filter(x => x === c)).toHaveLength(2)
    for (const r of fresh()) {
      const hint = aims(r), t = play(r, r.question.cards.findIndex(isDud)).turns[0]
      expect(hint).toEqual(t.ais.map(i => (i === null ? null : colorOf(i))))
    }
  })
  it('마지막 판만 점수가 두 배다', () => {
    expect(fresh().map(r => r.boost)).toEqual([1, 1, 1, 1, 2])
    const r = small(), i = at(r, '다')
    expect(play({ ...r, boost: 2 }, i).turns[0].gain).toBe(play(r, i).turns[0].gain * 2)
  })
  it('가장 자주 겹친 AI를 찾는다', () => {
    const r = small()
    expect(twin([play(r, at(r, '가'))])).toEqual({ k: 0, times: 1 })
    expect(twin([play(r, at(r, '다'))])).toBeNull()
  })
  it('등수와 별명은 결과를 따른다', () => {
    const allBust = fresh().map(r => play(r, r.question.cards.findIndex(isDud)))
    expect([total(allBust), rank(allBust), nickname(allBust)]).toEqual([0, AIS + 1, '꽝 수집가'])
  })
})

/** 고르는 방식별로 여러 날을 돌려 난이도를 잰다. */
function simulate(pick: (r: Round, random: () => number) => number | null, days = 400) {
  const places = Array.from({ length: days }, (_, d) => {
    const random = seeded(`sim${d}`)
    return rank(practiceRounds(QUESTIONS, `day${d}`, []).map(r => {
      while (!r.over) { const i = pick(r, random); if (i === null) break; r = play(r, i) }
      return r
    }))
  })
  return { win: places.filter(p => p === 1).length / days, mean: places.reduce((a, b) => a + b) / days }
}
const closed = (r: Round) => r.question.cards.map((_, i) => i).filter(i => !opened(r).has(i))
const any = (r: Round, random: () => number) => { const c = closed(r); return c[Math.floor(random() * c.length)] }

it('세 판짜리 테마 게임은 꽝을 상식으로 알아보는 사람이 막 고르는 사람보다 두 배 넘게 자주 1등을 한다', () => {
  const win = (knows: number) => {
    const places = Object.keys(THEMES).flatMap(t => Array.from({ length: 150 }, (_, d) => {
      const random = seeded(`${t}${d}`)
      return rank(practiceRounds(QUESTIONS.filter(q => q.theme === t), `d${d}`, [], undefined, THEME_ROUNDS).map(r => {
        while (!r.over && r.turns.length < 2) {
          const c = closed(r), safe = c.filter(i => !isDud(r.question.cards[i]) || random() > knows), list = safe.length ? safe : c
          r = play(r, list[Math.floor(random() * list.length)])
        }
        return stop(r)
      }))
    }))
    return places.filter(p => p === 1).length / places.length
  }
  expect(win(0.7)).toBeGreaterThan(win(0) * 2)
  expect(win(0.7)).toBeLessThan(0.5)
})
describe('난이도', () => {
  const blind = simulate(any)
  const careful = simulate((r, random) => (r.turns.length === 2 ? null : any(r, random)))
  // 브랜드를 아는 사람: 꽝을 대체로 피하고 덜 붐빌 만한 것을 고른다.
  const savvy = simulate((r, random) => {
    if (random() < 0.12) return any(r, random)
    const crowd = aiPicks(r), good = closed(r).filter(i => !isDud(r.question.cards[i]))
    return good.sort((a, b) => crowd.filter(x => x === a).length - crowd.filter(x => x === b).length || r.question.cards[b].ais.length - r.question.cards[a].ais.length)[Math.floor(random() * Math.min(3, good.length))]
  })
  // 처음 온 사람: 반은 아는 대로, 반은 감으로 고른다.
  const casual = simulate((r, random) => {
    if (r.turns.length === 2 && random() < 0.5) return null
    if (random() < 0.5) return any(r, random)
    const good = closed(r).filter(i => !isDud(r.question.cards[i])).sort((a, b) => r.question.cards[b].ais.length - r.question.cards[a].ais.length)
    return good[Math.floor(random() * Math.min(3, good.length))]
  })
  // 브랜드는 몰라도 머리 위 단서를 읽는 사람: 덜 붐비되 누군가는 노리는 색을 고른다.
  const reader = simulate((r, random) => {
    if (r.turns.length === 2 && random() < 0.5) return null
    const hint = aims(r), c = closed(r)
    const near = (i: number) => hint.filter(x => x === colorOf(i)).length
    const good = c.filter(i => near(i) > 0).sort((a, b) => near(a) - near(b))
    return (good.length ? good : c)[Math.floor(random() * Math.min(2, good.length || c.length))]
  })
  // 브랜드도 어느 정도 알고 단서도 읽는 사람
  const sharp = simulate((r, random) => {
    if (r.turns.length === 2 && random() < 0.4) return null
    const hint = aims(r), c = closed(r), cards = r.question.cards
    const guess = (i: number) => (random() < 0.6 ? cards[i].ais.length : random() * 6) - hint.filter(x => x === colorOf(i)).length * 0.9
    return [...c].sort((a, b) => guess(b) - guess(a))[0]
  })
  it('찍으면 이기기 어렵고, 눈치가 있으면 이길 만하다', () => {
    console.info({ blind, careful, reader, casual, sharp, savvy })
    expect(reader.mean).toBeLessThan(blind.mean)
    expect(sharp.win).toBeGreaterThan(casual.win)
    expect(casual.mean).toBeLessThan(4.6)
    expect(casual.win).toBeGreaterThan(0.12)
    expect(blind.win).toBeLessThan(0.3)
    expect(savvy.win).toBeGreaterThan(0.45)
    expect(savvy.win).toBeLessThan(0.97)
  })
})

const add = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)
describe('날짜와 측정 주', () => {
  const weeks = ['2026-12-13', '2026-12-20', '2026-12-27']
  it('새 주는 화요일부터 쓰고, 데이터가 들어온 월요일에는 바뀌지 않는다', () => {
    expect(weekFor('2026-12-27', weeks)).toBe('2026-12-20')
    expect(weekFor('2026-12-28', weeks)).toBe('2026-12-20')
    expect(weekFor('2026-12-28', weeks.slice(0, 2))).toBe('2026-12-20')
    expect(weekFor('2026-12-29', weeks)).toBe('2026-12-27')
  })
  it('새 주가 늦으면 가진 주를 이어 쓰고 늦었다고 알린다', () => {
    expect(weekFor('2026-12-30', weeks.slice(0, 2))).toBe('2026-12-20')
    expect([isLate('2026-12-28', '2026-12-20'), isLate('2026-12-29', '2026-12-20')]).toEqual([false, true])
    expect(weekFor('2026-01-01', weeks)).toBe('2026-12-13')
  })
  it('한 주의 7일은 35문제가 모두 다르고, 넘으면 다시 섞는다', () => {
    const days = Array.from({ length: 7 }, (_, i) => dailyRounds(QUESTIONS, add(WEEK, 2 + i), WEEK).map(r => r.question.url))
    expect(new Set(days.flat()).size).toBe(35)
    expect(dailyRounds(QUESTIONS, add(WEEK, 9), WEEK).map(r => r.question.url)).not.toEqual(days[0])
    expect(dailyRounds(QUESTIONS, '2020-01-01', WEEK)).toHaveLength(ROUNDS)
  })
  it('테마마다 문제가 12개 이상이고, 같은 테마는 나흘 동안 겹치지 않는다', () => {
    for (const t of Object.keys(THEMES)) {
      const pool = QUESTIONS.filter(q => q.theme === t), days = Array.from({ length: 4 }, (_, i) => dailyRounds(pool, add(WEEK, 2 + i), WEEK, THEME_ROUNDS))
      expect(pool.length, t).toBeGreaterThanOrEqual(12)
      expect(days.every(d => d.length === THEME_ROUNDS && d.at(-1)!.boost === 2)).toBe(true)
      expect(new Set(days.flat().map(r => r.question.url)).size, t).toBe(12)
    }
  })
  it('보관한 주의 문제는 언제 만들어도 그대로다', () => {
    const pool = old.questions.map(q => question(q.text, q.answers, q.duds, q.slug)), got = dailyRounds(pool, '2026-12-24', '2026-12-20').map(r => [r.question.url, r.question.cards.map(c => c.name).join('/')])
    expect(got).toMatchSnapshot()
  })
  it('연습은 오늘 문제를 빼고, 고른 질문이 있으면 그것부터 한다', () => {
    const today = fresh(), slugs = today.map(r => r.question.url)
    expect(practiceRounds(QUESTIONS, 'a', today).some(r => slugs.includes(r.question.url))).toBe(false)
    const p = practiceRounds(QUESTIONS, 'a', today, QUESTIONS[7].url)
    expect([p.length, p[0].question.url]).toEqual([ROUNDS, QUESTIONS[7].url])
  })
})

it('도전장 주소의 이상한 값은 견주지 않고 오늘 문제로 연다', () => {
  const weeks = ['2026-12-13', '2026-12-20'], read = (s: string) => readChallenge(s, '2026-12-24', weeks, { weeks: ['2026-12-20'], ids: ['food'] })
  const today = { day: '2026-12-24', week: '2026-12-20', theme: null, rival: null, picks: null }
  expect(read('?d=2026-12-23&s=31&w=2026-12-20')).toEqual({ day: '2026-12-23', week: '2026-12-20', theme: null, rival: 31, picks: null, broken: false })
  expect(read('?d=2026-12-23&s=31&w=2026-12-20&t=food')).toEqual({ day: '2026-12-23', week: '2026-12-20', theme: 'food', rival: 31, picks: null, broken: false })
  expect(read('?d=2026-12-17&s=0&w=2026-12-13')).toEqual({ day: '2026-12-17', week: '2026-12-13', theme: null, rival: 0, picks: null, broken: false })
  expect(read('')).toEqual({ ...today, broken: false })
  expect(read('?d=2026-12-23&s=31&w=2026-12-20&t=food&p=32-1-604').picks).toEqual([[3, 2], [1], [6, 0, 4]])
  for (const bad of ['?d=2026-12-23&s=31&w=2026-12-20&t=food&p=32-1', '?d=2026-12-23&s=31&w=2026-12-20&t=food&p=39-1-2', '?d=2026-12-23&s=31&w=2026-12-20&p=3-1-2', '?d=2026-12-23&s=31&w=2026-12-20&t=x', '?d=2026-12-17&s=0&w=2026-12-13&t=food', '?d=2026-12-23&s=31', '?d=2026-12-23&s=31&w=../x', '?d=2026-12-20&s=31&w=2026-12-20', '?d=2027-01-01&s=31&w=2026-12-20', '?d=2026-13-99&s=1&w=2026-12-20', '?d=2026-12-23&s=9999&w=2026-12-20', '?d=2026-12-23&s=<b>&w=2026-12-20', '?d=2026-12-23&w=2026-12-20'])
    expect(read(bad), bad).toEqual({ ...today, broken: true })
})

describe('내가 멈춘 뒤의 로봇', () => {
  const pool = LATEST.questions, days = Array.from({ length: 7 }, (_, i) => shift(LATEST.week, 2 + i))
  it('세 번째 차례까지 마저 고르고, 내 점수는 그대로다', () => {
    for (const day of days) for (const r of dailyRounds(pool, day, LATEST.week)) {
      const once = play(r, r.question.cards.findIndex(c => c.ais.length)), done = stop(once)
      expect(points(done)).toBe(points(once))
      expect(done.over).toBe(true)
      expect(done.turns.length + (done.rest?.length ?? 0)).toBeLessThanOrEqual(TURNS)
      expect(aiTotals([done]).every((s, k) => s >= aiTotals([once])[k])).toBe(true)
      const picked = (done.rest ?? []).flatMap(t => [...new Set(t.ais.filter(i => i !== null))])
      expect(new Set(picked).size).toBe(picked.length)
      expect(picked.some(i => isDud(r.question.cards[i]) || opened(once).has(i))).toBe(false)
    }
  })
  it('하나도 고르지 않았거나 끝난 판은 멈출 수 없다', () => {
    const r = dailyRounds(pool, days[0], LATEST.week)[0]
    expect(stop(r)).toBe(r)
    const done = stop(play(r, 0))
    expect(stop(done)).toBe(done)
  })
  it('단서를 읽는 쪽이 한 장만 고르고 멈추는 쪽보다 자주 1등을 한다', () => {
    const random = seeded('balance'), any = (l: number[]) => l[Math.floor(random() * l.length)]
    const pick = (r: Round, aimed: boolean) => {
      const seen = opened(r), hint = aims(r), left = r.question.cards.map((_, i) => i).filter(i => !seen.has(i)), n = (i: number) => hint.filter(c => c === colorOf(i)).length
      const near = left.filter(n), least = Math.min(...near.map(n)), list = aimed ? near.filter(i => n(i) === least) : left.filter(i => !n(i))
      return any(list.length ? list : left)
    }
    const wins = (turns: number) => days.flatMap(day => Array.from({ length: 200 }, () => rank(dailyRounds(pool, day, LATEST.week).map(r => {
      while (!r.over && r.turns.length < turns) r = play(r, pick(r, r.turns.length > 0))
      return stop(r)
    })))).filter(p => p === 1).length
    expect(wins(3)).toBeGreaterThan(wins(1))
  })
})

describe('끝까지 보너스와 친구의 선택', () => {
  const list = dailyRounds(QUESTIONS.filter(q => q.theme === 'food'), '2026-12-24', WEEK, THEME_ROUNDS), old = dailyRounds(QUESTIONS, '2026-12-24', WEEK)
  const safe = (r: Round) => r.question.cards.findIndex((c, i) => !isDud(c) && !opened(r).has(i))
  const all = (r: Round) => { while (!r.over) r = play(r, safe(r)); return r }
  it('꽝 없이 끝까지 가면 3점, 마지막 판은 6점이고 로봇 점수는 그대로다', () => {
    const done = list.map(all)
    expect(done.map(reward)).toEqual([3, 3, 6])
    for (const r of done) expect(points(r)).toBe(r.turns.reduce((s, t) => s + t.gain, 0) + reward(r))
    expect(aiTotals(done)).toEqual(aiTotals(done.map(r => ({ ...r, bonus: 0 }))))
  })
  it('일찍 멈추거나 꽝이거나 예전 다섯 판이면 받지 않는다', () => {
    expect(reward(stop(play(list[0], safe(list[0]))))).toBe(0)
    expect(reward(play(list[0], list[0].question.cards.findIndex(isDud)))).toBe(0)
    expect(old.map(all).map(reward)).toEqual([0, 0, 0, 0, 0])
  })
  it('고른 딱지를 주소에 담았다가 되살리면 점수까지 같다', () => {
    const mine = [all(list[0]), stop(play(list[1], safe(list[1]))), play(list[2], list[2].question.cards.findIndex(isDud))]
    const picks = packPicks(mine).split('-').map(s => [...s].map(Number))
    expect(ghost(list, picks)).toEqual(mine)
  })
  it('둘 수 없는 순서는 받지 않는다', () => {
    const dud = list[0].question.cards.findIndex(isDud), one = safe(list[0])
    expect(ghost(list, [[dud, one], [0], [0]])).toBeNull()
    expect(ghost(list, [[one, one], [0], [0]])).toBeNull()
    expect(ghost(list, [[one], [0]])).toBeNull()
  })
})
