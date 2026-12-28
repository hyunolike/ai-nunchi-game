// 보관한 주간 기록에서 발견을 뽑는다. 페이지와 첫 화면이 함께 쓴다.
import { readFileSync, readdirSync } from 'node:fs'
import { splits } from '../src/insight.ts'
import { josa } from '../src/words.ts'
import { flat, overlaps, spellings } from './names.mjs'
import { MODELS } from './snapshot.mjs'

const json = file => JSON.parse(readFileSync(file, 'utf8'))
export const pool = json('data/pool.json')
export const weeks = readdirSync('data/weeks').filter(f => /^\d.*json$/.test(f)).map(f => f.slice(0, 10)).sort()
const cache = new Map()
export const weekly = week => cache.get(week) ?? cache.set(week, json(`data/weeks/${week}.json`)).get(week)

/** 계산식이 쓰는 모양으로 바꾼다. 그 주에 없던 AI는 null이 된다. */
export const rowsOf = week => pool.questions.filter(p => weekly(week).questions[p.slug]).map(({ slug, category }) => {
  const q = weekly(week).questions[slug]
  return { slug, category, text: q.text, said: MODELS.map(id => q.answers[id]?.map(e => e.n) ?? null) }
})

const quote = s => `「${s}」`
/** 원문과 대조해 확인한 주별 변화(scripts/verify.mjs) */
export const changed = week => json(`data/changes/${week}.json`)

const sameName = (a, b) => overlaps(a, b) || spellings(a).some(x => spellings(b).some(y => flat(x) === flat(y)))
/** 질문마다 한 주 뒤 첫 추천이 같았는지. 저장된 기록은 AI별 합계라서 질문별로 다시 나누고, 합계가 어긋나면 멈춘다. */
export function kept() {
  const out = new Map()
  for (const [i, week] of weeks.entries()) {
    const firsts = changed(week).firsts
    if (!firsts || !i) continue
    const before = new Map(rowsOf(weeks[i - 1]).map(r => [r.slug, r])), sum = firsts.map(() => ({ of: 0, changed: 0, unsure: 0 }))
    for (const r of rowsOf(week)) r.said.forEach((l, k) => {
      const a = before.get(r.slug)?.said[k]?.[0], b = l?.[0]
      if (!a || !b) return
      if (!out.has(r.slug)) out.set(r.slug, { of: 0, changed: 0, unsure: 0 })
      const moved = firsts[k].list.some(m => m.slug === r.slug), sure = moved || sameName(a, b)
      for (const x of [out.get(r.slug), sum[k]]) { if (sure) x.of++; else x.unsure++; if (moved) x.changed++ }
    })
    if (sum.some((x, k) => ['of', 'changed', 'unsure'].some(f => x[f] !== firsts[k][f]))) throw new Error(`${week} 주의 질문별 변화가 저장된 합계와 다릅니다.`)
  }
  return out
}

/** 첫 화면에 걸 한 줄 발견. 센 것만 말하고 까닭은 말하지 않는다. */
export function spots(week) {
  const now = rowsOf(week), text = new Map(now.map(r => [r.slug, r.text])), out = []
  for (const m of changed(week).moves ?? []) {
    if (m.of < 5) continue
    const was = m.from ? `${m.from}곳이 말했는데` : '아무도 말하지 않았는데', is = m.to ? `${m.to}곳` : '한 곳도 없음'
    out.push({ slug: m.slug, of: m.of, text: `${quote(text.get(m.slug))} ${quote(m.name)}${josa(m.name, '을', '를')} 지난주엔 ${was} 이번 주엔 ${is}` })
  }
  for (const s of splits(now).filter(s => s.n <= 2)) out.push({ slug: s.row.slug, of: s.of, text: `${quote(s.row.text)}에 AI ${s.of}곳이 가장 먼저 말한 이름이 ${s.groups.length}가지로 갈렸어요` })
  return out.slice(0, 12)
}
