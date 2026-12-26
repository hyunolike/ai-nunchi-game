// 영어판과 일본어판의 문제를 만든다. GenRank의 그 언어 측정에서 질문을 받아 data/<언어>에 남기고, 게임이 쓰는 src/data.<언어>.json으로 옮긴다.
//   pnpm world          가장 최근에 끝난 측정을 받는다. 이미 있으면 받지 않는다.
//   --check             API를 부르지 않고, 보관한 기록으로 만든 문제가 게임 파일과 같은지만 본다.
//   --build             API를 부르지 않고 게임 파일만 다시 만든다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { splits } from '../src/insight.ts'
import { client } from './genrank.mjs'
import { NEED, makeGame, thin } from './game.mjs'
import * as en from './names-en.mjs'
import * as ja from './names-ja.mjs'
import { snapshot } from './snapshot.mjs'

const FIVE = ['anthropic/claude-haiku-5.5', 'google/gemini-3.5-flash-lite', 'openai/gpt-6-luna', 'serpapi/google-ai-overview', 'serpapi/google-ai-mode']
/** 언어마다 물은 AI 여섯, 이름 정리 규칙, 딱지에 들어가는 이름 길이, 첫 화면의 발견 */
export const WORLDS = {
  en: { models: [...FIVE, 'serpapi/bing-copilot'], names: en, long: 26, spot: (text, of, n) => `“${text}” ${of} AIs gave ${n} different first answers.` },
  ja: { models: [...FIVE, 'yahoo-japan/agent-i'], names: ja, long: 18, spot: (text, of, n) => `「${text}」 AI${of}つの最初の答えは${n}通りに分かれました。` },
}
const json = f => JSON.parse(readFileSync(f, 'utf8')), chunks = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n))
const poolOf = lang => json(`data/${lang}/pool.json`), outOf = lang => `src/data.${lang}.json`
const weeks = lang => readdirSync(`data/${lang}`).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f => f.slice(0, 10)).sort()

export function build(lang) {
  const { models, long, spot } = WORLDS[lang], pool = poolOf(lang), snap = json(`data/${lang}/${weeks(lang).at(-1)}.json`), { dropped, ...game } = makeGame(snap, pool.questions, { long })
  const few = thin(game.questions).concat(Object.keys(pool.themes).filter(t => !game.questions.some(q => q.theme === t)))
  if (few.length) throw new Error(`문제가 ${NEED}개보다 적은 이야기가 있습니다: ${few.join(', ')}`)
  const korean = game.questions.flatMap(q => [...q.answers.flat(), ...q.duds]).filter(n => /[가-힣]/.test(n))
  if (korean.length) throw new Error(`한글로 남은 이름이 있습니다: ${[...new Set(korean)].join(', ')}`)
  // 첫 화면의 발견. 센 것만 말한다.
  const rows = pool.questions.filter(p => snap.questions[p.slug]).map(p => ({ ...p, said: models.map(id => snap.questions[p.slug].answers[id]?.map(e => e.n) ?? null) }))
  const spots = splits(rows).filter(s => s.of >= 5 && s.groups.length >= 4).slice(0, 12).map(s => ({ slug: s.row.slug, of: s.of, text: spot(s.row.text, s.of, s.groups.length) }))
  return { text: JSON.stringify({ weeks: weeks(lang), old: [], themes: pool.themes, spots, ...game }) + '\n', game, dropped }
}

async function collect(lang) {
  const { models, names, long } = WORLDS[lang], pool = poolOf(lang), api = client({ dir: `cache/api-${lang}` })
  const newest = ((await api.get(`/runs?language=${lang}`, 'runs')).runs ?? []).filter(r => r.status === 'completed' && r.scope === 'national').map(r => r.week_start).sort().at(-1)
  if (!newest) throw new Error(`끝난 ${lang} 측정이 없습니다.`)
  if (existsSync(`data/${lang}/${newest}.json`)) return console.log(`${lang} ${newest} 주는 이미 있습니다.`)
  const results = new Map()
  for (const [i, part] of chunks(pool.questions, 25).entries()) for (const r of (await api.get(`/questions/results?slugs=${part.map(q => encodeURIComponent(q.slug)).join(',')}&language=${lang}`, `${newest}/bulk-${i}`)).results ?? []) results.set(r.question.slug, r)
  const snap = snapshot(newest, pool.questions, results, { models, names, long })
  if (Object.keys(snap.questions).length < pool.questions.length * .9) throw new Error('답변이 모자랍니다.')
  writeFileSync(`data/${lang}/${newest}.json`, JSON.stringify(snap, null, 1) + '\n')
  console.log(`${lang} ${newest} 주를 받았습니다. 질문 ${Object.keys(snap.questions).length}개, 오늘 남은 호출 ${api.left.day}`)
}

if (process.argv[1]?.endsWith('world.mjs')) {
  const check = process.argv.includes('--check')
  for (const lang of Object.keys(WORLDS)) {
    if (!check && !process.argv.includes('--build')) await collect(lang)
    const { text, game, dropped } = build(lang), out = outOf(lang)
    if (!check) { writeFileSync(out, text); console.log(lang, Object.keys(poolOf(lang).themes).map(t => `${t} ${game.questions.filter(q => q.theme === t).length}`).join(', '), dropped) }
    else if (readFileSync(out, 'utf8') !== text) { console.error(`${out}이 보관한 기록과 다릅니다. node scripts/world.mjs --build를 실행하세요.`); process.exit(1) }
  }
}
