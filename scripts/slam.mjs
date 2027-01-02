// 로봇 여섯 잡기가 쓸 영화를 모은다. pnpm data가 data/slam.json으로 저장한다. API를 부르지 않는다.
import { readFileSync } from 'node:fs'
import { changed } from './facts.mjs'
import { firstsNow } from './firsts.mjs'
import { mapNow } from './map.mjs'

export function slamNow() {
  const map = mapNow(), { missing: none, of, films } = firstsNow(), week = JSON.parse(readFileSync(`data/weeks/${map.week}.json`, 'utf8'))
  // 말하지 않은 영화를 셀 때 쓴 질문과 같은 질문만 본다.
  const slugs = [...new Set([...map.asked.map(q => q.slug), 'film-korean-best-general'])]
  if (slugs.length !== none.questions) throw new Error(`질문 수가 다릅니다: ${slugs.length} / ${none.questions}`)
  const by = new Map()
  slugs.forEach((slug, q) => Object.values(week.questions[slug].answers).forEach((list, k) => list?.forEach(({ n }) => { const x = by.get(n) ?? { ais: new Set(), asked: new Set() }; x.ais.add(k); x.asked.add(q); by.set(n, x) })))
  const said = [...by].filter(([n]) => !/시리즈/.test(n)).map(([name, x]) => ({ name, ais: [...x.ais].sort(), value: 0, asked: [...x.asked].sort() })).sort((a, b) => b.ais.length - a.ais.length)
  const missing = none.films.map(f => ({ name: f.name, ais: [], value: f.value }))
  const both = missing.filter(m => by.has(m.name)); if (both.length) throw new Error(`말한 영화가 섞였습니다: ${both.map(f => f.name)}`)
  // 지난주와 달라진 답은 원문과 대조한 기록만 쓴다. 견줄 수 없던 주에는 비어 있다.
  const moves = (changed(map.week).moves ?? []).filter(m => slugs.includes(m.slug)).map(m => ({ name: m.name, from: m.from, to: m.to, asked: slugs.indexOf(m.slug) }))
  // 첫 추천이 가장 많이 몰린 세 편과, 그 답이 나온 질문
  const firsts = { of, asked: of / map.models.length, films: films.slice(0, 3).map(f => ({ name: f.name, n: f.n, asked: slugs.indexOf(f.asked[0]) })) }
  if (!Number.isInteger(firsts.asked) || firsts.films.some(f => f.asked < 0)) throw new Error('첫 추천의 질문이 맞지 않습니다.')
  return { week: map.week, models: map.models, asOf: none.asOf, source: none.source, asked: slugs.map(s => ({ slug: s, text: week.questions[s].text })), moves, firsts, said, missing }
}
