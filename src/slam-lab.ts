import data from '../lab/slam.json'
import { COMBO, HEARTS, Knock, answer, begin, damage, ended, levelOf, tune, type Fight, type Turn } from './slam'

/** 재미를 확인하려고 만든 시험판. 혼자 한다. 게임과 이어져 있지 않고, 잡은 단계만 이 기기에 남긴다. */
const app = document.querySelector<HTMLElement>('#app')!, $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const man = (v: number) => (v >= 1e8 ? `${Math.floor(v / 1e8)}억 ${Math.round((v % 1e8) / 1e4).toLocaleString('ko')}만` : `${Math.round(v / 1e4).toLocaleString('ko')}만`)
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const [, month, day] = data.week.split('-').map(Number), query = new URLSearchParams(location.search)
const KEY = 'ai-nunchi.slam.v1'
let level = 1, top = 0
try { top = Number(localStorage.getItem(KEY)) || 0 } catch { /* 저장 공간이 막혀도 이 화면에서는 이어진다. */ }
const beat = (n: number) => { if (n <= top) return false; top = n; try { localStorage.setItem(KEY, `${n}`) } catch { /* 위와 같다. */ } return true }

// 소리
let ctx: AudioContext | null = null
function tone(from: number, to: number, long: number, after = 0, type: OscillatorType = 'square', loud = 0.18) {
  if (!ctx) return
  const t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long)
}
const beep = (n: number) => { for (let i = 0; i < n; i++) tone(880, 880, 0.09, i * 0.15) }
const bang = () => { tone(220, 40, 0.35, 0, 'sawtooth', 0.4); tone(660, 1320, 0.2, 0.12) }
const hurt = (n: number) => { for (let i = 0; i < n; i++) tone(200, 90, 0.12, i * 0.13, 'sawtooth', 0.35) }
const voice = () => speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith('ko'))
/** 목소리가 없거나 끝났다는 신호가 오지 않아도 게임은 이어진다. */
function speak(text: string, rate = 1.1): Promise<void> {
  if (!('speechSynthesis' in window)) return wait(700)
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = rate; const v = voice(); if (v) u.voice = v
    let over = false; const end = () => { if (!over) { over = true; done() } }
    u.onend = end; u.onerror = () => setTimeout(end, 500); setTimeout(end, 1200 + text.length * 220)
    speechSynthesis.cancel(); speechSynthesis.speak(u)
  })
}

// 두드림
let knock = new Knock(), table = false, sensor = false, early = true, heard: (() => void) | null = null, peak = 0
addEventListener('devicemotion', e => {
  const a = e.accelerationIncludingGravity; if (!sensor || a?.x == null || a.y == null || a.z == null) return
  const hit = knock.feed([a.x, a.y, a.z], performance.now()); peak = Math.max(peak, knock.level); if (hit) heard?.()
})
const tap = (e: Event) => { if (!sensor && !(e.target as HTMLElement).closest('button,a')) heard?.() }
app.addEventListener('pointerdown', tap)
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat && heard) { e.preventDefault(); heard() } })
const loudest = async (ms: number) => { peak = 0; await wait(ms); return peak }
let lock: { release(): Promise<void> } | null = null, run = 0
const awake = async () => { lock = await (navigator as unknown as { wakeLock?: { request(k: string): Promise<typeof lock> } }).wakeLock?.request('screen').catch(() => null) ?? null }

const source = `<p class="src">${month}월 ${day}일 주, AI 6곳에 한국 영화 질문 ${data.asked.length}개를 물은 답입니다. 말하지 않았다고 AI가 틀렸다는 뜻은 아닙니다.<br>출처: GenRank.com ${data.asked.map(q => `<a href="https://www.genrank.com/ko-kr/q/${q.slug}" target="_blank" rel="noopener">「${esc(q.text)}」</a>`).join(', ')}<br>관객 수: <a href="${data.source.url}" target="_blank" rel="noopener">${esc(data.source.provider)}</a> (${data.asOf} 기준)</p>`

function home(note = '') {
  run++; level = 1; heard = null; sensor = false; window.speechSynthesis?.cancel(); void lock?.release(); lock = null
  const phone = 'DeviceMotionEvent' in window && (matchMedia('(pointer:coarse)').matches || query.has('sensor'))
  app.innerHTML = `<section class="sheet"><h1>식탁을 쾅!<br>왕로봇 잡기</h1>${note && `<p role="alert">${note}</p>`}<p class="big">AI 6곳이 <b>말하지 않은</b> 영화가 나오면 쾅 치세요.</p><p>맞으면 그 영화의 관객 수만큼 때리고,<br>AI가 말한 영화였으면 반격당해요.</p>${top ? `<p>내 기록: <b>${top}단계 왕로봇</b>까지 잡음</p>` : ''}${phone ? '<button id="table">식탁을 쳐서 하기</button><button id="touch" class="sub">화면을 쳐서 하기</button>' : '<button id="touch">화면이나 스페이스 바를 쳐서 하기</button>'}<p class="src">소리를 켜 주세요. 식탁에서는 컵을 치우고, 살살 쳐도 됩니다.</p>${source}</section>`
  $('#touch').onclick = () => { table = false; start(); void fight(run) }
  const down = app.querySelector<HTMLElement>('#table'); if (down) down.onclick = () => void setup()
}
function start() { run++; ctx ??= new AudioContext(); void ctx.resume(); void awake() }
function message(big: string, small = '') { app.innerHTML = `<section class="sheet" role="status"><p class="big">${big}</p><p>${small}</p><button class="sub" id="stop">그만하기</button></section>`; $('#stop').onclick = () => home() }

/** 폰을 내려놓고 1.2초 동안 잠잠해질 때까지 기다린다. 안 되면 까닭을 말하고 처음으로 간다. */
async function settle(me: number): Promise<number | null> {
  const limit = knock.limit; knock.limit = Infinity; sensor = true; peak = -1
  await wait(1500); if (me !== run) return null
  if (peak < 0) { home('이 기기에서는 움직임을 읽지 못했어요. 화면을 쳐서 할 수 있어요.'); return null }
  let still = Infinity
  for (let i = 0; i < 25 && still > 0.35; i++) { still = await loudest(1200); if (me !== run) return null }
  if (still > 0.35) { home('식탁 위에서 흔들림이 멈추지 않았어요. 단단한 곳에 놓고 다시 해 주세요.'); return null }
  knock.limit = limit; return still
}
/** 세기는 이미 맞췄으니 내려놓기만 하면 다시 시작한다. */
async function again() {
  start(); const me = run; if (!table) return fight(me)
  message('폰을 다시<br>내려놓으세요', '움직임이 멈추면 시작해요.'); void speak('폰을 다시 내려놓으세요')
  if ((await settle(me)) !== null && me === run) await fight(me)
}
async function setup() {
  const ask = (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission?.()
  start(); const me = run
  message('폰을 식탁에<br>내려놓으세요', '화면이 보이게 두세요. 움직임이 멈추면 시작해요.'); void speak('폰을 식탁에 내려놓으세요')
  if (ask && (await ask.catch(() => 'denied')) !== 'granted') return home('움직임 센서가 허용되지 않았어요. 화면을 쳐서 할 수 있어요.')
  knock = new Knock(); const still = await settle(me); if (still === null || me !== run) return
  message('식탁을<br>세 번 치세요', '쾅, 쾅, 쾅! 세기를 맞추는 중이에요.')
  peak = 0; await speak('식탁을 세 번 치세요'); if (me !== run) return
  const loud = peak, peaks: number[] = []; knock.limit = Math.max(0.5, still * 3)
  await new Promise<void>(done => {
    const late = setTimeout(done, 15000)
    heard = () => { peak = 0; setTimeout(() => { peaks.push(peak || knock.level); beep(1); if (peaks.length === 3) { clearTimeout(late); done() } }, 90) }
  })
  heard = null; if (me !== run) return
  if (peaks.length < 3) return home('두드림이 잘 느껴지지 않았어요. 폰 가까이를 치거나, 화면을 쳐서 해 주세요.')
  const set = tune(peaks, still, loud); knock.limit = set.limit; early = set.early; table = true
  await wait(600); if (me === run) void fight(me)
}

let g: Fight
function board() {
  app.innerHTML = `<div class="bar"><span>왕로봇 ${g.level}단계</span><div class="meter" id="hp"><i></i></div><span>나</span><div class="meter us" id="us"><i></i></div></div><div id="boss">${data.models.map((_, k) => `<img data-k="${k}" src="/art/robot-${k}.webp" alt="">`).join('')}</div><p id="film"></p><p id="say" role="status"></p><button id="stop" class="sub">그만하기</button>`
  $('#stop').onclick = () => home(); meters()
}
function meters() { $('#hp i').style.width = `${(g.hp / g.full) * 100}%`; $('#us i').style.width = `${(g.hearts / HEARTS) * 100}%` }
const robots = (up: number[]) => app.querySelectorAll<HTMLImageElement>('#boss img').forEach((m, k) => (m.src = `/art/robot-${k}${up.includes(k) ? '-up' : ''}.webp`))
function say(text: string, tone = '') { const s = $('#say'); s.textContent = text; s.className = tone }
const shake = () => { const b = $('#boss'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake') }

async function fight(me: number) {
  g = begin(data.said, data.missing, query.get('seed') ?? `${Date.now()}`, level); board(); const { hints } = levelOf(level)
  say(`체력 ${man(g.full)}! AI가 말하지 않은 영화에서 쾅!`)
  await speak(level === 1 ? '왕로봇 등장! AI가 말하지 않은 영화에서, 쾅! 처음 세 편은 말한 로봇 수만큼 삑 소리가 납니다.' : `${level}단계 왕로봇! ${hints ? '이번엔 힌트가 두 번뿐!' : '힌트는 없다!'}`); if (me !== run) return
  while (!ended(g)) {
    const t = g.turns[g.at]
    if (t.twice) { say('마지막 한 방! 대미지 두 배'); await speak('마지막 한 방! 대미지 두 배!'); if (me !== run) return }
    const hit = await one(t, me); if (me !== run) return
    const dealt = hit ? damage(t, g.streak) : 0; g = answer(g, hit); meters(); await told(t, hit, dealt); if (me !== run) return
  }
  await finish(me)
}
/** 영화 하나를 부르고, 칠 시간이 끝날 때까지 친 사람이 있는지 본다. */
function one(t: Turn, me: number) {
  robots([]); say(t.twice ? '마지막 한 방! 대미지 두 배' : ''); $('#film').textContent = t.name
  return new Promise<boolean>(done => {
    let over = false; const end = (hit: boolean) => { if (!over) { over = true; heard = null; done(hit) } }
    if (!sensor || early) heard = () => end(true)
    void speak(t.name).then(async () => {
      if (over || me !== run) return end(false)
      heard = () => end(true)
      if (t.hint) { say(t.ais.length ? `${t.ais.length}곳이 말했다` : '조용하다…'); robots(t.ais); beep(t.ais.length); await wait(t.ais.length * 150) }
      await wait(levelOf(g.level).think); end(false)
    })
  })
}
async function told(t: Turn, hit: boolean, dealt: number) {
  const n = t.ais.length, row = g.streak > COMBO ? `${g.streak}연속! ` : ''; robots(t.ais); if (hit) { window.speechSynthesis?.cancel(); shake() }
  if (hit && !n) { bang(); say(`${row || '명중! '}${man(dealt)} 대미지`, 'good'); await wait(250); await speak(`${row || '명중! '}${man(dealt)}!`, 1.25) }
  else if (hit) { hurt(n); say(`반격! AI ${n}곳이 말한 영화`, 'bad'); await wait(150 * n); await speak(`반격! ${n}곳이 말했어요`, 1.25) }
  else if (!n) { say(`놓쳤다! 아무도 말하지 않은 영화`); await speak('놓쳤다!', 1.25) }
  else { say(`잘 참았다! AI ${n}곳이 말한 영화`, 'good'); await speak(g.streak === COMBO ? '잘 참았다! 이제 한 방이 더 세다!' : '잘 참았다!', 1.25) }
  await wait(250)
}
async function finish(me: number) {
  const won = ended(g) === 'won', fresh = won && beat(g.level), asked = g.turns.filter(t => t.hit !== null), best = asked.filter(t => t.hit && !t.ais.length).sort((a, b) => b.value - a.value)[0]
  heard = null; sensor = false; void lock?.release(); lock = null
  const head = won ? `${g.level}단계 왕로봇을 잡았다!` : g.hearts ? `${man(g.hp)} 남기고 놓쳤다!` : '내가 쓰러졌다!'
  app.innerHTML = `<section class="sheet"><h1>${head}</h1><p class="big">${won ? `${asked.length}편 만에 잡음` : `${g.level}단계 도전`}${fresh ? ', 새 기록!' : ''}</p>${top ? `<p>내 기록: ${top}단계</p>` : ''}${best ? `<p>가장 센 한 방은 관객 ${man(best.value)} 명의 「${esc(best.name)}」. AI 6곳은 말하지 않았어요.</p>` : ''}<button id="again">${won ? `${g.level + 1}단계 왕로봇과 붙기` : '한 번 더'}</button><button id="home" class="sub">처음으로</button><ol>${asked.map(t => { const n = t.ais.length, ok = t.hit === !n; return `<li class="${ok ? '' : t.hit ? 'bad' : 'miss'}"><span>${esc(t.name)}</span><em>${t.hit ? (n ? '반격' : '명중') : n ? '참음' : '놓침'}</em><small>${n ? `AI ${n}곳이 말함` : `관객 ${man(t.value)} 명, 말한 AI 없음`}</small></li>` }).join('')}</ol>${source}</section>`
  if (won) level = g.level + 1
  $('#again').onclick = () => void again(); $('#home').onclick = () => home()
  if (me === run) await speak(won ? '왕로봇을 잡았다!' : '왕로봇이 도망갔다!')
}
home()
