// 영어판 문제를 만든다. GenRank의 영어(북미) 측정에서 나라별 질문을 받아 data/en에 남기고, 게임이 쓰는 src/data.en.json으로 옮긴다.
//   pnpm world          가장 최근에 끝난 영어 측정을 받는다. 이미 있으면 받지 않는다.
//   --check             API를 부르지 않고, 보관한 기록으로 만든 문제가 src/data.en.json과 같은지만 본다.
//   --build             API를 부르지 않고 src/data.en.json만 다시 만든다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { splits } from '../src/insight.ts'
import { client } from './genrank.mjs'
import { NEED, makeGame, thin } from './game.mjs'
import * as names from './names-en.mjs'
import { snapshot } from './snapshot.mjs'

export const MODELS = ['anthropic/claude-haiku-5.5', 'google/gemini-3.5-flash-lite', 'openai/gpt-6-luna', 'serpapi/google-ai-overview', 'serpapi/google-ai-mode', 'serpapi/bing-copilot']
const LONG = 26, json = f => JSON.parse(readFileSync(f, 'utf8')), OUT = 'src/data.en.json'
const pool = json('data/en/pool.json'), chunks = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n))
const weeks = () => readdirSync('data/en').filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f => f.slice(0, 10)).sort()

export function build(week) {
  const snap = json(`data/en/${week}.json`), { dropped, ...game } = makeGame(snap, pool.questions, { long: LONG })
  const few = thin(game.questions).concat(Object.keys(pool.themes).filter(t => !game.questions.some(q => q.theme === t)))
  if (few.length) throw new Error(`문제가 ${NEED}개보다 적은 나라가 있습니다: ${few.join(', ')}`)
  const korean = game.questions.flatMap(q => [...q.answers.flat(), ...q.duds]).filter(n => /[가-힣]/.test(n))
  if (korean.length) throw new Error(`한글로 남은 이름이 있습니다: ${[...new Set(korean)].join(', ')}`)
  // 첫 화면의 발견. 센 것만 말한다.
  const rows = pool.questions.filter(p => snap.questions[p.slug]).map(p => ({ ...p, said: MODELS.map(id => snap.questions[p.slug].answers[id]?.map(e => e.n) ?? null) }))
  const spots = splits(rows).filter(s => s.of >= 5 && s.groups.length >= 4).slice(0, 12).map(s => ({ slug: s.row.slug, of: s.of, text: `“${s.row.text}” ${s.of} AIs gave ${s.groups.length} different first answers.` }))
  return { text: JSON.stringify({ weeks: weeks(), old: [], themes: pool.themes, spots, ...game }) + '\n', game, dropped }
}

async function collect() {
  const api = client({ dir: 'cache/api-en' })
  const newest = ((await api.get('/runs?language=en', 'runs')).runs ?? []).filter(r => r.status === 'completed' && r.scope === 'national').map(r => r.week_start).sort().at(-1)
  if (!newest) throw new Error('끝난 영어 측정이 없습니다.')
  if (existsSync(`data/en/${newest}.json`)) return console.log(`${newest} 주는 이미 있습니다.`)
  const results = new Map()
  for (const [i, part] of chunks(pool.questions, 25).entries()) for (const r of (await api.get(`/questions/results?slugs=${part.map(q => encodeURIComponent(q.slug)).join(',')}&language=en`, `${newest}/bulk-${i}`)).results ?? []) results.set(r.question.slug, r)
  const snap = snapshot(newest, pool.questions, results, { models: MODELS, names, long: LONG })
  if (Object.keys(snap.questions).length < pool.questions.length * .9) throw new Error('답변이 모자랍니다.')
  writeFileSync(`data/en/${newest}.json`, JSON.stringify(snap, null, 1) + '\n')
  console.log(`${newest} 주를 받았습니다. 질문 ${Object.keys(snap.questions).length}개, 오늘 남은 호출 ${api.left.day}`)
}

if (process.argv[1]?.endsWith('world.mjs')) {
  const check = process.argv.includes('--check')
  if (!check && !process.argv.includes('--build')) await collect()
  const { text, game, dropped } = build(weeks().at(-1))
  if (check) { if (readFileSync(OUT, 'utf8') !== text) { console.error(`${OUT}이 보관한 기록과 다릅니다. node scripts/world.mjs --build를 실행하세요.`); process.exit(1) } }
  else { writeFileSync(OUT, text); console.log(Object.keys(pool.themes).map(t => `${t} ${game.questions.filter(q => q.theme === t).length}`).join(', '), dropped) }
}
