// 「역대 최고의 한국 영화는?」의 답에서 비어 있는 시절을 센다. data/films.json을 만든다.
// node scripts/films.mjs 로 한국영상자료원 100선을 다시 받아 센다. GenRank 답은 저장소의 주별 데이터를 쓴다.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** AFTER는 같은 질문을 다시 물은 다음 주. 빈칸이 그대로인지 확인한다. */
export const WEEK = '2026-12-20', AFTER = '2026-12-27', SLUG = 'korean-films-all-time-ko'
export const CANON = 'https://www.kmdb.or.kr/eng/list/detail/242/0003'
/** AI가 말한 작품의 개봉 연도. 「하녀」는 말한 다섯 곳 모두 답변에서 1960년작이라고 적었다. */
export const YEARS = { '하녀': 1960, '오발탄': 1961, '살인의 추억': 2003, '올드보이': 2003, '타짜': 2006, '시': 2010, '신세계': 2013, '명량': 2014, '아가씨': 2016, '버닝': 2018, '기생충': 2019, '극한직업': 2019, '헤어질 결심': 2022, '왕과 사는 남자': 2026, '가능한 사랑': 2026, '바보들의 행진': 1975, '8월의 크리스마스': 1998, '공동경비구역 JSA': 2000, '괴물': 2006 }

/** AI 여러 곳이 말한 작품을 한 번씩만 모아 [제목, 연도, 말한 AI 수]로 연도순 정렬한다. */
export function filmsOf(answers) {
  const seen = new Map()
  for (const list of answers) for (const name of new Set(list ?? [])) seen.set(name, (seen.get(name) ?? 0) + 1)
  return [...seen].map(([name, n]) => {
    if (!YEARS[name]) throw new Error(`개봉 연도를 모르는 작품: ${name}`)
    return [name, YEARS[name], n]
  }).sort((a, b) => a[1] - b[1] || b[2] - a[2])
}
/** 이웃한 두 작품 사이에서 가장 오래 비어 있는 기간. 양 끝 작품이 나온 해는 빼고 센다. */
export function gapOf(years) {
  const sorted = [...new Set(years)].sort((a, b) => a - b)
  let best = { from: 0, to: -1, years: 0 }
  sorted.slice(1).forEach((y, i) => { const n = y - sorted[i] - 1; if (n > best.years) best = { from: sorted[i] + 1, to: y - 1, years: n } })
  return best
}
/** 빈칸의 바로 앞뒤 작품과 GenRank.com의 작품 주소 이름 */
export function edgeOf(films, gap) {
  const all = Object.values(JSON.parse(readFileSync(`data/weeks/${WEEK}.json`, 'utf8')).questions[SLUG].answers).flatMap(l => l ?? [])
  return [gap.from - 1, gap.to + 1].map(year => { const name = films.find(f => f[1] === year)[0]; return { name, year, slug: all.find(x => x.n === name).s } })
}
export const within = (canon, { from, to }) => Object.entries(canon).reduce((n, [y, k]) => n + (y >= from && y <= to ? k : 0), 0)
export const answersOf = (week = WEEK) => Object.values(JSON.parse(readFileSync(`data/weeks/${week}.json`, 'utf8')).questions[SLUG].answers).map(l => l?.map(x => x.n))
/** 다음 주 답에서 그 빈칸에 들어가는 작품. 한 주의 답만 보고 단정하지 않으려고 함께 보인다. */
export function laterOf(week, gap) {
  const answers = answersOf(week), films = filmsOf(answers), inside = ([, y]) => y >= gap.from && y <= gap.to
  return { week, of: films.length, said: answers.filter(l => l?.some(n => inside([n, YEARS[n]]))).length, films: films.filter(inside) }
}

async function canonNow() {
  const res = await fetch(CANON, { headers: { 'user-agent': 'Mozilla/5.0' } })
  if (!res.ok) throw new Error(`100선 응답 ${res.status}`)
  const text = (await res.text()).replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
  const table = text.slice(text.indexOf('Library Materials'), text.indexOf('개인정보처리방침'))
  const years = [...table.matchAll(/\d{1,3} --(?:>|&gt;) .*? (\d{4})(?= \d{1,3} --(?:>|&gt;)| ?$)/g)].map(m => m[1])
  if (years.length !== 100) throw new Error(`100편이 아니라 ${years.length}편을 읽었습니다.`)
  return years.reduce((all, y) => ({ ...all, [y]: (all[y] ?? 0) + 1 }), {})
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const canon = await canonNow(), answers = answersOf(), films = filmsOf(answers), gap = gapOf(films.map(f => f[1]))
  const data = { week: WEEK, slug: SLUG, models: answers.length, gap, edge: edgeOf(films, gap), inCanon: within(canon, gap), films, later: laterOf(AFTER, gap), canon }
  writeFileSync('data/films.json', JSON.stringify(data) + '\n')
  console.log(`${gap.from}~${gap.to}년 ${gap.years}년 동안 AI 0편, 100선 ${data.inCanon}편`)
}
