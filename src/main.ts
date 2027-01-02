import { AIS, BONUS, THEME_ROUNDS, TURNS, aiTotals, aims, busted, colorOf, dailyRounds, ghost, isDud, isLate, nickname, opened, packPicks, play, points, practiceRounds, rank, readChallenge, reward, stop, weekFor, total, twin, type Round, type Turn } from './rules'
import { keep, keepTheme, load, shift, streak, themes, type Result } from './save'
import { AI_NAMES, HOME, LATEST, OLD_WEEKS, REAL, SPOTS, THEMES, WEEKS, WeekError, brandOf, loadWeek, pageOf, type GameSet } from './data'
import { bestLine, lesson, profiles, trait } from './insight'
import { COLOR, MARK, esc, face, lessonText, link, recap, side, weekText } from './recap'
import { STAGES, catFile, headFile, levelOf, type Mood } from './evolve'
import { showGuide } from './guide'
import { crowdBox, pickSpot, spotBox } from './spot'
import { eraseBox, moreBox, wireErase } from './erase'
import { seenBefore } from './seen'
import { doorsBox } from './doors'
import { prize, steps } from './prize'
import { askedBox, sampleBox } from './sample'
import { NOTICE, patiently, weekNotice } from './notice'
import { oracleBox, oracleNews, tellBets, wireOracle } from './oracle-view'
import { backway } from './back'
import { isMuted, setMuted } from './mute'
import { together } from './together'
import { quick } from './quick'
import { quickList } from './quick-rules'
import { usable } from './land'
import { FORKS, race } from './race'
import CROWD from '../data/crowd.json'
import FIRSTS from '../data/firsts.json'
import MILLION from './million.json'
import { counts } from './million'
import { ABROAD, HINTS, LANG, others, t as L, s as many, shelf } from './lang'
import { josa } from './words'
import { album, confetti, count, fresh, goal, podium, wireAlbum, growing } from './album'
import { sfx, wake } from './sfx'
import { footer, starBox, wireStar } from './foot'
import { award, book, collect, hot } from './stickers'
import type { mount } from './scene'

document.documentElement.lang = LANG
// 게임이 켜졌다고 index.html의 구조 장치에 알린다. 늦게 켜졌으면 그 버튼도 지운다.
document.documentElement.dataset.on = '1'
document.querySelectorAll('#stuck, #slow').forEach(e => e.remove())
try { sessionStorage.removeItem('ai-nunchi.reload') } catch { /* 저장소를 막은 브라우저 */ }
const app = document.querySelector<HTMLElement>('#app')!
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
const IDS = Object.keys(THEMES)
const invited = readChallenge(location.search, today, OLD_WEEKS, { weeks: WEEKS, ids: IDS }), asked = new URLSearchParams(location.search).get('q')
let { day, theme, rival } = invited
/** 오늘 쓰는 주의 문제와, 지금 놀고 있는 주의 문제(지난 도전장이면 다르다) */
let now: GameSet = LATEST, set: GameSet = LATEST, friend: GameSet | null = null
let trouble = invited.broken ? L('예전 방식이거나 잘못된 도전장이라 점수를 견줄 수 없어요. 이야기를 골라 새로 시작해요.', 'This challenge link is broken, so scores can’t be compared. Pick a country and start fresh.', 'このリンクでは点数を比べられません。テーマを選んで、新しく始めましょう。') : ''
/** 이번 주 문제를 받지 못해 다시 받을 수 있을 때 참이다. */
let retry = false
/** official은 날짜로 정해진 문제, 아니면 연습이다. */
let official = true
// 일부 앱은 대표 주소로 공유한다. 도전장으로 열었을 때는 날짜와 점수가 남게 대표 주소를 뺀다.
if (location.search) document.querySelector('link[rel=canonical]')?.remove()
const store = shelf((() => { try { return localStorage } catch { return undefined } })())
const buzz = (pattern: number | number[]) => { if (!muted) navigator.vibrate?.(pattern) }
const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))
const foot = () => footer(set.week, isLate(today, set.week))

const art = `${import.meta.env.BASE_URL}art/`
/** 지금 고양이가 자란 단계 */
const level = () => levelOf(count(book(store)))
const cat = (mood: Mood, at = level()) => `<img class="cat" src="${art}${catFile(at, mood)}" alt="">`
const star = `<img src="${art}star.webp" alt="">`

let rounds: Round[] = []
/** 친구가 같은 문제에서 고른 것. 도전장에 담겨 있을 때만 있다. */
let theirs: Round[] | null = null
let at = 0
let busy = false
/** 한 게임에 한 번 엿본 답안지. at은 판, k는 로봇이다. */
let peeked: { at: number; k: number } | null = null
let hurry = false, choosing = false, skip = false, settled = false
let muted = isMuted(store)
const soundWord = () => (muted ? L('소리 켜기', 'Sound on', '音を出す') : L('소리 끄기', 'Sound off', '音を消す'))
/** 네 게임이 함께 쓰는 소리 단추. 어디서 끄든 이 기기에 남는다. */
const sound = () => `<button id="mute" aria-pressed="${muted}">${soundWord()}</button>`
app.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('#mute')
  if (!b) return
  setMuted(store, muted = !muted)
  if (stage) stage.board.muted = muted
  b.textContent = soundWord()
  b.setAttribute('aria-pressed', String(muted))
})
/** 하던 게임을 멈추고 첫 화면으로 가는 일. 게임마다 다르다. */
let close: (() => void) | null = null
const way = backway(history, run => addEventListener('popstate', run), () => {
  if (close) return close()
  // 오늘의 문제는 움직이는 도중일 수 있어, 새로 열어서 깨끗이 멈춘다.
  if (!app.querySelector('.play')) return home()
  const url = new URL(location.href)
  url.searchParams.delete('together')
  url.searchParams.delete('million')
  location.replace(url)
})
/** 답을 이미 본 문제를 다시 하는 중이면 스티커를 주지 않는다. */
let again = false
/** 가장 아까운 판만 다르게 골라 보는 중. was는 원래 게임이고, 기록은 바꾸지 않는다. */
type Redo = { i: number; was: Round[]; them: Round[] | null; again: boolean; label: string }
let redo: Redo | null = null
let stage: Awaited<ReturnType<typeof mount>> | undefined

// 첫 화면의 글꼴과 그림이 먼저 오도록 게임 엔진은 그다음에 받는다. 그 전에 시작을 누르면 바로 받는다.
let loading: Promise<typeof import('./scene')> | undefined
const engine = () => (loading ??= import('./scene').catch(e => { loading = undefined; throw e }))
const later = () => setTimeout(() => void engine().catch(() => {}), 1200)
if (document.readyState === 'complete') later()
else addEventListener('load', later, { once: true })
/** 딱지 글자는 그림으로 굳으므로 글꼴 목록을 받은 뒤 그린다. 너무 늦으면 기본 글꼴로 한다. */
const fonts = () => Promise.race([wait(2500), Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[data-font]')].map(l => l.media === 'all' || new Promise(done => { l.addEventListener('load', done); l.addEventListener('error', done) })))])

/** 이번 주 출석 도장판. 월요일부터 일요일까지 보여 준다. */
function attendance() {
  const days = load(store), monday = shift(today, -((new Date(today).getUTCDay() + 6) % 7)), n = streak(days, today)
  const cells = Array.from({ length: 7 }, (_, i) => {
    const d = shift(monday, i), done = !!days[d]
    return `<li class="${done ? 'done' : ''}${d === today ? ' now' : ''}"><span>${L('월화수목금토일', 'MTWTFSS', '月火水木金土日')[i]}</span>${done ? star : ''}</li>`
  }).join('')
  return `<div class="attend"><p>${L('출석 도장', 'Daily stamps', '出席スタンプ')}${n > 1 ? ` <b>${L(`${n}일째!`, `${n} days in a row!`, `${n}日連続！`)}</b>` : ''}</p><ol>${cells}</ol></div>`
}

let clock = 0
/** 한국 시각으로 자정까지 남은 시간 */
function countdown() {
  clearInterval(clock)
  const tick = () => {
    const el = app.querySelector('#left')
    if (!el) return clearInterval(clock)
    const left = Date.parse(shift(today, 1)) - (Date.now() + 9 * 3600_000)
    if (left <= 0) { el.innerHTML = `<button id="fresh">${L('새 문제가 나왔어요!', 'New questions are out!', '新しい問題が出ました！')}</button>`; $('#fresh').onclick = () => location.assign(location.pathname); return clearInterval(clock) }
    const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
    el.textContent = `${L('새 문제까지', 'New questions in', '次の問題まで')} ${two(left / 3600_000)}:${two(left / 60_000 % 60)}:${two(left / 1000 % 60)}`
  }
  tick()
  clock = window.setInterval(tick, 1000)
}

const pool = (t: string | null) => (t === null ? set.questions : set.questions.filter(q => q.theme === t))
/** 오늘 이 테마의 문제를 뺀 나머지로 연습한다. 공식 기록에는 남지 않는다. */
function practice(t: string, first?: string) {
  ;[set, day, theme, rival, official] = [now, today, t, null, false]
  void begin(practiceRounds(pool(t), `${Date.now()}`, dailyRounds(pool(t), today, now.week, THEME_ROUNDS), first, THEME_ROUNDS))
}
/** 고른 테마로 시작한다. 오늘 이미 끝낸 테마면 다른 문제가 나온다. */
function choose(t: string) {
  if (themes(store, today).done[t]) return practice(t)
  ;[set, day, theme, rival, official] = [now, today, t, null, true]
  void begin(dailyRounds(pool(t), today, now.week, THEME_ROUNDS))
}
/** 도전장의 문제와 친구가 고른 것. 고른 것이 없는 예전 도전장은 보너스가 없던 규칙으로 견준다. */
function arena(): [Round[], Round[] | null] {
  const { day, week, theme, picks } = invited, all = friend!.questions
  if (theme === null) return [dailyRounds(all, day, week), null]
  const list = dailyRounds(all.filter(q => q.theme === theme), day, week, THEME_ROUNDS), them = picks && ghost(list, picks)
  return them ? [list, them] : [list.map(r => ({ ...r, bonus: 0 })), null]
}
/** 다른 세 게임이 끝났을 때 스티커를 주고, 결과에 넣을 조각을 만든다. 어느 게임을 해도 같은 고양이가 자란다. */
function prizes(won: string[]) {
  const before = level(), { book: stuck, fresh: got } = award(store, today, won), grown = levelOf(count(stuck)), name = STAGES[grown].name
  got.forEach((_, i) => setTimeout(() => sfx('stick', muted, i, 0.6), calm ? 0 : 500 + i * STICK_GAP))
  return `${fresh(got)}${grown > before ? `<p class="evolve done" role="status"><b>${name}</b>${josa(name, '으로', '로')} 진화했어요!</p>` : ''}${growing(stuck)}`
}
/** 휴대폰 하나로 여럿이 한다. 오늘의 드라마 문제는 혼자 할 때를 위해 남겨 둔다. */
function party(people?: number) {
  set = now
  way.enter()
  close = together(app, { people, today, store, set: now, skip: new Set(dailyRounds(pool('drama'), today, now.week, THEME_ROUNDS).map(r => r.question.url ?? '')), muted: () => muted, sound, send, home, reward: prizes, star: { box: () => starBox(store), wire: () => wireStar(app, store) } })
}
/** 인원을 누르면 바로 하는 「본 사람은 손 떼기」. 물어볼 영화가 하나도 남지 않았으면 세 판짜리로 간다. */
function table(people: number) {
  if (!quickList(FIRSTS, seenBefore(store)).length) return party(people)
  way.enter()
  close = quick(app, { people, data: FIRSTS, store, muted: () => muted, sound, send, home, battle: () => party(people) })
}
/** 첫 화면의 게임 카드. 목표를 한 줄로 말한다. */
const card = (id: string, picture: string, name: string, goal: string) => `<button id="${id}"><img src="${art}st-${picture}.webp" alt="" width="96" height="96"><span><b>${name}</b><small>${goal}</small></span></button>`
/** 인원을 누르면 바로 시작한다. 로봇과 점수를 겨루는 세 판짜리는 아래 단추로 들어간다. */
const hero = () => `<section class="hero"><img src="${art}st-finger.webp" alt="" width="96" height="96"><div><h2 id="many">아무도 안 본 영화 찾기</h2><p>꾹 누르고, <b>본 사람은 떼요</b></p></div><div class="many" role="group" aria-labelledby="many">${[1, 2, 3, 4].map(n => `<button data-people="${n}">${n}명</button>`).join('')}</div><button id="party" class="line">로봇과 세 판 겨루기</button></section>`
/** 게임을 받는 동안의 상황을 첫 화면의 한 줄에 알린다. */
const tell = (text: string) => { const el = app.querySelector('#state'); if (el) el.textContent = text }
/** 오늘 풀 문제. 답을 미리 알려 주지 않으려고 다른 놀이에서 뺀다. */
const todays = () => new Set(IDS.flatMap(t => dailyRounds(now.questions.filter(q => q.theme === t), today, now.week, THEME_ROUNDS)).map(r => r.question.url ?? ''))
/** 공공데이터로 채점하는 놀이로 가는 버튼. 오늘 문제를 빼고 세 판이 안 되면 보이지 않는다. */
const realButton = () => { const soon = todays(); return REAL.filter(u => !soon.has(u)).length < 3 ? '' : card('real', 'shop', '진짜 1위 맞히기', '하나씩 지워 1위만 남겨요') }
function wireReal() {
  const go = app.querySelector<HTMLButtonElement>('#real')
  if (go) go.onclick = async () => {
    wake()
    go.disabled = true
    try {
      const [{ realGame }, { default: records }] = await patiently(Promise.all([import('./real-view'), import('./records.json')]), tell)
      if (!go.isConnected) return
      set = now
      way.enter()
      close = realGame(app, { set: now, records, skip: todays(), muted: () => muted, sound, home, reward: prizes, star: { box: () => starBox(store), wire: () => wireStar(app, store) } })
    } catch { go.disabled = false; go.focus() }
  }
}
/** 로봇 셋과 하는 땅따먹기로 가는 버튼. 깃발의 이름이 답을 알려 주므로 오늘 문제는 뺀다. */
const landButton = () => { const soon = todays(); return LANG !== 'ko' || now.questions.filter(q => usable(q) && !soon.has(q.url ?? '')).length < 3 ? '' : card('land', 'soil', 'AI와 땅따먹기', '60초 동안 땅을 제일 넓게 차지해요') }
function wireLand() {
  const go = app.querySelector<HTMLButtonElement>('#land')
  if (go) go.onclick = async () => {
    wake()
    go.disabled = true
    try {
      const { landGame } = await patiently(import('./land-view'), tell)
      if (!go.isConnected) return
      set = now
      way.enter()
      close = landGame(app, { set: now, skip: todays(), muted: () => muted, sound, home, reward: prizes })
    } catch { go.disabled = false; go.focus() }
  }
}
/** 로봇이 몰리는 길을 피하는 미니카. 길 이름이 답을 알려 주므로 오늘 문제는 뺀다. 접지 않고 손가락 눈치게임 아래에 둔다. */
const RACE = 'AI 답 맞히고 아이템 쏘기'
const raceBox = () => { const soon = todays(); return race(now.questions.filter(q => !soon.has(q.url ?? '')), today).forks.length < FORKS ? '' : `<button id="race" class="race-go"><img src="${art}race-car.webp" alt="" width="76" height="60"><span><b>문방구 미니카</b><small>${RACE}</small></span><i>출발</i></button>` }
function wireRace() {
  const go = app.querySelector<HTMLButtonElement>('#race'), line = go?.querySelector('small')
  if (go && line) go.onclick = async () => {
    wake()
    go.disabled = true
    try {
      const { raceGame } = await patiently(import('./race-view'), text => { line.textContent = text })
      if (!go.isConnected) return
      set = now
      way.enter()
      close = raceGame(app, { set: now, skip: todays(), muted: () => muted, sound, home, reward: prizes })
    } catch { go.disabled = false; go.focus() }
  }
}
/** 다음 주에 AI가 더 많이 말할 쪽을 고르는 놀이. 지난 주들의 실제 답으로 바로 채점한다. */
const foreseeBox = () => `<button id="foresee" class="race-go foresee-go"><img src="${art}robot-2-up.webp" alt="" width="64" height="64"><span><b>AI 예언</b><small>다음 주에 더 많이 말할 쪽은?</small></span><i>맞히기</i></button>`
function wireForesee() {
  const go = app.querySelector<HTMLButtonElement>('#foresee'), line = go?.querySelector('small')
  if (go && line) go.onclick = async () => {
    wake()
    go.disabled = true
    try {
      const { foreseeGame } = await patiently(import('./foresee-view'), text => { line.textContent = text })
      if (!go.isConnected) return
      set = now
      way.enter()
      close = foreseeGame(app, { week: now.week, today, store, skip: todays(), muted: () => muted, sound, home, reward: prizes })
    } catch { go.disabled = false; go.focus() }
  }
}
/** 천만 영화를 떠올리는 놀이. AI가 말한 편수를 보여 주므로 그 질문이 오늘 문제인 날과 이번 주에 없는 날에는 숨긴다. */
function millionBox() {
  const q = now.questions.find(x => x.url === MILLION.slug), all = q && !todays().has(MILLION.slug) ? counts(MILLION.films, q.said ?? q.answers).filter(n => n !== null) : []
  if (LANG !== 'ko' || !q || all.length < 3) return ''
  const [low, high] = [Math.min(...all), Math.max(...all)]
  return `<div class="rows">${card('million', 'crown', '90초 천만 영화', `${MILLION.films.length}편 가운데 AI는 ${low === high ? `${low}편` : `${low}편부터 ${high}편까지`} 말했어요. 나는?`)}</div><p class="from">${weekText(now.week)} 답변, 출처: ${link(pageOf(q), 'GenRank.com 원문')}, ${link(MILLION.url, MILLION.provider)}</p>`
}
/** 첫 화면에서 접어 두는 묶음. 편 곳은 이 탭에서만 기억해, 놀이를 하고 돌아와도 펴져 있다. */
const FOLDS = 'ai-nunchi.folds'
const unfolded = (): string[] => { try { const l = JSON.parse(sessionStorage.getItem(FOLDS) ?? '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
const fold = (id: string, title: string, about: string, open: boolean, body: string) => `<h2><button class="fold" data-fold="${id}" aria-expanded="${open}" aria-controls="fold-${id}">${title}</button></h2><p class="about"${open ? ' hidden' : ''}>${about}</p><div id="fold-${id}"${open ? '' : ' hidden'}>${body}</div>`
function wireFolds() {
  app.querySelectorAll<HTMLButtonElement>('[data-fold]').forEach(b => { b.onclick = () => {
    const open = b.getAttribute('aria-expanded') !== 'true', id = b.dataset.fold!, box = $(`#fold-${id}`)
    b.setAttribute('aria-expanded', String(open))
    box.hidden = !open
    ;(box.previousElementSibling as HTMLElement).hidden = open
    try { sessionStorage.setItem(FOLDS, JSON.stringify([...unfolded().filter(x => x !== id), ...(open ? [id] : [])])) } catch { /* 기억하지 못해도 펴고 접을 수 있다. */ }
  } })
}
/** 손가락 눈치게임 말고 할 수 있는 것을 한데 모은다. 어느 것을 해도 같은 고양이가 자란다. */
function plays(stuck: ReturnType<typeof book>, mine: boolean, back: boolean) {
  const land = landButton(), real = realButton()
  const about = ['오늘의 문제', land && 'AI와 땅따먹기', real && '진짜 1위 맞히기'].filter(Boolean).join(', ')
  return `<section class="ten-box">${fold('plays', '다른 놀이', about, back || unfolded().includes('plays'), `<div class="games">${card('quiz', 'star', '오늘의 문제', '로봇 여섯보다 높은 점수를 내요')}${land}${real}</div><p id="state" role="status">${land && real ? '' : NOTICE.empty}</p>${millionBox()}${growing(stuck)}${mine ? album(stuck) : ''}`)}</section>`
}
function wireMillion() {
  const go = app.querySelector<HTMLButtonElement>('#million')
  if (go) go.onclick = async () => {
    wake()
    go.disabled = true
    try {
      const { millionGame } = await patiently(import('./million-view'), tell)
      if (!go.isConnected) return
      set = now
      way.enter()
      close = millionGame(app, { set: now, muted: () => muted, sound, send, home })
    } catch { go.disabled = false; go.focus() }
  }
}
/** 친구가 푼 문제 그대로 겨룬다. 테마가 없는 예전 도전장은 다섯 판이다. */
function duel() {
  ;({ day, theme, rival } = invited)
  set = friend!
  official = true
  void begin(...arena())
}

const EXAMPLE: Record<string, string> = { korea: 'K-pop, K-dramas', japan: 'Anime, manga', usa: 'Movies, sitcoms', latin: 'Music, telenovelas', food: '치킨, 떡볶이, 커피', drama: '사극, 로코, 천만 영화', variety: '연애, 여행, 추리', travel: '첫 해외여행, 야경', apps: 'OTT, 음악, 쇼핑', play: '웹툰, 만화, PC방', ...L<Record<string, string>>({}, {}, { drama: '韓ドラ、邦画、名作', anime: '漫画、ゲームも', music: 'K-POP、J-POP', food: 'グミ、アイス、パン', travel: '島、世界遺産', shop: '100均、配信アプリ' }) }
/** 테마 고르기. 오늘 끝낸 테마에는 등수를 찍는다. */
const picker = () => {
  const { done } = themes(store, today)
  return `<div class="themes">${IDS.map((t, i) => `<button data-t="${t}" class="c${i % 4}">${THEMES[t]}<small>${done[t] ? L(`오늘 ${done[t].place}등, 다른 문제로`, `#${done[t].place} today. Play more`, `今日は${done[t].place}位。別の問題へ`) : EXAMPLE[t] ?? ''}</small></button>`).join('')}</div><div class="pair"><button id="any" class="line">${L('아무거나', 'Surprise me', 'おまかせ')}</button><button id="how" class="line">${L('게임 방법', 'How to play', 'あそびかた')}</button></div>`
}
const guideAgain = () => showGuide(LANG)
function wire() {
  app.querySelectorAll<HTMLElement>('.themes button').forEach(b => { b.onclick = () => choose(b.dataset.t!) })
  const { done } = themes(store, today), left = IDS.filter(t => !done[t]), from = left.length ? left : IDS
  $('#any').onclick = () => choose(from[Math.floor(Math.random() * from.length)])
  $('#how').onclick = guideAgain
}

/** 분석 페이지에서 고른 질문으로 들어왔는지 본다. */
const wanted = () => now.questions.find(q => q.url === asked)

/** 고른 딱지가 있으면 주소의 점수 대신 다시 계산한 점수를 쓴다. */
const dareScore = () => { const them = arena()[1]; return them ? total(them) : invited.rival }

function home() {
  close = null
  way.leave()
  set = now
  const from = wanted(), dare = !!friend && invited.rival !== null, any = Object.keys(load(store)).length > 0
  const stuck = book(store), mine = Object.keys(stuck.got).length > 0
  // 오늘 풀 문제의 답을 미리 알려 주지 않는다.
  const soon = todays(), spot = now === LATEST ? pickSpot(SPOTS, new Set(now.questions.map(q => q.url ?? '')), soon) : undefined
  const told = LANG === 'ko'
  // 도전장이나 질문을 보고 온 사람에게는 오늘의 문제를 바로 보인다.
  const front = LANG === 'ko' && invited.rival === null && !invited.broken && !from
  app.innerHTML = `<section class="home${front ? ' front' : ''}">
    ${LANG === 'ko' ? '<a class="back-top" href="/">로봇 여섯 잡기</a>' : ''}${others('class="lang" ').join('').replace('English<', `English${HINTS.en}<`).replace('日本語<', `日本語${HINTS.ja}<`)}
    <div class="crew">${[0, 1, 2].map(face).join('')}${cat('bored')}${[3, 4, 5].map(face).join('')}</div>
    <div class="sheet">
      <h1>${L('AI 눈치게임', 'AI Nunchi Game', 'AIヌンチゲーム')}</h1>
      ${trouble ? `<p class="trouble" role="status">${trouble}</p>${retry ? `<button id="retry" class="line">${L('다시 받기', 'Try again', 'もう一度読み込む')}</button>` : ''}` : ''}
      ${dare ? `<p class="rival">${L(`친구가 ${invited.theme ? `「${THEMES[invited.theme]}」에서 ` : ''}${dareScore()}점을 냈어요!`, `Your friend scored ${dareScore()}${invited.theme ? ` in ${THEMES[invited.theme]}` : ''}!`, `友だちが${invited.theme ? `「${THEMES[invited.theme]}」で` : ''}${dareScore()}点を出しました！`)}</p><button id="start" class="main">${L('도전 받기', 'Accept the challenge', '挑戦を受ける')}</button>`
        : from ? `<p class="lead">${L(`「${esc(from.text)}」<br>AI들은 뭐라고 답했을까요?`, `“${esc(from.text)}”<br>What did the AIs say?`, `「${esc(from.text)}」<br>AIは何と答えた？`)}</p><button id="start" class="main">${L('이 질문으로 시작', 'Start with this question', 'この質問で始める')}</button>`
        : front ? `${eraseBox(FIRSTS, seenBefore(store))}${hero()}${foreseeBox()}${raceBox()}`
        : L('', '<p class="lead">Guess <b>what AIs said</b><br>about K-pop, anime and more.<br>Dodge robots, <b>score double!</b></p>', '<p class="lead">AIが<b>何と答えたか</b>を当てるゲーム。<br>ロボットとかぶらなければ<b>2倍！</b></p>')}
      ${front ? '' : `<h2 class="ask">${dare || from ? L('다른 이야기로 하기', 'Or pick a country', '別のテーマで遊ぶ') : L('혼자 푸는 오늘의 문제', 'Today’s quiz: where to?', '今日の問題、どれで遊ぶ？')}</h2>${picker()}${any ? growing(stuck) + attendance() : ''}`}
      ${mine && !front ? album(stuck) : ''}
    </div>
    ${front ? oracleNews(now, store, today) : ''}
    ${front ? moreBox(FIRSTS, seenBefore(store)) : told ? crowdBox(CROWD) : ''}
    ${!told && spot ? spotBox(spot, now.week, LANG) : ''}
    ${front ? plays(stuck, mine, mine || any) + doorsBox : ''}
    ${any || front ? '' : growing(stuck)}
    ${front ? `<section class="answers">${fold('answers', '이번 주 AI의 답 더 보기', '많이 본 작품만 권할까, 한 판은 어떻게 끝날까', unfolded().includes('answers'), crowdBox(CROWD) + (spot ? spotBox(spot, now.week, LANG) : '') + sampleBox(now.questions, now.week, AI_NAMES, soon) + askedBox(now.questions, now.week, soon) + ABROAD)}</section>` : (told && spot ? spotBox(spot, now.week, LANG) : '') + ABROAD}
    ${any ? '<p id="left"></p>' : ''}
    ${L('', `<p class="nunchi"><b>Nunchi</b> (noon-chee) is Korean for reading the room.<br>${now.questions.length} questions asked in English, not a translation.</p>`, `<p class="nunchi"><b>ヌンチ</b>は韓国語で「空気を読む力」のこと。<br>翻訳ではなく、日本語で聞いた${now.questions.length}問です。</p>`)}
  </section>${foot()}`
  wireAlbum(app)
  scrollTo({ top: 0, behavior: 'instant' })
  if (any) countdown()
  if (front) {
    app.querySelectorAll<HTMLElement>('[data-people]').forEach(b => { b.onclick = () => { wake(); table(Number(b.dataset.people)) } })
    $('#party').onclick = () => { wake(); party() }
    $('#quiz').onclick = quiz
    wireErase(app, FIRSTS, store, () => buzz(12), send)
    wireFolds()
    void tellBets(app, store, now.week)
  }
  else wire()
  wireReal()
  wireLand()
  wireRace()
  wireForesee()
  wireMillion()
  if ($('#retry')) $('#retry').onclick = () => { trouble = ''; retry = false; void ready() }
  if ($('#start')) $('#start').onclick = () => (dare ? duel() : practice(from!.theme!, from!.url))
}
/** 오늘의 문제에서 이야기를 고르는 화면. 한국어판의 첫 화면에서 들어온다. */
function quiz() {
  way.enter()
  const any = Object.keys(load(store)).length > 0
  app.innerHTML = `<section class="home quiz"><div class="crew">${[0, 1, 2].map(face).join('')}${cat('bored')}${[3, 4, 5].map(face).join('')}</div>
    <div class="sheet"><h1 tabindex="-1">오늘의 문제</h1><p class="lead">AI가 말했을 이름을 골라요.<br>로봇과 안 겹치면 <b>두 배!</b></p>
      <h2 class="ask">어떤 이야기로 할까요?</h2>${picker()}${any ? attendance() : ''}<button id="back" class="line">처음으로</button></div>
    ${any ? '<p id="left"></p>' : ''}</section>${foot()}`
  wire()
  scrollTo({ top: 0, behavior: 'instant' })
  $('h1').focus({ preventScroll: true })
  if (any) countdown()
  $('#back').onclick = home
}

async function begin(list: Round[], them: Round[] | null = null, repeat = false, what: Redo | null = null) {
  wake()
  way.enter()
  again = repeat
  redo = what
  rounds = list
  theirs = them
  at = what?.i ?? 0
  peeked = null
  choosing = skip = settled = false
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="play${newcomer() ? ' first' : ''}${redo ? ' redo' : ''}">
    <header><span id="step"></span><span id="place"></span>${sound()}</header>
    <p id="say" role="status"></p>
    <ol class="seats">${[-1, 0, 1, 2, 3, 4, 5].map(k => `<li${k < 0 ? ' class="me"' : ` title="${esc(set.names[k])}"`}><em class="aim"></em><b>0</b><span>${k < 0 ? L('나', 'Me', 'わたし') : esc(AI_NAMES[k].replace(/^AI ?(?=Mode|モード)/, ''))}</span><i>${k < 0 ? cat('bored') : face(k)}</i>${k < 0 ? '' : `<button class="peer" data-k="${k}" aria-label="${L(`${esc(set.names[k])} 살펴보기`, `About ${esc(set.names[k])}`, `${esc(set.names[k])}を見る`)}"></button>`}</li>`).join('')}</ol>
    <div class="sheet"><p class="banner" aria-hidden="true"></p><p class="asked">${L('AI들에게 이렇게 물었어요', 'We asked six AIs', 'AIにこう聞きました')}</p><h2 id="question" tabindex="-1"></h2><div class="canvas" aria-hidden="true"></div><div class="cards"></div></div>
    <div id="recap"></div>
    <div class="hands"><button id="peek" class="main"></button><button id="act" class="main"></button></div>
    <button id="how" class="line">${L('게임 방법', 'How to play', 'あそびかた')}</button>
    <dialog id="robot" aria-labelledby="robot-name"></dialog>
  </section>${foot()}`
  $('#act').onclick = () => void act()
  $('#how').onclick = guideAgain
  // 움직이는 동안 게임판을 누르면 빨리 넘긴다.
  $('.play .sheet').addEventListener('pointerdown', () => { if (busy && !$('#act').classList.contains('skip')) { hurry = true; stage?.board.pace(7) } }, true)
  $('#peek').onclick = () => {
    if (busy || peeked || rounds[at].over) return
    choosing = !choosing
    say(choosing ? L('누구의 답안지를 볼까? 로봇을 눌러 봐.', 'Whose answers do you want to see? Tap a robot.', 'だれの答えをのぞく？ロボットをタップしてね。') : hintText())
    status()
  }
  app.querySelectorAll<HTMLElement>('.peer').forEach(b => { b.onclick = () => meet(Number(b.dataset.k)) })
  $<HTMLDialogElement>('#robot').onclick = e => { if (e.target === e.currentTarget) (e.currentTarget as HTMLDialogElement).close() }
  cards()
  setting = draw()
}

/** 그림 무대를 준비한다. 그 사이에 버튼만으로 시작했다면 그림 없이 이어 간다. */
let setting: Promise<void> = Promise.resolve(), plain = false
async function draw() {
  plain = false
  const box = $('.canvas')
  try {
    const made = await (await Promise.all([engine(), fonts()]))[0].mount(box, level())
    if (plain || !box.isConnected) return made.game.destroy(true)
    stage = made
    stage.board.muted = muted
    $('.play').classList.add('drawn')
    await Promise.all([stage.board.enter(spots('.seats li>i')), stage.board.deal(rounds[at].question.cards.map(c => c.name), boxes())])
    settled = true
    if (peeked) showPeek()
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

/** 질문이 세 줄이 되면 글자를 한 단계 줄여 아래 버튼이 화면 밖으로 밀리지 않게 한다. */
function ask(text: string) {
  const q = $('#question')
  q.classList.remove('long')
  q.textContent = text
  const lines = document.createRange()
  lines.selectNodeContents(q)
  q.classList.toggle('long', new Set([...lines.getClientRects()].map(r => Math.round(r.top))).size > 2)
}

function cards() {
  const r = rounds[at]
  ask(r.question.text)
  $('.cards').innerHTML = r.question.cards.map(c => `<button>${esc(c.name)}</button>`).join('')
  app.querySelectorAll<HTMLElement>('.cards button').forEach((b, i) => feel(b, i))
  mood('bored')
  say(hintText())
  banner(redo ? L('이번엔 다르게!', 'Try it differently!', '今度はちがう札で！') : r.boost > 1 ? L('마지막 판! 점수 2배', 'Last round! Double', '最後の回！点数2倍') : L(`${at + 1}판`, `Round ${at + 1}`, `${at + 1}回戦`))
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
  return newcomer() ? L('머리 위 색은 로봇이 고를 딱지야. 덜 몰린 색에서 AI가 말했을 이름을 골라 봐!', 'Avoid the colors above the robots. Pick a name AIs said!', '頭の上はロボットのねらう色。すいた色から、AIが挙げた名前を選ぼう！') : L('로봇 머리 위에 노리는 색이 보이지? 덜 몰린 걸 골라 봐.', 'See the colors above the robots? Go where it’s quiet.', 'ロボットの頭の上に、ねらう色が見えるよね？すいてる色を選ぼう。')
}
/** 처음 하는 사람의 첫 점수. 별이 몇 개라 이 점수가 됐는지 말해 준다. */
const why = (stars: number, people: number, gain: number) => people === 1 ? L(`혼자 골랐네! AI ${stars}명이 말한 이름이라 별 ${stars}개의 2배, ${gain}점!`, `All to yourself! ${many(stars, 'AI')} said it, so ${many(stars, 'star')} × 2 = ${gain}!`, `ひとりじめ！AI${stars}つが挙げた名前だから、星${stars}個の2倍で${gain}点！`) : L(`${people}명이 몰렸어. AI ${stars}명이 말한 별 ${stars}개를 나눠서 ${gain}점.`, `${people} on one card. ${many(stars, 'star')} split ${people} ways: ${gain}.`, `${people}人が集まったよ。星${stars}個を分け合って${gain}点。`)
const novice = () => at === 0 && !redo && newcomer()

const hintText = () => (rounds[at].turns.length ? more() : redo ? before() : at === 0 ? guide() : rounds[at].boost > 1 ? L('마지막 판! 점수가 모두 2배야.', 'Last round! Everything counts double.', '最後の回！点数はぜんぶ2倍だよ。') : at === 1 && newcomer() ? L('이제 아래 엿보기로 로봇 하나의 답을 한 번 훔쳐볼 수 있어!', 'New trick: use Peek to see one robot’s answers, once!', '下の「のぞき見」で、ロボット1体の答えを1回だけ見られるよ！') : L('새 판이야. 이번엔 어디로 몰릴까?', 'New round. Where will they go this time?', '新しい回だよ。今度はどこに集まるかな？'))
/** 처음에 골랐던 아까운 딱지를 짚어 준다. */
function before() {
  const r = redo!.was[redo!.i], me = r.question.cards[lesson(r, colorOf)!.me].name
  return L(`아까는 「${me}」${josa(me, '을', '를')} 골랐어. 이번엔 다르게 골라 봐!`, `Last time you picked “${me}”. Try something else!`, `さっきは「${me}」を選んだよ。今度はちがう札にしてみよう！`)
}
/** 멈출지 고민할 때 필요한 정보: 남은 딱지와 그 안의 꽝 */
function more() {
  const r = rounds[at], seen = opened(r), left = r.question.cards.filter((_, i) => !seen.has(i))
  if (novice() && r.turns.length === 1) { const n = left.filter(isDud).length; return L(`이제 조심! 꽝 ${n}장은 아무도 말 안 한 이름이야. 뽑으면 0점, 멈추면 ${points(r)}점!`, `${n} cards are duds no AI said. Hit one: 0. Stop now: ${points(r)}!`, `ここから注意！${n}枚はだれも挙げてないハズレ。引けば0点、やめれば${points(r)}点！`) }
  if (r.bonus && r.turns.length === TURNS - 1) return L(`한\u00a0장만 더 성공하면 보너스\u00a0${BONUS * r.boost}점! 꽝은 ${left.length}장 중 ${left.filter(isDud).length}장.`, `One more hit for a +${BONUS * r.boost} bonus! ${left.filter(isDud).length} of ${left.length} are duds.`, `あと1枚当てればボーナス${BONUS * r.boost}点！残り${left.length}枚のうちハズレは${left.filter(isDud).length}枚。`)
  return L(`한\u00a0장\u00a0더? 남은\u00a0${left.length}장 중 ${left.filter(isDud).length}장이 꽝이야. 꽝이면 0점!`, `One more? ${left.filter(isDud).length} of ${left.length} are duds, and a dud means 0!`, `もう1枚いく？残り${left.length}枚のうち${left.filter(isDud).length}枚がハズレ。引いたら0点！`)
}

/** 누르고 있거나 초점을 둔 딱지의 색을 누가 노리는지 보여 준다. */
function look(i: number | null) {
  if (busy) return
  const hint = aims(rounds[at]), robots = i === null ? [] : hint.flatMap((c, k) => (c === colorOf(i) ? [k] : []))
  app.querySelectorAll('.seats li').forEach((li, k) => { li.classList.toggle('hot', robots.includes(k - 1)); li.classList.toggle('cold', i !== null && k > 0 && !robots.includes(k - 1)) })
  if (settled) stage?.board.watch(i, robots)
}
/** 짧게 누르면 고르고, 길게 누르면 살펴보기만 한다. */
function feel(b: HTMLElement, i: number) {
  let from = 0
  const off = () => { if (!b.matches(':focus-visible')) look(null) }
  b.onpointerdown = e => { from = e.timeStamp; look(i) }
  b.onpointerup = b.onpointerleave = b.onpointercancel = off
  b.onfocus = () => { if (b.matches(':focus-visible')) look(i) }
  b.onblur = () => look(null)
  b.oncontextmenu = e => e.preventDefault()
  b.onclick = e => {
    const held = from && e.timeStamp - from > 450
    from = 0
    if (!held) return void pick(i)
    if (busy) return
    const n = aims(rounds[at]).filter(c => c === colorOf(i)).length
    { const c = `${COLOR[colorOf(i)]} ${MARK[colorOf(i)]}`; say(n ? L(`${c}을 노리는 로봇은 ${n}명. 고르려면 짧게 눌러.`, `${many(n, 'robot')} going for ${c}. Tap quickly to pick.`, `${c}をねらうロボットは${n}体。選ぶなら短くタップ。`) : L(`${c}은 아무도 안 노려. 빈 곳이거나 꽝!`, `No one wants ${c}. A gap, or a dud!`, `${c}はだれもねらってない。穴場か、ハズレ！`)) }
  }
}

const survey = () => profiles(set.questions.map(q => ({ slug: q.url ?? '', text: q.text, category: '', said: q.said ?? q.answers })))
const pct = (a: number, b: number) => `${Math.round((a / Math.max(1, b)) * 100)}%`
/** 결과에서 보여 주는 AI 하나. 나와 가장 많이 겹친 AI이고, 겹친 적이 없으면 1등 로봇이다. */
function mate(best: number) {
  const same = twin(rounds), k = same?.k ?? best, all = survey(), p = all[k], name = `<b>${esc(set.names[k])}</b>`
  const r = same ? rounds.find(r => r.turns.some(t => t.ais[k] === t.me))! : rounds[0], card = same && r.question.cards[r.turns.find(t => t.ais[k] === t.me)!.me].name
  const nth = card ? (r.question.said?.[k] ?? r.question.answers[k]).indexOf(card) + 1 : 0
  return `<section class="mate"><h2>${same ? L('나와 가장 닮은 AI', 'The AI that thinks like you', 'わたしに似ているAI') : L('오늘의 1등 로봇', 'Today’s top robot', '今日の1位ロボット')}</h2>
    <div>${face(k)}<p>${name}${trait(all, k)}</p></div>
    <p>${same ? L(`이번 게임에서 ${same.times}번 같은 딱지를 골랐어요.${nth ? ` 「${esc(card as string)}」${josa(card as string, '은', '는')} 이 AI가 ${nth}번째로 말한 이름이에요.` : ''}`, `You picked the same card ${same.times === 1 ? 'once' : `${same.times} times`}.${nth ? ` “${esc(card as string)}” was name #${nth} in its answer.` : ''}`, `このゲームで${same.times}回、同じ札を選びました。${nth ? `「${esc(card as string)}」は、このAIが${nth}番目に挙げた名前です。` : ''}`) : L('나와 한 번도 겹치지 않았어요.', 'You never picked the same card.', '一度もかぶりませんでした。')} ${link(pageOf(r.question), L('답변 원문', 'See the answer', '回答の原文'))}</p>
    <p class="note">${L(`첫마디가 다수와 같은 답 ${pct(p.follow, p.judged)}, 혼자만 꺼낸 이름 ${pct(p.lone, p.names)}. ${weekText(set.week)}의 답 ${p.answered}개를 직접 셌어요.`, `Opens like the majority ${pct(p.follow, p.judged)}, names no one else said ${pct(p.lone, p.names)}. Our tally of ${p.answered} answers from ${weekText(set.week)}.`, `最初の答えが多数派と同じ：${pct(p.follow, p.judged)}、自分だけが挙げた名前：${pct(p.lone, p.names)}。${weekText(set.week)}の回答${p.answered}件を独自に集計。`)}</p></section>`
}
/** 로봇 소개. 이번 주에 실제로 답한 것만 센다. */
function meet(k: number) {
  if (busy) return
  const all = survey(), p = all[k], box = $<HTMLDialogElement>('#robot')
  const can = !peeked && !redo && !rounds[at].over
  box.innerHTML = `<div class="robot">${face(k)}<div><small>${esc(set.names[k])}</small><h3 id="robot-name" tabindex="-1" autofocus>${trait(all, k)}</h3></div></div>
    <dl><div><dt>${L('한 번에 말하는 이름', 'Names per answer', '1回に挙げる名前の数')}</dt><dd>${p.length.toFixed(1)}${L('개', '', '')}</dd></div><div><dt>${L('첫마디가 다수와 같음', 'Opens like the majority', '最初の答えが多数派と同じ')}</dt><dd>${pct(p.follow, p.judged)}</dd></div><div><dt>${L('혼자만 꺼낸 이름', 'Names no one else said', '自分だけが挙げた名前')}</dt><dd>${pct(p.lone, p.names)}</dd></div></dl>
    <p class="note">${L(`${weekText(set.week)}, 이름을 말한 답 ${p.answered}개로 센 값. ${link(HOME, 'GenRank.com')} 데이터를 직접 집계했어요.`, `Counted from ${p.answered} answers in ${weekText(set.week)}. Our own tally of ${link(HOME, 'GenRank.com')} data.`, `${weekText(set.week)}、名前を挙げた回答${p.answered}件から数えた値。${link(HOME, 'GenRank.com')}のデータを独自に集計しました。`)}</p>
    ${can ? L('<button id="do" class="main">이 답안지 엿보기</button><p class="note">한 게임에 한 번. 이 판의 딱지에 말한 순서가 번호로 붙어요.</p>', '<button id="do" class="main">Peek at these answers</button><p class="note">Once per game. Numbers on the cards show the order this AI said them.</p>', '<button id="do" class="main">この答えをのぞく</button><p class="note">1ゲームに1回だけ。この回の札に、挙げた順番の数字がつきます。</p>') : `<p class="note">${redo ? L('다시 골라 보는 판에서는 엿볼 수 없어요.', 'No peeking in a replayed round.', '選び直しの回では、のぞき見できません。') : peeked ? L('엿보기는 이번 게임에서 이미 썼어요.', 'You already used your peek this game.', 'のぞき見は、このゲームでもう使いました。') : L('판이 끝나서 지금은 엿볼 수 없어요.', 'This round is over, so no peeking now.', 'この回は終わったので、のぞき見できません。')}</p>`}
    <button id="shut" class="line">${L('닫기', 'Close', '閉じる')}</button>`
  $('#shut').onclick = () => box.close()
  if (can) $('#do').onclick = () => {
    box.close()
    peeked = { at, k }
    choosing = false
    say(L(`${AI_NAMES[k]}의 답안지! 번호는 말한 순서야. 번호 없는 딱지는 말하지 않았어.`, `${AI_NAMES[k]}’s answers! Numbers show the order. No number means it never said it.`, `${AI_NAMES[k]}の答えだよ！数字は挙げた順番。数字のない札は挙げてないよ。`))
    status()
    if (settled) showPeek()
  }
  box.showModal()
}
/** 엿본 로봇이 이 판의 딱지를 말한 순서. 엿보지 않은 판이면 비어 있다. */
const answer = () => (peeked?.at === at ? rounds[at].question.answers[peeked.k].map(n => rounds[at].question.cards.findIndex(c => c.name === n)) : [])
const showPeek = () => { if (peeked?.at === at) stage?.board.peek(peeked.k, answer()) }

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
  img.src = `${art}${catFile(level(), to)}`
  img.classList.remove('jump')
  void img.offsetWidth
  if (to !== 'bored') img.classList.add('jump')
}

function status() {
  const r = rounds[at], seen = opened(r)
  $('#step').textContent = redo ? L(`${at + 1}판 다르게 골라 보기`, `Replaying round ${at + 1}`, `${at + 1}回戦を選び直し`) : L(`${at + 1} / ${rounds.length}판${r.boost > 1 ? ' · 2배' : ''}`, `Round ${at + 1}/${rounds.length}${r.boost > 1 ? ' · ×2' : ''}`, `${at + 1} / ${rounds.length}回戦${r.boost > 1 ? ' · 2倍' : ''}`)
  $('.play').classList.toggle('final', r.boost > 1)
  if (at) $('.play').classList.remove('first')
  $('#place').textContent = rounds.some(x => x.turns.length) ? L(`지금 ${rank(rounds)}등`, `#${rank(rounds)} now`, `いま${rank(rounds)}位`) : ''
  const scores = [total(rounds), ...aiTotals(rounds)], top = Math.max(...scores), hint = r.over || busy ? [] : aims(r)
  app.querySelectorAll('.seats li').forEach((li, k) => {
    const b = li.querySelector('b')!
    if (b.textContent !== String(scores[k])) { b.classList.remove('up'); void b.offsetWidth; b.classList.add('up') }
    b.textContent = String(scores[k])
    li.classList.toggle('ahead', top > 0 && scores[k] === top)
    if (!k) return
    const aim = li.querySelector('.aim')!, c = hint[k - 1]
    const next = c === undefined ? '' : c === null ? '<i class="rest">' + L('쉼', 'rest', '休み') + '</i>' : `<i class="c${c}" aria-label="${L(`${COLOR[c]} 딱지를 노림`, `going for ${COLOR[c]}`, `${COLOR[c]}の札をねらっている`)}">${MARK[c]}</i>`
    if (aim.innerHTML !== next) aim.innerHTML = next
  })
  const spy = $<HTMLButtonElement>('#peek'), order = answer()
  spy.disabled = !!peeked || r.over || busy
  spy.hidden = !!peeked || r.over || !!redo
  spy.textContent = choosing ? L('취소', 'Cancel', 'やめる') : L('엿보기', 'Peek', 'のぞく')
  $('.play').classList.toggle('choosing', choosing)
  const over = r.over && !busy
  $('.play').classList.toggle('over', over)
  if (over !== !!$('.recap')) {
    $('#recap').innerHTML = over ? recap(r, set.week, theirs?.[at], redo ? `<div class="duel">${side(L('아까', 'Before', 'さっき'), redo.was[at], points(redo.was[at]) >= points(r))}${side(L('이번', 'Now', '今回'), r, points(r) >= points(redo.was[at]))}</div>${whatIf(redo.was, rounds, at)}` : '') : ''
    // 종이가 화면보다 길면 점수가 먼저 보이게 위를 맞춘다.
    if (over) $('.recap').scrollIntoView({ block: $('.recap').offsetHeight > innerHeight - 90 ? 'start' : 'end', behavior: calm ? 'auto' : 'smooth' })
  }
  const b = $<HTMLButtonElement>('#act')
  b.disabled = busy || (!r.over && !r.turns.length)
  b.textContent = r.over ? (redo ? L('결과로 돌아가기', 'Back to results', '結果に戻る') : at + 1 === rounds.length ? L('결과 보기', 'See results', '結果を見る') : L('다음 판', 'Next round', '次の回へ')) : r.turns.length ? L(`${points(r)}점 챙기고 멈추기`, `Stop and keep ${points(r)}`, `${points(r)}点でやめておく`) : L('딱지를 하나 골라 주세요', 'Pick a card', '札を1枚選んでね')
  app.querySelectorAll<HTMLButtonElement>('.cards button').forEach((el, i) => {
    const c = r.question.cards[i], shown = r.over || seen.has(i)
    el.disabled = shown
    el.className = shown ? (isDud(c) ? 'bad' : 'good') : `c${colorOf(i)}`
    const nth = order.indexOf(i) + 1, told = nth && !shown ? L(`${AI_NAMES[peeked!.k]} ${nth}번째`, `${AI_NAMES[peeked!.k]} #${nth}`, `${AI_NAMES[peeked!.k]} ${nth}番目`) : ''
    if (shown) el.removeAttribute('aria-label')
    else el.setAttribute('aria-label', L(`${c.name}, ${COLOR[colorOf(i)]} 딱지${told && `, ${told}로 말함`}`, `${c.name}, ${COLOR[colorOf(i)]} card${told && `, ${told}`}`, `${c.name}、${COLOR[colorOf(i)]}の札${told && `、${told}`}`))
    el.innerHTML = `${esc(c.name)}${shown ? `<small>${isDud(c) ? L('꽝', 'Dud', 'ハズレ') : L(`AI ${c.ais.length}명`, many(c.ais.length, 'AI'), `AI ${c.ais.length}つ`)}</small>` : told ? `<small>${told}</small>` : ''}`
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
  look(null)
  busy = true
  hurry = false
  choosing = false
  $('.play').classList.remove('choosing')
  $<HTMLButtonElement>('#act').disabled = $<HTMLButtonElement>('#peek').disabled = true
  buzz(12)
  // 준비가 끝나기 전에 골랐으면 조금 기다리고, 너무 늦으면 그림 없이 한다.
  await Promise.race([setting, wait(3000)])
  if (!stage) plain = true
  app.querySelectorAll('.aim').forEach(a => { a.innerHTML = '' })
  const all = play(rounds[at], i), r: Round = { ...all, rest: [] }, turn = r.turns.at(-1)!, card = r.question.cards[i], found = outcome(r, turn)
  for (const [n, text] of L(['하나', '하나, 둘', '하나, 둘, 셋!'], ['One', 'One, two', 'One, two, three!'], ['いち', 'いち、に', 'いち、に、さん！']).entries()) {
    say(text)
    stage?.board.beat(n)
    if (stage && !calm && !hurry) await wait(100)
  }
  const picks = [turn.me, ...turn.ais]
  await stage?.board.gather(picks)
  const good = found.filter(f => f.stars)
  await Promise.all([stage?.board.open(good), isDud(card) ? wait(350).then(() => stage?.board.dud(i, () => sfx('dud', muted))) : undefined])
  await stage?.board.gain(good.map(f => ({ i: f.i, text: `+${f.each}${f.people === 1 ? '!' : ''}`, mine: f.mine })))
  stage?.board.react([turn.gain, ...turn.aiGains], picks)
  buzz(isDud(card) ? [60, 40, 120] : turn.gain >= 6 ? [20, 30, 20, 30, 40] : 20)
  // 혼자 맞힌 순간은 별이 날아가는 동안 함께 터뜨려 기다리는 시간을 늘리지 않는다.
  const heat = hot([...rounds.slice(0, at), r])
  if (heat) {
    sfx('solo', muted, Math.min(heat - 1, 4) * 2)
    void stage?.board.hit(i, heat > 1 ? L(`${heat}연속!`, `${heat} in a row!`, `${heat}連続！`) : L('독차지!', 'ALL MINE!', 'ひとりじめ！'))
  }
  if (turn.gain) {
    const me = spots('.seats .me b')[0], b = $('.seats .me b'), was = Number(b.textContent)
    await stage?.board.collect(i, turn.gain, { x: me.x + me.w / 2, y: me.y + me.h / 2 }, share => { b.textContent = String(was + Math.round(turn.gain * share)) })
  }
  rounds[at] = r
  const people = found.find(f => f.mine)!.people
  const lead = novice() && r.turns.length === 1 && !r.over
  mood(busted(r) ? 'shock' : turn.gain >= 3 ? 'happy' : 'bored')
  if (busted(r)) say(L(`꽝! 「${card.name}」${josa(card.name, '은', '는')} 아무도 말하지 않았어. 이번 판은 0점.`, `Dud! No AI said “${card.name}”. 0 for this round.`, `ハズレ！「${card.name}」を挙げたAIはいなかったよ。この回は0点。`))
  else {
    const got = people === 1 ? L(`${heat > 1 ? `${heat}번 이어서 독차지!` : '혼자 골랐네!'} ${turn.gain}점.`, `${heat > 1 ? `${heat} solos in a row!` : 'All to yourself!'} +${turn.gain}.`, `${heat > 1 ? `${heat}回続けてひとりじめ！` : 'ひとりじめ！'}${turn.gain}点。`) : L(`${people}명이 몰렸어. 나눠서 ${turn.gain}점.`, `${people} on one card. You get ${turn.gain}.`, `${people}人が集まったよ。分け合って${turn.gain}点。`)
    const extra = reward(r)
    say(lead ? why(card.ais.length, people, turn.gain) : extra ? L(`끝까지 성공! 보너스 ${extra}점까지 챙겼어.`, `No duds all the way! +${extra} bonus.`, `最後まで成功！ボーナス${extra}点もゲット。`) : `${got} ${r.over ? '' : more()}`)
    if (extra) { mood('happy'); banner(L(`끝까지 성공! +${extra}`, `Clean run! +${extra}`, `完走！ +${extra}`)); stage?.board.tone(784, 0.05); stage?.board.tone(1047, 0.15) }
  }
  if (r.over) {
    // 끝까지 간 순간은 결과 종이가 올라오기 전에 잠깐 보여 준다.
    if (reward(r) && !hurry) await wait(calm ? 300 : 700)
    await rest(all, picks)
    await finish()
  } else {
    status()
    // 결과를 읽을 틈을 주고 무대로 돌아가 다음 눈치 싸움을 준비한다.
    // 처음 하는 사람에게는 점수가 나온 까닭을 읽을 틈을 더 준다.
    if (!hurry) await wait(lead ? 1600 : 120)
    stage?.board.sticker(picks)
    await stage?.board.enter(spots('.seats li>i'))
    if (lead) say(more())
  }
  busy = hurry = false
  stage?.board.pace()
  status()
}

const finish = () => stage?.board.rest(rounds[at].question.cards.map((c, i) => ({ i, ais: c.ais })).filter(({ i }) => !opened(rounds[at]).has(i)))

/** 내 차례가 끝난 뒤 로봇끼리 마저 고르는 것을 보여 준다. 버튼을 누르면 빨리 넘긴다. */
async function rest(all: Round, before: (number | null | undefined)[]) {
  const steps = all.rest ?? [], b = $<HTMLButtonElement>('#act')
  if (stage && !calm && steps.length) {
    skip = false
    status()
    b.disabled = false
    b.textContent = L('로봇끼리 겨루는 중, 건너뛰기', 'Robots are playing. Skip', 'ロボット同士で勝負中。スキップ')
    b.classList.add('skip')
    stage.board.pace(2.4)
    let last = before
    for (const [n, t] of steps.entries()) {
      if (skip) break
      const picks = [undefined, ...t.ais], cards = [...new Set(t.ais.filter(i => i !== null))]
      stage.board.sticker(last)
      await stage.board.gather(picks)
      await stage.board.open(cards.map(i => ({ i, stars: rounds[at].question.cards[i].ais.length })))
      await stage.board.gain(cards.map(i => { const k = t.ais.indexOf(i); return { i, text: `+${t.aiGains[k]}`, mine: false } }))
      stage.board.react([0, ...t.aiGains], picks)
      rounds[at] = { ...all, rest: steps.slice(0, n + 1) }
      status()
      b.disabled = false
      b.textContent = L('로봇끼리 겨루는 중, 건너뛰기', 'Robots are playing. Skip', 'ロボット同士で勝負中。スキップ')
      if (!skip) await wait(180)
      last = picks
    }
    stage.board.pace()
    b.classList.remove('skip')
    b.disabled = true
  }
  rounds[at] = all
}

async function act() {
  if (busy) {
    if ($('#act').classList.contains('skip')) { skip = true; stage?.board.pace(7) }
    return
  }
  const r = rounds[at]
  if (!r.over) {
    busy = true
    const all = stop(r)
    choosing = false
    rounds[at] = { ...all, rest: [] }
    mood('happy')
    say(all.rest!.length ? L(`${points(r)}점 챙겼어! 로봇끼리는 마저 겨룬대.`, `You kept ${points(r)}! The robots play on.`, `${points(r)}点ゲット！ロボットたちはまだ続けるみたい。`) : L(`${points(r)}점 챙겼어! 남은 딱지는 이랬어.`, `You kept ${points(r)}! Here’s what was left.`, `${points(r)}点ゲット！残りの札はこうだったよ。`))
    status()
    stage?.board.tone(659)
    stage?.board.tone(880, 0.09)
    await rest(all, [])
    await finish()
    busy = false
    status()
  } else if (redo) {
    const { was, them, again: old, i, label } = redo, tried = rounds
    ;[rounds, theirs, again, redo] = [was, them, old, null]
    result({ i, tried, label })
  } else if (++at < rounds.length) {
    cards()
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
    void stage?.board.enter(spots('.seats li>i'))
    // 딱지는 글꼴을 받은 뒤 그려진다. 그 전에 고르면 다 그려질 때까지 기다린다.
    if (stage) setting = stage.board.deal(rounds[at].question.cards.map(c => c.name), boxes())
  } else result()
}

/** 새 스티커가 붙기 시작하는 때와 사이. style.css의 .fresh와 같은 값이다. */
const STICK_AT = 1200, STICK_GAP = 260
/** 스티커가 다 붙고 고양이가 자라는 때 */
const GROW_AT = (n: number) => STICK_AT + n * STICK_GAP + 900
/** 한 판을 다르게 골랐다면 게임이 어떻게 끝났을지 */
function whatIf(was: Round[], tried: Round[], i: number) {
  const a = points(was[i]), b = points(tried[i]), from = rank(was), to = rank(tried)
  return L(`<p class="whatif">다르게 고르니 ${a}점 → <b>${b}점</b>. ${from === to ? `등수는 그대로 ${to}등이에요.` : `이렇게 골랐다면 ${from}등이 아니라 <b>${to}등</b>이에요.`}</p>`, `<p class="whatif">${a} → <b>${many(b, 'point')}</b> with a different pick. ${from === to ? `You’d still be #${to}.` : `You’d be <b>#${to}</b> instead of #${from}.`}</p>`, `<p class="whatif">選び直すと${a}点 → <b>${b}点</b>。${from === to ? `順位は${to}位のままです。` : `こう選んでいたら、${from}位ではなく<b>${to}位</b>でした。`}</p>`)
}
/** back은 한 판을 다르게 골라 보고 돌아왔을 때만 있다. 그때는 기록도 스티커도 건드리지 않는다. */
function result(back?: { i: number; tried: Round[]; label: string }) {
  const score = total(rounds), place = rank(rounds)
  const foe = theirs ? total(theirs) : rival
  const versus = foe === null ? '' : score > foe ? L(`친구를 ${score - foe}점 차로 이겼어요!`, `You beat your friend by ${score - foe}!`, `友だちに${score - foe}点差で勝ちました！`) : score === foe ? L('친구와 비겼어요!', 'It’s a tie with your friend!', '友だちと引き分けです！') : L(`친구에게 ${foe - score}점 모자라요.`, `${many(foe - score, 'point')} short of your friend.`, `友だちまであと${foe - score}点でした。`)
  const marks = rounds.map(r => (busted(r) ? '💥' : r.turns.some(t => t.gain >= 6 * r.boost) ? '🌟' : '⭐')).join('')
  const mine: Result = { score, place, marks, name: nickname(rounds), week: set.week, ...(theme ? { theme } : {}) }, picks = packPicks(rounds)
  const first = !back && official && day === today && rival === null && !!theme && !themes(store, today).done[theme]
  if (first) { keep(store, today, mine); keepTheme(store, today, theme!, mine) }
  const top = themes(store, today).top
  const table = [{ k: -1, name: L('나', 'Me', 'わたし'), score }, ...aiTotals(rounds).map((s, k) => ({ k, name: set.names[k], score: s }))].sort((a, b) => b.score - a.score || a.k - b.k)
  // 가장 많이 놓친 한 차례만 다시 보여 준다.
  const most = rounds.reduce((sum, r) => sum + bestLine(r).score, 0), title = theme ? THEMES[theme] : ''
  const worst = rounds.map(r => ({ r, x: lesson(r, colorOf) })).filter(w => w.x).sort((a, b) => b.x!.missed * b.r.boost - a.x!.missed * a.r.boost)[0]
  const before = level()
  const { book: stuck, fresh: got } = again || back ? { book: book(store), fresh: [] } : collect(store, today, theme, { rounds, peeked: !!peeked, all: IDS.length })
  const grown = levelOf(count(stuck)), grew = grown > before
  const label = back?.label ?? (!official ? L('연습 결과', 'Practice', '練習の結果') : rival !== null ? L('도전 결과', 'Challenge result', '挑戦の結果') : first ? L('오늘의 기록', 'Today’s result', '今日の記録') : L('다시 해 본 결과', 'Replay', 'もう一度やった結果'))
  const look: Mood = place <= 3 ? 'happy' : place >= 6 ? 'shock' : 'bored'
  const { done } = themes(store, today), after = [...IDS.filter(t => !done[t]), ...IDS].find(t => t !== theme)!
  const gift = prize(rounds), step = gift && steps(theme, gift.name)
  const lost = rounds.indexOf(worst.r), better = worst.x!.missed > 0
  /** 가장 아까운 순간. 다르게 골라 보고 돌아왔을 때는 이것이 맨 앞에 온다. */
  const miss = `<section class="missed"><h2>${L('가장 아까운 순간', 'The one that got away', 'いちばん惜しかった回')}</h2>
        <p><small>${esc(worst.r.question.text)}</small>${lessonText(worst.r)}</p>
        ${back ? whatIf(rounds, back.tried, back.i) : ''}
        <p class="note">${L(`답을 다 알았다면 ${most}점까지 낼 수 있었어요.`, `A perfect game was worth ${most}.`, `答えをぜんぶ知っていれば、${most}点まで取れました。`)}</p></section>`
  stage?.game.destroy(true)
  stage = undefined
  app.innerHTML = `<section class="result${place <= 3 ? ' top' : ''}">
    ${place === 1 && !back ? confetti() : ''}
    ${place <= 3 ? podium(table, before) : cat(look, before)}
    ${grew ? '<p class="evolve" role="status">' + L('어? 고양이가 달라지려고 해요…', 'Huh? Your cat is changing…', 'あれ？ねこの様子が…') + '</p>' : ''}
    <div class="sheet">
      <p class="versus">${title ? L(`「${title}」 `, `${title} · `, `「${title}」`) : ''}${label}</p>
      <p class="score">${L(`${place}<small>등</small>`, `<small>#</small>${place}`, `${place}<small>位</small>`)}</p>
      <h1>${mine.name}</h1>
      ${versus ? `<p class="rival">${versus}</p>` : ''}
      ${back || !gift ? miss : `<section class="gift"><h2>${L('오늘은 이거 어때요?', 'How about this one?', '今日はこれにする？')}</h2><b>${brandOf(gift.round.question, gift.name) ? link(brandOf(gift.round.question, gift.name)!, esc(gift.name)) : esc(gift.name)}</b><p>${gift.alone ? L(`AI ${gift.stars}곳이 말했고, 나만 골랐어요`, `${many(gift.stars, 'AI')} said it, and only you picked it`, `AI${gift.stars}つが挙げて、選んだのは自分だけ`) : L(`AI ${gift.stars}곳이 말했는데 놓친 이름이에요`, `${many(gift.stars, 'AI')} said it, but you missed it`, `AI${gift.stars}つが挙げたのに、見逃した名前`)}</p><div>${step!.map(x => link(x.url, x.label)).join('')}<button id="ask">${L('친구에게 묻기', 'Ask a friend', '友だちに聞く')}</button></div><p id="asked" role="status"></p></section>`}
      ${official ? '<button id="share" class="main">' + L('친구에게 도전장 보내기', 'Challenge a friend', '友だちに挑戦状を送る') + '</button><p id="told" role="status"></p>' : ''}
      ${fresh(got)}
      ${LANG === 'ko' && gift && !back ? oracleBox(gift.round.question, gift.name, set.week, store, today) : ''}
      <details class="rest"${theirs ? ' open' : ''}><summary>${L('더 보기', 'More', 'もっと見る')}</summary>
        ${theirs ? `<section class="duels"><h2>${L('친구와 나란히', 'Side by side', '友だちとくらべる')}</h2>${rounds.map((r, i) => `<p>${esc(r.question.text)}</p><div class="duel">${side(L('나', 'You', 'わたし'), r, points(r) >= points(theirs![i]))}${side(L('친구', 'Friend', '友だち'), theirs![i], points(theirs![i]) >= points(r))}</div>`).join('')}</section>` : ''}
        <ol class="table">${table.map((t, n) => `<li style="--p:${n + 1}"${t.k < 0 ? ' class="me"' : ''}>${t.k < 0 ? `<img class="head" src="${art}${headFile(before)}" alt="${L('나', 'Me', 'わたし')}">` : face(t.k)}<span>${esc(t.name)}</span><b>${L(`${t.score}점`, `${t.score}`, `${t.score}点`)}</b></li>`).join('')}</ol>
        ${back || !gift ? '' : miss}
        ${mate(table.find(t => t.k >= 0)!.k)}
        ${goal(stuck)}
        ${album(stuck)}
        ${attendance()}
        ${top ? `<p class="best">${L(`최고 기록 ${top}점`, `Best score: ${top}`, `最高記録 ${top}点`)}</p>` : ''}
        <div class="next"><button id="retry" class="line">${L('같은 문제 다시', 'Same questions again', '同じ問題をもう一度')}</button>${L('<a class="line" href="/insights/">AI의 답, 데이터로 읽기</a>', '', '')}</div>
        <details><summary>${L('나온 질문과 AI 답변 원문', 'Questions and original answers', '出た質問とAIの回答の原文')}</summary><ul>${rounds.map(r => `<li><span>${LANG !== 'ko' ? link(pageOf(r.question), esc(r.question.text)) : `<a href="/q/${r.question.url}/">${esc(r.question.text)}</a> ${link(pageOf(r.question), '원문')}`}</span><b>${busted(r) ? L('꽝', 'Dud', 'ハズレ') : L(`${points(r)}점`, `${points(r)}`, `${points(r)}点`)}</b></li>`).join('')}</ul></details>
      </details>
    </div>
    ${back ? '' : starBox(store)}
    <p id="left"></p>
    <button id="again" class="line">${L('처음으로', 'Home', '最初に戻る')}</button>
    <div class="todo">${better ? `<button id="redo" class="main">${back ? L('또 골라 보기', 'Try again', 'また選び直す') : L(`놓친 ${worst.x!.missed}점 되찾기`, `Win back ${worst.x!.missed}`, `${worst.x!.missed}点を取り返す`)}</button>` : ''}<button id="more" class="main">${L(`${THEMES[after]} 한 판`, `Play ${THEMES[after]}`, `${THEMES[after]}へ`)}</button></div>
  </section>${foot()}`
  // 내용이 바뀌며 브라우저가 보던 자리를 지키려 하므로 그려진 뒤 한 번 더 맨 위로 보낸다.
  scrollTo({ top: 0, behavior: 'instant' })
  requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'instant' }))
  countdown()
  wireAlbum(app)
  wireStar(app, store)
  if (place === 1 && !back) sfx('win', muted)
  // 화면에서 붙는 때에 맞춰 소리를 낸다.
  const shown = $('.result')
  got.forEach((_, i) => setTimeout(() => { if (shown.isConnected) sfx('stick', muted, i, 0.6) }, calm ? 0 : STICK_AT + i * STICK_GAP - 170))
  // 스티커가 다 붙은 뒤 맨 위에 서 있던 고양이가 그 자리에서 자란다.
  if (grew) {
    const me = $<HTMLImageElement>('.result .cat'), next = new Image()
    next.src = `${art}${catFile(grown, look)}`
    const turn = () => {
      if (!shown.isConnected) return
      me.src = next.src
      $<HTMLImageElement>('.table .head').src = `${art}${headFile(grown)}`
      me.classList.add('grown')
      const line = $('.evolve')
      line.innerHTML = L(`<b>${STAGES[grown].name}</b>${josa(STAGES[grown].name, '으로', '로')} 진화했어요!`, `Evolved into <b>${STAGES[grown].name}</b>!`, `<b>${STAGES[grown].name}</b>に進化しました！`)
      line.classList.add('done')
      sfx('grow', muted)
    }
    if (calm) turn()
    else { setTimeout(() => me.classList.add('growing'), GROW_AT(got.length) - 900); setTimeout(turn, GROW_AT(got.length)) }
  }
  const fromTop = rounds.map(r => ({ ...r, turns: [], rest: [], over: false }))
  const them = theirs
  $('#retry').onclick = () => void begin(fromTop, them, true)
  $('#again').onclick = home
  $('#more').onclick = () => choose(after)
  // 다른 판은 그대로 두고 아까운 판만 비워서 다시 고른다.
  if (better) $('#redo').onclick = () => void begin(rounds.map((r, i) => (i === lost ? fromTop[i] : r)), null, true, { i: lost, was: rounds, them, again, label })
  if (official) share(mine, day, picks)
  if (LANG === 'ko' && gift && !back) wireOracle(app, gift.round.question, gift.name, set.week, store, today)
  if (gift && !back) $('#ask').onclick = () => void send($('#asked'), L(`「${gift.round.question.text}」\nAI ${gift.stars}곳이 말한 「${gift.name}」 어때?`, `${gift.round.question.text}\n${many(gift.stars, 'AI')} said “${gift.name}”. What do you think?`, `「${gift.round.question.text}」\nAI${gift.stars}つが挙げた「${gift.name}」、どう？`), `${location.origin}${location.pathname}`)
}

function share(mine: Result, date: string, picks: string) {
  $('#share').onclick = async () => {
    // 어느 주의 문제였는지 함께 보내야 친구가 같은 문제를 푼다.
    const url = `${location.origin}${location.pathname}?d=${date}&s=${mine.score}&w=${mine.week ?? set.week}${mine.theme ? `&t=${mine.theme}${rounds[0].bonus ? `&p=${picks}` : ''}` : ''}`
    const text = L(`AI 눈치게임${mine.theme ? ` 「${THEMES[mine.theme]}」` : ''} ${mine.marks}\nAI 로봇 ${AIS}명과 겨뤄 ${mine.place}등, ${mine.score}점!\n나는 「${mine.name}」. 이길 수 있어?`, `AI Nunchi Game${mine.theme ? ` · ${THEMES[mine.theme]}` : ''} ${mine.marks}\nI came #${mine.place} against ${AIS} AI robots with ${many(mine.score, 'point')}!\nThey call me “${mine.name}”. Can you beat me?`, `AIヌンチゲーム${mine.theme ? `「${THEMES[mine.theme]}」` : ''} ${mine.marks}\nAIロボット${AIS}体と勝負して${mine.place}位、${mine.score}点！\n称号は「${mine.name}」。勝てる？`)
    await send($('#told'), text, url)
  }
}
/** 휴대폰에서는 보내기 창을 열고, 아니면 복사한다. 어떻게 됐는지는 told에 적는다. */
async function send(told: HTMLElement, text: string, url: string) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url })
    else { await navigator.clipboard.writeText(`${text}\n${url}`); told.textContent = L('복사했어요. 친구에게 붙여넣어 보세요.', 'Copied! Paste it to a friend.', 'コピーしました。友だちに貼り付けて送ってね。') }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') told.textContent = L('복사하지 못했어요. 다시 눌러 주세요.', 'Couldn’t copy. Tap again.', 'コピーできませんでした。もう一度押してください。')
  }
}

addEventListener('resize', () => { if (stage) { stage.resize(); stage.board.place(boxes()); stage.board.regroup(spots('.seats li>i')) } })

/** 필요한 주의 문제를 준비한다. 받지 못하면 실린 문제로 놀고, 왜 그런지 알린다. */
async function ready() {
  const week = weekFor(today, WEEKS), dare = invited.rival !== null, mine = week === LATEST.week
  if (!mine || dare) app.innerHTML = '<p class="wait" role="status">' + L('문제를 가져오는 중이에요…', 'Fetching questions…', '問題を読み込んでいます…') + '</p>'
  const slow = setTimeout(() => { const el = app.querySelector('.wait'); if (el) el.textContent = L(NOTICE.slow, 'Slow connection. Please wait a little longer.', '通信に時間がかかっています。もう少しです。') }, 3000)
  const [one, two] = await Promise.allSettled([loadWeek(week), dare ? loadWeek(invited.week, invited.theme === null) : Promise.reject()])
  clearTimeout(slow)
  if (one.status === 'fulfilled') now = one.value
  else { console.warn('이번 주 문제를 받지 못해 실린 문제를 씁니다.', one.reason); trouble = weekNotice(one.reason instanceof WeekError ? one.reason.why : 'failed', weekText(week), weekText(LATEST.week)); retry = true }
  if (two.status === 'fulfilled') friend = two.value
  // 고른 딱지가 그 문제에서 나올 수 없는 순서면 믿지 않는다.
  if (friend && invited.picks && !arena()[1]) { friend = null; trouble = L('도전장이 망가져서 점수를 견줄 수 없어요. 이야기를 골라 새로 시작해요.', 'This challenge is broken, so scores can’t be compared. Pick a country and start fresh.', '挑戦状がこわれていて、点数を比べられません。テーマを選んで、新しく始めましょう。') }
  if (dare && two.status === 'rejected') { console.warn('도전장의 문제를 받지 못했습니다.', two.reason); trouble = L('친구가 푼 문제를 받지 못했어요. 점수는 견줄 수 없지만, 이야기를 골라 새로 시작할 수 있어요.', 'Couldn’t load your friend’s questions. Pick a country and start fresh.', '友だちが解いた問題を読み込めませんでした。テーマを選んで、新しく始めましょう。') }
  if (LANG === 'ko' && new URLSearchParams(location.search).has('together')) party()
  else {
    home()
    // 친구가 보낸 천만 영화 도전장은 바로 그 놀이를 연다. 숨기는 날이면 첫 화면이 나온다.
    if (new URLSearchParams(location.search).has('million')) app.querySelector<HTMLButtonElement>('#million')?.click()
  }
}
void ready()
