/** 첫 화면에 거는 이번 주 발견. 게임과 정적 페이지(scripts/build-pages.mjs)가 함께 쓴다. */
export type Spot = { slug: string; text: string; of: number }

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const day = (week: string) => `${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주`

/** 게임에 나오지 않는 질문을 먼저 고른다. 답을 미리 알려 주지 않기 위해서다. */
export const pickSpot = (spots: Spot[], playable: Set<string>, soon: Set<string> = playable) => spots.find(s => !playable.has(s.slug)) ?? spots.find(s => !soon.has(s.slug))

/** 언제, 몇 곳에 물은 답인지를 먼저 적는다. 작은 화면에서도 근거가 잘리지 않게 하기 위해서다. */
export const spotBox = (s: Spot, week: string, en = false) => en ? `<section class="spot"><h2>Did you know?</h2><p><a href="https://www.genrank.com/en-us/q/${esc(s.slug)}" target="_blank" rel="noopener">${esc(s.text)}</a></p><p class="from">AI answers measured the week of ${week}. Source: GenRank.com</p></section>` : `<section class="spot"><h2>이번 주 발견: ${day(week)}, AI ${s.of}곳의 답</h2><p><a href="/q/${esc(s.slug)}/">${esc(s.text)}</a></p><p class="from">출처: <a href="https://www.genrank.com/ko-kr/q/${esc(s.slug)}" target="_blank" rel="noopener">이 질문의 GenRank.com 원문</a></p></section>`
