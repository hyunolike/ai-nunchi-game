// 「안 본 영화 지도」의 재료. AI 6곳이 말한 한국 영화를 순서대로 놓고, 관객이 많은데 AI가 말하지 않은 영화를 찾는다. pnpm data가 data/map.json으로 저장한다. API를 부르지 않는다.
import { readFileSync } from 'node:fs'
import { SLUGS } from './crowd.mjs'
import { rowsOf, weekly, weeks } from './facts.mjs'
import { flat, spellings } from './names.mjs'
import { titlesOf } from './titles.mjs'

const key = name => flat(name).replace(/[^\p{L}\p{N}]/gu, '')
/** 한쪽이 다른 쪽을 품으면 말한 것으로 친다. 「범죄도시 시리즈」는 「범죄도시」를 말한 것이다. 한 글자 이름 「시」는 「엑시트」에도 들어 있으므로 똑같을 때만 친다. */
export const told = (film, said) => said.some(n => spellings(n).some(s => { const a = key(film), b = key(s); return a === b || (Math.min(a.length, b.length) > 1 && (a.includes(b) || b.includes(a))) }))
/** 이름을 least개 이상 말한 답만 놓고, 자리마다 다른 AI도 같은 질문에서 그 이름을 말한 비율. 답의 길이가 달라 생기는 차이를 없앤다. */
export function sharedBy(rows, least = 8) {
  const long = rows.flatMap(r => r.said.map((l, k) => ({ l, rest: r.said.filter((_, i) => i !== k) })).filter(x => x.l?.length >= least))
  return { answers: long.length, share: Array.from({ length: least }, (_, i) => Math.round(long.filter(x => x.rest.some(l => l?.includes(x.l[i]))).length / long.length * 100)) }
}
const films = w => rowsOf(w).filter(r => r.category === 'content-film-korean'), namesOf = rows => [...new Set(rows.flatMap(r => r.said.flatMap(l => l ?? [])))]
export function mapNow() {
  const [prev, week] = weeks.slice(-2), rows = rowsOf(week).filter(r => SLUGS.includes(r.slug)), all = films(week), top = JSON.parse(readFileSync('data/records/top.json', 'utf8'))
  const now = namesOf(all), before = namesOf(films(prev)), pages = new Map(titlesOf(week).map(t => [t.name, t.s])), missing = top.values.filter(f => !told(f.name, now))
  return {
    week, prev, models: weekly(week).models.map(m => m.name), asked: rows.map(r => ({ slug: r.slug, text: r.text, said: r.said.map(l => l && [...new Set(l)]) })),
    pages: Object.fromEntries(namesOf(rows).filter(n => pages.has(n)).map(n => [n, pages.get(n)])),
    outside: { of: top.values.length, questions: all.length, asOf: top.asOf, source: top.source, films: missing.map(f => ({ ...f, twice: !told(f.name, before) })) },
    shared: sharedBy(rowsOf(week)), total: rowsOf(week).length,
  }
}
