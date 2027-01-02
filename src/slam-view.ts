import data from '../data/slam.json'
import { backway } from './back'
import { isMuted, setMuted } from './mute'
import { steps } from './prize'
import { TITLE, crew, menu, news, origin, rule, sound, source, weekName } from './slam-home'
import { cardHtml, emblem, man, shelf, wireCard } from './slam-card'
import { BOSSES, GRADES, HEARTS, PERKS, advance, almost, begin, better, grade, judge, offers, order, peek, pin, play, time, type Blow, type Card, type Film, type Miss, type Move, type Perk, type Run } from './slam'

/** 첫 화면인 로봇 여섯 잡기. 모은 영화와 잡은 로봇, 엠블럼을 이 기기에만 남긴다. */
// 게임이 켜졌다고 rescue.html의 구조 장치에 알린다.
document.documentElement.dataset.on = '1'
document.querySelectorAll('#stuck, #slow').forEach(e => e.remove())
try { sessionStorage.removeItem('ai-nunchi.reload') } catch { /* 저장소를 막은 브라우저 */ }
const app = document.querySelector<HTMLElement>('#app')!, $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const query = new URLSearchParams(location.search), ALL = data.missing.length

// 기록
const KEY = 'ai-nunchi.slam.v2'
type Save = { caught: string[]; beat: number[]; hit: number; owed: string[]; cards: (Card | null)[]; worn: number; week?: string }
const save: Save = { caught: [], beat: [], hit: 0, owed: [], cards: GRADES.map(() => null), worn: -1 }
try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save> & { card?: Card }, names = new Set(data.missing.map(f => f.name))
  if (Array.isArray(old.caught)) save.caught = old.caught.filter(n => names.has(n))
  if (Array.isArray(old.beat)) save.beat = old.beat.filter(k => Number.isInteger(k) && k >= 0 && k < BOSSES)
  if (Number.isFinite(old.hit)) save.hit = old.hit!
  if (Array.isArray(old.owed)) save.owed = old.owed.filter(n => names.has(n))
  // 전에는 가장 좋은 카드 한 장만 남겼다. 그 카드도 제 등급 칸에 넣는다.
  for (const c of [...(Array.isArray(old.cards) ? old.cards : []), old.card]) if (c && Array.isArray(c.beat) && c.beat.length <= BOSSES && c.beat.every(k => Number.isInteger(k) && k >= 0 && k < BOSSES) && [c.films, c.sum, c.hit].every(Number.isFinite) && typeof c.best === 'string' && /^\d{4}-\d\d-\d\d$/.test(c.week)) save.cards = pin(save.cards, c)
  if (typeof old.week === 'string' && /^\d{4}-\d\d-\d\d$/.test(old.week)) save.week = old.week
  const last = save.cards.findLastIndex(Boolean); save.worn = Number.isInteger(old.worn) && save.cards[old.worn!] ? old.worn! : last
} catch { /* 저장 공간이 막혀도 이 화면에서는 이어진다. */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* 위와 같다. */ } }

// 소리와 떨림
let ctx: AudioContext | null = null
const store = (() => { try { return localStorage } catch { return undefined } })()
let muted = isMuted(store)
function tone(from: number, to: number, long: number, after = 0, type: OscillatorType = 'square', loud = 0.15) {
  if (!ctx || muted) return
  const t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long)
}
/** 배수가 클수록 높은 소리가 난다. */
const note = (n: number) => 440 * 2 ** (Math.min(n, 24) / 12)
const buzz = (p: number | number[]) => { if (!muted) try { navigator.vibrate?.(p) } catch { /* 떨림이 없는 기기 */ } }

const src = source(data)
/** 영화를 보러 가는 길. 특정 영상이나 서비스를 고르지 않고 찾는 화면만 연다. */
const watch = (name: string) => `<span class="do">${steps('drama', name).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(name)} ${s.label}">${s.label}</a>`).join('')}</span>`
const row = (f: Film, more = '') => `<li><span>${esc(f.name)}</span><span>관객 ${man(f.value)} 명</span>${more}${watch(f.name)}</li>`
/** 속은 영화를 말한 AI 수와, 그 답이 나온 질문의 원문 */
const proof = (f: Film) => `<small>함께 나온 「${esc(f.name)}」: AI ${f.ais.length}곳이 말함 ${origin(data, f.asked![0], '원문')}</small>`
const robots = () => `<div class="robots">${order(data).map(k => `<img class="${save.beat.includes(k) ? '' : 'no'}" src="/art/robot-${k}.webp" alt="${esc(data.models[k])}${save.beat.includes(k) ? ' 잡음' : ' 아직 못 잡음'}">`).join('')}</div>`
const album = () => `<p>AI가 놓친 영화 <b>${save.caught.length} / ${ALL}편</b> 모음</p><div class="bar"><i style="width:${(save.caught.length / ALL) * 100}%"></i></div>`

let g: Run, got: string[] = [], wrong: { film: Film; loud: Film }[] = [], missed: Miss[] = [], found: Film[] = [], even = 0, best = '', top = 0, clean = 0, live = 0, act: ((m: Move) => void) | null = null
function sheet(html: string) { act = null; app.className = ''; app.innerHTML = `<section class="sheet">${html}</section>`; scrollTo(0, 0) }

function home() {
  live++; way.leave()
  const played = save.caught.length > 0
  sheet(`<h1>${TITLE}</h1>${save.worn >= 0 ? `<p>내 엠블럼: <b>${GRADES[save.worn].title}</b></p>${shelf(save.cards, save.worn)}` : ''}${played ? '' : crew(data)}${rule(data)}${played ? robots() + album() : ''}${save.week && save.week !== data.week ? `<p><b>새 답이 왔어요!</b> 지난번에 한 뒤로 AI의 답이 ${weekName(data.week)}로 바뀌었어요.</p>` : ''}${save.owed.length ? `<p>지난번에 놓친 영화 <b>${save.owed.length}편</b>이 다시 나와요. 맞히면 두 배!</p>` : ''}<button id="go">${played ? '다시 도전' : '시작하기'}</button>${played ? `<button id="book" class="sub">모은 영화 보기</button>` : ''}${news(data)}<hr>${src}`)
  app.firstElementChild!.classList.add('home'); app.insertAdjacentHTML('beforeend', menu); app.insertAdjacentHTML('afterbegin', sound(muted))
  $('#sound').onclick = () => { muted = !muted; setMuted(store, muted); $('#sound').textContent = `소리 ${muted ? '꺼짐' : '켜짐'}`; $('#sound').setAttribute('aria-pressed', `${!muted}`) }
  $('#go').onclick = start; pins(home); if (played) $('#book').onclick = () => book(home)
}
/** 엠블럼을 누르면 그 등급의 카드를 꺼내 본다. */
function pins(back: () => void) { app.querySelectorAll<HTMLElement>('[data-e]').forEach(b => (b.onclick = () => look(Number(b.dataset.e), back))) }
function look(k: number, back: () => void) {
  const on = save.worn === k
  sheet(`<h1>${GRADES[k].name} 엠블럼</h1>${cardHtml(save.cards[k]!, true, k)}<p id="hint">손가락으로 기울이고, 눌러서 뒤집어 보세요</p><button id="wear" ${on ? 'disabled' : ''}>${on ? '대표로 달고 있어요' : '대표로 달기'}</button><button id="back" class="sub">돌아가기</button><hr>${src}`)
  wireCard($('#card'), () => {}); $('#back').onclick = back; $('#wear').onclick = () => { save.worn = k; keep(); tone(note(7), note(14), 0.15); look(k, back) }
}
function book(back: () => void) {
  const has = new Set(save.caught), list = [...data.missing].sort((a, b) => b.value - a.value), sum = list.reduce((n, f) => n + (has.has(f.name) ? f.value : 0), 0)
  sheet(`<h1>AI가 놓친 영화</h1><p>AI 6곳이 질문 ${data.asked.length}개에서 말하지 않은 영화입니다. 맞히면 모입니다.</p>${album()}<p>모은 영화의 관객 ${man(sum)} 명</p><button id="back" class="sub">돌아가기</button><ul>${list.map(f => `<li class="${has.has(f.name) ? '' : 'no'}"><span>${has.has(f.name) ? esc(f.name) : '???'}</span><span>${man(f.value)} 명</span>${has.has(f.name) ? watch(f.name) : ''}</li>`).join('')}</ul>${src}`)
  $('#back').onclick = back
}

function start() {
  try { ctx ??= new AudioContext(); void ctx.resume() } catch { /* 소리 없이 한다. */ }
  save.week = data.week; keep(); way.enter(); live++; got = []; wrong = []; missed = []; found = []; even = 0; best = ''; top = 0; clean = 0; g = begin(data, query.get('seed') ?? `${Date.now()}`, save.owed); board()
}
function board() {
  const k = g.order[g.boss], me = live
  app.className = 'play'
  app.innerHTML = `<div class="top"><span>${g.boss + 1}/${BOSSES} ${esc(data.models[k])}</span><span class="me">${save.worn >= 0 ? emblem(save.cards[save.worn], save.worn) : ''}<span id="hearts"></span></span></div><div class="meter" id="hp"><i></i><span></span></div><div id="stage"><b id="mult"></b><img id="boss" src="/art/robot-${k}.webp" alt=""><img id="burst" src="/art/burst.webp" alt="" hidden><div id="num" role="status"></div></div><div class="six" aria-hidden="true">${data.models.map((_, i) => `<img src="/art/robot-${i}.webp" alt="">`).join('')}</div><p id="ask">AI가 <b>말하지 않은</b> 영화는?</p><div id="clock"><i></i></div><div class="two"><button id="left"></button><button id="right"></button></div>`
  for (const m of ['left', 'right'] as const) $(`#${m}`).onclick = () => act?.(m)
  tone(110, 70, 0.4, 0, 'sawtooth'); meters(); void rounds(me)
}
function meters() { $('#hp i').style.width = `${(g.hp / g.full) * 100}%`; $('#hp span').textContent = `${man(g.hp)}`; $('#hearts').textContent = `♥ ${g.hearts}/${HEARTS}`; $('#mult').textContent = `공격 ×${g.mult}` }
const hands = (up: number[]) => app.querySelectorAll<HTMLImageElement>('.six img').forEach((m, i) => (m.src = `/art/robot-${i}${up.includes(i) ? '-up' : ''}.webp`))

addEventListener('keydown', e => { const m = ({ ArrowLeft: 'left', ArrowRight: 'right' } as Record<string, Move>)[e.key]; if (m && act && !e.repeat) { e.preventDefault(); act(m) } })

async function rounds(me: number) {
  while (me === live && g.hp && g.hearts) {
    const move = await ask(me); if (me !== live) return
    const was = g, b = judge(was, move); g = play(was, move, data)
    await show(was, move, b); if (me !== live) return
  }
  if (me !== live) return
  if (!g.hearts) return over(false)
  const k = g.order[g.boss]; if (!save.beat.includes(k)) save.beat.push(k); keep()
  for (let i = 0; i < 5; i++) tone(note(i * 4), note(i * 4), 0.14, i * 0.09); buzz([40, 40, 120])
  $('#boss').setAttribute('src', '/art/smoke.webp'); $('#num').className = ''; $('#num').innerHTML = `${esc(data.models[k])}<br>잡았다!`
  await wait(1200); if (me !== live) return
  if (g.boss === BOSSES - 1) over(true); else perk()
}
const label = (f: Film) => (f.ais.length ? `AI ${f.ais.length}곳이 말함` : `말한 AI 없음`)
function ask(me: number) {
  const clock = $('#clock i'), ms = time(g); $('#num').textContent = ''; hands([])
  g.cards.forEach((f, i) => { const b = $(i ? '#right' : '#left'); b.className = `${f.name.length > 10 ? 'long' : ''}${peek(g) && !f.ais.length ? ' yes' : ''}`; b.style.transform = ''; b.style.opacity = ''; b.innerHTML = esc(f.name) + (peek(g) ? `<small>${label(f)}${f.ais.length ? '' : '<br>이걸 누르세요!'}</small>` : '') })
  return new Promise<Move>(done => {
    const t0 = performance.now(); let hidden = 0, left = 0, tick = 3
    const answer = (m: Move) => { act = null; done(m) }
    act = answer
    const frame = (now: number) => {
      if (act !== answer || me !== live) return
      // 다른 앱에 다녀온 동안은 시간을 재지 않는다.
      if (left && now - left > 500) hidden += now - left
      left = now
      const rest = ms === Infinity ? 1 : 1 - (now - t0 - hidden) / ms
      clock.style.transform = `scaleX(${Math.max(0, rest)})`
      if (ms !== Infinity && rest * ms < tick * 300) { tick--; tone(700, 700, 0.03, 0, 'square', 0.06) }
      if (rest <= 0) answer('late'); else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
}
async function show(was: Run, move: Move, b: Blow) {
  const at = move === 'late' ? -1 : move === 'left' ? 0 : 1, quiet = was.cards.find(f => !f.ais.length)!, loud = was.cards.find(f => f.ais.length)!, stage = $('#stage'), num = $('#num'), me = live
  const put = (html: string, bad = false) => { num.className = bad ? 'bad' : ''; num.innerHTML = html }
  // 고르자마자 두 장의 답을 모두 밝힌다.
  was.cards.forEach((f, i) => { const c = $(i ? '#right' : '#left'); c.classList.remove('yes', 'no'); if (!f.ais.length) c.classList.add('yes'); else if (i === at) c.classList.add('no'); c.innerHTML = `${esc(f.name)}<small>${label(f)}</small>` })
  hands(loud.ais)
  if (!b.right) {
    wrong.push({ film: quiet, loud }); missed.push({ film: quiet, damage: judge(was, was.cards[0] === quiet ? 'left' : 'right').damage, boss: was.boss })
    if (!save.owed.includes(quiet.name)) save.owed.push(quiet.name); keep()
    put(`${move === 'late' ? '늦었다!' : `반격!<br>AI ${b.hurt}곳이 말한 영화`}<br><small>하트 -${b.hurt}</small>`, true); tone(200, 60, 0.35, 0, 'sawtooth', 0.3); buzz([60, 40, 60]); stage.classList.add('hit'); meters(); await wait(1400); stage.classList.remove('hit'); return
  }
  clean++; found.push(quiet); if (b.revenge) { even++; save.owed = save.owed.filter(n => n !== quiet.name) }
  const first = !save.caught.includes(quiet.name); if (first) { save.caught.push(quiet.name); got.push(quiet.name) }
  if (b.damage > top) { top = b.damage; best = quiet.name } save.hit = Math.max(save.hit, b.damage); keep()
  // 고른 카드가 로봇에게 날아간다.
  const c = $(at ? '#right' : '#left'), from = c.getBoundingClientRect(), to = stage.getBoundingClientRect()
  await wait(120); if (me !== live) return
  c.classList.add('fly'); c.style.transform = `translate(${to.left + to.width / 2 - from.left - from.width / 2}px,${to.top + to.height / 2 - from.top - from.height / 2}px)`; tone(300, 900, 0.16); await wait(160); if (me !== live) return
  // 관객 수, 공격력, 대미지를 차례로 보여 준다. 숫자가 커질수록 소리가 높아진다.
  c.style.opacity = '0'; $('#burst').hidden = false; tone(200, 40, 0.3, 0, 'sawtooth', 0.35); buzz(40); stage.classList.add('hit')
  put(`${b.revenge ? '설욕!<br>' : ''}<small>관객</small>${man(b.base)}`); await wait(b.revenge ? 500 : 300); if (me !== live) return
  if (b.times > 1) { put(`<small>관객</small>${man(b.base)}<br>×${b.times}`); tone(note(4 + b.times), note(4 + b.times), 0.1); await wait(260); if (me !== live) return }
  put(`-${man(b.damage)}!${b.revenge ? '<br><small>설욕 성공!</small>' : first ? '<br><small>새로 모음!</small>' : ''}`); tone(note(8 + b.times), note(20 + b.times), 0.2); meters(); await wait(520); if (me !== live) return
  stage.classList.remove('hit'); $('#burst').hidden = true
}

function perk() {
  const list = offers(g), next = g.order[g.boss + 1]
  sheet(`<h1>${esc(data.models[g.order[g.boss]])}<br>잡았다!</h1>${robots()}<p>하트 ♥ ${g.hearts}, 다음으로 가면 2개 회복</p><p class="big">하나 고르세요</p>${list.map(p => `<button class="sub" data-p="${p}">${PERKS[p].name}<small>${PERKS[p].text}</small></button>`).join('')}<hr><p>다음 로봇은 ${esc(data.models[next])}. 이 질문들에서 한국 영화 ${data.said.filter(f => f.ais.includes(next)).length}편을 말했어요.</p>`)
  app.querySelectorAll<HTMLElement>('[data-p]').forEach(b => (b.onclick = () => { tone(note(7), note(14), 0.15); g = advance(g, b.dataset.p as Perk, data); board() }))
}
function over(won: boolean) {
  const beat = g.order.slice(0, g.boss + (won ? 1 : 0)), n = beat.length, foe = data.models[g.order[g.boss]], near = won ? null : almost(g, missed), seen = clean + wrong.length
  const card: Card = { beat, films: found.length, sum: found.reduce((t, f) => t + f.value, 0), best, hit: top, week: data.week }, k = grade(n), had = save.cards[k], fresh = !had, mark = better(card, had)
  // 카드는 묻지 않고 바로 남긴다. 처음 얻은 가장 높은 등급이면 대표로 단다.
  save.cards = pin(save.cards, card)
  if (fresh && k > save.worn) save.worn = k
  keep()
  tone(won ? 440 : 300, won ? 1760 : 80, 0.6, 0, won ? 'square' : 'sawtooth')
  const up = GRADES[grade(n) + 1]
  // 이번 판에서 나온 가장 큰 발견. 하나도 못 맞혔으면 놓친 영화에서 고른다.
  const most = (l: Film[]) => l.reduce((a, b) => (b.value > a.value ? b : a)), big = most(found.length ? found : wrong.map(w => w.film))
  const find = `<div class="find"><b>이번 판에서 ${found.length ? '찾은' : '놓친'} 영화</b><p class="big">「${esc(big.name)}」</p><p>관객 <b>${man(big.value)} 명</b>, 말한 AI <b>0곳</b></p><p>한국 영화 질문 ${data.asked.length}개에 AI ${data.models.length}곳이 답했는데 한 번도 나오지 않았어요.</p>${watch(big.name)}</div>`
  const paint = (open: boolean) => {
    sheet(`<h1>${won ? '로봇 여섯을 모두 잡았다!' : near ? '아깝다!' : n ? `${n}마리 잡았다!` : '첫 로봇에게 졌다!'}</h1>${near ? `<p class="big">「${esc(near.film.name)}」만 맞혔으면<br>${esc(foe)}도 잡았어요</p><p>${man(near.damage)} 대미지를 놓쳤고, 남은 체력은 ${man(g.hp)}이었어요.</p>` : won ? `<p class="big">하트 ${g.hearts}개 남기고 끝냄</p>` : `<p class="big">${esc(foe)} 체력이 ${man(g.hp)} 남았어요</p>`}${find}${cardHtml(card, open)}<p id="hint">${open ? '손가락으로 기울여 보세요' : '카드를 눌러 확인하세요!'}</p><p id="next" ${open ? '' : 'hidden'}>${fresh ? `<b>${GRADES[k].name} 엠블럼을 얻었어요!</b><br>` : mark ? `<b>${GRADES[k].name} 엠블럼의 기록을 깼어요!</b><br>` : ''}${up ? `로봇 ${up.from - n}마리를 더 잡으면 ${up.name} 엠블럼이에요.` : '가장 높은 엠블럼이에요!'}</p><div id="pins" ${open ? '' : 'hidden'}>${shelf(save.cards, save.worn, fresh && !open ? k : -1)}</div><button id="go">다시 도전</button><button id="book" class="sub">모은 영화 보기</button><button id="out" class="sub">첫 화면으로</button><hr><p>${seen}번 가운데 ${clean}번 맞힘${even ? `, 설욕 ${even}편` : ''}${got.length ? `, 새로 모은 영화 ${got.length}편` : ''}</p>${album()}${wrong.length ? `<hr><p><b>놓친 영화예요. 다음에 나오면 두 배로 갚아 주세요</b></p><ul>${wrong.map(w => row(w.film, proof(w.loud))).join('')}</ul>` : ''}${found.length ? `<hr><details><summary>맞힌 영화 ${found.length}편 보기</summary><ul>${[...found].sort((a, b) => b.value - a.value).map(f => row(f)).join('')}</ul></details>` : ''}<hr>${src}`)
    wireCard($('#card'), first => {
      if (!first) return
      open = true; $('#hint').textContent = '손가락으로 기울여 보세요'; $('#next').hidden = false; $('#pins').hidden = false
      for (let i = 0; i <= k * 2 + 1; i++) tone(note(i * 4), note(i * 4 + 2), 0.18, 0.45 + i * 0.1); buzz([20, 400, 40 + k * 40])
    })
    $('#go').onclick = start; $('#out').onclick = home; $('#book').onclick = () => book(() => paint(open)); pins(() => paint(open))
  }
  paint(false)
}
/** 싸우다가 뒤로 가기를 누르면 사이트를 나가지 않고 첫 화면으로 온다. */
const way = backway(history, run => addEventListener('popstate', run), home)
home()
