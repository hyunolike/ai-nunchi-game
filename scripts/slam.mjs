// 식탁 치기 보스전 시험판이 쓸 영화를 모은다. node scripts/slam.mjs가 lab/slam.json으로 저장한다. API를 부르지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
const read = p => JSON.parse(readFileSync(p, 'utf8'))
const map = read('data/map.json'), firsts = read('data/firsts.json'), week = read(`data/weeks/${map.week}.json`)
// 말하지 않은 61편을 셀 때 쓴 질문 여섯 개와 같은 질문만 본다.
const slugs = [...new Set([...map.asked.map(q => q.slug), 'film-korean-best-general'])]
if (slugs.length !== firsts.missing.questions) throw new Error(`질문 수가 다릅니다: ${slugs.length} / ${firsts.missing.questions}`)
const by = new Map()
for (const slug of slugs) Object.values(week.questions[slug].answers).forEach((list, k) => list?.forEach(({ n }) => by.set(n, (by.get(n) ?? new Set()).add(k))))
const said = [...by].filter(([n]) => !/시리즈/.test(n)).map(([name, ais]) => ({ name, ais: [...ais].sort(), value: 0 })).sort((a, b) => b.ais.length - a.ais.length)
const missing = firsts.missing.films.map(f => ({ name: f.name, ais: [], value: f.value }))
const both = missing.filter(m => by.has(m.name)); if (both.length) throw new Error(`말한 영화가 섞였습니다: ${both.map(f => f.name)}`)
writeFileSync('lab/slam.json', JSON.stringify({ week: map.week, models: map.models, asOf: firsts.missing.asOf, source: firsts.missing.source, asked: slugs.map(s => ({ slug: s, text: week.questions[s].text })), said, missing }))
console.log(`말한 영화 ${said.length}편, 말하지 않은 영화 ${missing.length}편`, said.slice(0, 12).map(f => `${f.name} ${f.ais.length}`).join(', '))
