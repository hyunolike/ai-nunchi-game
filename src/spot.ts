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

/** scripts/tongues.mjs가 센 것. said는 그 언어로 물었을 때 이름을 말한 AI의 번호다. */
export type Tongues = { week: string; ais: string[]; questions: Record<string, { text: string; slug: string }>; titles: { name: string; said: Record<string, number[]> }[] }
/** 같은 질문을 다른 말로 물었더니 답이 달라진 발견 */
export const tongueBox = (d: Tongues) => {
  const { name, said } = d.titles[0], n = d.ais.length, full = (k: number) => (k === n ? `${n}곳 모두` : `${k}곳`)
  return `<section class="spot tongue"><h2>한국 드라마 명작을 AI ${n}곳에 물었더니</h2><p><a href="/tongues/">영어로는 ${full(said.en.length)} 「${esc(name)}」, 한국어로는 ${full(said.ko.length)}뿐</a></p><p class="from">${day(d.week)} 답변. 출처: <a href="https://www.genrank.com/ko-kr/q/${esc(d.questions.ko.slug)}" target="_blank" rel="noopener">GenRank.com 원문</a></p></section>`
}
