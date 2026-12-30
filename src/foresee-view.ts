import { AI_NAMES, HOME } from './data'
import { bet, bets, game, ROUNDS, verdict, type Bet, type Open, type Pair } from './foresee'
import FILE from './foresee.json'
import { opensOn } from './oracle'
import { esc, link, weekText } from './recap'
import { seeded, shuffle } from './rules'
import { sfx, wake } from './sfx'
import { josa } from './words'

type Options = { week: string; today: string; store: Storage | undefined; skip: Set<string>; muted: () => boolean; sound: () => string; home: () => void; reward: (won: string[]) => string }
const art = `${import.meta.env.BASE_URL}art/`, RULE = FILE.rule
const short = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`, long = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`
const source = (slug: string, text = '이 질문의 GenRank.com 원문') => link(`${HOME}/q/${slug}`, text)
const right = (p: Pair, i: number) => p.next[i] > p.next[1 - i]
/** 이 페이지를 연 뒤에 나온 질문. 처음으로 나갔다 와도 새 문제부터 낸다. */
const seen = new Set<string>()

const dots = (n: number, side: string, kind = '') => `<div class="dots ${side} ${kind}" role="img" aria-label="6곳 중 ${n}곳">${Array.from({ length: 6 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`
/** 가운데 날짜를 두고 양쪽에 그 주에 말한 AI 수를 놓는다. 맨 아래가 맞힐 주다. */
function log(p: Open, target: string) {
  const last = p.past.length - 1
  return `<div class="log">${p.past.map((v, i) => (v ? `${dots(v[0], 'l', i === last ? 'tie' : '')}<span${i === last ? ' class="tie"' : ''}>${short(p.weeks[i])}</span>${dots(v[1], 'r', i === last ? 'tie' : '')}` : '')).join('')}${dots(0, 'l', 'now')}<span class="now">${target}</span>${dots(0, 'r', 'now')}</div>`
}

/** AI 예언. 지난 주들의 실제 답으로 바로 채점하고, 마지막에는 아직 답이 없는 다음 주에 건다. */
export function foreseeGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms: number) => new Promise(done => setTimeout(done, calm ? ms / 6 : ms))
  // 아직 열리지 않은 주와 오늘의 문제에 나온 질문은 답을 미리 알려 주므로 뺀다.
  const pairs = (FILE.pairs as unknown as Pair[]).filter(p => p.to! <= o.week && !o.skip.has(p.slug)), open = FILE.week === o.week ? (FILE.open as unknown as Open[]).filter(p => !o.skip.has(p.slug)) : []
  let list: Pair[] = [], took: number[] = []

  const draw = (top: string, html: string) => {
    app.innerHTML = `<section class="party foresee"><div class="sheet"><div class="bar"><span>${top}</span>${o.sound()}<button id="quit">그만하기</button></div>${html}</div></section>`
    $('#quit').onclick = o.home
    scrollTo({ top: 0, behavior: 'instant' })
    $('h1').focus({ preventScroll: true })
  }
  const picks = (p: Open) => `<div class="pick">${p.names.map((n, i) => `<button data-i="${i}" aria-pressed="false"><b>${esc(n)}</b></button>`).join('')}</div>`
  const buttons = () => [...app.querySelectorAll<HTMLButtonElement>('[data-i]')]

  function start() {
    list = game(pairs, `${Date.now()}`, seen)
    if (list.length < ROUNDS) { seen.clear(); list = game(pairs, `${Date.now()}`) }
    list.forEach(p => seen.add(p.slug))
    took = []
    ask()
  }
  function ask() {
    const p = list[took.length], n = p.past.at(-1)![0]
    draw(`AI 예언 ${took.length + 1} / ${ROUNDS}`, `<h1 tabindex="-1">다음 주에 AI가 더 많이<br>말한 쪽을 고르세요</h1><p class="q">“${esc(p.text)}”</p>${log(p, `${short(p.to!)} ?`)}${picks(p)}
      <div class="bots">${AI_NAMES.map((m, k) => `<img src="${art}robot-${k}.webp" alt="${esc(m)}">`).join('')}</div>
      <p class="say" role="status">${p.past.filter(Boolean).length > 1 ? `네모 하나가 AI 한 곳이에요.<br>${long(p.week)} 주에는 둘 다 ${n}곳!` : `${long(p.week)} 주에는 둘 다 ${n}곳!<br>앞선 기록이 없으니 감으로 골라요.`}</p>
      <button id="next" class="main later">다음 문제</button><p class="note">실제 답변 기록이에요. ${source(p.slug)}</p>`)
    buttons().forEach(b => { b.onclick = () => { wake(); void reveal(p, Number(b.dataset.i)) } })
  }
  async function reveal(p: Pair, i: number) {
    const board = $('.foresee'), all = buttons(), say = $('.say'), next = $<HTMLButtonElement>('#next'), rows = [...app.querySelectorAll<HTMLElement>('.dots.now')], got = [0, 0]
    all.forEach((b, k) => { b.onclick = null; b.setAttribute('aria-pressed', `${k === i}`); b.setAttribute('aria-disabled', 'true') })
    took.push(i)
    say.innerHTML = `「${esc(p.names[i])}」에 걸었어요.<br>${long(p.to!)} 주의 답을 열어 볼게요…`
    await wait(600)
    for (const [k, im] of [...app.querySelectorAll<HTMLImageElement>('.bots img')].entries()) {
      if (!board.isConnected) return
      const at = [0, 1].filter(s => p.said[s].includes(k))
      if (at.length) im.src = `${art}robot-${k}-up.webp`
      im.classList.add(at.length ? 'up' : 'quiet')
      for (const s of at) { const cell = rows[s].children[got[s]++]; cell.className = 'on'; cell.innerHTML = `<img src="${art}robot-${k}.webp" alt="">` }
      sfx(at.includes(i) ? 'solo' : 'tick', o.muted(), at.includes(i) ? got[i] * 2 : 0)
      // 뒤의 로봇은 조금 더 뜸을 들인다.
      await wait(k < 3 ? 420 : 640)
    }
    if (!board.isConnected) return
    rows.forEach((r, s) => r.setAttribute('aria-label', `6곳 중 ${p.next[s]}곳`))
    $('.log span.now').textContent = short(p.to!)
    const ok = right(p, i)
    $('.pick').classList.add('done')
    all[right(p, 0) ? 0 : 1].classList.add('win')
    all.forEach((b, s) => b.insertAdjacentHTML('beforeend', `<small>${p.next[s]}곳</small>`))
    sfx(ok ? 'win' : 'dud', o.muted())
    say.innerHTML = `<b>${ok ? '맞혔어요!' : '빗나갔어요!'}</b> ${p.next[i]} 대 ${p.next[1 - i]}<br>지금까지 ${took.length}번 중 ${took.filter((t, k) => right(list[k], t)).length}번`
    if (took.length === ROUNDS) next.textContent = '결과 보기'
    next.classList.remove('later')
    next.onclick = took.length < ROUNDS ? ask : end
    next.focus({ preventScroll: true })
    next.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })
  }
  function end() {
    const n = took.filter((t, k) => right(list[k], t)).length
    draw('AI 예언 결과', `<h1 tabindex="-1">${ROUNDS}번 중 ${n}번 맞혔어요</h1>
      <p class="tip"><b>요령</b> 앞선 기록이 달랐던 ${RULE.of}쌍 가운데 ${RULE.kept}쌍은 <b>예전에 더 자주 나온 쪽</b>이 다시 많아졌어요. ${RULE.of - RULE.kept}쌍은 뒤집혔고요.</p>
      ${open.length ? '<button id="real" class="main">진짜 다음 주도 맞혀 보기</button>' : ''}${o.reward([])}
      <ul class="told">${list.map((p, k) => `<li class="${right(p, took[k]) ? 'hit' : 'miss'}"><div><b>${esc(p.names[took[k]])}</b><small>${long(p.to!)} 주, ${source(p.slug, 'GenRank.com 원문')}</small></div><em>${right(p, took[k]) ? '맞힘' : '빗나감'} ${p.next[took[k]]} 대 ${p.next[1 - took[k]]}</em></li>`).join('')}</ul>
      <button id="again" class="${open.length ? 'line' : 'main'}">다른 문제로 한 판 더</button>
      <p class="note">${long(RULE.since)} 주부터 ${weekText(FILE.week)}까지의 답변에서, 두 곳 이상 갈린 쌍만 냈어요. 주마다 측정 방식도 조금씩 달라 왜 바뀌었는지는 알 수 없어요. 출처: ${link(HOME, 'GenRank.com')}</p>`)
    if (open.length) $('#real').onclick = future
    $('#again').onclick = start
  }
  /** 아직 답이 없는 다음 주. 이미 건 질문은 뒤로 미룬다. */
  function future() {
    const placed = new Set(bets(o.store).filter(b => b.week === o.week).map(b => b.slug)), rnd = seeded(`${Date.now()}`)
    const p = shuffle(open, rnd).sort((a, b) => Number(placed.has(a.slug)) - Number(placed.has(b.slug)))[0], day = opensOn(p.week)
    draw('마지막 예언', `<h1 tabindex="-1">이번 답은<br>아직 아무도 몰라요</h1><p class="q">“${esc(p.text)}”</p>${log(p, '다음 주')}${picks(p)}
      <p class="say" role="status">${long(p.week)} 주에는 둘 다 ${p.past.at(-1)![0]}곳.<br>다음 주에는 어느 쪽이 더 많을까요?</p>
      <button id="again" class="line">다른 문제로 한 판 더</button><p class="note">실제 답변 기록이에요. ${source(p.slug)}</p>`)
    buttons().forEach(b => { b.onclick = () => {
      const pick = Number(b.dataset.i)
      buttons().forEach(x => x.setAttribute('aria-pressed', `${x === b}`))
      bet(o.store, { slug: p.slug, week: p.week, names: p.names, pick, n: p.past.at(-1)![0] })
      sfx('stick', o.muted())
      $('.say').innerHTML = `<b>「${esc(p.names[pick])}」</b>에 걸었어요.<br>${day > o.today ? `${long(day)}에 새 답이 나오면` : '새 답이 들어오면'} 첫 화면에서 알려 드려요.`
      if (!$('.cal')) $('.say').insertAdjacentHTML('afterend', '<a class="cal" href="/weekly.ics">매주 화요일 달력 알림 받기</a>')
    } })
    $('#again').onclick = start
  }
  start()
  return o.home
}

/** 첫 화면에 보이는 채점 결과. 새 주가 열린 뒤에만 부른다. */
export function toldBets(store: Storage | undefined, week: string) {
  const line = (b: Bet) => {
    const [a, c] = [b.names[b.pick], b.names[1 - b.pick]], v = verdict(b, week > FILE.week ? FILE.week : week, FILE.results as unknown as Record<string, [number, number]>), name = `「${esc(a)}」${josa(a, '이', '가')} 「${esc(c)}」보다 많이`
    if (v.state === 'wait') return null
    if (!('n' in v)) return `<b>${name}</b><small>새 답에서 두 이름을 견줄 수 없어 확인하지 못했어요. ${source(b.slug)}</small>`
    return `<b class="${v.state}">${name}: ${v.state === 'hit' ? '맞혔어요!' : v.state === 'tie' ? '비겼어요' : '빗나갔어요'}</b><small>둘 다 ${b.n}곳에서 ${v.n[b.pick]}곳 대 ${v.n[1 - b.pick]}곳이 됐어요. ${source(b.slug)}</small>`
  }
  return bets(store).map(line)
}
