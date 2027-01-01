import { chosen, show, trim } from './party.ts'
import { steps } from './prize.ts'
import { isDud, seeded, type Question } from './rules.ts'
import { josa } from './words.ts'

/** 시작하기 전에도 무엇을 얻는지 알 수 있게 보여 주는 한 판의 결과. 게임과 정적 페이지(scripts/build-pages.mjs)가 함께 쓴다. */
const FIRST = 'k-dramas-popular-globally-ko', CATS = [['하늘', '●'], ['노랑', '▲'], ['분홍', '♥']] as const
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const out = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`
const tag = (p: number) => `<span class="who p${p}">${CATS[p][1]} ${CATS[p][0]}</span>`

/** 하늘과 분홍은 로봇이 가장 많이 몰린 이름을, 노랑은 아무도 고르지 않은 이름 가운데 가장 많은 AI가 말한 것을 고른다. 점수는 진짜 게임이 계산한다. */
export function sampleRound(q: Question) {
  const cut = trim(q, seeded('sample')), bots = show(cut, [], 1).ais, crowd = (i: number) => bots.filter(x => x === i).length
  const all = cut.cards.map((_, i) => i), packed = all.reduce((a, b) => (crowd(b) > crowd(a) ? b : a))
  const free = all.filter(i => !crowd(i) && !isDud(cut.cards[i])).sort((a, b) => cut.cards[b].ais.length - cut.cards[a].ais.length)[0]
  return free === undefined || crowd(packed) < 2 ? null : show(cut, [packed, free, packed], 1)
}
/** 오늘 풀 문제(soon)의 답은 미리 보여 주지 않는다. */
export function sampleBox(questions: Question[], week: string, names: string[], soon: Set<string> = new Set()): string {
  const open = questions.filter(q => q.theme === 'drama' && !soon.has(q.url ?? '')), first = open.find(q => q.url === FIRST)
  const s = [...(first ? [first] : []), ...open].map(sampleRound).find(Boolean)
  if (!s) return ''
  const q = s.question, pick = chosen([s], CATS.length), said = q.cards.find(c => c.name === pick.name)!.ais.map(k => names[k])
  const on = (i: number) => ({ cats: s.picks.flatMap((x, p) => (x === i ? [p] : [])), bots: s.ais.flatMap((x, k) => (x === i ? [k] : [])) })
  const rows = q.cards.map((c, i) => ({ c, i, ...on(i) })).filter(r => r.cats.length || r.bots.length).sort((a, b) => b.cats.length + b.bots.length - a.cats.length - a.bots.length)
  const url = `https://www.genrank.com/ko-kr/q/${esc(q.url ?? '')}`
  return `<section class="sheet sample"><h2>한 판은 이렇게 끝나요</h2><p class="lead">${esc(q.text)}</p>
<ul class="flipped">${rows.map(r => `<li><b>${named(q, r.c.name)}</b><small>AI ${r.c.ais.length}곳이 말함</small><span>${r.cats.map(tag).join('')}${r.bots.map(k => `<img src="/art/robot-${k}.webp" alt="${esc(names[k])}" loading="lazy">`).join('')}</span>${r.cats.length ? `<em>${r.cats.length + r.bots.length === 1 ? `혼자 골라서 ${s.gains[r.cats[0]]}점` : `${r.cats.length + r.bots.length}명이 몰려 ${s.gains[r.cats[0]]}점씩`}</em>` : ''}</li>`).join('')}</ul>
<section class="gift"><h2>오늘은 이거!</h2><b>${named(q, pick.name)}</b><p>${CATS[pick.by!][0]} 고양이가 골랐고, ${said.map(esc).join(', ')}${josa(said.at(-1)!, '이', '가')} 말했어요</p><div>${steps('drama', pick.name).map(x => out(x.url, x.label)).join('')}<a href="/play/?together">친구와 해 보기</a></div></section>
<p class="note">고양이 셋이 고른 것은 보기예요. 로봇이 고른 것과 AI 수는 ${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주의 진짜 답변이고, 점수는 게임과 똑같이 셌어요. 출처: ${out(url, '이 질문의 GenRank.com 원문')}</p></section>`
}
/** 작품 이름을 GenRank.com의 그 작품 페이지로 잇는다. 주소를 모르면 이름만 쓴다. */
const named = (q: Question, name: string) => (q.links?.[name] ? out(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(q.links[name])}`, esc(name)) : esc(name))

/** 게임이 쓰는 질문 가운데 몇 개. 우리 분석 페이지와 GenRank.com의 그 질문을 함께 단다. */
export function askedBox(questions: Question[], week: string, soon: Set<string> = new Set()): string {
  const list = questions.filter(q => q.theme === 'drama' && !soon.has(q.url ?? '')).slice(0, 5)
  if (!list.length) return ''
  return `<section class="sheet asks"><h2>AI에게 이렇게 물었어요</h2><ul>${list.map(q => `<li><a href="/q/${esc(q.url ?? '')}/">${esc(q.text)}</a>${out(`https://www.genrank.com/ko-kr/q/${esc(q.url ?? '')}`, 'GenRank.com 원문')}</li>`).join('')}</ul><p class="note">${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주 측정. <a href="/questions/">질문 모두 보기</a></p></section>`
}
