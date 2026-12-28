import { AI_NAMES, pageOf, type GameSet } from './data'
import { nextStep } from './prize'
import { asOfText, found, REAL_ROUNDS, realQuestions, reveal, standing, story, type Real, type Records, type Reveal } from './real'
import { esc, face, link, weekText } from './recap'
import { sfx } from './sfx'
import { josa } from './words'

type Options = { set: GameSet; records: Records; skip: Set<string>; muted: () => boolean; sound: () => string; home: () => void; reward: (won: string[]) => string; star: { box: () => string; wire: () => void } }

/** 로봇보다 먼저 진짜 1위 맞히기. 문제와 로봇의 선택은 AI의 답에서, 순위는 공공데이터에서 온다. 하루 기록은 건드리지 않고 스티커만 준다. */
export function realGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const deal = (skip: Set<string>) => realQuestions(o.set.questions, o.records, `${Date.now()}`, skip)
  let list = deal(o.skip), turns: Reveal[] = []
  if (!list.length) { o.home(); return o.home }
  // 화면이 바뀔 때마다 제목으로 초점을 옮겨, 화면을 읽어 주는 기기에서도 바뀐 것을 안다.
  const draw = (html: string) => { app.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); $('h1').focus({ preventScroll: true }); $('#quit').onclick = o.home }
  const step = (n: number) => `${n} / ${REAL_ROUNDS}판${n === REAL_ROUNDS ? ', 점수 2배' : ''}`
  const asked = (r: Real) => `<p class="asked-ai">AI에게는 이렇게 물었어요<br>“${esc(r.question.text)}”</p>`

  function ask() {
    const r = list[turns.length], s = o.records.sources[r.source]
    draw(`<section class="party real"><div class="sheet"><p class="versus">${step(turns.length + 1)}</p><h1 tabindex="-1">${esc(s.ask)}</h1>${asked(r)}
      <div class="choices">${r.question.cards.map((c, i) => `<button data-i="${i}"><b>${esc(c.name)}</b><small>AI ${c.ais.length}곳이 말함</small></button>`).join('')}</div>
      <p class="note">1위는 6점, 6위는 1점. 로봇과 안 겹치면 2배예요.</p><div class="duo">${o.sound()}<button id="quit" class="line">그만하기</button></div></div></section>`)
    app.querySelectorAll<HTMLElement>('[data-i]').forEach(b => { b.onclick = () => open(r, Number(b.dataset.i)) })
  }

  function open(r: Real, me: number) {
    const s = o.records.sources[r.source], t = reveal(r, me, turns.length + 1 === REAL_ROUNDS ? 2 : 1), cards = r.question.cards, most = Math.max(...r.facts.map(f => f.value))
    turns.push(t)
    const sum = standing(turns), best = Math.max(...sum.ais), last = turns.length === REAL_ROUNDS
    draw(`<section class="party real shown"><div class="sheet"><p class="versus">${step(turns.length)}</p><h1 tabindex="-1">「${esc(cards[me].name)}」${josa(cards[me].name, '은', '는')} ${r.facts[me].place}위, +${t.gain}점</h1>
      <div class="story">${story(r, s, t).map(x => `<p>${esc(x)}</p>`).join('')}</div>
      <ol class="flipped">${r.facts.map((f, i) => ({ f, i })).sort((a, b) => b.f.value - a.f.value).map(({ f, i }) => `<li${i === me ? ' class="mine"' : ''}><i>${f.place}위</i><b>${esc(cards[i].name)}</b><em>${f.value.toLocaleString('ko-KR')}${s.unit}</em><u style="--w:${f.value / most}"></u><small>AI ${cards[i].ais.length}곳이 말함</small><span>${i === me ? face(-1) : ''}${t.ais.map((x, k) => (x === i ? face(k) : '')).join('')}</span></li>`).join('')}</ol>
      <p class="so">지금까지 <b>${sum.me}점</b>, 로봇 최고 ${best}점</p>
      <button id="on" class="main">${last ? '결과 보기' : '다음 판'}</button><div class="duo">${o.sound()}<button id="quit" class="line">그만하기</button></div>
      <p class="note">로봇은 이 여섯 장 가운데 가장 먼저 말한 이름을 골랐어요.<br>${weekText(o.set.week)} 답변, 출처: ${link(pageOf(r.question), 'GenRank.com 원문')}<br>${s.measure}는 ${s.about}예요.<br>${asOfText(s, r.facts[0].asOf)}, 출처: ${link(s.url, s.provider)}</p></div></section>`)
    sfx(r.facts[me].place === 1 ? 'solo' : 'dud', o.muted())
    if (!calm) $('.flipped').classList.add('pop')
    $('#on').onclick = last ? finish : ask
  }

  function finish() {
    const sum = standing(turns), pick = found(list.map((real, i) => ({ real, turn: turns[i] })))!, s = o.records.sources[pick.real.source], go = nextStep(pick.real.question.theme ?? null, pick.name)
    const table = [{ k: -1, n: sum.me }, ...sum.ais.map((n, k) => ({ k, n }))].sort((a, b) => b.n - a.n || a.k - b.k)
    draw(`<section class="party real end"><div class="sheet"><p class="versus">로봇 여섯과 겨뤄 ${sum.place}등</p><h1 tabindex="-1">${sum.me}점</h1>
      <section class="gift"><h2>오늘은 ${pick.real.question.theme === 'drama' ? '이 영화' : '여기'} 어때요?</h2><b>${esc(pick.name)}</b><p>${s.measure} ${s.of} 중 ${pick.place}위${pick.alone ? ', 로봇은 아무도 고르지 않았어요' : ''}</p><div>${link(go.url, go.label)}</div></section>
      ${o.reward(['shop', ...(turns.some((t, i) => t.me !== null && list[i].facts[t.me].place === 1) ? ['crown'] : [])])}
      <button id="more" class="main">한 번 더</button><button id="quit" class="line">처음으로</button>
      <details class="rest"><summary>더 보기</summary><ol class="gains">${table.map(({ k, n }) => `<li${k < 0 ? ' class="mine"' : ''}>${face(k)}<span>${k < 0 ? '나' : esc(AI_NAMES[k])}</span><em>${n}점</em></li>`).join('')}</ol></details>
      <p class="note">${s.measure}만 견준 순위예요. 출처: ${link(s.url, s.provider)}, AI 답변은 ${link(pageOf(pick.real.question), 'GenRank.com 원문')}</p></div>${o.star.box()}</section>`)
    o.star.wire()
    if (sum.place === 1) sfx('win', o.muted())
    $('#more').onclick = () => {
      // 방금 한 문제를 뺀다. 남은 문제가 모자라면 다시 섞는다.
      const fresh = deal(new Set([...o.skip, ...list.map(r => r.question.url ?? '')]))
      list = fresh.length ? fresh : deal(o.skip)
      turns = []
      ask()
    }
  }
  ask()
  return o.home
}
