import { AIS, ROUNDS, TURNS, aiTotals, busted, dailyRounds, isDud, nickname, opened, play, points, rank, readChallenge, total, type Round, type Turn } from './rules'
import { AI_FULL, AI_NAMES, QUESTIONS, WEEK, pageOf } from './data'
import type { mount } from './scene'

const app = document.querySelector<HTMLElement>('#app')!
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const { day, rival } = readChallenge(location.search, today)
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))
const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`
const foot = `<footer>AI 답변 측정 주 ${WEEK} · 출처: ${link('https://www.genrank.com/ko-kr', 'GenRank.com')}<br>꽝은 이 질문의 답변에 나오지 않은 이름일 뿐, 품질과는 상관없어요.</footer>`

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

function home() {
  const how = (inside: string, who: string, text: string, score: string) => `<section><div>${inside}<span>${who}</span></div>${text}<strong>${score}</strong></section>`
  app.innerHTML = `<section class="home">
    <div class="crew">${[0, 1, 2].map(face).join('')}${cat('bored')}${[3, 4, 5].map(face).join('')}</div>
    <div class="sheet">
      <h1>AI<br>눈치게임</h1>
      <p class="lead">AI ${AIS}곳과 동시에 딱지를 골라요.<br>많이 추천한 브랜드일수록 별이 많지만,<br><b>혼자 고르면 2배, 겹치면 나눠 가져요!</b></p>
      <div class="how">
        ${how(star.repeat(4), face(-1), '혼자 고르면', '2배! 8점')}
        ${how(star.repeat(4), face(-1) + face(1), '둘이 고르면', '2점씩')}
        ${how('<b>꽝</b>', face(-1), '추천한 AI 없음', '이번 판 0점')}
      </div>
      ${rival === null ? '' : `<p class="rival">친구가 ${rival}점을 냈어요!</p>`}
      <button id="start" class="main">${rival === null ? '오늘의 5판 시작' : '도전 받기'}</button>
    </div>
  </section>${foot}`
  $('#start').onclick = () => void begin()
}

async function begin() {
  rounds = dailyRounds(QUESTIONS, day)
  at = 0
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="play">
    <header><span id="step"></span><span id="place"></span><button id="mute" aria-pressed="false">소리 끄기</button></header>
    <p id="say" role="status"></p>
    <ol class="seats">${[-1, 0, 1, 2, 3, 4, 5].map(k => `<li${k < 0 ? ' class="me"' : ` title="${esc(AI_FULL[k])}"`}><b>0</b><span>${k < 0 ? '나' : esc(AI_NAMES[k])}</span><i>${k < 0 ? cat('bored') : face(k)}</i></li>`).join('')}</ol>
        <div class="sheet"><h2 id="question" tabindex="-1"></h2><div class="canvas" aria-hidden="true"></div><div class="cards"></div></div>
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
    void stage.board.enter(spots('.seats i'))
    await stage.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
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
  say(at ? '새 판이야. 로봇들이 뭘 노릴까?' : `로봇들도 동시에 골라. 겹치지 않을 걸 노려 봐.`)
  status()
  $('#question').focus({ preventScroll: true })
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
  $('#step').textContent = `${at + 1} / ${ROUNDS}판`
  $('#place').textContent = rounds.some(x => x.turns.length) ? `지금 ${rank(rounds)}등` : ''
  const scores = [total(rounds), ...aiTotals(rounds)]
  app.querySelectorAll('.seats li').forEach((li, k) => {
    const b = li.querySelector('b')!
    if (b.textContent !== String(scores[k])) { b.classList.remove('up'); void b.offsetWidth; b.classList.add('up') }
    b.textContent = String(scores[k])
  })
  $('#source').innerHTML = r.over ? link(pageOf(r.question), 'AI 답변 원문 보기 (GenRank.com)') : ''
  const b = $<HTMLButtonElement>('#act')
  b.disabled = busy || (!r.over && !r.turns.length)
  b.textContent = r.over ? (at + 1 === ROUNDS ? '결과 보기' : '다음 판') : r.turns.length ? `${points(r)}점 챙기고 멈추기` : `딱지를 하나 골라 주세요`
  app.querySelectorAll<HTMLButtonElement>('.cards button').forEach((el, i) => {
    const c = r.question.cards[i], shown = r.over || seen.has(i)
    el.disabled = shown
    el.className = shown ? (isDud(c) ? 'bad' : 'good') : ''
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
  const r = play(rounds[at], i), turn = r.turns.at(-1)!, card = r.question.cards[i], found = outcome(r, turn)
  say('하나, 둘, 셋!')
  const picks = [turn.me, ...turn.ais]
  await stage?.board.gather(picks)
  const good = found.filter(f => f.stars)
  await Promise.all([stage?.board.open(good), isDud(card) ? wait(350).then(() => stage?.board.dud(i)) : undefined])
  await stage?.board.gain(good.map(f => ({ i: f.i, text: `+${f.each}${f.people === 1 ? '!' : ''}`, mine: f.mine })))
  stage?.board.react([turn.gain, ...turn.aiGains], picks)
  rounds[at] = r
  const people = found.find(f => f.mine)!.people
  mood(busted(r) ? 'shock' : turn.gain >= 3 ? 'happy' : 'bored')
  if (busted(r)) say(`꽝! 「${card.name}」 추천한 AI는 없어. 이번 판은 0점.`)
  else {
    const got = people === 1 ? `혼자 골랐네! 2배로 ${turn.gain}점.` : `${people}명이 몰렸어. ${card.ais.length}점을 나눠 ${turn.gain}점.`
    say(`${got} ${r.over ? '' : r.turns.length === TURNS - 1 ? '마지막 한 장, 더 할래?' : '한 장 더?'}`)
  }
  if (r.over) await finish()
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
    void stage?.board.enter(spots('.seats i'))
    void stage?.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
  } else result()
}

function result() {
  if (rank(rounds) === 1) stage?.board.win()
  const score = total(rounds), place = rank(rounds)
  const versus = rival === null ? '' : score > rival ? `친구를 ${score - rival}점 차로 이겼어요!` : score === rival ? '친구와 비겼어요!' : `친구에게 ${rival - score}점 모자라요.`
  const marks = rounds.map(r => (busted(r) ? '💥' : r.turns.some(t => t.gain >= 6) ? '🌟' : '⭐')).join('')
  const table = [{ k: -1, name: '나', score }, ...aiTotals(rounds).map((s, k) => ({ k, name: AI_FULL[k], score: s }))].sort((a, b) => b.score - a.score || a.k - b.k)
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="result">
    ${cat(place <= 3 ? 'happy' : place >= 6 ? 'shock' : 'bored')}
    <div class="sheet">
      <p class="versus">AI ${AIS}곳과 겨뤄서</p>
      <p class="score">${place}<small>등</small></p>
      <h1>${nickname(rounds)}</h1>
      ${versus ? `<p class="rival">${versus}</p>` : ''}
      <ol>${table.map(t => `<li${t.k < 0 ? ' class="me"' : ''}>${face(t.k)}<span>${esc(t.name)}</span><b>${t.score}점</b></li>`).join('')}</ol>
    </div>
    <button id="share" class="main">친구에게 도전장 보내기</button><p id="told" role="status"></p>
    <button id="again">처음으로</button>
  </section>${foot}`
  scrollTo(0, 0)
  $('#again').onclick = home
  const told = (text: string) => { $('#told').textContent = text }
  $('#share').onclick = async () => {
    const url = `${location.origin}${location.pathname}?d=${day}&s=${score}`
    const text = `AI 눈치게임 ${marks}\nAI ${AIS}곳과 겨뤄 ${place}등, ${score}점!\n나는 「${nickname(rounds)}」. 이길 수 있어?`
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url })
      else { await navigator.clipboard.writeText(`${text}\n${url}`); told('복사했어요. 친구에게 붙여넣어 보세요.') }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') told('복사하지 못했어요. 다시 눌러 주세요.')
    }
  }
}

addEventListener('resize', () => { if (stage) { stage.resize(); stage.board.place(boxes()); stage.board.regroup(spots('.seats i')) } })
home()
