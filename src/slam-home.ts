import { steps } from './prize.ts'
import type { Film } from './slam.ts'
import { josa } from './words.ts'

/** 로봇 여섯 잡기의 첫 화면에서 기록과 상관없는 부분. 게임과 첫 HTML(scripts/build-pages.mjs)이 함께 쓴다. */
export type Data = { week: string; models: string[]; asOf: string; source: { provider: string; url: string }; asked: { slug: string; text: string }[]; moves: { name: string; from: number; to: number; asked: number }[]; firsts: { of: number; asked: number; films: { name: string; n: number; asked: number }[] }; said: Film[]; missing: Film[] }
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const out = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`

export const TITLE = '로봇 여섯 잡기'
/** 규칙은 글 대신 실제 답 한 쌍으로 보여 준다. */
export function rule(data: Data) {
  const known = data.said.reduce((a, b) => (b.ais.length > a.ais.length ? b : a)), unsaid = data.missing.reduce((a, b) => (b.value > a.value ? b : a))
  return `<p class="big">둘 중 <b>AI가 말하지 않은 영화</b>를<br>누르세요. 로봇에게 날아갑니다!</p><div class="how"><span>${esc(known.name)}<small>AI ${known.ais.length}곳이 말함</small></span><span class="pick">${esc(unsaid.name)}<small>말한 AI 없음 ← 정답!</small></span></div>`
}
/** k번째 질문의 GenRank.com 원문 */
export const origin = (data: { asked: { slug: string; text: string }[] }, k: number, text = `「${data.asked[k].text}」 원문`) => out(`https://www.genrank.com/ko-kr/q/${data.asked[k].slug}`, text)
export const weekName = (w: string) => { const [, m, d] = w.split('-').map(Number); return `${m}월 ${d}일 주` }
/** 다시 올 이유. 지난주와 크게 달라진 답 하나를 원문과 함께 보여 준다. 견줄 수 없던 주에는 아무 말도 하지 않는다. */
export function news(data: Data) {
  const m = data.moves[0]; if (!m) return ''
  return `<div class="news"><b>지난주와 답이 달라졌어요</b><p>「${esc(m.name)}」, <span class="keep">말한 AI ${m.from}곳 → ${m.to}곳</span></p><p class="do">${origin(data, m.asked)}</p><p>정답도 매주 바뀌어요.</p></div>`
}
/** 영화를 보러 가는 길. 특정 영상이나 서비스를 고르지 않고 찾는 화면만 연다. */
export const watch = (name: string) => `<span class="do">${steps('drama', name).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(name)} ${s.label}">${s.label}</a>`).join('')}</span>`
/** 그날의 번호. 자정에 바뀐다. */
export const today = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000)
/** 게임을 하지 않아도 가져갈 한 편. 날마다 바뀐다. day를 모르는 첫 HTML에서는 관객이 가장 많은 영화를 보여 준다. */
export function pick(data: Data, day?: number) {
  const f = data.missing[(day ?? 0) % data.missing.length]
  return `<div class="find"><b>${day === undefined ? 'AI가 놓친 영화' : '오늘의 AI가 놓친 영화'}</b><p class="big">「${esc(f.name)}」</p><p>관객 <b>${Math.round(f.value / 10000).toLocaleString('ko-KR')}만 명</b>, 말한 AI <b>0곳</b></p>${watch(f.name)}<p>${day === undefined ? '날마다 한 편씩 바뀌어요.' : '내일은 다른 영화가 나와요.'} 게임에서는 한 판에 여러 편을 찾아요.</p></div>`
}
/** 이번 주 답에서 찾은 것. 첫 추천 하나가 네모 하나다. */
export function finding(data: Data) {
  const { of, asked, films } = data.firsts, sum = films.reduce((n, f) => n + f.n, 0), dots = films.flatMap((f, k) => Array<number>(f.n).fill(k))
  return `<div class="finding"><b>AI의 첫 추천은 ${films.length}편에 몰렸어요</b><p>한국 영화를 ${asked}가지로 물었더니 첫 추천 <span class="keep">${of}번 중 ${sum}번</span>이 이 영화들이었어요.</p><p class="dots" aria-hidden="true">${Array.from({ length: of }, (_, k) => `<i${k < sum ? ` class="d${dots[k]}"` : ''}></i>`).join('')}</p><ul class="tops">${films.map((f, k) => `<li><i class="d${k}" aria-hidden="true"></i>${origin(data, f.asked, `${f.name} ${f.n}번`)}</li>`).join('')}</ul><p>그런데 관객 상위 100편 중 <b>${data.missing.length}편</b>${josa(`${data.missing.length}편`, '은', '는')} 아무 AI도 말하지 않았어요.</p><p class="do"><a href="/map/">${data.missing.length}편 모두 보기</a></p></div>`
}
export function source(data: Data) {
  return `<p class="src">${weekName(data.week)}, AI ${data.models.length}곳에 한국 영화 질문 ${data.asked.length}개를 물은 답입니다. 말하지 않았다고 AI가 틀렸다는 뜻은 아닙니다.<br>출처: GenRank.com ${data.asked.map((q, k) => origin(data, k, `「${q.text}」`)).join(', ')}<br>관객 수: ${out(data.source.url, data.source.provider)} (${data.asOf} 기준)</p>`
}
const door = (to: string, art: string, name: string, about: string) => `<a href="${to}"><img src="/art/${art}.webp" alt="" width="48" height="48"><span><b>${name}</b><small>${about}</small></span></a>`
/** 안쪽 메뉴. 전에 첫 화면에 있던 놀이는 모두 /play/에 있다. */
export const menu = `<nav class="menu" aria-label="다른 놀이와 분석"><h2>다른 놀이</h2>${
  door('/play/', 'cat-happy', '본 영화 지우기', '안 본 영화를 찾아요. 미니카와 땅따먹기도 여기 있어요')}${
  door('/play/?together', 'robot-3', '손가락 눈치게임', '폰 하나로 1명부터 4명까지')}<h2>AI의 답 알아보기</h2>${
  door('/map/', 'st-star', '안 본 영화 지도', 'AI가 말하지 않은 흥행작을 모두 봐요')}${
  door('/twin/', 'robot-1', '나와 가장 닮은 AI는?', '질문 8개에 답하면 찾아 드려요')}${
  door('/insights/', 'st-trophy', 'AI 답에서 찾은 것', '먼저 맞혀 보고 확인해요')}<p class="links"><a href="/weekly/">주간 분석</a><a href="/questions/">질문 모음</a><a href="/about-data/">계산식</a><a href="https://github.com/hyunolike/ai-nunchi-game" target="_blank" rel="noopener">GitHub</a><a href="/en/" lang="en" hreflang="en">English</a><a href="/ja/" lang="ja" hreflang="ja">日本語</a></p></nav>`
/** 둘째 놀이. 시작 단추 바로 아래에 나란히 크게 둔다. */
export const office = `<div class="duo"><small>동료와 함께</small><h2>탕비실 채우기</h2><p>신입이 고른 간식,<br>동료 <b>절반</b>이 빼면 탈락!</p><div class="line" aria-hidden="true">${[['bag-0', 'happy'], ['choco', 'sad'], ['cookie', 'happy'], ['cup', 'happy'], ['jelly', 'sad']].map(([f, m]) => `<span${m === 'sad' ? ' class="x"' : ''}><img src="/art/food-${f}-${m}.webp" alt="" width="72" height="80"></span>`).join('')}</div><a href="/office/">간식 고르러 가기</a></div>`
/** 아직 기록이 없는 사람에게 상대 여섯을 보여 준다. */
export const crew = (data: Data) => `<div class="robots">${data.models.map((m, k) => `<img src="/art/robot-${k}.webp" alt="${esc(m)}" width="224" height="200" style="height:auto">`).join('')}</div>`
export const sound = (muted: boolean, ready = true) => `<button id="sound" class="sub" aria-pressed="${!muted}"${ready ? '' : ' disabled'}>소리 ${muted ? '꺼짐' : '켜짐'}</button>`
/** 처음 온 사람이 보는 화면. 게임이 켜지기 전에는 단추를 누를 수 없다. */
export const first = (data: Data) => `${sound(false, false)}<section class="sheet home"><h1>${TITLE}</h1>${crew(data)}${rule(data)}<button id="go" disabled>시작하기</button>${office}${pick(data)}${finding(data)}${news(data)}<hr>${source(data)}</section>${menu}`
