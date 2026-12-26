// 같은 뜻의 질문을 세 언어로 물었을 때 어떤 작품을 말했는지 답변 원문에서 센다. 결과는 data/tongues.json에 남긴다.
//   node --env-file=.env scripts/tongues.mjs
// 원문은 저장하지 않고 이름이 나왔는지만 적는다. 세 언어에서 모두 물은 AI끼리만 견준다. 질문 하나에 API를 한 번씩, 모두 세 번 부른다.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ApiError, client } from './genrank.mjs'

export const WEEK = '2026-11-29'
export const ASKED = { en: ['en-us', 'korean-dramas-all-time'], ja: ['ja-jp', 'korean-dramas-all-time-ja'], ko: ['ko-kr', 'korean-dramas-all-time-ko'] }
/** 답변마다 이름을 다르게 적으므로 언어별 표기를 모두 찾는다. */
export const TITLES = {
  '사랑의 불시착': /불시착|Crash Landing on You|不時着/i,
  모래시계: /모래\s?시계|Sandglass|Hourglass|砂時計/i,
}

/** bodies는 언어마다 받은 응답. 한 곳이라도 답이 비면 그 AI는 뺀다. */
export function tally(bodies) {
  const langs = Object.keys(bodies), text = {}
  for (const l of langs) text[l] = new Map(bodies[l].responses.filter(r => r.status === 'ok' && r.response_text).map(r => [r.model_id, r.response_text]))
  const names = new Map(langs.flatMap(l => bodies[l].models.map(m => [m.model_id, m.name])))
  const ais = [...text[langs[0]].keys()].filter(id => langs.every(l => text[l].has(id)))
  return {
    ais: ais.map(id => names.get(id) ?? id),
    questions: Object.fromEntries(langs.map(l => [l, { text: bodies[l].question.text, slug: bodies[l].question.slug }])),
    titles: Object.entries(TITLES).map(([name, find]) => ({ name, said: Object.fromEntries(langs.map(l => [l, ais.flatMap((id, k) => (find.test(text[l].get(id)) ? [k] : []))])) })),
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const api = client(), bodies = {}
  for (const [l, [, slug]] of Object.entries(ASKED)) bodies[l] = await api.get(`/questions/${slug}/results?language=${l}&week=${WEEK}`, `tongues/${l}-${WEEK}`)
  for (const [l, b] of Object.entries(bodies)) if (b.week_start !== WEEK) throw new ApiError(`${l} 답이 ${b.week_start} 주의 것입니다.`)
  const found = tally(bodies)
  if (found.ais.length < 4) throw new ApiError(`함께 견줄 AI가 ${found.ais.length}곳뿐입니다.`)
  writeFileSync('data/tongues.json', JSON.stringify({ week: WEEK, ...found }, null, 1) + '\n')
  for (const t of found.titles) console.log(t.name, Object.entries(t.said).map(([l, a]) => `${l} ${a.length}/${found.ais.length}`).join(', '))
}
