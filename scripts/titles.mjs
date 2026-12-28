// 볼 것을 묻는 질문의 답에서 작품마다 나온 횟수와 자리를 센다. 작품별 페이지(/t/)와 첫 화면이 함께 쓴다. API를 부르지 않는다.
import { rowsOf, weekly, weeks } from './facts.mjs'

export const LEAST = 2
/** 작품 이름으로 뽑혔지만 방송사, 회사나 보는 곳인 이름 */
const NOT_TITLES = new Set(['ENA', 'SBS Plus', 'Pixar', '디즈니', '유튜브'])
const isWatch = r => /^content-(tv|film)-/.test(r.category)

/** 답 두 개 이상에 나온 작품. at은 [AI, 말한 순서]이고, near는 같은 답에 함께 나온 작품이다. */
export function titlesOf(week = weeks.at(-1)) {
  const all = new Map(), rows = rowsOf(week).filter(isWatch)
  for (const r of rows) {
    const slugs = new Map(Object.values(weekly(week).questions[r.slug].answers).flatMap(a => a ?? []).filter(e => e.s).map(e => [e.n, e.s]))
    r.said.forEach((l, k) => [...new Set(l ?? [])].forEach((name, i, list) => {
      if (NOT_TITLES.has(name)) return
      const t = all.get(name) ?? all.set(name, { name, s: null, answers: 0, first: 0, where: [], near: new Map() }).get(name)
      t.s ??= slugs.get(name) ?? null
      t.answers++
      if (!i) t.first++
      const here = t.where.find(w => w.slug === r.slug) ?? (t.where.push({ slug: r.slug, text: r.text, category: r.category, at: [] }), t.where.at(-1))
      here.at.push([k, i + 1])
      for (const n of list) if (n !== name && !NOT_TITLES.has(n)) t.near.set(n, (t.near.get(n) ?? 0) + 1)
    }))
  }
  return [...all.values()].filter(t => t.answers >= LEAST && t.s).map(t => ({ ...t, near: [...t.near].sort((a, b) => b[1] - a[1]).map(([n]) => n) })).sort((a, b) => b.answers - a.answers || b.first - a.first || a.name.localeCompare(b.name, 'ko'))
}
export const titlePath = s => `/t/${encodeURIComponent(s)}/`
