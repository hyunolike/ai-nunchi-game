// 주별 변화를 답변 원문과 대조한다. 이름 표기만 바뀐 것을 변화로 세지 않기 위해서다.
// 원문은 저장소에 두지 않으므로 받은 직후(collect)에 계산해 data/changes/<주>.json으로 남긴다.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { changes } from '../src/insight.ts'
import { flat, overlaps, spellings } from './names.mjs'
import { MODELS } from './snapshot.mjs'

/** 저장해 둔 한 주의 원문. 질문 주소 → API 응답 */
export function rawWeek(week, dir = 'cache/api') {
  const out = new Map()
  if (!existsSync(`${dir}/${week}`)) return out
  for (const f of readdirSync(`${dir}/${week}`).filter(f => f.endsWith('.json'))) {
    const { body } = JSON.parse(readFileSync(`${dir}/${week}/${f}`, 'utf8'))
    for (const r of body.results ?? [body]) if (r.week_start === week) out.set(r.question.slug, r)
  }
  return out
}

/** 원문에서 이름이 처음 나온 자리. 없으면 -1. 영어는 낱말 단위로 찾는다(CU가 cup에 걸리지 않게). */
export function where(text, name) {
  const body = flat(text), at = spellings(name).map(s => {
    if (!/^[\x20-\x7e]+$/.test(s)) return body.indexOf(flat(s))
    const words = s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')
    const m = new RegExp(`(?<![a-z0-9])${words}(?![a-z0-9])`).exec(text.toLowerCase())
    return m ? flat(text.slice(0, m.index)).length : -1
  }).filter(i => i >= 0)
  return at.length ? Math.min(...at) : -1
}
const textOf = (raw, model) => { const a = raw?.responses.find(a => a.model_id === model); return a?.status === 'ok' ? a.response_text ?? '' : null }
const sameName = (a, b) => overlaps(a, b) || spellings(a).some(x => spellings(b).some(y => flat(x) === flat(y)))

const rows = (snap, pool) => pool.filter(p => snap.questions[p.slug]).map(({ slug, category }) => ({ slug, category, text: snap.questions[slug].text, said: MODELS.map(id => snap.questions[slug].answers[id]?.map(e => e.n) ?? null) }))

/** snaps와 raws는 오래된 주부터. 마지막이 이번 주다. */
export function compare(pool, snaps, raws) {
  const snap = snaps.at(-1), prev = snaps.at(-2), now = rows(snap, pool), before = prev ? rows(prev, pool) : [], [rawNow, rawPrev] = [raws.at(-1), raws.at(-2)]
  const hit = (raw, slug, k, name) => { const t = textOf(raw?.get(slug), MODELS[k]); return t === null ? null : where(t, name) }

  // 이름마다 센 수의 변화가 원문에서 찾은 수와 한 곳 넘게 어긋나면 믿지 않는다.
  const moves = !prev || !rawPrev.size || !rawNow.size ? null : changes(before, now).moves.filter(m => Math.abs(m.to - m.from) >= 3).filter(m => {
    const both = MODELS.map((_, k) => k).filter(k => m.row.said[k]?.length && before.find(r => r.slug === m.row.slug).said[k]?.length)
    const seen = raw => both.filter(k => (hit(raw, m.row.slug, k, m.name) ?? -1) >= 0).length
    return Math.abs(seen(rawPrev) - m.from) <= 1 && Math.abs(seen(rawNow) - m.to) <= 1
  }).map(({ row, name, from, to, of }) => ({ slug: row.slug, name, from, to, of }))

  // 가장 먼저 말한 이름: 두 이름을 각자의 원문에서 찾을 수 있을 때만 센다.
  const firsts = !prev || !rawPrev.size || !rawNow.size ? null : MODELS.map((_, k) => {
    const out = { of: 0, changed: 0, unsure: 0, list: [] }
    for (const r of now) {
      const a = before.find(b => b.slug === r.slug)?.said[k]?.[0], b = r.said[k]?.[0]
      if (!a || !b) continue
      if (sameName(a, b)) { out.of++; continue }
      const pa = hit(rawPrev, r.slug, k, a), na = hit(rawNow, r.slug, k, a), nb = hit(rawNow, r.slug, k, b), pb = hit(rawPrev, r.slug, k, b)
      // 이번 주 원문에서 옛 이름이 새 이름보다 앞에 나오면 이름 표기가 바뀐 것일 수 있다.
      if (pa < 0 || nb < 0 || (na >= 0 && na < nb) || (pb >= 0 && pb < pa)) { out.unsure++; continue }
      out.of++
      out.changed++
      out.list.push({ slug: r.slug, from: a, to: b })
    }
    return out
  })

  // 질문마다 많이 나온 이름을 몇 곳이 말했는지. 뽑힌 이름과 원문을 함께 본다.
  const seen = {}
  for (const r of now) {
    const count = new Map()
    for (const l of r.said) l?.forEach(n => count.set(n, (count.get(n) ?? 0) + 1))
    seen[r.slug] = Object.fromEntries([...count].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name]) => [name, snaps.map((s, i) => {
      const q = s.questions[r.slug]
      if (!q || !raws[i].get(r.slug)) return null
      const did = MODELS.filter(id => q.answers[id]?.length)
      // 두 글자 이하의 한글 이름은 다른 낱말에 섞이기 쉬워 뽑힌 이름만 본다.
      const short = !/^[\x20-\x7e]+$/.test(name) && flat(name).length <= 2
      return [did.filter(id => q.answers[id].some(e => e.n === name) || (!short && where(textOf(raws[i].get(r.slug), id) ?? '', name) >= 0)).length, did.length]
    })]))
  }
  return { week: snap.week, prev: prev?.week ?? null, weeks: snaps.map(s => s.week), moves, firsts, seen }
}
