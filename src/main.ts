import { AIS, ROUNDS, TURNS, aiTotals, aims, busted, colorOf, dailyRounds, isDud, isLate, nickname, opened, play, points, practiceRounds, rank, readChallenge, total, twin, type Round, type Turn } from './rules'
import { best, keep, load, shift, streak, type Result } from './save'
import { AI_NAMES, HOME, LATEST, SPOTS, WEEKS, loadWeek, pageOf, type GameSet } from './data'
import { bestLine, lesson } from './insight'
import { COLOR, MARK, esc, face, lessonText, link, recap, weekText } from './recap'
import type { mount } from './scene'

const app = document.querySelector<HTMLElement>('#app')!
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const invited = readChallenge(location.search, today, WEEKS), asked = new URLSearchParams(location.search).get('q')
let { day, week, rival } = invited
/** 지금 놀고 있는 주의 문제. 받지 못하면 게임에 실린 가장 최근 주를 쓴다. */
let set: GameSet = LATEST
let trouble = invited.broken ? '예전 방식이거나 잘못된 도전장이라 점수를 견줄 수 없어요. 오늘 문제로 시작해요.' : ''
/** official은 날짜로 정해진 다섯 문제, 아니면 연습이다. */
let official = true
// 일부 앱은 대표 주소로 공유한다. 도전장으로 열었을 때는 날짜와 점수가 남게 대표 주소를 뺀다.
if (location.search) document.querySelector('link[rel=canonical]')?.remove()
const store = (() => { try { return localStorage } catch { return undefined } })()
const buzz = (pattern: number | number[]) => { if (!muted) navigator.vibrate?.(pattern) }
const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))
const foot = () => `<footer>${isLate(today, set.week) ? `<p class="late" role="status">새 측정 데이터가 늦어지고 있어 ${weekText(set.week)} 데이터로 놀아요.</p>` : ''}AI 답변 측정 주 ${set.week} · 출처: ${link(HOME, 'GenRank.com')}<br>꽝은 이 질문의 답변에 나오지 않은 이름일 뿐, 품질과는 상관없어요. 딱지는 답변 속 이름 일부이고 순위가 아니에요.
  <nav aria-label="더 보기"><a href="/weekly/">이번 주 AI 분석</a><a href="/questions/">질문 모아 보기</a><a href="/about-data/">데이터와 계산식</a></nav></footer>`

const art = `${import.meta.env.BASE_URL}art/`
type Mood = 'bored' | 'happy' | 'shock'
const cat = (mood: Mood) => `<img class="cat" src="${art}cat-${mood}.webp" alt="">`
const star = `<img src="${art}star.webp" alt="">`

let rounds: Round[] = []
let at = 0
let busy = false
let muted = false
let stage: Awaited<ReturnType<typeof mount>> | undefined

// 첫 화면이 먼저 보이도록 게임 엔진은 뒤에서 받는다.
const engine = import('./scene')

/** 이번 주 출석 도장판. 월요일부터 일요일까지 보여 준다. */
function attendance() {
  const days = load(store), monday = shift(today, -((new Date(today).getUTCDay() + 6) % 7)), n = streak(days, today)
  const cells = Array.from({ length: 7 }, (_, i) => {
    const d = shift(monday, i), done = !!days[d]
    return `<li class="${done ? 'done' : ''}${d === today ? ' now' : ''}"><span>${'월화수목금토일'[i]}</span>${done ? star : ''}</li>`
  }).join('')
  return `<div class="attend"><p>출석 도장${n > 1 ? ` <b>${n}일째!</b>` : ''}</p><ol>${cells}</ol></div>`
}

let clock = 0
/** 한국 시각으로 자정까지 남은 시간 */
function countdown() {
  clearInterval(clock)
  const tick = () => {
    const el = app.querySelector('#left')
    if (!el) return clearInterval(clock)
    const left = Date.parse(shift(today, 1)) - (Date.now() + 9 * 3600_000)
    if (left <= 0) { el.innerHTML = '<button id="fresh">새 문제가 나왔어요!</button>'; $('#fresh').onclick = () => location.assign(location.pathname); return clearInterval(clock) }
    const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
    el.textContent = `다음 5판까지 ${two(left / 3600_000)}:${two(left / 60_000 % 60)}:${two(left / 1000 % 60)}`
  }
  tick()
  clock = window.setInterval(tick, 1000)
}

/** 오늘의 다섯 문제를 뺀 나머지로 연습한다. 공식 기록에는 남지 않는다. */
function practice(first?: string) {
  official = false
  rival = null
  void begin(practiceRounds(set.questions, `${Date.now()}`, dailyRounds(set.questions, today, set.week), first))
}
const daily = () => { official = true; void begin(dailyRounds(set.questions, day, set.week)) }

/** 분석 페이지에서 고른 질문으로 들어왔는지 본다. */
const wanted = () => set.questions.find(q => q.url === asked)

function home() {
  ;({ day, rival } = invited)
  if (set.week !== week) { day = today; rival = null }
  official = true
  const days = load(store), mine = days[today], done = mine && day === today && rival === null, from = wanted()
  const how = (inside: string, who: string, text: string, score: string) => `<section><div>${inside}<span>${who}</span></div>${text}<strong>${score}</strong></section>`
  // 오늘 풀 문제의 답을 미리 알려 주지 않는다.
  const today5 = new Set(dailyRounds(set.questions, day, set.week).map(r => r.question.url)), spot = set === LATEST ? SPOTS.find(x => !today5.has(x.slug)) : undefined
  app.innerHTML = `<section class="home">
    <div class="crew">${[0, 1, 2].map(face).join('')}${cat(done ? 'happy' : 'bored')}${[3, 4, 5].map(face).join('')}</div>
    <div class="sheet">
      <h1>AI<br>눈치게임</h1>
      ${trouble ? `<p class="trouble" role="status">${trouble}</p>` : ''}
      ${done ? `<p class="lead">오늘은 <b>${mine.place}등, ${mine.score}점</b>!<br>${esc(mine.name)}</p>` : from ? `<p class="lead">「${esc(from.text)}」<br>이 질문부터 <b>AI 6곳</b>과 겨뤄요</p>` : `<p class="lead">점심시간 <b>2분</b>, 동료와 같은 다섯 문제로<br>AI 6곳보다 눈치 빠른 사람 가리기</p>
      <div class="how">
        ${how(star.repeat(4), face(-1), '혼자 고르면', '2배! 8점')}
        ${how(star.repeat(4), face(-1) + face(1), '둘이 고르면', '2점씩')}
        ${how('<b>꽝</b>', face(-1), '추천한 AI 없음', '이번 판 0점')}
      </div>`}
      ${rival === null ? '' : `<p class="rival">친구가 ${rival}점을 냈어요!</p>`}
      ${done && !from ? '<button id="share" class="main">친구에게 도전장 보내기</button><p id="told" role="status"></p>' : `<button id="start" class="main">${from ? '이 질문으로 시작' : rival === null ? '오늘의 5판 시작' : '도전 받기'}</button>`}
      ${Object.keys(days).length ? attendance() : ''}
    </div>
    ${spot ? `<a class="spot" href="/q/${spot.slug}/"><small>이번 주에 발견했어요</small>${esc(spot.text)}</a>` : ''}
    ${done ? `<p id="left"></p><button id="practice" class="line">다른 문제로 연습하기</button>` : ''}
  </section>${foot()}`
  if ($('#share')) share(mine, today)
  if (done) { countdown(); $('#practice').onclick = () => practice() }
  if ($('#start')) $('#start').onclick = () => (from ? practice(from.url) : daily())
}

async function begin(list: Round[]) {
  rounds = list
  at = 0
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="play">
    <header><span id="step"></span><span id="place"></span><button id="mute" aria-pressed="false">소리 끄기</button></header>
    <p id="say" role="status"></p>
    <ol class="seats">${[-1, 0, 1, 2, 3, 4, 5].map(k => `<li${k < 0 ? ' class="me"' : ` title="${esc(set.names[k])}"`}><em class="aim"></em><b>0</b><span>${k < 0 ? '나' : esc(AI_NAMES[k])}</span><i>${k < 0 ? cat('bored') : face(k)}</i></li>`).join('')}</ol>
    <div class="sheet"><p class="banner" aria-hidden="true"></p><h2 id="question" tabindex="-1"></h2><div class="canvas" aria-hidden="true"></div><div class="cards"></div></div>
    <div id="recap"></div>
    <button id="act" class="main"></button>
  </section>${foot()}`
  $('#mute').onclick = e => {
    muted = !muted
    if (stage) stage.board.muted = muted
    const b = e.currentTarget as HTMLElement
    b.textContent = muted ? '소리 켜기' : '소리 끄기'
    b.setAttribute('aria-pressed', String(muted))
  }
  $('#act').onclick = () => void act()
  cards()
  setting = draw()
}

/** 그림 무대를 준비한다. 그 사이에 버튼만으로 시작했다면 그림 없이 이어 간다. */
let setting: Promise<void> = Promise.resolve(), plain = false
async function draw() {
  plain = false
  const box = $('.canvas')
  try {
    const made = await (await engine).mount(box)
    if (plain || !box.isConnected) return made.game.destroy(true)
    stage = made
    stage.board.muted = muted
    $('.play').classList.add('drawn')
    await Promise.all([stage.board.enter(spots('.seats li>i')), stage.board.deal(rounds[at].question.cards.map(c => c.name), boxes())])
    if (newcomer() && !rounds[at].turns.length) stage.board.nudge(calmer().tickets)
  } catch (e) {
    console.warn('그림을 띄우지 못해 버튼으로 진행합니다.', e)
  }
}

const spots = (selector: string) => {
  const c = $('.canvas').getBoundingClientRect()
  return [...app.querySelectorAll<HTMLElement>(selector)].map(el => {
    const r = el.getBoundingClientRect()
    return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }
  })
}
const boxes = () => spots('.cards button')

function cards() {
  const r = rounds[at]
  $('#question').textContent = r.question.text
  $('.cards').innerHTML = r.question.cards.map(c => `<button>${esc(c.name)}</button>`).join('')
  app.querySelectorAll<HTMLElement>('.cards button').forEach((b, i) => { b.onclick = () => void pick(i) })
  mood('bored')
  say(at === 0 ? guide() : r.boost > 1 ? '마지막 판! 점수가 모두 2배야.' : '새 판이야. 이번엔 어디로 몰릴까?')
  banner(r.boost > 1 ? '마지막 판! 점수 2배' : `${at + 1}판`)
  status()
  $('#question').focus({ preventScroll: true })
}

/** 덜 몰렸지만 누군가는 노리는 색의 딱지 */
function calmer() {
  const hint = aims(rounds[at]), count = (c: number) => hint.filter(x => x === c).length
  const least = Math.min(...[0, 1, 2, 3].map(count).filter(Boolean)), most = Math.max(...[0, 1, 2, 3].map(count))
  return { most: [0, 1, 2, 3].find(c => count(c) === most)!, n: most, tickets: least < most ? rounds[at].question.cards.map((_, i) => i).filter(i => count(colorOf(i)) === least) : [] }
}
/** 처음 온 사람에게는 지금 화면을 가리켜 말해 준다. */
const newcomer = () => !Object.keys(load(store)).length
function guide() {
  const { most, n } = calmer()
  return newcomer() ? `로봇 ${n}곳이 ${COLOR[most]} ${MARK[most]}을 노려! 겹치면 나눠 가지니까 다른 색을 골라 봐.` : '머리 위에 노리는 색이 보이지? 덜 몰린 걸 골라 봐.'
}

function banner(text: string) {
  const b = $('.banner')
  b.textContent = text
  b.classList.remove('show')
  void b.offsetWidth
  b.classList.add('show')
}

const say = (text: string) => { $('#say').textContent = text }

function mood(to: Mood) {
  stage?.board.face(to)
  const img = $<HTMLImageElement>('.cat')
  img.src = `${art}cat-${to}.webp`
  img.classList.remove('jump')
  void img.offsetWidth
  if (to !== 'bored') img.classList.add('jump')
}

function status() {
  const r = rounds[at], seen = opened(r)
  $('#step').textContent = `${at + 1} / ${ROUNDS}판${r.boost > 1 ? ' · 2배' : ''}`
  $('.play').classList.toggle('final', r.boost > 1)
  $('#place').textContent = rounds.some(x => x.turns.length) ? `지금 ${rank(rounds)}등` : ''
  const scores = [total(rounds), ...aiTotals(rounds)], top = Math.max(...scores), hint = r.over || busy ? [] : aims(r)
  app.querySelectorAll('.seats li').forEach((li, k) => {
    const b = li.querySelector('b')!
    if (b.textContent !== String(scores[k])) { b.classList.remove('up'); void b.offsetWidth; b.classList.add('up') }
    b.textContent = String(scores[k])
    li.classList.toggle('ahead', top > 0 && scores[k] === top)
    if (!k) return
    const aim = li.querySelector('.aim')!, c = hint[k - 1]
    const next = c === undefined ? '' : c === null ? '<i class="rest">쉼</i>' : `<i class="c${c}" aria-label="${COLOR[c]} 딱지를 노림">${MARK[c]}</i>`
    if (aim.innerHTML !== next) aim.innerHTML = next
  })
  const over = r.over && !busy
  $('.play').classList.toggle('over', over)
  if (over !== !!$('.recap')) {
    $('#recap').innerHTML = over ? recap(r, set.week) : ''
    if (over) $('.recap').scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' })
  }
  const b = $<HTMLButtonElement>('#act')
  b.disabled = busy || (!r.over && !r.turns.length)
  b.textContent = r.over ? (at + 1 === ROUNDS ? '결과 보기' : '다음 판') : r.turns.length ? `${points(r)}점 챙기고 멈추기` : `딱지를 하나 골라 주세요`
  app.querySelectorAll<HTMLButtonElement>('.cards button').forEach((el, i) => {
    const c = r.question.cards[i], shown = r.over || seen.has(i)
    el.disabled = shown
    el.className = shown ? (isDud(c) ? 'bad' : 'good') : `c${colorOf(i)}`
    if (shown) el.removeAttribute('aria-label')
    else el.setAttribute('aria-label', `${c.name}, ${COLOR[colorOf(i)]} 딱지`)
    el.innerHTML = `${esc(c.name)}${shown ? `<small>${isDud(c) ? '꽝, 0곳' : `AI ${c.ais.length}곳`}</small>` : ''}`
  })
}

/** 이번에 딱지마다 몇 명이 몰렸고 한 명이 몇 점씩 가져갔는지 모은다. */
function outcome(r: Round, t: Turn) {
  const picks = [t.me, ...t.ais]
  return [...new Set(picks.filter(i => i !== null))].map(i => ({
    i, stars: r.question.cards[i].ais.length, people: picks.filter(p => p === i).length, mine: i === t.me,
    each: i === t.me ? t.gain : t.aiGains[t.ais.indexOf(i)],
  }))
}

async function pick(i: number) {
  if (busy || rounds[at].over || opened(rounds[at]).has(i)) return
  busy = true
  $<HTMLButtonElement>('#act').disabled = true
  buzz(12)
  // 준비가 끝나기 전에 골랐으면 조금 기다리고, 너무 늦으면 그림 없이 한다.
  await Promise.race([setting, wait(3000)])
  if (!stage) plain = true
  app.querySelectorAll('.aim').forEach(a => { a.innerHTML = '' })
  const r = play(rounds[at], i), turn = r.turns.at(-1)!, card = r.question.cards[i], found = outcome(r, turn)
  say('하나, 둘, 셋!')
  const picks = [turn.me, ...turn.ais]
  await stage?.board.gather(picks)
  const good = found.filter(f => f.stars)
  await Promise.all([stage?.board.open(good), isDud(card) ? wait(350).then(() => stage?.board.dud(i)) : undefined])
  await stage?.board.gain(good.map(f => ({ i: f.i, text: `+${f.each}${f.people === 1 ? '!' : ''}`, mine: f.mine })))
  stage?.board.react([turn.gain, ...turn.aiGains], picks)
  buzz(isDud(card) ? [60, 40, 120] : turn.gain >= 6 ? [20, 30, 20, 30, 40] : 20)
  if (turn.gain) { const me = spots('.seats .me b')[0]; await stage?.board.collect(i, turn.gain, { x: me.x + me.w / 2, y: me.y + me.h / 2 }) }
  rounds[at] = r
  const people = found.find(f => f.mine)!.people
  mood(busted(r) ? 'shock' : turn.gain >= 3 ? 'happy' : 'bored')
  if (busted(r)) say(`꽝! 「${card.name}」 추천한 AI는 없어. 이번 판은 0점.`)
  else {
    const got = people === 1 ? `혼자 골랐네! ${turn.gain}점.` : `${people}명이 몰렸어. 나눠서 ${turn.gain}점.`
    say(`${got} ${r.over ? '' : r.turns.length === TURNS - 1 ? '마지막 한 장, 더 할래?' : '한 장 더?'}`)
  }
  if (r.over) await finish()
  else {
    status()
    // 결과를 읽을 틈을 주고 무대로 돌아가 다음 눈치 싸움을 준비한다.
    await wait(300)
    stage?.board.sticker(picks)
    await stage?.board.enter(spots('.seats li>i'))
  }
  busy = false
  status()
}

const finish = () => stage?.board.rest(rounds[at].question.cards.map((c, i) => ({ i, ais: c.ais })).filter(({ i }) => !opened(rounds[at]).has(i)))

async function act() {
  if (busy) return
  const r = rounds[at]
  if (!r.over) {
    busy = true
    rounds[at] = { ...r, over: true }
    mood('happy')
    say(`${points(r)}점 챙겼네. 남은 딱지는 이랬어.`)
    stage?.board.tone(659)
    stage?.board.tone(880, 0.09)
    await finish()
    busy = false
    status()
  } else if (++at < ROUNDS) {
    cards()
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
    void stage?.board.enter(spots('.seats li>i'))
    void stage?.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
  } else result()
}

function result() {
  if (rank(rounds) === 1) stage?.board.win()
  const score = total(rounds), place = rank(rounds)
  const versus = rival === null ? '' : score > rival ? `친구를 ${score - rival}점 차로 이겼어요!` : score === rival ? '친구와 비겼어요!' : `친구에게 ${rival - score}점 모자라요.`
  const marks = rounds.map(r => (busted(r) ? '💥' : r.turns.some(t => t.gain >= 6 * r.boost) ? '🌟' : '⭐')).join('')
  const mine: Result = { score, place, marks, name: nickname(rounds), week: set.week }
  const today1 = official && day === today && rival === null, first = today1 && !load(store)[today]
  if (first) keep(store, today, mine)
  const days = load(store), same = twin(rounds)
  const table = [{ k: -1, name: '나', score }, ...aiTotals(rounds).map((s, k) => ({ k, name: set.names[k], score: s }))].sort((a, b) => b.score - a.score || a.k - b.k)
  // 가장 많이 놓친 한 차례만 다시 보여 준다.
  const top = rounds.reduce((sum, r) => sum + bestLine(r).score, 0)
  const worst = rounds.map(r => ({ r, x: lesson(r, colorOf) })).filter(w => w.x).sort((a, b) => b.x!.missed * b.r.boost - a.x!.missed * a.r.boost)[0]
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="result">
    ${cat(place <= 3 ? 'happy' : place >= 6 ? 'shock' : 'bored')}
    <div class="sheet">
      <p class="versus">${!official ? '연습 결과' : rival !== null ? '도전 결과' : first ? '오늘의 공식 기록' : '다시 해 본 결과'}</p>
      <p class="score">${place}<small>등</small></p>
      <h1>${mine.name}</h1>
      ${versus ? `<p class="rival">${versus}</p>` : ''}
      <ol class="table">${table.map(t => `<li${t.k < 0 ? ' class="me"' : ''}>${face(t.k)}<span>${esc(t.name)}</span><b>${t.score}점</b></li>`).join('')}</ol>
      <section class="missed"><h2>가장 아까운 순간</h2>
        <p><small>${esc(worst.r.question.text)}</small>${lessonText(worst.r)}</p>
        <p class="note">답을 다 알았다면 다섯 판에 ${top}점까지 가능했어요.${same ? ` 나와 가장 많이 겹친 AI는 ${esc(set.names[same.k])}(${same.times}번).` : ''}</p></section>
      ${attendance()}
      ${best(days) ? `<p class="best">최고 기록 ${best(days)}점</p>` : ''}
    </div>
    ${official ? '<button id="share" class="main">친구에게 도전장 보내기</button><p id="told" role="status"></p>' : '<button id="more" class="main">다른 문제로 한 번 더</button>'}
    <div class="next"><button id="retry" class="line">같은 문제 다시</button><a class="line" href="/weekly/">이번 주 AI 분석</a></div>
    <details><summary>나온 질문과 AI 답변 원문</summary><ul>${rounds.map(r => `<li><span><a href="/q/${r.question.url}/">${esc(r.question.text)}</a> ${link(pageOf(r.question), '원문')}</span><b>${busted(r) ? '꽝' : `${points(r)}점`}</b></li>`).join('')}</ul></details>
    <p id="left"></p>
    ${official ? '<button id="practice" class="line">다른 문제로 연습하기</button>' : ''}
    <button id="again" class="line">처음으로</button>
  </section>${foot()}`
  scrollTo(0, 0)
  countdown()
  const again = rounds.map(r => ({ ...r, turns: [], over: false }))
  $('#retry').onclick = () => void begin(again)
  $('#again').onclick = home
  if (official) { share(mine, day); $('#practice').onclick = () => practice() } else $('#more').onclick = () => practice()
}

function share(mine: Result, date: string) {
  const told = (text: string) => { $('#told').textContent = text }
  $('#share').onclick = async () => {
    // 어느 주의 문제였는지 함께 보내야 친구가 같은 문제를 푼다.
    const url = `${location.origin}${location.pathname}?d=${date}&s=${mine.score}&w=${mine.week ?? set.week}`
    const text = `점심시간 2분, AI 눈치게임 ${date.slice(5).replace('-', '/')} ${mine.marks}\nAI ${AIS}곳과 겨뤄 ${mine.place}등, ${mine.score}점!\n나는 「${mine.name}」. 이길 수 있어?`
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url })
      else { await navigator.clipboard.writeText(`${text}\n${url}`); told('복사했어요. 친구에게 붙여넣어 보세요.') }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') told('복사하지 못했어요. 다시 눌러 주세요.')
    }
  }
}

addEventListener('resize', () => { if (stage) { stage.resize(); stage.board.place(boxes()); stage.board.regroup(spots('.seats li>i')) } })

/** 필요한 주의 문제를 준비한다. 받지 못하면 실린 문제로 놀고, 왜 그런지 알린다. */
async function ready() {
  if (week !== LATEST.week) {
    app.innerHTML = '<p class="wait" role="status">문제를 가져오는 중이에요…</p>'
    try { set = await loadWeek(week) } catch (e) {
      console.warn('다른 주의 문제를 받지 못해 실린 문제를 씁니다.', e)
      trouble = invited.rival === null ? `${weekText(week)} 문제를 받지 못해 ${weekText(LATEST.week)} 문제로 놀아요.` : '친구가 푼 주의 문제를 받지 못했어요. 점수는 견줄 수 없고, 오늘 문제로 시작해요.'
    }
  }
  home()
}
void ready()
