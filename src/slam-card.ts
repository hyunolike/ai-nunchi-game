import { GRADES, grade, type Card } from './slam'

/** 판이 끝나면 받는 증명서. 기울이고 뒤집는 카드와, 모아서 다는 엠블럼을 그린다. */
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
export const man = (v: number) => { const m = Math.round(v / 1e4), e = Math.floor(m / 1e4); return e ? `${e}억${m % 1e4 ? ` ${(m % 1e4).toLocaleString('ko')}만` : ''}` : `${m.toLocaleString('ko')}만` }
const weekOf = (w: string) => { const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주` }
const stars = (k: number) => '★'.repeat(k + 1)
/** 가장 나중에 잡은 로봇이 주인공이다. 아직 못 잡았으면 첫 상대가 나온다. */
const hero = (c: Card) => c.beat.at(-1) ?? 4
/** 하나도 못 잡았으면 이겼다고 하지 않는다. */
const proof = (c: Card) => (c.beat.length ? 'AI를 이긴 증명서' : 'AI에게 도전한 증명서')
const rows = (c: Card): [string, string][] => [['잡은 로봇', `${c.beat.length} / 6`], ['AI가 놓친 영화', `${c.films}편 찾음`], ['관객 합계', `${man(c.sum)} 명`], ['최고 한 방', c.best ? `「${c.best}」` : '없음']]

export function cardHtml(c: Card, open: boolean, k = grade(c.beat.length)) {
  const x = GRADES[k]
  return `<button id="card" class="card g${k}${open ? ' open' : ''}" aria-label="${open ? `${x.name} 카드, ${x.title}. ${esc(rows(c).map(r => r.join(' ')).join(', '))}` : '카드 뒤집기'}"><span class="tilt"><span class="turn">${[-2, 0, 2].map(z => `<span class="core" style="--z:${z}px"></span>`).join('')}<span class="face"><span class="foil"></span><span class="in"><span class="name">${x.title}<i>${stars(k)}</i></span><span class="art"><img class="hero" src="/art/robot-${hero(c)}.webp" alt="">${c.beat.length > 1 ? `<span class="row">${c.beat.slice(0, -1).map(i => `<img src="/art/robot-${i}.webp" alt="">`).join('')}</span>` : ''}<span class="foil"></span></span><dl>${rows(c).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><span class="foot">${weekOf(c.week)} 답변, 출처: GenRank.com</span></span><span class="glare"></span></span><span class="face back"><b>로봇 여섯 잡기</b><img src="/art/robot-${hero(c)}.webp" alt=""><span>${proof(c)}</span></span></span></span></button>`
}
/** 손가락이나 마우스를 따라 기울고, 누르면 뒤집힌다. 세로로 밀면 화면이 그대로 넘어간다. */
export function wireCard(card: HTMLElement, flipped: (first: boolean) => void) {
  let from: [number, number] | null = null, moved = false, first = !card.classList.contains('open')
  const label = card.getAttribute('aria-label')!
  const lean = (e: PointerEvent) => { const b = card.getBoundingClientRect(), at = (v: number) => `${Math.min(1, Math.max(0, v)).toFixed(3)}`; card.classList.add('held'); card.style.setProperty('--x', at((e.clientX - b.left) / b.width)); card.style.setProperty('--y', at((e.clientY - b.top) / b.height)) }
  const rest = () => { from = null; card.classList.remove('held'); card.style.setProperty('--x', '.5'); card.style.setProperty('--y', '.5') }
  card.onpointerdown = e => { from = [e.clientX, e.clientY]; moved = false; card.setPointerCapture(e.pointerId); lean(e) }
  card.onpointermove = e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) moved = true; if (from || e.pointerType === 'mouse') lean(e) }
  card.onpointerup = e => { if (e.pointerType !== 'mouse') rest(); else from = null }
  card.onpointercancel = rest; card.onpointerleave = rest
  card.onclick = e => { if (moved && e.detail) { moved = false; return } const open = card.classList.toggle('open'); flipped(first && open); if (first && open) { first = false; card.setAttribute('aria-label', label === '카드 뒤집기' ? `카드 앞면. ${card.querySelector('.in')!.textContent}` : label) } }
}

/** 등급별 엠블럼. 아직 없으면 얻는 방법을 보여 준다. */
export const emblem = (c: Card | null, k: number) => `<span class="emblem g${k}${c ? '' : ' none'}"><span>${c ? `<img src="/art/robot-${hero(c)}.webp" alt="">` : '?'}</span></span>`
export const shelf = (cards: (Card | null)[], worn: number, fresh = -1) => `<div class="shelf">${GRADES.map((x, k) => { const c = cards[k]; return `<button data-e="${k}" class="${k === fresh ? 'fresh' : ''}" ${c ? '' : 'disabled'} aria-label="${c ? `${x.name} 엠블럼, ${x.title}${k === worn ? ', 달고 있음' : ''}` : `${x.name} 엠블럼, 아직 없음`}">${emblem(c, k)}<b>${x.name}</b><small>${c ? (k === worn ? '대표' : stars(k)) : x.from ? `로봇 ${x.from}마리` : '첫 도전'}</small></button>` }).join('')}</div>`
