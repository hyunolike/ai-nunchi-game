import { AIS, ROUNDS, TURNS, aiTotals, aims, busted, colorOf, dailyRounds, isDud, nickname, opened, play, points, rank, readChallenge, total, twin, type Round, type Turn } from './rules'
import { best, keep, load, shift, streak, type Result } from './save'
import { AI_FULL, AI_NAMES, QUESTIONS, WEEK, pageOf } from './data'
import type { mount } from './scene'

const app = document.querySelector<HTMLElement>('#app')!
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const invited = readChallenge(location.search, today)
let { day, rival } = invited
const store = (() => { try { return localStorage } catch { return undefined } })()
const COLOR = ['다홍', '노랑', '하늘', '청록'], MARK = ['♥', '▲', '●', '■']
const buzz = (pattern: number | number[]) => { if (!muted) navigator.vibrate?.(pattern) }
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))
const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`
const foot = `<footer>AI 답변 측정 주 ${WEEK} · 출처: ${link('https://www.genrank.com/ko-kr', 'GenRank.com')}<br>꽝은 이 질문의 답변에 나오지 않은 이름일 뿐, 품질과는 상관없어요. 딱지는 답변 속 이름 일부이고 순위가 아니에요.</footer>`

const art = `${import.meta.env.BASE_URL}art/`
type Mood = 'bored' | 'happy' | 'shock'
const cat = (mood: Mood) => `<img class="cat" src="${art}cat-${mood}.webp" alt="">`
const star = `<img src="${art}star.webp" alt="">`
const face = (k: number) => `<img src="${art}${k < 0 ? 'me' : `robot-${k}`}.webp" alt="">`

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

/** 지난 날짜의 문제를 골라 연습한다. 공식 기록에는 남지 않는다. */
function practice() {
  day = shift(today, -1 - Math.floor(Math.random() * 300))
  rival = null
  void begin()
}

function home() {
  ;({ day, rival } = invited)
  const days = load(store), mine = days[today], done = mine && day === today && rival === null
  const how = (inside: string, who: string, text: string, score: string) => `<section><div>${inside}<span>${who}</span></div>${text}<strong>${score}</strong></section>`
  app.innerHTML = `<section class="home">
    <div class="crew">${[0, 1, 2].map(face).join('')}${cat(done ? 'happy' : 'bored')}${[3, 4, 5].map(face).join('')}</div>
    <div class="sheet">
      <h1>AI<br>눈치게임</h1>
      ${done ? `<p class="lead">오늘은 <b>${mine.place}등, ${mine.score}점</b>!<br>${esc(mine.name)}</p>` : `<p class="lead">로봇 머리 위를 봐요. <b>노리는 딱지 색</b>이 떠요.<br>눈치껏 안 겹칠 딱지를 골라요!</p>
      <div class="how">
        ${how(star.repeat(4), face(-1), '혼자 고르면', '2배! 8점')}
        ${how(star.repeat(4), face(-1) + face(1), '둘이 고르면', '2점씩')}
        ${how('<b>꽝</b>', face(-1), '추천한 AI 없음', '이번 판 0점')}
      </div>`}
      ${rival === null ? '' : `<p class="rival">친구가 ${rival}점을 냈어요!</p>`}
      ${done ? '<button id="share" class="main">친구에게 도전장 보내기</button><p id="told" role="status"></p>' : `<button id="start" class="main">${rival === null ? '오늘의 5판 시작' : '도전 받기'}</button>`}
      ${Object.keys(days).length ? attendance() : ''}
    </div>
    ${done ? `<p id="left"></p><button id="practice">다른 날 문제로 연습하기</button>` : ''}
  </section>${foot}`
  if (done) { share(mine, today); countdown(); $('#practice').onclick = practice } else $('#start').onclick = () => void begin()
}

async function begin() {
  rounds = dailyRounds(QUESTIONS, day)
  at = 0
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="play">
    <header><span id="step"></span><span id="place"></span><button id="mute" aria-pressed="false">소리 끄기</button></header>
    <p id="say" role="status"></p>
    <ol class="seats">${[-1, 0, 1, 2, 3, 4, 5].map(k => `<li${k < 0 ? ' class="me"' : ` title="${esc(AI_FULL[k])}"`}><em class="aim"></em><b>0</b><span>${k < 0 ? '나' : esc(AI_NAMES[k])}</span><i>${k < 0 ? cat('bored') : face(k)}</i></li>`).join('')}</ol>
        <div class="sheet"><p class="banner" aria-hidden="true"></p><h2 id="question" tabindex="-1"></h2><div class="canvas" aria-hidden="true"></div><div class="cards"></div></div>
    <p id="source"></p>
    <button id="act" class="main"></button>
  </section>${foot}`
  $('#mute').onclick = e => {
    muted = !muted
    if (stage) stage.board.muted = muted
    const b = e.currentTarget as HTMLElement
    b.textContent = muted ? '소리 켜기' : '소리 끄기'
    b.setAttribute('aria-pressed', String(muted))
  }
  $('#act').onclick = () => void act()
  cards()
  try {
    stage = await (await engine).mount($('.canvas'))
    stage.board.muted = muted
    $('.play').classList.add('drawn')
    await Promise.all([stage.board.enter(spots('.seats li>i')), stage.board.deal(rounds[at].question.cards.map(c => c.name), boxes())])
  } catch (e) {
    console.error('그림을 띄우지 못해 버튼으로 진행합니다.', e)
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
  say(at === 0 ? '머리 위에 노리는 색이 보이지? 덜 몰린 걸 골라 봐.' : r.boost > 1 ? '마지막 판! 점수가 모두 2배야.' : '새 판이야. 이번엔 어디로 몰릴까?')
  banner(r.boost > 1 ? '마지막 판! 점수 2배' : `${at + 1}판`)
  status()
  $('#question').focus({ preventScroll: true })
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
  $('#source').innerHTML = r.over ? link(pageOf(r.question), 'AI 답변 원문 보기 (GenRank.com)') : ''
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
    void stage?.board.enter(spots('.seats li>i'))
    void stage?.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
  } else result()
}

function result() {
  if (rank(rounds) === 1) stage?.board.win()
  const score = total(rounds), place = rank(rounds)
  const versus = rival === null ? '' : score > rival ? `친구를 ${score - rival}점 차로 이겼어요!` : score === rival ? '친구와 비겼어요!' : `친구에게 ${rival - score}점 모자라요.`
  const marks = rounds.map(r => (busted(r) ? '💥' : r.turns.some(t => t.gain >= 6 * r.boost) ? '🌟' : '⭐')).join('')
  const mine: Result = { score, place, marks, name: nickname(rounds) }
  const first = day === today && !load(store)[today]
  if (first) keep(store, today, mine)
  const days = load(store), same = twin(rounds)
  const table = [{ k: -1, name: '나', score }, ...aiTotals(rounds).map((s, k) => ({ k, name: AI_FULL[k], score: s }))].sort((a, b) => b.score - a.score || a.k - b.k)
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="result">
    ${cat(place <= 3 ? 'happy' : place >= 6 ? 'shock' : 'bored')}
    <div class="sheet">
      <p class="versus">${day === today ? (first ? '오늘의 공식 기록' : '다시 해 본 결과') : rival === null ? '연습 결과' : '도전 결과'}</p>
      <p class="score">${place}<small>등</small></p>
      <h1>${mine.name}</h1>
      ${versus ? `<p class="rival">${versus}</p>` : ''}
      ${same ? `<p class="twin">${face(same.k)}<span>나와 가장 통한 AI는 <b>${esc(AI_FULL[same.k])}</b><br>같은 딱지를 ${same.times}번 골랐어요</span></p>` : ''}
      <ol class="table">${table.map(t => `<li${t.k < 0 ? ' class="me"' : ''}>${face(t.k)}<span>${esc(t.name)}</span><b>${t.score}점</b></li>`).join('')}</ol>
      ${attendance()}
      ${best(days) ? `<p class="best">최고 기록 ${best(days)}점</p>` : ''}
    </div>
    <button id="share" class="main">친구에게 도전장 보내기</button><p id="told" role="status"></p>
    <details><summary>오늘 나온 질문과 AI 답변 원문</summary><ul>${rounds.map(r => `<li>${link(pageOf(r.question), esc(r.question.text))}<b>${busted(r) ? '꽝' : `${points(r)}점`}</b></li>`).join('')}</ul></details>
    <p id="left"></p>
    <button id="practice">다른 날 문제로 연습하기</button>
    <button id="again">처음으로</button>
  </section>${foot}`
  scrollTo(0, 0)
  countdown()
  $('#practice').onclick = practice
  $('#again').onclick = home
  share(mine, day)
}

function share(mine: Result, date: string) {
  const told = (text: string) => { $('#told').textContent = text }
  $('#share').onclick = async () => {
    const url = `${location.origin}${location.pathname}?d=${date}&s=${mine.score}`
    const text = `AI 눈치게임 ${date.slice(5).replace('-', '/')} ${mine.marks}\nAI ${AIS}곳과 겨뤄 ${mine.place}등, ${mine.score}점!\n나는 「${mine.name}」. 이길 수 있어?`
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url })
      else { await navigator.clipboard.writeText(`${text}\n${url}`); told('복사했어요. 친구에게 붙여넣어 보세요.') }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') told('복사하지 못했어요. 다시 눌러 주세요.')
    }
  }
}

addEventListener('resize', () => { if (stage) { stage.resize(); stage.board.place(boxes()); stage.board.regroup(spots('.seats li>i')) } })
home()
