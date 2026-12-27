import type { Lang } from './lang'
/** 첫 화면에 거는 이번 주 발견. 게임과 정적 페이지(scripts/build-pages.mjs)가 함께 쓴다. */
export type Spot = { slug: string; text: string; of: number }

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const day = (week: string) => `${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주`

/** 게임에 나오지 않는 질문을 먼저 고른다. 답을 미리 알려 주지 않기 위해서다. */
export const pickSpot = (spots: Spot[], playable: Set<string>, soon: Set<string> = playable) => spots.find(s => !playable.has(s.slug)) ?? spots.find(s => !soon.has(s.slug))

/** 언제, 몇 곳에 물은 답인지를 먼저 적는다. 작은 화면에서도 근거가 잘리지 않게 하기 위해서다. */
const box = (title: string, href: string, out: boolean, text: string, from: string) => `<section class="spot"><h2>${title}</h2><p><a href="${href}"${out ? ' target="_blank" rel="noopener"' : ''}>${esc(text)}</a></p><p class="from">${from}</p></section>`
export const spotBox = (s: Spot, week: string, lang: Lang = 'ko') => {
  const slug = esc(s.slug), page = (at: string) => `https://www.genrank.com/${at}/q/${slug}`
  if (lang === 'en') return box('Did you know?', page('en-us'), true, s.text, `AI answers measured the week of ${week}. Source: GenRank.com`)
  if (lang === 'ja') return box('知ってた？', page('ja-jp'), true, s.text, `AIの回答の測定週：${week}。出典：GenRank.com`)
  return box(`이번 주 발견: ${day(week)}, AI ${s.of}곳의 답`, `/q/${slug}/`, false, s.text, `출처: <a href="${page('ko-kr')}" target="_blank" rel="noopener">이 질문의 GenRank.com 원문</a>`)
}

/** scripts/films.mjs가 센 것. gap은 AI가 말한 작품 사이에서 가장 오래 비어 있는 기간이다. */
export type Films = { week: string; slug: string; models: number; gap: { from: number; to: number; years: number }; inCanon: number }
/** 첫 화면에 앞세우는 발견. 100선의 편수는 페이지에서 맞히는 문제라 여기서 알려 주지 않는다. */
export const gapBox = ({ week, slug, models, gap }: Films) => `<section class="spot gap"><h2>AI ${models}곳에게 물은 한국 영화 최고작</h2><p><a href="/gap/">${gap.from}년부터 ${gap.to}년까지<br>${gap.years}년 동안 한 편도 없어요</a></p><p class="from">전문가가 뽑은 100선에는 몇 편일까요? ${day(week)}, 출처: <a href="https://www.genrank.com/ko-kr/q/${esc(slug)}" target="_blank" rel="noopener">GenRank.com 원문</a></p></section>`
