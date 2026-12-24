// cache/에 받아 둔 GenRank.com 답변으로 게임 문제(src/data.json)를 만든다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { CATEGORIES } from './genrank.mjs'

const read = name => JSON.parse(readFileSync(`cache/${name}.json`, 'utf8'))
export const MODELS = ['anthropic/claude-haiku-5.5', 'google/gemini-3.5-flash-lite', 'openai/gpt-6-luna', 'serpapi/google-ai-overview', 'serpapi/naver-ai-mode', 'serpapi/naver-ai-overview']
// 이름을 아는 사람이 적은 분야라 게임으로 맞히기 어려운 질문
const HARD = /착즙|미생물|구강세정기|수제 초콜릿|2만원 이하|온수매트|드립백/
const HITS = 6, DUDS = 2, MAX_NAME = 11

const clean = name => name.replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+/g, ' ').trim()
const flat = text => text.toLowerCase().replace(/\s/g, '')
const results = new Map()
for (let i = 0; existsSync(`cache/res-${i}.json`); i++) for (const r of read(`res-${i}`).results) results.set(r.question.slug, r)

/** AI마다 말한 이름을 말한 순서대로 뽑는다. */
const spoken = r => MODELS.map(id => {
  const answer = r.responses.find(a => a.model_id === id && a.status === 'ok')
  const names = (answer?.entities ?? []).filter(e => e.role === 'answer').sort((a, b) => a.rank - b.rank).map(e => clean(e.name))
  return [...new Set(names)]
})

const out = [], dropped = {}
const drop = why => { dropped[why] = (dropped[why] ?? 0) + 1 }
for (const category of CATEGORIES) {
  const rows = read(`q-${category}`).questions.filter(q => results.has(q.slug)).map(q => ({ q, r: results.get(q.slug), lists: spoken(results.get(q.slug)) }))
  for (const { q, r, lists } of rows) {
    if (HARD.test(q.text)) { drop('어려운 분야'); continue }
    const count = new Map()
    for (const n of lists.flat()) count.set(n, (count.get(n) ?? 0) + 1)
    const fits = n => n.length >= 2 && n.length <= MAX_NAME
    const sorted = [...count].filter(([n]) => fits(n)).sort((a, b) => b[1] - a[1] || Math.min(...lists.map(l => l.indexOf(a[0])).filter(i => i >= 0)) - Math.min(...lists.map(l => l.indexOf(b[0])).filter(i => i >= 0)))
    // 「꼬꼬맘」과 「꼬꼬맘 미니」처럼 서로 품는 이름은 많이 나온 쪽만 남긴다.
    const top = sorted.filter(([n], i) => !sorted.slice(0, i).some(([m]) => flat(m).includes(flat(n)) || flat(n).includes(flat(m))))
    // 별이 많은 것 셋, 적당한 것 둘, 한 곳만 말한 것 하나를 섞어 고를 거리를 만든다.
    const many = top.slice(0, 3), rest = top.slice(3)
    const mid = rest.filter(([, n]) => n >= 2).slice(0, 2), low = rest.filter(x => !mid.includes(x))
    const picked = [...many, ...mid, ...low].slice(0, HITS).map(([n]) => n)
    if (picked.length < HITS) { drop('브랜드 부족'); continue }
    if (top[0][1] < 4 || picked.reduce((s, n) => s + count.get(n), 0) < 12) { drop('AI끼리 겹치지 않음'); continue }
    const answers = lists.map(l => l.filter(n => picked.includes(n)))
    if (answers.filter(a => a.length).length < 4) { drop('답한 AI 부족'); continue }
    // 꽝: 같은 분야의 다른 질문에서 자주 나왔지만 이 질문의 답변 원문에는 없는 이름.
    const text = flat(r.responses.map(a => a.response_text ?? '').join(' ') + [...count.keys()].join(' '))
    const other = new Map()
    for (const o of rows) if (o.q !== q) for (const n of new Set(o.lists.flat())) other.set(n, (other.get(n) ?? 0) + o.lists.filter(l => l.includes(n)).length)
    const duds = [...other].filter(([n]) => fits(n) && !text.includes(flat(n)) && !picked.some(p => flat(p).includes(flat(n)) || flat(n).includes(flat(p)))).sort((a, b) => b[1] - a[1]).slice(0, DUDS).map(([n]) => n)
    if (duds.length < DUDS) { drop('꽝 부족'); continue }
    out.push({ slug: q.slug, text: q.text.trim(), answers, duds, week: r.week_start })
  }
}
const weeks = [...new Set(out.map(q => q.week))].sort()
const models = results.values().next().value.models
const names = MODELS.map(id => models.find(m => m.model_id === id)?.name)
writeFileSync('src/data.json', JSON.stringify({ week: weeks.at(-1), names, questions: out.map(({ week, ...q }) => q) }, null, 1) + '\n')
console.log('문제', out.length, '뺀 것', dropped, '측정 주', weeks, names)
