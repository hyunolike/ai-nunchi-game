import { AIS, ROUNDS, SWEEP, busted, dailyRounds, isDud, nickname, open, points, readChallenge, swept, total, type Round } from './rules'
import { SAMPLE } from './sample'
import type { mount } from './scene'

const app = document.querySelector<HTMLElement>('#app')!
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const { day, rival } = readChallenge(location.search, today)
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const foot = '<footer>화면 확인용 예시입니다. 브랜드와 AI 답변은 모두 지어낸 것입니다.<br>실제 데이터 출처 자리: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></footer>'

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

function home() {
  app.innerHTML = `<section class="home">
    ${cat('bored')}
    <div class="sheet">
      <h1>AI<br>눈치게임</h1>
      <p class="lead">AI ${AIS}곳은 뭐라고 추천했을까요?<br>딱지를 뜯어 점수를 모으고,<br><b>꽝이 나오기 전에 멈추세요.</b></p>
      <div class="how">
        <section><div>${star.repeat(4)}</div>AI 4곳이 말한 브랜드<br><strong>4점</strong></section>
        <section><div><b>꽝</b></div>아무도 말하지 않음<br><strong>이번 판 0점</strong></section>
      </div>
      ${rival === null ? '' : `<p class="rival">친구가 ${rival}점을 냈어요!</p>`}
      <button id="start" class="main">${rival === null ? '오늘의 5판 뜯기' : '도전 받기'}</button>
    </div>
  </section>${foot}`
  $('#start').onclick = () => void begin()
}

async function begin() {
  rounds = dailyRounds(SAMPLE, day)
  at = 0
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="play">
    <header><span id="step"></span><span id="total"></span><button id="mute" aria-pressed="false">소리 끄기</button></header>
    <div class="keeper">${cat('bored')}<p id="say" role="status"></p></div>
    <div class="sheet"><h2 id="question" tabindex="-1"></h2><div class="canvas" aria-hidden="true"></div><div class="cards"></div></div>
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
    $('.sheet').classList.add('drawn')
    await stage.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
  } catch (e) {
    console.error('그림을 띄우지 못해 버튼으로 진행합니다.', e)
  }
}

function boxes() {
  const c = $('.canvas').getBoundingClientRect()
  return [...app.querySelectorAll<HTMLElement>('.cards button')].map(b => {
    const r = b.getBoundingClientRect()
    return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }
  })
}

function cards() {
  const r = rounds[at]
  $('#question').textContent = r.question.text
  $('.cards').innerHTML = r.question.cards.map(c => `<button>${esc(c.name)}</button>`).join('')
  app.querySelectorAll<HTMLElement>('.cards button').forEach((b, i) => { b.onclick = () => void pick(i) })
  mood('bored')
  say(at ? '이번엔 뭘까? 골라 봐.' : 'AI가 많이 말했을 것 같은 딱지부터 뜯어 봐.')
  status()
  $('#question').focus({ preventScroll: true })
}

const say = (text: string) => { $('#say').textContent = text }

function mood(to: Mood) {
  const img = $<HTMLImageElement>('.cat')
  img.src = `${art}cat-${to}.webp`
  img.classList.remove('jump')
  void img.offsetWidth
  if (to !== 'bored') img.classList.add('jump')
}

function status() {
  const r = rounds[at]
  $('#step').textContent = `${at + 1} / ${ROUNDS}판`
  $('#total').textContent = `모은 점수 ${total(rounds.slice(0, at)) + (r.over ? points(r) : 0)}`
  const b = $<HTMLButtonElement>('#act')
  b.disabled = busy || (!r.over && !r.opened.length)
  b.textContent = r.over ? (at + 1 === ROUNDS ? '결과 보기' : '다음 판') : r.opened.length ? `${points(r)}점 챙기고 멈추기` : '딱지를 하나 뜯어 주세요'
  app.querySelectorAll<HTMLButtonElement>('.cards button').forEach((el, i) => {
    const c = r.question.cards[i], seen = r.over || r.opened.includes(i)
    el.disabled = seen
    el.className = seen ? (isDud(c) ? 'bad' : 'good') : ''
    el.innerHTML = `${esc(c.name)}${seen ? `<small>${isDud(c) ? '꽝, 0곳' : `AI ${c.ais.length}곳`}</small>` : ''}`
  })
}

async function pick(i: number) {
  if (busy || rounds[at].over) return
  busy = true
  const card = rounds[at].question.cards[i]
  $<HTMLButtonElement>('#act').disabled = true
  if (isDud(card)) await stage?.board.dud(i)
  else await stage?.board.hit(i, card.ais)
  const r = (rounds[at] = open(rounds[at], i))
  mood(busted(r) ? 'shock' : card.ais.length >= 5 || swept(r) ? 'happy' : 'bored')
  if (busted(r)) say(`꽝! 「${card.name}」 얘기는 AI가 아무도 안 했어. 이번 판은 0점.`)
  else if (swept(r)) say(`싹 뜯었네! 덤 ${SWEEP}점까지 ${points(r)}점.`)
  else say(card.ais.length === AIS ? `${AIS}곳이 다 말했네! 한 장 더?` : card.ais.length === 1 ? '겨우 1곳. 한 장 더 뜯을 거야?' : `${card.ais.length}곳이 말했네. 한 장 더?`)
  if (r.over) await finish()
  busy = false
  status()
}

async function finish() {
  const r = rounds[at]
  if (swept(r)) stage?.board.win()
  await stage?.board.rest(r.question.cards.map((c, i) => ({ i, ais: c.ais })).filter(({ i }) => !r.opened.includes(i)))
}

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
    void stage?.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
  } else result()
}

function result() {
  stage?.game.destroy(true)
  stage = undefined
  const score = total(rounds)
  const versus = rival === null ? '' : score > rival ? `친구를 ${score - rival}점 차로 이겼어요!` : score === rival ? '친구와 비겼어요!' : `친구에게 ${rival - score}점 모자라요.`
  const marks = rounds.map(r => (busted(r) ? '💥' : swept(r) ? '👑' : '⭐')).join('')
  app.innerHTML = `<section class="result">
    ${cat(score >= 40 ? 'happy' : rounds.filter(busted).length > 2 ? 'shock' : 'bored')}
    <div class="sheet">
      <h1>${nickname(rounds)}</h1>
      <p class="score">${score}<small>점</small></p>
      ${versus ? `<p class="rival">${versus}</p>` : ''}
      <ol>${rounds.map(r => `<li class="${busted(r) ? 'bad' : 'good'}"><span>${esc(r.question.text)}</span><b>${busted(r) ? '꽝' : `${points(r)}점`}</b></li>`).join('')}</ol>
    </div>
    <button id="share" class="main">친구에게 도전장 보내기</button><p id="told" role="status"></p>
    <button id="again">처음으로</button>
  </section>${foot}`
  scrollTo(0, 0)
  $('#again').onclick = home
  const told = (text: string) => { $('#told').textContent = text }
  $('#share').onclick = async () => {
    const url = `${location.origin}${location.pathname}?d=${day}&s=${score}`
    const text = `AI 눈치게임 ${marks}\n나는 「${nickname(rounds)}」, ${score}점! 이길 수 있어?`
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url })
      else { await navigator.clipboard.writeText(`${text}\n${url}`); told('복사했어요. 친구에게 붙여넣어 보세요.') }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') told('복사하지 못했어요. 다시 눌러 주세요.')
    }
  }
}

addEventListener('resize', () => { if (stage) { stage.resize(); stage.board.place(boxes()) } })
home()
