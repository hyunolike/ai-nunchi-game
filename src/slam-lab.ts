import data from '../lab/slam.json'
import { BOSSES, HEARTS, PERKS, advance, begin, judge, offers, order, peek, play, time, type Blow, type Film, type Move, type Perk, type Run } from './slam'

/** 재미를 확인하려고 만든 시험판. 게임과 이어져 있지 않고, 모은 영화와 잡은 로봇만 이 기기에 남긴다. */
const app = document.querySelector<HTMLElement>('#app')!, $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const man = (v: number) => { const m = Math.round(v / 1e4), e = Math.floor(m / 1e4); return e ? `${e}억${m % 1e4 ? ` ${(m % 1e4).toLocaleString('ko')}만` : ''}` : `${m.toLocaleString('ko')}만` }
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const [, month, day] = data.week.split('-').map(Number), query = new URLSearchParams(location.search), ALL = data.missing.length

// 기록
const KEY = 'ai-nunchi.slam.v2'
type Save = { caught: string[]; beat: number[]; hit: number }
const save: Save = { caught: [], beat: [], hit: 0 }
try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>, names = new Set(data.missing.map(f => f.name))
  if (Array.isArray(old.caught)) save.caught = old.caught.filter(n => names.has(n))
  if (Array.isArray(old.beat)) save.beat = old.beat.filter(k => Number.isInteger(k) && k >= 0 && k < BOSSES)
  if (Number.isFinite(old.hit)) save.hit = old.hit!
} catch { /* 저장 공간이 막혀도 이 화면에서는 이어진다. */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* 위와 같다. */ } }

// 소리와 떨림
let ctx: AudioContext | null = null
function tone(from: number, to: number, long: number, after = 0, type: OscillatorType = 'square', loud = 0.15) {
  if (!ctx) return
  const t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long)
}
/** 배수가 클수록 높은 소리가 난다. */
const note = (n: number) => 440 * 2 ** (Math.min(n, 24) / 12)
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* 떨림이 없는 기기 */ } }

const source = `<p class="src">${month}월 ${day}일 주, AI 6곳에 한국 영화 질문 ${data.asked.length}개를 물은 답입니다. 말하지 않았다고 AI가 틀렸다는 뜻은 아닙니다.<br>출처: GenRank.com ${data.asked.map(q => `<a href="https://www.genrank.com/ko-kr/q/${q.slug}" target="_blank" rel="noopener">「${esc(q.text)}」</a>`).join(', ')}<br>관객 수: <a href="${data.source.url}" target="_blank" rel="noopener">${esc(data.source.provider)}</a> (${data.asOf} 기준)</p>`
const robots = () => `<div class="robots">${order(data).map(k => `<img class="${save.beat.includes(k) ? '' : 'no'}" src="/art/robot-${k}.webp" alt="${esc(data.models[k])}${save.beat.includes(k) ? ' 잡음' : ' 아직 못 잡음'}">`).join('')}</div>`
const album = () => `<p>AI가 놓친 영화 <b>${save.caught.length} / ${ALL}편</b> 모음</p><div class="bar"><i style="width:${(save.caught.length / ALL) * 100}%"></i></div>`

let g: Run, got: string[] = [], wrong: Film[] = [], top = 0, clean = 0, live = 0, act: ((m: Move) => void) | null = null
function sheet(html: string) { act = null; app.className = ''; app.innerHTML = `<section class="sheet">${html}</section>`; scrollTo(0, 0) }

/** 규칙은 글 대신 실제 답 한 쌍으로 보여 준다. */
const known = data.said.find(f => f.ais.length === data.models.length)!, unsaid = [...data.missing].sort((a, b) => b.value - a.value)[0]
const example = `<div class="how"><span>${esc(known.name)}<small>AI ${known.ais.length}곳이 말함</small></span><span class="pick">${esc(unsaid.name)}<small>말한 AI 없음 ← 정답!</small></span></div>`
function home() {
  live++
  const played = save.caught.length > 0
  sheet(`<h1>로봇 여섯 잡기</h1><p class="big">둘 중 <b>AI가 말하지 않은 영화</b>를<br>누르세요. 로봇에게 날아갑니다!</p>${example}${played ? robots() + album() : ''}<button id="go">${played ? '다시 도전' : '시작하기'}</button>${played ? '<button id="book" class="sub">모은 영화 보기</button>' : ''}<hr>${source}`)
  $('#go').onclick = start; if (played) $('#book').onclick = () => book(home)
}
function book(back: () => void) {
  const has = new Set(save.caught), list = [...data.missing].sort((a, b) => b.value - a.value), sum = list.reduce((n, f) => n + (has.has(f.name) ? f.value : 0), 0)
  sheet(`<h1>AI가 놓친 영화</h1><p>AI 6곳이 질문 ${data.asked.length}개에서 말하지 않은 영화입니다. 맞히면 모입니다.</p>${album()}<p>모은 영화의 관객 ${man(sum)} 명</p><button id="back" class="sub">돌아가기</button><ul>${list.map(f => `<li class="${has.has(f.name) ? '' : 'no'}"><span>${has.has(f.name) ? esc(f.name) : '???'}</span><span>${man(f.value)} 명</span></li>`).join('')}</ul>${source}`)
  $('#back').onclick = back
}

function start() {
  try { ctx ??= new AudioContext(); void ctx.resume() } catch { /* 소리 없이 한다. */ }
  live++; got = []; wrong = []; top = 0; clean = 0; g = begin(data, query.get('seed') ?? `${Date.now()}`); board()
}
function board() {
  const k = g.order[g.boss], me = live
  app.className = 'play'
  app.innerHTML = `<div class="top"><span>${g.boss + 1}/${BOSSES} ${esc(data.models[k])}</span><span id="hearts"></span></div><div class="meter" id="hp"><i></i><span></span></div><div id="stage"><b id="mult"></b><img id="boss" src="/art/robot-${k}.webp" alt=""><img id="burst" src="/art/burst.webp" alt="" hidden><div id="num" role="status"></div></div><div class="six" aria-hidden="true">${data.models.map((_, i) => `<img src="/art/robot-${i}.webp" alt="">`).join('')}</div><p id="ask">AI가 <b>말하지 않은</b> 영화는?</p><div id="clock"><i></i></div><div class="two"><button id="left"></button><button id="right"></button></div>`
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
    wrong.push(quiet)
    put(`${move === 'late' ? '늦었다!' : `반격!<br>AI ${b.hurt}곳이 말한 영화`}<br><small>하트 -${b.hurt}</small>`, true); tone(200, 60, 0.35, 0, 'sawtooth', 0.3); buzz([60, 40, 60]); stage.classList.add('hit'); meters(); await wait(1400); stage.classList.remove('hit'); return
  }
  clean++
  const first = !save.caught.includes(quiet.name); if (first) { save.caught.push(quiet.name); got.push(quiet.name) }
  top = Math.max(top, b.damage); save.hit = Math.max(save.hit, b.damage); keep()
  // 고른 카드가 로봇에게 날아간다.
  const c = $(at ? '#right' : '#left'), from = c.getBoundingClientRect(), to = stage.getBoundingClientRect()
  await wait(120); if (me !== live) return
  c.classList.add('fly'); c.style.transform = `translate(${to.left + to.width / 2 - from.left - from.width / 2}px,${to.top + to.height / 2 - from.top - from.height / 2}px)`; tone(300, 900, 0.16); await wait(160); if (me !== live) return
  // 관객 수, 공격력, 대미지를 차례로 보여 준다. 숫자가 커질수록 소리가 높아진다.
  c.style.opacity = '0'; $('#burst').hidden = false; tone(200, 40, 0.3, 0, 'sawtooth', 0.35); buzz(40); stage.classList.add('hit')
  put(`<small>관객</small>${man(b.base)}`); await wait(300); if (me !== live) return
  if (b.times > 1) { put(`<small>관객</small>${man(b.base)}<br>×${b.times}`); tone(note(4 + b.times), note(4 + b.times), 0.1); await wait(260); if (me !== live) return }
  put(`-${man(b.damage)}!${first ? '<br><small>새로 모음!</small>' : ''}`); tone(note(8 + b.times), note(20 + b.times), 0.2); meters(); await wait(520); if (me !== live) return
  stage.classList.remove('hit'); $('#burst').hidden = true
}

function perk() {
  const list = offers(g), next = g.order[g.boss + 1]
  sheet(`<h1>${esc(data.models[g.order[g.boss]])}<br>잡았다!</h1>${robots()}<p>하트 ♥ ${g.hearts}, 다음으로 가면 2개 회복</p><p class="big">하나 고르세요</p>${list.map(p => `<button class="sub" data-p="${p}">${PERKS[p].name}<small>${PERKS[p].text}</small></button>`).join('')}<hr><p>다음 로봇은 ${esc(data.models[next])}. 이 질문들에서 한국 영화 ${data.said.filter(f => f.ais.includes(next)).length}편을 말했어요.</p>`)
  app.querySelectorAll<HTMLElement>('[data-p]').forEach(b => (b.onclick = () => { tone(note(7), note(14), 0.15); g = advance(g, b.dataset.p as Perk, data); board() }))
}
function over(won: boolean) {
  const beat = g.boss + (won ? 1 : 0), foe = data.models[g.order[g.boss]], close = !won && g.hp / g.full <= 0.3, seen = clean + wrong.length
  tone(won ? 440 : 300, won ? 1760 : 80, 0.6, 0, won ? 'square' : 'sawtooth')
  sheet(`<h1>${won ? '로봇 여섯을 모두 잡았다!' : close ? `아깝다! ${man(g.hp)} 남았다` : beat ? `${beat}마리 잡았다!` : '첫 로봇에게 졌다!'}</h1><p class="big">${won ? `하트 ${g.hearts}개 남기고 끝냄` : `${esc(foe)}에게 졌어요`}</p>${robots()}<p>${seen}번 가운데 ${clean}번 맞힘${top ? `, 가장 센 한 방 ${man(top)}` : ''}</p>${album()}${got.length ? `<p>이번에 새로 모은 영화 <b>${got.length}편</b></p>` : ''}<button id="go">다시 도전</button><button id="book" class="sub">모은 영화 보기</button>${wrong.length ? `<hr><p><b>놓친 영화를 알아 두면 다음에 더 멀리 가요</b></p><ul>${wrong.map(w => `<li><span>${esc(w.name)}</span><span>${w.ais.length ? `AI ${w.ais.length}곳이 말함` : '말한 AI 없음'}</span></li>`).join('')}</ul>` : ''}<hr>${source}`)
  $('#go').onclick = start; $('#book').onclick = () => book(() => over(won))
}
home()
