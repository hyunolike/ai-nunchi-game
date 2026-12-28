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

/** scripts/crowd.mjs가 센 것. known은 관객 기록이 있는 작품을 맨 먼저 권한 횟수, low는 그 가운데 관객이 가장 적은 작품이다. */
export type Crowd = { week: string; models: number; of: number; known: number; low: { value: number }; asOf: string; source: { provider: string; url: string }; asked: { slug: string; text: string }[] }
/** 첫 화면의 발견. 왜 마지막에 본 사람을 묻는지로 이어진다. 답이 되는 작품 이름은 적지 않는다. */
export const crowdBox = ({ week, models, of, known, low, asOf, source, asked }: Crowd) => {
  const out = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`, floor = Math.floor(low.value / 100_000) * 10
  return `<section class="spot gap"><h2>AI가 맨 먼저 권한 한국 영화는 이미 많이 본 작품이었어요</h2><ul><li><span>${floor}만 명 넘게 본 작품</span><em>${of}번 가운데 적어도 <b>${known}번</b></em><i style="--w:${known / of}"></i></li></ul><p>우리 중 누가 봤는지는 AI도 몰라요.<br>그래서 마지막에 손으로 물어봐요.</p><details><summary>어떻게 셌나요?</summary><p class="from">${day(week)}, AI ${models}곳에 질문 ${asked.length}개를 물어 맨 먼저 나온 이름을 관객 기록과 견줬어요. 기록에 없는 ${of - known}번은 세지 않았어요. 관객 수로 답이 정해지는 천만 영화 질문은 뺐어요.</p><p class="from">출처: GenRank.com ${asked.map(a => out(`https://www.genrank.com/ko-kr/q/${a.slug}`, `「${a.text}」`)).join(', ')}, ${out(source.url, source.provider)}(${asOf} 기준)</p></details></section>`
}
