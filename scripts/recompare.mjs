// 원문이 없어 지난주와 견주지 못한 주의 data/changes만 다시 만든다. 저장된 답변(data/weeks)과 문제는 고치지 않는다.
//   node --env-file=.env scripts/recompare.mjs   가장 최근 주. 지난주 원문(cache/api)이 있는 컴퓨터에서 실행한다.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { client } from './genrank.mjs'
import { snapshot } from './snapshot.mjs'
import { compare, rawWeek } from './verify.mjs'

const json = f => JSON.parse(readFileSync(f, 'utf8')), week = f => json(`data/weeks/${f}.json`)
const weeks = readdirSync('data/weeks').map(f => f.slice(0, 10)).sort(), near = weeks.slice(-5), [prev, target] = near.slice(-2), pool = json('data/pool.json').questions, api = client()
if (!existsSync(`cache/api/${prev}`)) throw new Error(`${prev} 주의 원문이 없어 견줄 수 없습니다.`)
const results = new Map()
for (let i = 0; i < pool.length; i += 25) {
  const part = pool.slice(i, i + 25), mark = createHash('sha256').update(part.map(q => q.slug).join()).digest('hex').slice(0, 12)
  const body = await api.get(`/questions/results?slugs=${part.map(q => encodeURIComponent(q.slug)).join(',')}&language=ko`, `${target}/bulk-${mark}`, { keep: true })
  for (const r of body.results ?? []) results.set(r.question.slug, r)
}
// 받은 원문이 저장된 답과 같은 주의 같은 답인지 먼저 본다.
const now = week(target), again = snapshot(target, pool, results, { before: week(prev).questions })
if (JSON.stringify(again.questions) !== JSON.stringify(now.questions)) throw new Error(`${target} 주의 원문이 저장된 답과 다릅니다. 견주지 않습니다.`)
const out = compare(pool, near.map(week), near.map(w => rawWeek(w)))
writeFileSync(`data/changes/${target}.json`, JSON.stringify(out) + '\n')
console.log(`${prev} → ${target}: 크게 달라진 이름 ${out.moves.length}개, 첫 대답 ${out.firsts.reduce((n, x) => n + x.of, 0)}번 가운데 ${out.firsts.reduce((n, x) => n + x.changed, 0)}번, 호출 ${api.left.calls}번, 오늘 남은 호출 ${api.left.day ?? '모름'}`)
