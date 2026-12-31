import { man, type Firsts } from './erase.ts'
import type { Settled } from './seen.ts'

/** ais는 그 영화를 맨 먼저 말한 AI, value는 AI가 말하지 않은 영화의 관객 수다. */
export type Quick = { name: string; s: string | null; ais: number[]; asked: string[]; value: number | null }
/** 한 번에 묻는 편수. 모두 봤어도 1분 남짓에 끝난다. */
export const LONGEST = 12

/** 맨 먼저 권한 횟수가 많은 영화부터, 다 봤으면 AI가 말하지 않은 흥행작을 잇는다. 지운 영화는 누가 이미 본 것이라 묻지 않는다. */
export function quickList(d: Firsts, seen: Set<string>): Quick[] {
  const told = d.films.map(f => ({ name: f.name, s: f.s, ais: f.ais, asked: f.asked, value: null })), lost = d.missing.films.map(f => ({ name: f.name, s: null, ais: [], asked: [], value: f.value }))
  return [...told, ...lost].filter(f => !seen.has(f.name)).slice(0, LONGEST)
}
export const saidOf = (f: Quick, d: Firsts) => (f.ais.length ? `AI ${f.ais.length}곳이 맨 먼저 권한 영화` : `${man(f.value!)}이 봤지만 AI ${d.models}곳이 말하지 않은 영화`)
/** 앞의 영화는 모두 지웠거나 손을 뗀 것이므로, 목록의 자리가 곧 몇 편째인지다. */
export function quickLine(d: Firsts, r: Settled<Quick>, people: number): string {
  const who = ['', '나는', '우리 둘은', '우리 셋은', '우리 넷은'][people], at = d.films.findIndex(f => f.name === r.pick.name) + 1
  if (!r.clean) return `물어본 ${r.passed.length}편을 모두 누가 봤어요`
  if (!at) return `${who} AI가 맨 먼저 권한 ${d.films.length}편을 모두 봤어요`
  return at === 1 ? `${who} AI가 가장 많이 권한 영화를 안 봤어요` : `${who} AI 추천 ${at}편째에${at > 4 ? '야' : ''} 안 본 영화를 찾았어요`
}
