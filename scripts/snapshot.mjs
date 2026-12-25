// API 응답을 한 주의 기록(data/weeks/<주>.json)으로 줄인다. 답변 원문은 담지 않는다.
import * as KO from './names.mjs'
import { flat } from './names.mjs'

export const MODELS = ['anthropic/claude-haiku-5.5', 'google/gemini-3.5-flash-lite', 'openai/gpt-6-luna', 'serpapi/google-ai-overview', 'serpapi/naver-ai-mode', 'serpapi/naver-ai-overview']

/** AI 하나가 말한 이름을 말한 순서대로. 답이 없으면 null이다. s는 GenRank 브랜드 페이지 주소다. */
function spoken(result, model, { clean, offTopic }) {
  const answer = result.responses?.find(a => a.model_id === model)
  if (!answer || answer.status !== 'ok') return null
  const off = offTopic(result.question.text), list = new Map()
  for (const e of (answer.entities ?? []).filter(e => e.role === 'answer').sort((a, b) => a.rank - b.rank)) {
    const n = clean(e.name)
    if (off.includes(n)) continue
    // 묶은 이름과 똑같은 항목이 있으면 그 페이지를, 없으면 처음 말한 항목의 페이지를 쓴다.
    if (!list.has(n) || flat(e.name) === flat(n)) list.set(n, { n, s: e.slug })
  }
  return [...list.values()]
}

/** 답변 원문과 이름 어디에도, 어떤 표기로도 나오지 않은 이름인지 확인한다. */
export function absentFrom(result, { spellings } = KO) {
  const text = flat(result.responses.flatMap(a => [a.response_text ?? '', ...(a.entities ?? []).map(e => e.name)]).join(' '))
  return name => !spellings(name).some(s => text.includes(flat(s)))
}

/**
 * results: 질문 주소 → API 응답. neighbors: 꽝 후보를 찾을 같은 분야의 다른 응답(분야 → 응답 목록).
 * models, names, long: 다른 언어를 잴 때 쓰는 AI 목록, 이름 정리 규칙, 이름 길이.
 * before: 지난번에 쓴 꽝. 이번 답변에도 없으면 다시 쓴다.
 */
export function snapshot(week, pool, results, { neighbors = new Map(), before = {}, models = MODELS, names = KO, long = 11 } = {}) {
  const questions = {}, sample = [...results.values()][0]
  for (const { slug, category } of pool) {
    const r = results.get(slug)
    if (!r || r.week_start !== week || r.question.status === 'retired') continue
    const answers = Object.fromEntries(models.map(id => [id, spoken(r, id, names)]))
    const absent = absentFrom(r, names), seen = new Map()
    const near = neighbors.get(category) ?? pool.filter(p => p.category === category).map(p => results.get(p.slug)).filter(Boolean)
    for (const o of near) if (o.question.slug !== slug) for (const id of models) for (const { n } of spoken(o, id, names) ?? []) seen.set(n, (seen.get(n) ?? 0) + 1)
    for (const n of before[slug]?.duds ?? []) seen.set(n, seen.get(n) ?? 0)
    const duds = [...seen].sort((a, b) => b[1] - a[1]).map(([n]) => n).filter(n => n.length >= 2 && n.length <= long && absent(n)).slice(0, 8)
    questions[slug] = { text: r.question.text.trim(), at: r.responses.map(a => a.measured_at).filter(Boolean).sort()[0]?.slice(0, 10) ?? null, answers, duds }
  }
  return { week, methodology: sample?.methodology_version ?? null, models: models.map(id => ({ id, name: sample?.models?.find(m => m.model_id === id)?.name ?? id })), questions }
}
