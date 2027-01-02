import { MANY, PICKS, fill, type Item, type Office, type Old } from './office.ts'
import { origin, weekName } from './slam-home.ts'
import { josa } from './words.ts'

/** 탕비실 채우기의 첫 선반. 화면과 첫 HTML(scripts/build-pages.mjs)이 함께 쓴다. */
export const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
export const TITLE = '탕비실 채우기'
export type Mood = 'idle' | 'happy' | 'sad'
export const art = (d: Office, i: Old, mood: Mood = 'idle') => `/art/food-${d.asked[i.ask].art}${d.asked[i.ask].art === 'bag' ? `-${parseInt(i.id, 36) % 4}` : ''}-${mood}.webp`
export const word = (d: Office, i: Old) => esc(d.asked[i.ask].word)
export const face = (d: Office, i: Old & Pick<Item, 'pic'>, mood: Mood = 'idle') => `${i.pic ? `<span class="photo"><img src="/food/${i.pic.file}" alt="" width="72" height="72"><img class="who" src="${art(d, i, mood)}" alt="" width="36" height="40"></span>` : `<img class="who" src="${art(d, i, mood)}" alt="" width="72" height="80">`}<b${i.name.length > 9 || i.name.split(' ').some(w => w.length > 4) ? ' class="long"' : ''}>${esc(i.name)}</b><small>${word(d, i)}</small>`
/** 선반의 한 칸. 위를 누르면 고르고, 아래 꼬리표를 누르면 AI의 답을 본다. */
const slot = (d: Office, i: Item, on: boolean, off: boolean) => `<div class="slot"><button class="pick" data-id="${i.id}" aria-pressed="${on}"${off ? ' disabled' : ''}>${face(d, i, on ? 'happy' : 'idle')}</button><button class="tag" data-look="${i.id}" aria-haspopup="dialog" aria-label="${esc(i.name)}, AI ${i.n}곳이 말함, 자세히"${off ? ' disabled' : ''}><span>AI ${i.n}곳</span></button></div>`
export const chips = (d: Office, on: string[], off = false) => `<div class="chips" role="group" aria-label="선반에 둘 종류">${d.kinds.map(k => `<button data-kind="${k.id}" aria-pressed="${on.includes(k.id)}"${off ? ' disabled' : ''}>${esc(k.name)}</button>`).join('')}</div>`
export function shelves(d: Office, shelf: string[], picks: string[] = [], off = false) {
  const items = shelf.flatMap(id => d.items.find(i => i.id === id) ?? []), part = (name: string, about: string, l: Item[]) => (l.length ? `<h2>${name} <small>${about}</small></h2><div class="shelf">${l.map(i => slot(d, i, picks.includes(i.id), off)).join('')}</div>` : '')
  return part('무난한 것', '여러 AI가 말함. 살아남으면 1점', items.filter(i => i.n >= MANY)) + part('새로운 것', 'AI 한 곳만 말함. 살아남으면 발굴 2점', items.filter(i => i.n < MANY))
}
/** 지금 어디까지 왔는지. 고르기, 투표, 개표 가운데 하나가 켜진다. */
export const steps = (now: number) => `<ol class="steps" aria-label="진행">${['고르기', '투표', '개표'].map((t, k) => `<li${k === now ? ' aria-current="step"' : k < now ? ' class="past"' : ''}>${k + 1} ${t}</li>`).join('')}</ol>`
/** 신입 고양이와 말풍선 */
export const talk = (t: string, mood: 'happy' | 'shock' | 'bored' = 'happy') => `<div class="talk"><img src="/art/cat-${mood}.webp" alt="" height="96"><p>${t}</p></div>`
/** 고른 간식이 줄을 서는 쟁반과 다음 단추 */
export const tray = (d: Office, picks: Old[]) => `<div class="tray" aria-hidden="true">${Array.from({ length: PICKS }, (_, k) => `<i${k === picks.length - 1 ? ' class="new"' : ''}>${picks[k] ? `<img src="${art(d, picks[k], 'happy')}" alt="" width="36" height="40">` : k + 1}</i>`).join('')}</div><button id="pass"${picks.length === PICKS ? '' : ' disabled'}>${picks.length === PICKS ? '주문서 내기!' : `${PICKS - picks.length}개 더 골라 주세요`}</button>`
export function news(d: Office) {
  const m = d.moves[0]; if (!m) return ''
  return `<div class="news"><b>이번 주 먹을거리 소식</b><p>「${esc(m.name)}」${josa(m.name, '을', '를')} 말한 AI <span class="keep">${m.from}곳 → ${m.to}곳</span></p><p class="do">${origin(d, m.asked)}</p></div>`
}
export function source(d: Office) {
  return `<p class="src">가격과 알레르기 정보는 없습니다. 사기 전에 포장지를 확인하세요.<br>${weekName(d.week)}, AI ${d.models}곳에 먹을거리 질문 ${d.asked.length}개를 물은 답입니다. 사무실을 물은 질문은 과자 하나이고, 나머지는 일반 질문입니다. 파는 곳, 묶음 상품, 한글이 없거나 너무 긴 이름 ${d.dropped}개는 뺐습니다.</p><details class="src"><summary>출처: GenRank.com 질문 ${d.asked.length}개 원문</summary>${d.asked.map((q, k) => `<p>${origin(d, k, q.text)}</p>`).join('')}</details><p class="src">포장 사진(여백만 잘라 냄): <a href="https://www.data.go.kr/data/15033307/openapi.do" target="_blank" rel="noopener">한국식품안전관리인증원 제품이미지</a>(공공데이터포털). 지금 포장과 다를 수 있습니다.</p>`
}
export const START = ['snack']
/** 시작 화면. 첫 HTML과 같다. rank는 지금 직급, more는 기다리는 투표가 있을 때의 단추다. */
export const start = (d: Office, rank: string, more = '', off = false) => `<h1>${TITLE}</h1>${talk('오늘 첫 출근인데<br>간식 주문을 맡았어요!')}<ol class="how"><li><span><b>간식 ${PICKS}개</b>를 골라요</span></li><li><span>동료가 <b>싫은 것</b>을 빼요</span></li><li><span>살아남으면 <b>승진!</b></span></li></ol><button id="start"${off ? ' disabled' : ''}>게임 시작</button>${more}${rank}<hr><details class="src"><summary>이번 주 간식 후보 보기</summary>${shelves(d, fill(d, START, 1), [], true)}</details>${news(d)}${source(d)}`
export const first = (d: Office) => `<div class="head"><a href="/">AI 눈치게임</a></div><section class="sheet office">${start(d, '<p class="rank">지금 직급 <b>인턴</b></p>', '', true)}</section>`
