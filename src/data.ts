import { LANG, t } from './lang'
import { question, type Question } from './rules'

/** GenRank.com이 잰 한 주의 AI 답변으로 만든 문제. scripts가 만들고 손으로 고치지 않는다. */
export type GameSet = { week: string; names: string[]; questions: Question[] }
type Raw = { week: string; names: string[]; questions: { slug: string; theme?: string; text: string; answers: string[][]; duds: string[]; said: (string[] | null)[]; links: Record<string, string> }[] }

const parse = (r: Raw): GameSet => ({ week: r.week, names: r.names, questions: r.questions.map(q => ({ ...question(q.text, q.answers, q.duds, q.slug), said: q.said, links: q.links, theme: q.theme })) })

// 쓰는 언어의 문제만 받는다. 기다리지 않게 첫 HTML이 미리 부른다(scripts/build-pages.mjs).
const raw = (LANG === 'en' ? (await import('./data.en.json')).default : LANG === 'ja' ? (await import('./data.ja.json')).default : (await import('./data.json')).default) as unknown as Raw & { weeks: string[]; old: string[]; themes: Record<string, string>; real?: string[]; spots: { slug: string; text: string; of: number }[] }

/** 테마 문제가 있는 측정 주와, 테마가 없던 때의 도전장에 쓰는 주 */
export const WEEKS = raw.weeks
export const OLD_WEEKS = raw.old
/** 테마 주소 이름과 화면 이름 */
export const THEMES = raw.themes
/** 게임에 함께 실린 가장 최근 주. 다른 주를 받지 못하면 이것으로 논다. */
export const LATEST = parse(raw)
export const AI_NAMES = ['Claude', 'Gemini', 'GPT-6', ...t(['구글', '네이버', '브리핑'], ['Google', 'AI Mode', 'Copilot'], ['Google', 'AIモード', 'Yahoo!'])]
export const SPOTS = raw.spots
/** 「진짜 1등 찾기」에 낼 수 있는 질문의 주소. 한국어판에만 있다. 기록 자체는 누를 때 받는다. */
export const REAL = raw.real ?? []

/** 문제를 받지 못한 까닭. 화면이 서로 다르게 알린다. */
export type Why = 'slow' | 'empty' | 'failed'
export class WeekError extends Error { why: Why; constructor(why: Why, text: string) { super(text); this.why = why } }
/** 다른 주의 문제를 받는다. 느리거나 비었거나 모양이 다르면 실패로 친다. */
export async function loadWeek(week: string, old = false): Promise<GameSet> {
  if (!old && week === LATEST.week) return LATEST
  const late = (e: unknown) => new WeekError((e as Error)?.name === 'TimeoutError' ? 'slow' : e instanceof SyntaxError ? 'empty' : 'failed', `${week} 문제: ${String(e)}`)
  const res = await fetch(`${import.meta.env.BASE_URL}data/${old ? '' : t('t-', 'en-', 'ja-')}${week}.json`, { signal: AbortSignal.timeout(5000) }).catch(e => { throw late(e) })
  if (!res.ok) throw new WeekError('failed', `${week} 문제 응답 ${res.status}`)
  const body = await res.json().catch(e => { throw late(e) }) as Raw
  if (body?.week !== week || body.names?.length !== 6 || !(body.questions?.length >= 35)) throw new WeekError('empty', `${week} 문제가 비었거나 모양이 다릅니다.`)
  return parse(body)
}

const site = `https://www.genrank.com/${t('ko-kr', 'en-us', 'ja-jp')}`
export const HOME = site
export const pageOf = (q: Question) => `${site}/q/${q.url}`
export const brandOf = (q: Question, name: string) => (q.links?.[name] ? `${site}/e/${encodeURIComponent(q.links[name])}` : null)
