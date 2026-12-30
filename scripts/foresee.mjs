// 「AI 예언」의 문제. 수는 원문과 대조한 data/changes에서, 로봇별 답은 data/weeks에서 온다. scripts/build-data.mjs가 src/foresee.json으로 쓴다.
import { readFileSync, readdirSync } from 'node:fs'
import { clue, countsOf, kindOf, openPairs, pairsOf } from '../src/foresee.ts'

const json = f => JSON.parse(readFileSync(f, 'utf8'))
export function foreseeNow(until = '9999') {
  const cat = Object.fromEntries(json('data/pool.json').questions.map(q => [q.slug, q.category])), kind = p => ({ ...p, kind: kindOf(cat[p.slug] ?? '') })
  const all = readdirSync('data/changes').filter(f => f.slice(0, 10) <= until).sort().map(f => json(`data/changes/${f}`)), weeks = all.map(c => json(`data/weeks/${c.week}.json`))
  const works = i => openPairs(all[i], Object.fromEntries(Object.entries(weeks[i].questions).map(([s, q]) => [s, q.text]))).map(kind).filter(p => p.kind === 0 && clue(p) >= 1)
  const pairs = all.flatMap((c, i) => pairsOf(c, weeks[i])), sum = (p, k) => p.past.slice(0, -1).reduce((s, v) => s + (v?.[k] ?? 0), 0)
  const uneven = pairs.filter(p => sum(p, 0) !== sum(p, 1)), kept = uneven.filter(p => sum(p, 0) > sum(p, 1) === p.next[0] > p.next[1])
  return {
    week: all.at(-1).week,
    /** 앞선 기록이 달랐던 쌍 가운데 예전에 많던 쪽이 이긴 수 */
    rule: { kept: kept.length, of: uneven.length, since: all[0].week },
    pairs: pairs.map(kind).filter(p => p.kind < 2),
    open: works(all.length - 1),
    results: Object.assign({}, ...all.slice(1).map((c, i) => countsOf(works(i), c, weeks[i + 1]))),
  }
}
