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

/** scripts/films.mjs가 센 것. gap은 AI가 말한 작품 사이에서 가장 오래 비어 있는 기간이고, edge는 그 앞뒤 작품이다. */
export type Films = { week: string; slug: string; models: number; gap: { from: number; to: number; years: number }; edge: { name: string; year: number; slug: string }[]; inCanon: number; films: unknown[]; later: { week: string; of: number; said: number; films: unknown[] } }
/** 첫 화면에 앞세우는 발견. 두 목록에서 같은 시절의 작품이 몇 편인지 나란히 견주고 원문을 모두 단다. */
export const gapBox = ({ week, slug, models, gap, edge, inCanon, films, later }: Films) => {
  const out = (url: string, text: string) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`, film = (e: Films['edge'][number]) => `<span class="film-name">${out(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(e.slug)}`, `「${esc(e.name)}」`)}(${e.year})</span>`
  const row = (who: string, n: number, of: number) => `<li><span>${who}</span><em>${of}편 중 <b>${n}편</b></em><i style="--w:${n / of}"></i></li>`
  return `<section class="spot gap"><h2>AI의 한국 영화 최고작에는 ${gap.years}년이 비어 있었어요</h2><p class="span">${gap.from}~${gap.to}년에 나온 작품</p><ul>${row(`AI ${models}곳이 말한 영화`, 0, films.length)}${row('영화인 240명이 뽑은 영화', inCanon, 100)}</ul><p class="from">${film(edge[0])} 다음이 바로 ${film(edge[1])}이에요. ${day(later.week)}에 다시 물었더니 ${later.of}편 중 ${later.films.length}편이 이 시절 작품이었어요. <a href="/gap/">연도별로 보기</a></p><p class="from">${day(week)} 측정, 출처: ${out(`https://www.genrank.com/ko-kr/q/${esc(slug)}`, '「역대 최고의 한국 영화는?」 GenRank.com 원문')}, ${out('https://www.kmdb.or.kr/eng/list/detail/242/0003', '한국영상자료원 100선')}</p></section>`
}
