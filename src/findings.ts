import { focus, type Row, type Said } from './insight.ts'

type Checked = { firsts: { of: number; changed: number; unsure: number }[] | null }
/** 원문과 대조한 주별 기록을 더한다. 앞 주가 없어 견주지 못한 주는 건너뛴다. */
export function steady(news: Checked[]) {
  const seen = news.filter(w => w.firsts), sum = (of: (x: { of: number; changed: number; unsure: number }) => number, k?: number) =>
    seen.reduce((n, w) => n + w.firsts!.reduce((m, x, i) => m + (k === undefined || i === k ? of(x) : 0), 0), 0)
  const ais = (seen[0]?.firsts ?? []).map((_, k) => ({ k, of: sum(x => x.of, k), changed: sum(x => x.changed, k) }))
  return { weeks: seen.length, of: sum(x => x.of), changed: sum(x => x.changed), unsure: sum(x => x.unsure), ais }
}

/** 첫 대답이 얼마나 모였는지. AI 다섯 곳 이상이 답한 질문만 보고, 질문이 least개 이상인 분야만 줄 세운다. */
export function agreement(rows: Row[], least = 1) {
  const list = rows.map(row => ({ row, ...focus(row.said) })).filter(x => x.of >= 5), by = new Map<string, number[]>()
  for (const x of list) by.set(x.row.category, [...(by.get(x.row.category) ?? []), x.n / x.of])
  const cats = [...by].filter(([, v]) => v.length >= least).map(([category, v]) => ({ category, of: v.length, value: v.reduce((a, b) => a + b, 0) / v.length })).sort((a, b) => b.value - a.value || b.of - a.of)
  return { total: list.length, all: list.filter(x => x.n === x.of).length, none: list.filter(x => x.n === 1).length, cats }
}

/**
 * 내가 고른 것과 AI의 첫 대답이 같은 횟수. 횟수가 같으면 다른 AI가 덜 말한 답이 겹친 쪽이 앞선다.
 * 이 함수는 글자로 바뀌어 /twin/ 페이지에도 들어가므로 바깥 것을 쓰지 않는다.
 */
export function twins(picks: string[], firsts: string[][]) {
  // 분수를 더하면 끝자리가 어긋나 비긴 것을 놓치므로 60으로 나눈 몫(1~6 모두 나누어떨어진다)을 더한다.
  const all = firsts[0].map((_, k) => {
    const same = firsts.filter((f, i) => i < picks.length && f[k] === picks[i])
    return { k, n: same.length, rare: same.reduce((n, f) => n + 60 / f.filter(x => x === f[k]).length, 0) }
  }).sort((a, b) => b.n - a.n || b.rare - a.rare || a.k - b.k)
  return all.map(x => ({ ...x, top: x.n === all[0].n && x.rare === all[0].rare }))
}

/** 이름마다 말한 AI 수. 표의 이름과 다른 표기는 also로 묶는다. */
export function grouped(said: Said, also: Record<string, string[]>) {
  const main = new Map(Object.entries(also).flatMap(([name, list]) => list.map(x => [x, name] as const))), by = new Map<string, number>()
  for (const l of said) for (const n of new Set(l?.map(x => main.get(x) ?? x))) by.set(n, (by.get(n) ?? 0) + 1)
  return by
}
