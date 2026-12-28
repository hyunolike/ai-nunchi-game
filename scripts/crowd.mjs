// AI가 맨 먼저 권한 한국 영화 가운데 관객이 많았던 작품을 센다. data/crowd.json을 만든다. API를 부르지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { rowsOf } from './facts.mjs'

/** 관객 수로 고른 답이 당연한 「천만 관객 넘은 한국 영화」는 뺀다. */
export const WEEK = '2026-12-27', SLUGS = ['korean-films-all-time-ko', 'korean-movies-internationally-acclaimed-ko', 'film-korean-best-general-2', 'film-korean-best-general-3', 'film-korean-best-general-4']

/** 기록에 없는 작품은 관객이 적었다고 치지 않고 모른다고 둔다. 그래서 화면에는 "적어도"라고 적는다. */
export function crowdOf(rows, records) {
  const by = new Map()
  for (const r of records) by.set(r.name, [...(by.get(r.name) ?? []), r])
  const firsts = rows.flatMap(r => r.said.flatMap(l => (l?.[0] ? [l[0]] : [])))
  // 이름이 같은 영화가 둘이면 어느 쪽인지 알 수 없으므로 세지 않는다.
  const known = firsts.flatMap(n => (by.get(n)?.length === 1 ? [by.get(n)[0]] : [])), low = known.reduce((a, b) => (b.value < a.value ? b : a))
  return { of: firsts.length, known: known.length, low: { name: low.name, year: low.year, value: low.value }, unknown: [...new Set(firsts.filter(n => by.get(n)?.length !== 1))] }
}
export const crowdNow = () => {
  const rows = SLUGS.map(slug => rowsOf(WEEK).find(r => r.slug === slug)), { source, values } = JSON.parse(readFileSync('data/records/kobis.json', 'utf8'))
  const c = crowdOf(rows, Object.values(values)), used = Object.values(values).filter(v => rows.some(r => r.said.some(l => l?.[0] === v.name)))
  return { week: WEEK, models: rows[0].said.length, ...c, asOf: used.map(v => v.asOf).sort().at(-1), source: { provider: source.provider, url: source.url }, asked: rows.map(r => ({ slug: r.slug, text: r.text })) }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const data = crowdNow()
  writeFileSync('data/crowd.json', JSON.stringify(data) + '\n')
  console.log(JSON.stringify(data, null, 1))
}
