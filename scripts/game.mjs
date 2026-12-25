// 한 주의 기록에서 게임 문제를 고른다. 같은 기록이면 언제나 같은 문제가 나온다.
import { overlaps } from './names.mjs'

const HITS = 6, DUDS = 2, MAX_NAME = 11
/** 하루 세 문제씩 나흘은 겹치지 않게 */
export const NEED = 12
/** 누구나 아는 이름이 나오는 질문만 게임에 쓴다. 나머지는 분석 페이지에만 쓴다. */
export const themed = pool => pool.filter(q => q.theme)
/** 문제가 모자란 테마 */
export const thin = questions => Object.entries(Object.groupBy(questions, q => q.theme)).filter(([, l]) => l.length < NEED).map(([t]) => t)

export function makeGame(snap, pool, { long = MAX_NAME } = {}) {
  const MODELS = snap.models.map(m => m.id)
  const questions = [], dropped = {}
  const drop = why => { dropped[why] = (dropped[why] ?? 0) + 1 }
  for (const { slug, category, theme } of pool) {
    const q = snap.questions[slug]
    if (!q) { drop('측정 없음'); continue }
    const lists = MODELS.map(id => q.answers[id]?.map(e => e.n) ?? null)
    const count = new Map(), first = new Map()
    for (const l of lists) l?.forEach((n, i) => { count.set(n, (count.get(n) ?? 0) + 1); first.set(n, Math.min(first.get(n) ?? 99, i)) })
    const sorted = [...count].filter(([n]) => n.length >= 2 && n.length <= long).sort((a, b) => b[1] - a[1] || first.get(a[0]) - first.get(b[0]))
    // 서로 품는 이름은 많이 나온 쪽만 남긴다.
    const top = sorted.filter(([n], i) => !sorted.slice(0, i).some(([m]) => overlaps(m, n)))
    // 별이 많은 것 셋, 적당한 것 둘, 한 곳만 말한 것 하나를 섞어 고를 거리를 만든다.
    const rest = top.slice(3), mid = rest.filter(([, n]) => n >= 2).slice(0, 2), low = rest.filter(x => !mid.includes(x))
    const picked = [...top.slice(0, 3), ...mid, ...low].slice(0, HITS).map(([n]) => n)
    if (picked.length < HITS) { drop('브랜드 부족'); continue }
    if (top[0][1] < 4 || picked.reduce((s, n) => s + count.get(n), 0) < 12) { drop('AI끼리 겹치지 않음'); continue }
    const answers = lists.map(l => (l ?? []).filter(n => picked.includes(n)))
    if (answers.filter(a => a.length).length < 4) { drop('답한 AI 부족'); continue }
    const duds = q.duds.filter(n => !picked.some(p => overlaps(p, n))).slice(0, DUDS)
    if (duds.length < DUDS) { drop('꽝 부족'); continue }
    const links = Object.fromEntries(MODELS.flatMap(id => q.answers[id] ?? []).map(e => [e.n, e.s]))
    questions.push({ slug, text: q.text, category, ...(theme ? { theme } : {}), at: q.at, answers, duds, said: lists, links })
  }
  return { rules: 1, week: snap.week, methodology: snap.methodology, names: snap.models.map(m => m.name), questions, dropped }
}

/** 이 기록으로 사이트를 바꿔도 되는지 본다. 문제가 있으면 이유를 돌려준다. */
export function check(snap, asked, week) {
  if (snap.week !== week) return `요청한 주(${week})가 아닌 ${snap.week} 데이터입니다.`
  const rows = Object.values(snap.questions)
  const good = rows.filter(q => Object.values(q.answers).filter(a => a?.length).length >= 4).length
  if (asked.length < 40 || good < asked.length * 0.9) return `답변이 충분한 질문이 ${asked.length}개 중 ${good}개뿐입니다.`
  for (const { id, name } of snap.models) {
    const n = rows.filter(q => q.answers[id]?.length).length
    if (n < rows.length / 2) return `${name}의 답이 ${rows.length}개 중 ${n}개뿐입니다.`
  }
  const { questions } = makeGame(snap, themed(asked)), names = new Set(themed(asked).map(q => q.theme)), few = thin(questions).concat([...names].filter(t => !questions.some(q => q.theme === t)))
  if (!names.size || few.length) return `문제가 ${NEED}개보다 적은 테마가 있습니다: ${few.join(', ') || '전부'}.`
  return null
}
