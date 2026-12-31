// AI가 맨 먼저 권한 한국 영화와 지난주 답에 없던 영화를 센다. pnpm data가 data/firsts.json으로 저장한다. API를 부르지 않는다.
import { SLUGS } from './crowd.mjs'
import { mapNow } from './map.mjs'
import { changed, rowsOf, weekly, weeks } from './facts.mjs'
import { flat, overlaps, spellings } from './names.mjs'
import { titlesOf } from './titles.mjs'

const same = (a, b) => overlaps(a, b) || spellings(a).some(x => spellings(b).some(y => flat(x) === flat(y)))
/** rows는 이번 주 질문, before는 견줄 지난주 질문이다. 한쪽이 다른 쪽을 품는 이름은 표기 차이로 보고 새것으로 치지 않는다. */
export function firstsOf(rows, before) {
  const n = new Map(), by = new Map(), names = list => [...new Set(list.flatMap(r => r.said.flatMap(l => l ?? [])))], old = names(before)
  // by는 그 영화를 맨 먼저 말한 AI의 자리와 질문이다. 게임에서 그 로봇만 손을 들고, 원문을 잇는다.
  for (const r of rows) r.said.forEach((l, k) => {
    if (!l?.[0]) return
    n.set(l[0], (n.get(l[0]) ?? 0) + 1)
    const x = by.get(l[0]) ?? { ais: new Set(), asked: new Set() }
    x.ais.add(k); x.asked.add(r.slug); by.set(l[0], x)
  })
  return { of: [...n.values()].reduce((a, b) => a + b, 0), films: [...n].map(([name, n]) => ({ name, n, ais: [...by.get(name).ais].sort(), asked: [...by.get(name).asked] })).sort((a, b) => b.n - a.n), fresh: before.length ? names(rows).filter(x => !old.some(y => same(x, y))) : [] }
}
export const firstsNow = () => {
  // 관객이 많은데 AI가 말하지 않은 영화는 「안 본 영화 지도」와 같은 값을 쓴다.
  const { outside } = mapNow()
  const [prev, week] = weeks.slice(-2), at = w => rowsOf(w).filter(r => SLUGS.includes(r.slug)), rows = at(week), pages = new Set(titlesOf(week).map(t => t.name))
  const slugs = new Map(rows.flatMap(r => Object.values(weekly(week).questions[r.slug].answers).flatMap(a => a ?? []).filter(e => e.s).map(e => [e.n, e.s])))
  // 지난주 원문이 없어 견줄 수 없던 주에는 새로 나온 영화를 말하지 않는다.
  const f = firstsOf(rows, changed(week).firsts ? rowsOf(prev).filter(r => r.category === 'content-film-korean') : []), named = name => ({ name, s: slugs.get(name) ?? null, page: pages.has(name) })
  return { week, models: rows[0].said.length, of: f.of, films: f.films.map(x => ({ ...named(x.name), n: x.n, ais: x.ais, asked: x.asked })), fresh: f.fresh.map(named), asked: rows.map(r => ({ slug: r.slug, text: r.text })), missing: { of: outside.of, questions: outside.questions, asOf: outside.asOf, source: outside.source, films: outside.films.map(({ name, value }) => ({ name, value })) } }
}
