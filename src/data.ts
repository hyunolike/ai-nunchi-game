import raw from './data.json'
import { question, type Question } from './rules'

/** GenRank.com이 잰 AI 답변. scripts/build-data.mjs가 만든다. 손으로 고치지 않는다. */
export const WEEK = raw.week
export const AI_FULL = raw.names
export const AI_NAMES = ['Claude', 'Gemini', 'GPT-6', '구글', '네이버', '브리핑']
export const QUESTIONS: Question[] = raw.questions.map(q => question(q.text, q.answers, q.duds, q.slug))
export const pageOf = (q: Question) => `https://www.genrank.com/ko-kr/q/${q.url}`
