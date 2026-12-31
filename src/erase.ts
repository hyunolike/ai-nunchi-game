import { steps } from './prize.ts'
import { seenBefore, remember, unsee } from './seen.ts'
import { josa } from './words.ts'

/** 첫 화면의 「본 영화 지우기」. scripts/firsts.mjs가 센 값을 게임과 정적 페이지(scripts/build-pages.mjs)가 함께 쓴다. */
type Film = { name: string; s: string | null; page: boolean }
export type Firsts = { week: string; models: number; of: number; films: (Film & { n: number; ais: number[]; asked: string[] })[]; fresh: Film[]; asked: { slug: string; text: string }[]; missing: { of: number; questions: number; asOf: string; source: { provider: string; url: string }; films: { name: string; value: number }[] } }
/** 처음에 보여 주는 편수. 나머지는 펼쳐서 본다. */
export const SHOWN = 8

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const out = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`
export const day = (week: string) => `${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주`
/** 한국 영화 질문을 모두 모은 GenRank.com의 분야 페이지. 첫 화면의 숫자는 이 질문들의 답을 센 것이다. */
const FIELD = 'https://www.genrank.com/ko-kr/c/content-film-korean'
/** 우리 작품 페이지가 있으면 그리로, 없으면 GenRank.com의 그 작품으로 간다. */
const about = (f: Film) => (f.page && f.s ? `<a href="/t/${encodeURIComponent(f.s)}/">${esc(f.name)}</a>` : f.s ? out(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(f.s)}`, f.name) : esc(f.name))

/** seen은 여기서 지운 편수, hit는 그 영화들이 차지한 첫 추천 횟수, next는 관객이 많은데 AI가 말하지 않은 영화 가운데 안 본 첫째, left는 새로 나온 영화 가운데 안 본 편수다. */
export function tally(d: Firsts, seen: Set<string>) {
  const mine = d.films.filter(f => seen.has(f.name))
  return { seen: mine.length + d.missing.films.filter(f => seen.has(f.name)).length, hit: mine.reduce((n, f) => n + f.n, 0), of: d.of, next: d.missing.films.find(f => !seen.has(f.name)) ?? null, left: d.fresh.filter(f => !seen.has(f.name)).length }
}
export const man = (n: number) => `${Math.round(n / 1e4).toLocaleString('ko-KR')}만 명`
const chip = (f: Film, on: boolean, n?: number) => `<li><button data-film="${esc(f.name)}" aria-pressed="${on}"><b>${esc(f.name)}</b>${on && n ? `<small>${n}번</small>` : ''}</button></li>`

/** 찾은 영화 한 편의 근거. AI가 권한 영화면 그 질문의 원문으로, 말하지 않은 영화면 관객 기록과 견준 답으로 간다. */
export const sourceOf = (d: Firsts, f: { asked: string[] }) => (f.asked.length
  ? `${day(d.week)} 답변, 출처: GenRank.com ${d.asked.filter(a => f.asked.includes(a.slug)).map(a => out(`https://www.genrank.com/ko-kr/q/${a.slug}`, `「${a.text}」`)).join(', ')}`
  : `출처: 관객 ${out(d.missing.source.url, d.missing.source.provider)}, ${day(d.week)} 답변 ${out(FIELD, 'GenRank.com 한국 영화')}`)
export const shareText = (name: string, why: string) => `오늘은 「${name}」 보자! ${why}.\n볼 수 있는 곳: ${steps('drama', name)[0].url}`
/** 「볼래요」를 누르면 여는 칸. 여기서 바로 볼 곳을 찾거나 친구에게 보낸다. */
const tonight = (d: Firsts, f: { name: string; value: number }) => `<div class="gift"><h2 id="tonight-name">오늘은 이거!</h2><b>${esc(f.name)}</b><p>${man(f.value)}이 봤지만 AI ${d.models}곳이 말하지 않았어요</p><p class="src">${sourceOf(d, { asked: [] })}</p><div>${steps('drama', f.name).map(x => out(x.url, x.label)).join('')}<button id="tell">친구에게 보내기</button></div><p id="told" role="status"></p></div><button id="shut" class="line">닫기</button>`

/** 누른 결과. 자리를 미리 잡아 두어 누를 때 아래 단추가 움직이지 않는다. */
function mineBox(d: Firsts, seen: Set<string>) {
  const t = tally(d, seen)
  if (!t.seen) return `<p>본 영화를 눌러 지워 보세요.</p><p class="to">관객은 많은데 AI ${d.models}곳이 말하지 않은 영화를 찾아 드려요.</p>`
  const told = `<p>첫 추천 ${t.of}번 중 <b>${t.hit}번</b>은 본 영화예요</p>`
  if (!t.next) return `${told}<p class="to">AI가 말하지 않은 영화까지 모두 봤어요! 다른 작품은 아래 게임에서 찾아요.</p>`
  const name = esc(t.next.name)
  return `${told}<div class="next-film"><p><small>AI가 말하지 않은 <i>${man(t.next.value)} 영화</i></small><b>「${name}」</b></p><button id="saw" data-saw="${name}" aria-label="「${name}」 봤어요">봤어요</button><button id="want" aria-label="「${name}」 볼래요">볼래요</button></div>`
}
const from = (d: Firsts) => `<p class="from">${day(d.week)}, AI ${d.models}곳에 질문 ${d.asked.length}개를 물어 맨 먼저 나온 이름 ${d.of}번을 셌어요. 관객 수로 답이 정해지는 천만 영화 질문은 뺐어요. 많이 나왔다는 뜻이지 더 좋다는 뜻은 아니에요.</p><p class="from">출처: GenRank.com ${d.asked.map(a => out(`https://www.genrank.com/ko-kr/q/${a.slug}`, `「${a.text}」`)).join(', ')}</p>`

/** 관객이 많은데 AI가 말하지 않은 영화의 편수. 첫 HTML과 첫 화면 아래가 같은 말을 쓴다. */
const lost = (d: Firsts) => `관객이 많은 한국 영화 ${d.missing.of}편 중 <b>${d.missing.films.length}편</b>은 이번 주 AI ${d.models}곳의 답에 없었어요.`
const lostFrom = (d: Firsts) => `<p class="from">관객이 많은 한국 영화는 ${out(d.missing.source.url, d.missing.source.provider)}(${d.missing.asOf}에 받음)의 2003년 이후 개봉작에서 위 ${d.missing.of}편을 골랐어요. ${day(d.week)}, 한국 영화 질문 ${d.missing.questions}개의 어느 답에도 없으면 말하지 않은 것으로 셌어요. 최고작이나 로맨스를 물은 질문이라 AI가 틀렸다는 뜻은 아니에요.</p>`
/** seen이 null이면 스크립트가 켜지기 전에 읽는 첫 HTML이다. 단추 대신 작품 주소를 건다. */
export function eraseBox(d: Firsts, seen: Set<string> | null): string {
  const top = d.films.slice(0, 3), sum = top.reduce((n, f) => n + f.n, 0), last = top.at(-1)!.name
  const fact = `첫 추천 ${d.of}번 가운데 <b>${sum}번</b>이 ${top.map(f => `「${esc(f.name)}」`).join(', ')}${josa(last, '이었어요', '였어요')}.`
  const head = '<h2 id="erase">이 중에 본 영화는?</h2>'
  const src = `<a class="src" href="${FIELD}" target="_blank" rel="noopener" aria-label="${day(d.week)} 한국 영화 답변, GenRank.com 원문">${Number(d.week.slice(5, 7))}/${Number(d.week.slice(8))} 주 원문</a>`
  if (!seen) return `<section class="erase" aria-labelledby="erase">${head}<p>본 영화를 지우면, 관객은 많은데 AI ${d.models}곳이 말하지 않은 영화를 찾아 드려요.</p><p>${lost(d)} 관객이 많은 순서로 ${d.missing.films.slice(0, 5).map(f => `「${esc(f.name)}」 ${man(f.value)}`).join(', ')}이에요. <a href="/map/">안 본 영화 지도에서 모두 보기</a></p><p>AI ${d.models}곳에 한국 영화를 골라 달라고 했더니 ${fact}</p><ul class="told-films">${d.films.map(f => `<li>${about(f)} <small>${f.n}번${f.s ? ` ${out(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(f.s)}`, 'GenRank.com 원문')}` : ''}</small></li>`).join('')}</ul>${d.fresh.length ? `<p>지난주 답에 없던 영화 ${d.fresh.length}편: ${d.fresh.map(about).join(', ')}</p>` : ''}${from(d)}${lostFrom(d)}</section>`
  return `<section class="erase" aria-labelledby="erase"><div class="ask-row">${head}${src}</div><ul class="films">${d.films.slice(0, SHOWN).map(f => chip(f, seen.has(f.name), f.n)).join('')}</ul><div class="mine" role="status">${mineBox(d, seen)}</div><dialog id="tonight" aria-labelledby="tonight-name"></dialog></section>`
}
/** 첫 화면의 아래쪽. 나머지 영화와 이번 주에 새로 나온 영화, 센 방법을 펼쳐 본다. */
export function moreBox(d: Firsts, seen: Set<string>): string {
  const t = tally(d, seen), rest = d.films.slice(SHOWN), top = d.films.slice(0, 3)
  const fresh = d.fresh.length ? `<h2>이번 주 AI가 새로 말한 영화 ${d.fresh.length}편</h2><p id="fresh-left">${freshText(t.left)}</p><details data-more="fresh"><summary>새 영화 보고 지우기</summary><ul class="films">${d.fresh.map(f => chip(f, seen.has(f.name))).join('')}</ul><p class="from">지난주 한국 영화 질문의 답에 없던 이름이에요. 표기가 달라 새것으로 센 이름이 있을 수 있어요.</p></details>` : ''
  return `<section class="more-films"><p class="lost">${lost(d)}</p><p class="from">${sourceOf(d, { asked: [] })}</p><a class="to-map" href="/map/">안 본 영화 지도 보기</a>${fresh}<details data-more="rest"><summary>맨 먼저 권한 영화 ${rest.length}편 더 지우기</summary><ul class="films">${rest.map(f => chip(f, seen.has(f.name), f.n)).join('')}</ul></details><details data-more="how"><summary>어떻게 셌나요?</summary><p>세 편이 ${d.of}번 가운데 ${top.reduce((n, f) => n + f.n, 0)}번을 차지했어요: ${top.map(f => `${about(f)} ${f.n}번`).join(', ')}. <a href="/t/">작품별로 보기</a></p>${from(d)}${lostFrom(d)}</details></section>`
}
const freshText = (left: number) => (left ? `아직 지우지 않은 영화가 <b>${left}편</b> 있어요.` : '모두 봤어요!')

/** 누를 때마다 그 단추와 센 값만 바꾼다. 펼친 곳과 초점은 그대로 둔다. */
export function wireErase(root: HTMLElement, d: Firsts, store: Storage | undefined, tapped: () => void = () => {}, send: (told: HTMLElement, text: string, url: string) => Promise<void> = async () => {}) {
  // 저장 공간이 막혀 있어도 이 화면에서는 지운 것이 남는다.
  const seen = seenBefore(store), count = new Map(d.films.map(f => [f.name, f.n]))
  const redraw = () => {
    const box = root.querySelector('.mine')!, held = document.activeElement?.id === 'saw'
    box.innerHTML = mineBox(d, seen)
    const saw = box.querySelector<HTMLButtonElement>('#saw')
    if (saw) saw.onclick = () => { seen.add(saw.dataset.saw!); remember(store, [saw.dataset.saw!]); redraw(); tapped() }
    const want = box.querySelector<HTMLButtonElement>('#want'), f = tally(d, seen).next, sheet = root.querySelector<HTMLDialogElement>('#tonight')!
    if (want && f) want.onclick = () => {
      sheet.innerHTML = tonight(d, f)
      sheet.querySelector<HTMLButtonElement>('#shut')!.onclick = () => sheet.close()
      sheet.querySelector<HTMLButtonElement>('#tell')!.onclick = () => void send(sheet.querySelector<HTMLElement>('#told')!, shareText(f.name, `${man(f.value)}이 봤는데 AI ${d.models}곳은 말하지 않은 영화야`), `${location.origin}/`)
      sheet.showModal()
    }
    // 단추가 새로 그려져도 자판으로 이어서 누를 수 있게 한다.
    if (held) (saw ?? root.querySelector<HTMLElement>('.erase [data-film]'))?.focus({ preventScroll: true })
  }
  redraw()
  const sheet = root.querySelector<HTMLDialogElement>('#tonight')
  if (sheet) sheet.onclick = e => { if (e.target === sheet) sheet.close() }
  root.querySelectorAll<HTMLButtonElement>('[data-film]').forEach(b => { b.onclick = () => {
    const name = b.dataset.film!, on = !seen.has(name)
    if (on) { seen.add(name); remember(store, [name]) } else { seen.delete(name); unsee(store, name) }
    // 같은 영화가 두 목록에 있으면 함께 바꾼다.
    root.querySelectorAll<HTMLButtonElement>('[data-film]').forEach(x => {
      if (x.dataset.film !== name) return
      x.setAttribute('aria-pressed', String(on))
      x.querySelector('small')?.remove()
      if (on && count.has(name)) x.insertAdjacentHTML('beforeend', `<small>${count.get(name)}번</small>`)
    })
    redraw()
    const left = root.querySelector('#fresh-left')
    if (left) left.innerHTML = freshText(tally(d, seen).left)
    tapped()
  } })
}
