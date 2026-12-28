/** 「90초 천만 영화」의 규칙. 영화 목록은 영화진흥위원회 기록이고, AI의 편수는 이번 주 답변에서 센다. */
export type Film = { name: string; year: number; value: number; also: string[] }
export const SECONDS = 90
type Said = (string[] | null)[]

/** 띄어쓰기와 문장부호, 자모가 풀린 한글의 차이를 없앤다. */
const key = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const keys = (f: Film) => [f.name, ...f.also].map(key)

/** 적은 제목에 맞는 영화의 자리. 비슷한 제목을 짐작해서 맞혔다고 하지 않는다. */
export function find(films: Film[], text: string): number | null {
  const k = key(text), i = k ? films.findIndex(f => keys(f).includes(k)) : -1
  return i < 0 ? null : i
}
/** 「범죄도시」, 「신과함께」처럼 여러 편에 걸리는 제목인지 */
export const vague = (films: Film[], text: string) => { const k = key(text); return k.length > 1 && films.filter(f => key(f.name).startsWith(k)).length > 1 }

/** 영화마다 그 영화를 말한 AI의 번호 */
export const saidBy = (films: Film[], said: Said) => films.map((_, i) => said.flatMap((list, k) => (list?.some(n => find(films, n) === i) ? [k] : [])))
/** AI마다 말한 편수. 답을 받지 못한 AI는 null이다. */
export const counts = (films: Film[], said: Said) => { const by = saidBy(films, said); return said.map((list, k) => (list ? by.filter(a => a.includes(k)).length : null)) }

/** 내가 이긴 AI 수. 비기면 내가 앞선다. */
export const beaten = (all: (number | null)[], me: number) => (me ? all.filter(n => n !== null && n <= me).length : 0)
/** 다음에 따라잡을 AI와 남은 편수 */
export function next(all: (number | null)[], me: number): { k: number; left: number } | null {
  const [top] = all.flatMap((n, k) => (n !== null && n > me ? [{ k, left: n - me }] : [])).sort((a, b) => a.left - b.left)
  return top ?? null
}
/** 고른 영화들 가운데 AI가 가장 많이 빠뜨린 것. 같으면 관객이 많은 쪽이다. */
export function rare(films: Film[], said: Said, among: number[]): number | null {
  const by = saidBy(films, said)
  return [...among].sort((a, b) => by[a].length - by[b].length || films[b].value - films[a].value)[0] ?? null
}
