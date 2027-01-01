// 로봇 여섯 잡기가 쓸 영화를 모은다. pnpm data가 data/slam.json으로 저장한다. API를 부르지 않는다.
import { readFileSync } from 'node:fs'
import { firstsNow } from './firsts.mjs'
import { mapNow } from './map.mjs'

export function slamNow() {
  const map = mapNow(), { missing: none } = firstsNow(), week = JSON.parse(readFileSync(`data/weeks/${map.week}.json`, 'utf8'))
  // 말하지 않은 영화를 셀 때 쓴 질문과 같은 질문만 본다.
  const slugs = [...new Set([...map.asked.map(q => q.slug), 'film-korean-best-general'])]
  if (slugs.length !== none.questions) throw new Error(`질문 수가 다릅니다: ${slugs.length} / ${none.questions}`)
  const by = new Map()
  for (const slug of slugs) Object.values(week.questions[slug].answers).forEach((list, k) => list?.forEach(({ n }) => by.set(n, (by.get(n) ?? new Set()).add(k))))
  const said = [...by].filter(([n]) => !/시리즈/.test(n)).map(([name, ais]) => ({ name, ais: [...ais].sort(), value: 0 })).sort((a, b) => b.ais.length - a.ais.length)
  const missing = none.films.map(f => ({ name: f.name, ais: [], value: f.value }))
  const both = missing.filter(m => by.has(m.name)); if (both.length) throw new Error(`말한 영화가 섞였습니다: ${both.map(f => f.name)}`)
  return { week: map.week, models: map.models, asOf: none.asOf, source: none.source, asked: slugs.map(s => ({ slug: s, text: week.questions[s].text })), said, missing }
}
