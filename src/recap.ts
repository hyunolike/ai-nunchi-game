import { AIS, busted, colorOf, isDud, points, type Round } from './rules'
import { bestLine, focus, lesson, replay } from './insight'
import { josa } from './words'
import { AI_NAMES, brandOf, pageOf } from './data'

export const COLOR = ['다홍', '노랑', '하늘', '청록'], MARK = ['♥', '▲', '●', '■']
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
export const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`
const art = `${import.meta.env.BASE_URL}art/`
export const face = (k: number) => `<img src="${art}${k < 0 ? 'me' : `robot-${k}`}.webp" alt="${k < 0 ? '나' : AI_NAMES[k]}">`
const mark = (i: number) => `<i class="chip c${colorOf(i)}">${MARK[colorOf(i)]}</i>`
export const weekText = (week: string) => `${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주`

/** 그때 볼 수 있던 단서로 하는 한 문장 복기 */
export function lessonText(r: Round) {
  const x = lesson(r, colorOf)
  if (!x) return ''
  const name = (i: number, a: string, b: string) => `「${esc(r.question.cards[i].name)}」${mark(i)}${josa(r.question.cards[i].name, a, b)}`, color = COLOR[colorOf(x.me)]
  const instead = x.missed > 0 ? ` ${name(x.better, '이었다면', '였다면')} 이 차례에 ${x.top}점.` : ''
  if (x.dud) return `${name(x.me, '은', '는')} 꽝! ${x.near ? `${color}을 노린 AI가 ${x.near}곳 있었지만 다른 ${color} 딱지였어요.` : `그때 ${color}을 노린 AI는 하나도 없었어요.`}${instead}`
  if (x.missed <= 0) return `${r.turns.length > 1 ? '차례마다' : '이번 차례에'} 가장 좋은 딱지를 골랐어요. 눈치 만점!`
  if (x.people > 1) return `${color}을 노린 AI가 ${x.near}곳이었는데 뛰어들어 ${x.people}명이 나눴어요.${instead}`
  return `${name(x.me, '은', '는')} 혼자 골랐지만 별이 적었어요.${instead}`
}

const brand = (r: Round, n: string) => { const url = brandOf(r.question, n); return url ? link(url, esc(n)) : esc(n) }

/** 판이 끝난 뒤 펼치는 복기 종이 */
export function recap(r: Round, week: string) {
  const q = r.question, said = q.said ?? q.answers, f = focus(said), best = bestLine(r), mine = points(r)
  const ticket = new Set(q.cards.map(c => c.name)), quiet = said.filter(l => !l?.length).length
  const bars = f.groups.map(g => `<li><span class="who">${g.ais.map(face).join('')}</span><span class="name">${brand(r, g.name)}</span><b>${g.ais.length}곳</b></li>`).join('')
  const order = said.map((l, k) => `<tr><th scope="row">${face(k)}<span>${AI_NAMES[k]}</span></th><td>${l?.length ? `<ol>${l.slice(0, 6).map(n => `<li${ticket.has(n) ? '' : ' class="off"'}>${esc(n)}</li>`).join('')}</ol>${l.length > 6 ? `<small>외 ${l.length - 6}개</small>` : ''}` : '<small>이름을 말하지 않음</small>'}</td></tr>`).join('')
  const turns = replay(r).map((t, n) => `<div class="turn"><p>${n + 1}번째 차례에 고를 수 있던 딱지</p><ul>${t.gains.map((g, i) => ({ g, i })).filter(x => x.g !== null).sort((a, b) => b.g! - a.g! || a.i - b.i).map(({ g, i }) => `<li class="${i === t.me ? 'me' : ''}">${mark(i)}<span>${esc(q.cards[i].name)}</span><em style="--w:${g! / Math.max(1, t.top)}"></em><b>${isDud(q.cards[i]) ? '꽝' : `${g}점`}</b></li>`).join('')}</ul></div>`).join('')
  return `<section class="recap" aria-label="이 판 복기">
    <h3>이 판 복기</h3>
    <p class="lesson">${lessonText(r)}</p>
    <h4>AI가 가장 먼저 말한 이름 <small>${f.n > 1 ? `답한 ${f.of}곳 중 <b>${f.n}곳</b>이 같은 이름` : `답한 ${f.of}곳이 <b>모두 다른</b> 이름`}${quiet ? `, ${quiet}곳은 이름 없음` : ''}</small></h4>
    <ul class="focus" style="--n:${f.n}">${bars}</ul>
    <p class="best">답을 다 알았다면 <b>${best.score}점</b>: ${best.picks.map(i => `${esc(q.cards[i].name)}${mark(i)}`).join(' → ')} <small>나는 ${busted(r) ? '꽝, ' : ''}${mine}점</small></p>
    <details><summary>AI가 말한 순서와 차례별 점수</summary>
      <table class="order"><caption>답변에 나온 순서. 흐린 이름은 딱지로 나오지 않았어요.</caption><tbody>${order}</tbody></table>
      ${turns}
      <p class="note">차례별 점수는 그 차례에 AI 6곳이 고른 것을 그대로 두고 내 딱지만 바꿔 계산했어요. 별은 그 이름을 말한 AI 수, 혼자면 별×2, 겹치면 별÷사람 수(버림, 최소 1점)${r.boost > 1 ? ', 마지막 판은 모두 2배' : ''}.</p>
    </details>
    <p class="note">${weekText(week)} · 질문 1개를 AI ${AIS}곳에 한 번씩 물은 답 · ${link(pageOf(q), 'GenRank.com 원문')} · <a href="/q/${q.url}/">이 질문 더 보기</a></p>
  </section>`
}
