import { AI_NAMES, pageOf, type GameSet } from './data'
import { nextStep } from './prize'
import { asOfText, begin, found, next, poolOf, REAL_CARDS, REAL_ROUNDS, realQuestions, standing, stop, story, strike, type Real, type Records, type Turn } from './real'
import { esc, face, link, weekText } from './recap'
import { sfx } from './sfx'
import { josa } from './words'

const art = `${import.meta.env.BASE_URL}art/`
type Options = { set: GameSet; records: Records; skip: Set<string>; muted: () => boolean; sound: () => string; home: () => void; reward: (won: string[]) => string; star: { box: () => string; wire: () => void } }

/** 이 페이지를 연 뒤에 한 문제. 처음으로 나갔다 와도 새 문제부터 낸다. */
const seen = new Set<string>()

/** 진짜 1위 맞히기. 1위가 아닌 이름을 하나씩 지워 1위만 남긴다. 문제와 로봇의 선택은 AI의 답에서, 순위는 공공데이터에서 온다. 하루 기록은 건드리지 않고 스티커만 준다. */
export function realGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const pool = poolOf(o.set.week, o.set.questions, o.records)
  /** 한 문제를 뺀다. 남은 문제가 모자라면 방금 한 셋만 빼고, 그래도 모자라면 처음부터 다시 섞는다. */
  const deal = (last: Real[] = []) => {
    const from = (skip: Iterable<string>) => realQuestions(pool, o.records, `${Date.now()}`, new Set([...o.skip, ...skip])), urls = (rs: Real[]) => rs.map(r => r.question.url ?? '')
    let got = from(seen)
    if (!got.length) { seen.clear(); got = from(urls(last)); if (!got.length) got = from([]) }
    urls(got).forEach(u => seen.add(u))
    return got
  }
  let list = deal(), turns: Turn[] = []
  if (!list.length) { o.home(); return o.home }
  // 화면이 바뀔 때마다 제목으로 초점을 옮겨, 화면을 읽어 주는 기기에서도 바뀐 것을 안다.
  const draw = (html: string) => { app.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); $('h1').focus({ preventScroll: true }); $('#quit').onclick = o.home }
  const step = (n: number) => `${n} / ${REAL_ROUNDS}판${n === REAL_ROUNDS ? ', 점수 2배' : ''}`
  const asked = (r: Real) => `<p class="asked-ai">AI에게는 이렇게 물었어요<br> “${esc(r.question.text)}”</p>`

  const wait = (ms: number) => new Promise(done => setTimeout(done, ms))
  const bots = (t: Turn, i: number) => t.ais.flatMap((x, k) => (x === i ? [k] : []))

  function ask() {
    const r = list[turns.length], s = o.records.sources[r.source], boost = turns.length + 1 === REAL_ROUNDS ? 2 : 1, cards = r.question.cards
    let t = begin(r, boost), busy = false
    draw(`<section class="party real ask"><div class="sheet"><p class="versus">${step(turns.length + 1)}</p><h1 tabindex="-1">${esc(s.ask)}</h1>${asked(r)}
      <div class="coach"><img src="${art}cat-bored.webp" alt=""><p role="status"></p></div>
      <div class="choices">${cards.map((c, i) => `<button data-i="${i}"><span class="on">${bots(t, i).map(face).join('')}</span><b>${esc(c.name)}</b><small>AI ${c.ais.length}곳이 말함</small><em></em></button>`).join('')}</div>
      <button id="keep" class="main"></button><div class="duo">${o.sound()}<button id="quit" class="line">그만하기</button></div></div></section>`)
    const board = $('.real'), coach = $('.coach p'), cat = $<HTMLImageElement>('.coach img'), keep = $<HTMLButtonElement>('#keep'), all = [...app.querySelectorAll<HTMLElement>('[data-i]')]
    const say = (html: string, mood = 'bored') => { coach.innerHTML = html; cat.src = `${art}cat-${mood}.webp` }
    /** 남은 딱지에는 지우면 받을 점수를, 멈추기 버튼에는 챙길 점수를 적는다. */
    const paint = () => {
      all.forEach((b, i) => { if (!t.out.includes(i)) b.querySelector('em')!.textContent = `지우면 +${next(t, i, boost)}` })
      keep.disabled = !t.out.length
      keep.textContent = t.out.length ? `${t.gain}점 챙기고 멈추기` : '1위가 아닌 것을 눌러 지우세요'
    }
    const strikeOut = async (i: number) => {
      if (busy || t.end !== 'play' || t.out.includes(i)) return
      busy = true
      keep.disabled = true
      const b = all[i], before = t, robots = bots(t, i).length, name = `「${esc(cards[i].name)}」`
      b.classList.add('shaking')
      say(`${name} 지울게요…`)
      // 많이 지울수록 똑딱 소리가 높아지고 오래 떤다.
      for (let n = 0; n < 3; n++) { sfx('tick', o.muted(), before.out.length * 2 + n); await wait(calm ? 60 : 170 + before.out.length * 35) }
      if (!board.isConnected) return
      t = strike(r, t, i, boost)
      b.classList.remove('shaking')
      b.setAttribute('aria-disabled', 'true')
      const value = `${r.facts[i].value.toLocaleString('ko-KR')}${s.unit}`
      if (t.end === 'bust') {
        b.classList.add('bust')
        b.querySelector('small')!.textContent = value
        b.querySelector('em')!.textContent = '1위!'
        board.classList.add('lost')
        say(`앗! ${name}${josa(cards[i].name, '이', '가')} 진짜 1위예요.${before.gain ? ` <b>${before.gain}점이 0점</b>이 됐어요.` : ''}`, 'shock')
        sfx('dud', o.muted())
        await wait(1900)
      } else {
        b.classList.add('gone')
        b.querySelector('small')!.textContent = value
        b.querySelector('em')!.textContent = `+${t.gain - before.gain}`
        sfx(robots ? 'solo' : 'stick', o.muted(), t.out.length)
        const left = REAL_CARDS - t.out.length
        if (t.end === 'clear') {
          const last = all.findIndex((_, k) => !t.out.includes(k))
          board.classList.remove('last')
          all[last].classList.add('top')
          all[last].setAttribute('aria-disabled', 'true')
          all[last].querySelector('em')!.textContent = '1위!'
          say(`「${esc(cards[last].name)}」만 남았어요! <b>${t.gain}점</b>`, 'happy')
          sfx('win', o.muted())
          await wait(1700)
        } else {
          if (left === 2) board.classList.add('last')
          say(left === 2 ? `<b>마지막 두 장!</b> 틀리면 ${t.gain}점이 0점이에요.` : robots ? `로봇 ${robots}대가 틀렸어요! <b>두 배, +${t.gain - before.gain}</b>` : `맞아요, 1위가 아니에요. <b>+${t.gain - before.gain}</b>`, left === 2 ? 'shock' : 'happy')
          await wait(250)
        }
      }
      if (!board.isConnected) return
      busy = false
      if (t.end === 'play') paint(); else open(r, t)
    }
    say(turns.length ? (boost > 1 ? '마지막 판이에요. 점수가 모두 두 배!' : '1위만 남기고 하나씩 지워요.') : '1위가 <b>아닌</b> 곳부터 지워요. 로봇이 선 곳을 지우면 두 배!')
    paint()
    all.forEach((b, i) => { b.onclick = () => void strikeOut(i) })
    keep.onclick = () => { if (!busy && t.out.length) open(r, stop(t)) }
  }

  function open(r: Real, t: Turn) {
    const s = o.records.sources[r.source], cards = r.question.cards, most = Math.max(...r.facts.map(f => f.value)), top = r.facts.findIndex(f => f.place === 1), lost = t.out.at(-1)!
    turns.push(t)
    const sum = standing(turns), best = Math.max(...sum.ais), last = turns.length === REAL_ROUNDS, left = REAL_CARDS - t.out.length
    const title = t.end === 'clear' ? `1위만 남겼어요! +${t.gain}점` : t.end === 'stop' ? `${left}장 남기고 +${t.gain}점` : '1위를 지웠어요, 0점'
    draw(`<section class="party real shown"><div class="sheet"><p class="versus">${step(turns.length)}</p><h1 tabindex="-1">${title}</h1>
      <div class="story">${story(r, s, t).map(x => `<p>${esc(x)}</p>`).join('')}</div>
      <ol class="flipped">${r.facts.map((f, i) => ({ f, i })).sort((a, b) => b.f.value - a.f.value).map(({ f, i }) => `<li${i === (t.end === 'bust' ? lost : top) ? ' class="mine"' : ''}><i>${f.place}위</i><b>${esc(cards[i].name)}</b><em>${f.value.toLocaleString('ko-KR')}${s.unit}</em><u style="--w:${f.value / most}"></u><small>AI ${cards[i].ais.length}곳이 말함${t.out.includes(i) ? ', 내가 지움' : ''}</small><span>${bots(t, i).map(face).join('')}</span></li>`).join('')}</ol>
      <p class="so">지금까지 <b>${sum.me}점</b>, 로봇 최고 ${best}점</p>
      <button id="on" class="main">${last ? '결과 보기' : '다음 판'}</button><div class="duo">${o.sound()}<button id="quit" class="line">그만하기</button></div>
      <p class="note">로봇은 이 여섯 장 가운데 가장 먼저 말한 이름에 섰어요. 선 곳이 1위면 15점, 2위면 10점이고 6위면 0점이에요.<br>${weekText(o.set.week)} 답변, 출처: ${link(pageOf(r.question), 'GenRank.com 원문')}<br>${s.measure}는 ${s.about}예요.<br>${asOfText(s, r.facts[0].asOf)}, 출처: ${link(s.url, s.provider)}</p></div></section>`)
    if (!calm) $('.flipped').classList.add('pop')
    $('#on').onclick = last ? finish : ask
  }

  function finish() {
    const sum = standing(turns), pick = found(list.map((real, i) => ({ real, turn: turns[i] }))), s = o.records.sources[pick.real.source], go = nextStep(s.theme, pick.name)
    const table = [{ k: -1, n: sum.me }, ...sum.ais.map((n, k) => ({ k, n }))].sort((a, b) => b.n - a.n || a.k - b.k)
    draw(`<section class="party real end"><div class="sheet"><p class="versus">로봇 여섯과 겨뤄 ${sum.place}등</p><h1 tabindex="-1">${sum.me}점</h1>
      <section class="gift"><h2>오늘은 ${s.theme === 'drama' ? '이 영화' : '여기'} 어때요?</h2><b>${esc(pick.name)}</b><p>${s.measure} ${s.of} 중 1위${pick.alone ? ', 로봇은 아무도 고르지 않았어요' : ''}</p><div>${link(go.url, go.label)}</div></section>
      ${o.reward(['shop', ...(turns.some(t => t.end === 'clear') ? ['crown'] : [])])}
      <button id="more" class="main">한 번 더</button><button id="quit" class="line">처음으로</button>
      <details class="rest"><summary>더 보기</summary><ol class="gains">${table.map(({ k, n }) => `<li${k < 0 ? ' class="mine"' : ''}>${face(k)}<span>${k < 0 ? '나' : esc(AI_NAMES[k])}</span><em>${n}점</em></li>`).join('')}</ol></details>
      <p class="note">${s.measure}만 견준 순위예요. 출처: ${link(s.url, s.provider)}, AI 답변은 ${link(pageOf(pick.real.question), 'GenRank.com 원문')}</p></div>${o.star.box()}</section>`)
    o.star.wire()
    if (sum.place === 1) sfx('win', o.muted())
    $('#more').onclick = () => {
      list = deal(list)
      turns = []
      ask()
    }
  }
  ask()
  return o.home
}
