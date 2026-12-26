import { AIS, busted, colorOf, isDud, points, reward, type Round } from './rules'
import { bestLine, focus, lesson, replay } from './insight'
import { LANG, t as L, s as many } from './lang'
import { josa } from './words'
import { AI_NAMES, brandOf, pageOf } from './data'

export const COLOR = L(['빨강', '노랑', '파랑', '초록'], ['red', 'yellow', 'blue', 'green'], ['赤', '黄色', '青', '緑']), MARK = ['♥', '▲', '●', '■']
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
export const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`
const art = `${import.meta.env.BASE_URL}art/`
export const face = (k: number) => `<img src="${art}${k < 0 ? 'me' : `robot-${k}`}.webp" alt="${k < 0 ? L('나', 'Me', 'わたし') : AI_NAMES[k]}">`
const mark = (i: number) => `<i class="chip c${colorOf(i)}">${MARK[colorOf(i)]}</i>`
export const weekText = (week: string) => L(`${Number(week.slice(5, 7))}월 ${Number(week.slice(8))}일 주`, `the week of ${new Date(week).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`, `${Number(week.slice(0, 4))}年${Number(week.slice(5, 7))}月${Number(week.slice(8))}日の週`)

const list = (names: string[]) => (names.length < 3 ? names.map((n, i) => (i ? n : names.length > 1 ? `${n}${josa(n, '과', '와')} ` : n)).join('') : `${names[0]} 등 로봇 ${names.length}명`)

/** 처음 보는 사람도 알아듣게 푼 복기: 왜 이 점수인지와 무엇을 골랐으면 좋았는지 */
export function lessonText(r: Round) {
  const x = lesson(r, colorOf)
  if (!x) return ''
  const cards = r.question.cards, name = (i: number) => `「${esc(cards[i].name)}」`, t = r.turns[x.turn]
  const same = t.ais.flatMap((i, k) => (i === x.me ? [AI_NAMES[k]] : [])), alone = !t.ais.includes(x.better)
  if (LANG === 'ja') {
    const q = (i: number) => `「${esc(cards[i].name)}」`, better = x.missed > 0 ? ` <b>${q(x.better)}なら${alone ? 'ひとりじめで' : ''}${x.top}点でした！</b>` : ''
    if (x.dud) return `${q(x.me)}は、どのAIも挙げていません。${better}`
    if (same.length) return `${q(x.me)}は${same.length < 3 ? same.join('と') : `ロボット${same.length}体`}とかぶって、点を分け合いました。${better}`
    if (x.missed <= 0) return `${q(x.me)}をひとりじめして2倍！これ以上の答えはありませんでした。`
    return `${q(x.me)}はひとりじめでしたが、挙げたAIは${cards[x.me].ais.length}つだけでした。${better}`
  }
  if (LANG === 'en') {
    const q = (i: number) => `“${esc(cards[i].name)}”`, better = x.missed > 0 ? ` <b>${q(x.better)} would have scored ${x.top}${alone ? ', all to yourself' : ''}!</b>` : ''
    if (x.dud) return `No AI said ${q(x.me)}.${better}`
    if (same.length) return `You shared ${q(x.me)} with ${same.length < 3 ? same.join(' and ') : `${same.length} robots`}, so the points were split.${better}`
    if (x.missed <= 0) return `You had ${q(x.me)} all to yourself for double points! There was no better pick.`
    return `You had ${q(x.me)} to yourself, but only ${many(cards[x.me].ais.length, 'AI')} said it.${better}`
  }
  const instead = x.missed > 0 ? ` <b>${name(x.better)}${josa(cards[x.better].name, '을', '를')} 골랐다면 ${alone ? '혼자 ' : ''}${x.top}점!</b>` : ''
  if (x.dud) return `${name(x.me)}${josa(cards[x.me].name, '은', '는')} 어떤 AI도 말하지 않았어요.${instead}`
  if (same.length) return `${name(x.me)}에서 ${list(same)}${josa(same.length < 3 ? same.at(-1)! : '명', '과', '와')} 겹쳐서 점수를 나눴어요.${instead}`
  if (x.missed <= 0) return `${name(x.me)}${josa(cards[x.me].name, '을', '를')} 혼자 골라서 두 배! 더 좋은 답은 없었어요.`
  return `${name(x.me)}${josa(cards[x.me].name, '은', '는')} 혼자 골랐지만 말한 AI가 ${cards[x.me].ais.length}명뿐이었어요.${instead}`
}

const brand = (r: Round, n: string) => { const url = brandOf(r.question, n); return url ? link(url, esc(n)) : esc(n) }

/** 나와 친구가 이 판에서 고른 이름과 점수 */
export const side = (who: string, r: Round, won: boolean) => `<div class="${won ? 'won' : ''}"><small>${who}</small><b>${busted(r) ? L('꽝!', 'Dud!', 'ハズレ！') : L(`${points(r)}점`, many(points(r), 'pt'), `${points(r)}点`)}</b><p>${r.turns.map(t => esc(r.question.cards[t.me].name)).join('<br>')}</p></div>`

/** 판이 끝난 뒤 보여 주는 복기. 점수와 까닭, 로봇의 첫 대답만 먼저 보이고 셈은 접어 둔다. */
export function recap(r: Round, week: string, friend?: Round, extra = '') {
  const q = r.question, said = q.said ?? q.answers, f = focus(said), best = bestLine(r), mine = points(r), top = f.groups[0]
  const ticket = new Set(q.cards.map(c => c.name))
  const talk = said.map((l, k) => `<li class="${f.n > 1 && top.ais.includes(k) ? 'same' : ''}${l?.length ? '' : ' mute'}">${face(k)}<p><small>${AI_NAMES[k]}</small>${l?.length ? (l[0].length > L(16, 16, 7) ? `<span class="long">${esc(l[0])}</span>` : esc(l[0])) : L('이름은 말 안 함', 'No names', '名前なし')}</p></li>`).join('')
  const order = said.map((l, k) => `<tr><th scope="row">${face(k)}<span>${AI_NAMES[k]}</span></th><td>${l?.length ? `<ol>${l.slice(0, 6).map(n => `<li${ticket.has(n) ? '' : ' class="off"'}>${brand(r, n)}</li>`).join('')}</ol>${l.length > 6 ? `<small>${L(`외 ${l.length - 6}개`, `+${l.length - 6} more`, `ほか${l.length - 6}件`)}</small>` : ''}` : `<small>${L('이름을 말하지 않음', 'No names', '名前を挙げていません')}</small>`}</td></tr>`).join('')
  const turns = replay(r).map((t, n) => `<div class="turn"><p>${L(`${n + 1}번째에 고를 수 있던 딱지`, `Your options on pick ${n + 1}`, `${n + 1}枚目に選べた札`)}</p><ul>${t.gains.map((g, i) => ({ g, i })).filter(x => x.g !== null).sort((a, b) => b.g! - a.g! || a.i - b.i).map(({ g, i }) => `<li class="${i === t.me ? 'me' : ''}">${mark(i)}<span>${esc(q.cards[i].name)}</span><em style="--w:${g! / Math.max(1, t.top)}"></em><b>${isDud(q.cards[i]) ? L('꽝', 'Dud', 'ハズレ') : L(`${g}점`, `${g}`, `${g}点`)}</b></li>`).join('')}</ul></div>`).join('')
  return `<section class="recap" aria-label="${L('이번 판 결과', 'Round result', 'この回の結果')}">
    <h3>${busted(r) ? L('꽝! 0점', 'Dud! 0 points', 'ハズレ！0点') : L(`${mine}점 얻었어요`, `You scored ${mine}`, `${mine}点ゲット`)}</h3>
    ${reward(r) ? `<p class="extra">${L(`끝까지 성공해서 <b>보너스 ${reward(r)}점</b>을 더 받았어요`, `No duds, all the way: <b>+${reward(r)} bonus</b>`, `最後まで成功して<b>ボーナス${reward(r)}点</b>ももらいました`)}</p>` : ''}
    <p class="lesson">${lessonText(r)}</p>
    ${friend ? `<div class="duel">${side(L('나', 'You', 'わたし'), r, points(r) >= points(friend))}${side(L('친구', 'Friend', '友だち'), friend, points(friend) >= points(r))}</div>` : ''}
    ${extra}
    <h4>${L('AI들은 이렇게 대답했어요', 'What the AIs said first', 'AIはこう答えました')}</h4>
    <ul class="talk">${talk}</ul>
    <p class="most">${f.n > 1 ? L(`<b>${f.n}명</b>이 「${esc(top.name)}」부터 말했어요`, `<b>${f.n} AIs</b> said “${esc(top.name)}” first`, `<b>${f.n}つのAI</b>が最初に「${esc(top.name)}」と答えました`) : L('첫 대답이 모두 달랐어요', 'Every first answer was different', '最初の答えは全員バラバラでした')}</p>
    <details><summary>${L('자세히 보기', 'See the details', 'くわしく見る')}</summary>
      <table class="order"><caption>${L('AI가 답한 순서예요. 점선 이름은 딱지로 나오지 않았어요.', 'Names in the order each AI said them. Dotted names were not on the cards.', 'AIが挙げた順番です。点線の名前は札に出ていません。')}</caption><tbody>${order}</tbody></table>
      <p class="best">${L(`답을 다 알았다면 <b>${best.score}점</b>:`, `Best possible: <b>${best.score}</b>.`, `答えをぜんぶ知っていれば<b>${best.score}点</b>：`)} ${best.picks.map(i => esc(q.cards[i].name)).join(' → ')}</p>
      ${turns}
      <p class="note">${L(`AI 6명이 고른 것은 그대로 두고 내 딱지만 바꿔 계산했어요. 별은 그 이름을 말한 AI 수예요. 혼자 고르면 별의 2배, 겹치면 별을 사람 수로 나눠요(버림, 최소 1점)${r.boost > 1 ? '. 마지막 판은 모두 2배예요' : ''}.`, `Worked out by changing only your cards and keeping the robots’ picks. Stars show how many AIs said the name. Alone you get double the stars; shared, the stars are split (rounded down, at least 1)${r.boost > 1 ? '. The last round counts double' : ''}.`, `ロボットの選んだ札はそのままで、自分の札だけを変えて計算しました。星はその名前を挙げたAIの数です。ひとりなら星の2倍、かぶると星を人数で割ります（切り捨て、最低1点）${r.boost > 1 ? '。最後の回はすべて2倍です' : ''}。`)}</p>
      <p class="note">${L(`${weekText(week)}에 AI ${AIS}곳에 한 번씩 물은 답이에요. <a href="/q/${q.url}/">이 질문 더 보기</a>`, `Each of the ${AIS} AIs was asked once, in English, in ${weekText(week)}.`, `${weekText(week)}に、AI${AIS}つに日本語で1回ずつ聞いた回答です。`)}</p>
    </details>
    <p class="note">${L('출처:', 'Source:', '出典：')} ${link(pageOf(q), L('GenRank.com 원문', 'this question on GenRank.com', 'GenRank.comの原文'))}</p>
  </section>`
}
