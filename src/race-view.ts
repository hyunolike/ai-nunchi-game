import { AI_NAMES, pageOf, type GameSet } from './data'
import { CAR, LANE, ROAD, SPLIT, drive, inside, laneOf, middle, nextFork, place, race, told, type Car, type Race } from './race'
import { quiet, sound } from './race-sound'
import { esc, link, weekText } from './recap'

type Options = { set: GameSet; skip: Set<string>; muted: () => boolean; sound: () => string; home: () => void; reward: (won: string[]) => string }

const PAINT = ['#e2604f', '#5b9bd5', '#f0b23a', '#6fbf62', '#ee9dbb', '#efe0b8']
/** 그림은 가로 360칸에 그린다. 글자가 없으므로 두 배만 키운다. */
const W = 360, EDGE = 30
/** 이 탭에서 가장 빠른 기록. 기기에는 남기지 않는다. */
let best = 0

/** 로봇이 몰리는 길을 피해 달리는 미니카. 로봇의 길은 AI의 답에서 오고(race.ts), 하루 기록은 건드리지 않는다. */
export function raceGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  /** 그만두면 화면 전체에 건 입력을 모두 푼다. */
  const stop = new AbortController(), signal = stop.signal
  const pool = o.set.questions.filter(q => !o.skip.has(q.url ?? '')), draws = () => race(pool, `${Date.now()}/${Math.random()}`)
  document.documentElement.classList.add('table-on')
  scrollTo({ top: 0, behavior: 'instant' })
  app.innerHTML = `<section class="race"><div class="track"><canvas role="img" aria-label="세 갈래 미니카 트랙. 화면을 밀거나 왼쪽, 오른쪽 화살표로 길을 바꿔요."></canvas>
    <header><div class="stat"><span id="place"></span>${o.sound()}<button id="quit">그만하기</button><span id="time"></span></div><p id="q"></p><div id="signs"></div></header>
    <p id="shout" role="status"></p><div id="panel" hidden></div></div></section>`
  const canvas = $<HTMLCanvasElement>('canvas'), g = canvas.getContext('2d')!, panel = $('#panel'), say = $('#shout'), stage = $('.track')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const pic = (src: string) => Object.assign(new Image(), { src })
  const heads = AI_NAMES.map((_, k) => pic(`/art/robot-${k}.webp`)), cat = pic('/art/me.webp')
  let grab: { id: number; px: number; x: number } | null = null
  let H = 700, r: Race = draws(), live = false, wait = 0, aim = ROAD / 2, last = 0, games = 0, shown = '', dir = 0, note = 0, skid = 0, dust: { x: number; d: number; life: number; c: string }[] = [], push = 0, shake = 0, rank = 7, lines: { x: number; y: number; h: number }[] = []

  function fit() { const b = stage.getBoundingClientRect(); H = Math.round((W * b.height) / b.width); canvas.width = W * 2; canvas.height = H * 2 }
  /** 빨라지면 차가 앞으로 튀어 나가고, 막히면 뒤로 밀린다. */
  const seat = () => Math.round(H * 0.78 - push)
  const sy = (d: number) => Math.round(seat() - (d - r.me.d))
  const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) }

  function car(c: Car, paint: string, head: HTMLImageElement, mine = false) {
    const x = EDGE + c.x - CAR.w / 2, y = sy(c.d) - CAR.h / 2; if (y > H + 60 || y < -80) return
    box(x + 4, y + 6, CAR.w, CAR.h, '#0003')
    for (const [wx, wy] of [[-3, 6], [CAR.w - 5, 6], [-3, CAR.h - 18], [CAR.w - 5, CAR.h - 18]]) box(x + wx, y + wy, 8, 12, '#241612')
    box(x, y + 4, CAR.w, CAR.h - 6, '#3b1c14'); box(x + 6, y, CAR.w - 12, 6, '#3b1c14'); box(x + 2, y + 6, CAR.w - 4, CAR.h - 10, paint); box(x + 8, y + 2, CAR.w - 16, 6, paint)
    box(x + 2, y + 6, 4, CAR.h - 10, '#fff5'); box(x - 2, y + CAR.h - 6, CAR.w + 4, 6, '#3b1c14'); box(x, y + CAR.h - 5, CAR.w, 3, mine ? '#ffd05a' : paint)
    if (head.complete && head.naturalWidth) mine ? g.drawImage(head, x - 2, y + 10, 38, 28) : g.drawImage(head, 48, 0, 128, 116, x - 3, y + 6, 40, 36)
    if (mine && r.fast) { box(x + 8, y + CAR.h, 6, 10 + (Math.floor(r.t * 20) % 2) * 6, '#ffd05a'); box(x + 20, y + CAR.h, 6, 10 + (Math.floor(r.t * 20 + 1) % 2) * 6, '#f79a2b') }
  }
  /** 길가의 문구. 지나가는 것이 많을수록 빨라 보인다. */
  function side(d: number, n: number) {
    const left = n % 2 === 0, x = left ? 1 : W - 21, y = sy(d), c = PAINT[n % 6]
    if (n % 5 === 0) { box(x + 6, y - 60, 10, 60, '#3b1c14'); box(x + 8, y - 48, 6, 46, c); box(x + 8, y - 58, 6, 10, '#fde3b4') }
    else if (n % 5 < 3) { box(x, y - 28, 20, 28, '#3b1c14'); box(x + 2, y - 26, 16, 24, c); box(x + 4, y - 22, 12, 4, '#fff4dc') }
    else { box(x + 4, y - 14, 12, 14, '#3b1c14'); box(x + 6, y - 12, 8, 10, '#ffd05a') }
  }
  function draw() {
    const jolt = shake > 0 && !calm ? (Math.floor(shake * 40) % 2 ? 4 : -4) : 0
    g.setTransform(2, 0, 0, 2, jolt * 2, 0); g.imageSmoothingEnabled = false
    const top = r.me.d + seat(), low = r.me.d - (H - seat()), d0 = Math.floor(low / 40) * 40
    box(0, 0, W, H, '#9a4c26')
    for (let d = d0; d < top + 40; d += 40) { const n = d / 40; box(0, sy(d), EDGE, 2, '#7d3a1d'); box(W - EDGE, sy(d) - 14, EDGE, 2, '#7d3a1d'); box(EDGE - 8, sy(d) - 20, 8, 20, n % 2 ? '#e2604f' : '#fff4dc'); box(W - EDGE, sy(d) - 20, 8, 20, n % 2 ? '#e2604f' : '#fff4dc') }
    for (let n = Math.max(0, Math.floor(low / 110)); n * 110 < top + 80; n++) side(n * 110, n)
    box(EDGE, 0, ROAD, H, '#5a5560')
    for (let d = d0; d < top + 40; d += 80) for (const l of [1, 2]) box(EDGE + l * LANE - 2, sy(d) - 30, 4, 30, '#8b8492')
    for (const f of r.forks) {
      const a = sy(f.at + SPLIT), b = sy(f.at); if (b < 0 || a > H) continue
      // 로봇이 모두 정한 뒤에만 색으로 알려 준다.
      const all = told(r, f).length === f.went.length
      for (const l of [0, 1, 2]) { const n = f.went.filter(w => w === l).length; if (all && (n >= 3 || !n)) box(EDGE + l * LANE, a, LANE, b - a, n ? '#7a4148' : '#4b7a63') }
      // 길을 가르는 연필
      for (const l of [1, 2]) { const x = EDGE + l * LANE - 6; box(x, a, 12, b - a, '#3b1c14'); box(x + 2, a + 2, 8, b - a - 20, '#f0b23a'); box(x + 5, a + 2, 2, b - a - 20, '#d9861c'); box(x + 2, b - 18, 8, 10, '#fde3b4'); box(x + 4, b - 8, 4, 8, '#3b1c14') }
    }
    const e = sy(r.length); if (e > -20 && e < H + 20) for (let i = 0; i < 30; i++) for (const k of [0, 1]) box(EDGE + i * 10, e + k * 10, 10, 10, (i + k) % 2 ? '#fff' : '#241612')
    for (const o of r.things) {
      const y = sy(o.at), x = EDGE + middle(o.lane); if (y < -40 || y > H + 40 || (o.gone && o.kind === 'eraser')) continue
      if (o.kind === 'eraser') { box(x - 30, y - 12, 64, 28, '#0003'); box(x - 32, y - 14, 64, 28, '#3b1c14'); box(x - 30, y - 12, 60, 24, '#fff4dc'); box(x - 14, y - 12, 44, 24, '#4a8fc7'); box(x - 14, y - 4, 44, 6, '#fff4dc') }
      else for (const n of [0, 1, 2]) for (let i = 0; i < 5; i++) { const s = (n * 14 + Math.floor(calm ? 0 : r.t * 40)) % 42; box(x - 4 - i * 6, y + 20 - s + i * 3, 8, 6, '#ffd05a'); box(x - 4 + i * 6, y + 20 - s + i * 3, 8, 6, '#ffd05a') }
    }
    for (const p of dust) box(EDGE + p.x - 4, sy(p.d) - 4, 8, 8, p.c)
    ;[...r.bots.keys()].sort((a, b) => r.bots[b].d - r.bots[a].d).forEach(k => car(r.bots[k], PAINT[k], heads[k]))
    // 빠를 때 남는 잔상과 스치는 줄
    const quick = r.me.v > 470 && !calm
    if (quick) for (const n of [3, 2, 1]) { g.globalAlpha = 0.28 - n * 0.07; box(EDGE + r.me.x - 13, sy(r.me.d) + n * 20, 26, 26, '#ffd05a') }
    g.globalAlpha = quick ? 0.55 : 0.22; if (!calm) for (const l of lines) box(l.x, l.y, 2, l.h * (quick ? 1.8 : 0.8), '#fff4dc'); g.globalAlpha = 1
    if (!r.hurt || Math.floor(r.t * 14) % 2 || calm) car(r.me, '#f79a2b', cat, true)
  }
  function hud() {
    $('#place').textContent = `${place(r)}등`; $('#time').textContent = `${r.t.toFixed(1)}초`
    const f = nextFork(r), there = f ? told(r, f) : [], mine = laneOf(r.me.x), sign = `${f?.at}|${there}|${mine}`; if (sign === shown) return
    const before = shown.split('|'); shown = sign
    if (f && before[0] === `${f.at}` && before[1] !== `${there}`) sound.tell(there.length)
    $('#q').textContent = f ? f.q.text : '결승선까지 달리세요!'
    $('#signs').innerHTML = f ? f.names.map((n, l) => { const ks = there.filter(k => f.went[k] === l); return `<div class="sign${ks.length >= 3 ? ' full' : ''}${l === mine ? ' on' : ''}"><b>${esc(n)}</b><span>${ks.map(k => `<img src="/art/robot-${k}.webp" alt="">`).join('')}</span></div>` }).join('') : ''
  }
  const shout = (s: string, sec = 0.9) => { say.textContent = s; note = sec }
  const puff = (n: number, c: string) => { if (!calm) for (let i = 0; i < n; i++) dust.push({ x: r.me.x + Math.random() * 40 - 20, d: r.me.d - 20 - Math.random() * 20, life: 0.5, c }) }

  function begin() { sound.start(); r = draws(); aim = r.me.x; dir = 0; grab = null; shown = ''; dust = []; push = shake = 0; rank = 7; live = true; wait = 2.4; games++; panel.hidden = true; hud(); $('#q').textContent = '로봇이 몰리는 길을 피해 1등으로!'; $('#signs').innerHTML = '<i></i><i></i><i></i>'; shown = '' }
  /** 갈림길마다 로봇이 가장 몰린 이름과 그 로봇들 */
  const packed = () => r.forks.map((f, i) => { const n = [0, 1, 2].map(l => f.went.filter(w => w === l).length), l = n.indexOf(Math.max(...n)); return { f, n: n[l], name: f.names[l], bots: f.went.flatMap((w, k) => (w === l ? [k] : [])), mine: r.took[i] === l ? '같이 막힘' : `나는 ${f.names[r.took[i]]}` } })
  function finish() {
    live = false; const p = place(r), record = best > 0 && r.t < best; best = best ? Math.min(best, r.t) : r.t
    sound.goal(p === 1)
    const all = packed(), top = [...all].sort((a, b) => b.n - a.n)[0], alone = r.forks.filter((f, i) => !f.went.includes(r.took[i])).length
    setTimeout(() => {
      if (signal.aborted) return
      say.textContent = ''
      panel.innerHTML = `<h1 tabindex="-1">${p}등!</h1><p>${r.t.toFixed(1)}초${record ? ', 최고 기록!' : games > 1 ? `, 최고 ${best.toFixed(1)}초` : ''}${alone ? `<br>빈 길로 ${alone}번 달렸어요.` : ''}</p>
        <p class="found">“${esc(top.f.q.text)}”에<br>AI ${top.n}곳이 <b>${esc(top.name)}</b> 길로 몰렸어요.</p>
        ${o.reward([])}<button id="again" class="main">한 판 더</button><button id="home" class="line">처음으로</button>
        <details class="rest"><summary>갈림길 여섯 곳 다시 보기</summary><ol>${all.map(x => `<li>${link(pageOf(x.f.q), x.f.q.text)}<div><b>${esc(x.name)}</b><span>${x.bots.map(k => `<img src="/art/robot-${k}.webp" alt="${esc(AI_NAMES[k])}">`).join('')}</span><em>${esc(x.mine)}</em></div></li>`).join('')}</ol></details>
        <p class="note">로봇은 세 이름 가운데 그 AI가 답변에서 먼저 말한 길로 갔어요. 달리는 빠르기는 게임이 정했어요.<br>${weekText(o.set.week)} 답변, 출처: ${link(pageOf(top.f.q), 'GenRank.com 원문')}</p>`
      panel.hidden = false; panel.scrollTop = 0; $('#again').onclick = begin; $('#home').onclick = quit; $('h1').focus({ preventScroll: true })
    }, 700)
  }
  function quit() { stop.abort(); sound.stop(); document.documentElement.classList.remove('table-on'); o.home() }
  function frame(now: number) {
    if (signal.aborted) return
    quiet(o.muted())
    const dt = Math.min(0.04, (now - last) / 1000); last = now
    if (live && wait > 0) { const n = Math.ceil(wait / 0.8), was = say.textContent; wait -= dt; say.textContent = `${n}`; if (was !== `${n}`) sound.count(); if (wait <= 0) { shout('출발!'); sound.go() } }
    else if (live && dt > 0) {
      if (dir) aim = r.me.x + dir * 60
      for (let i = 0; i < 2; i++) {
        drive(r, aim, dt / 2)
        for (const e of r.events) {
          if (e === 'hit') { shout('쿵!'); sound.hit(); shake = 0.3; puff(10, '#fff4dc'); if (!calm && !o.muted()) navigator.vibrate?.(60) }
          else if (e === 'boost') { shout('쌩!', 0.5); sound.boost() }
          else if (e === 'alone') { shout('빈 길! 쌩쌩'); sound.free() }
          else if (e === 'jam') { shout('막혔다!'); sound.jam() }
          else if (e === 'bump' && r.t - skid > 0.5) { skid = r.t; sound.bump() }
          else if (e === 'goal') { shout(`${place(r)}등!`, 9); finish() }
        }
      }
      if (inside(nextFork(r), r.me.d) && r.me.v > 470 || r.fast) puff(1, '#ffd05a')
      const now_ = place(r)
      if (now_ < rank && r.t > 1) { sound.pass(); $('#place').classList.remove('up'); void $('#place').offsetWidth; $('#place').classList.add('up') }
      rank = now_; sound.run(r.me.v, !nextFork(r) || nextFork(r) === r.forks.at(-1))
      // 첫 판의 첫 갈림길에서만 무엇을 할지 말해 준다.
      if (games === 1 && !note && r.me.d < r.forks[0].at && told(r, r.forks[0]).length === 3) shout('로봇 없는 길로!', 1.2)
      if (note && (note -= dt) <= 0) { note = 0; say.textContent = '' }
      hud()
    }
    const to = live && !calm ? Math.max(-26, Math.min(64, (r.me.v - 412) * 0.42)) * (wait > 0 ? 0 : 1) : 0
    push += (to - push) * Math.min(1, dt * 4); shake = Math.max(0, shake - dt)
    if (lines.length < 14) lines.push({ x: Math.round(Math.random() * W), y: -Math.random() * H, h: 24 + Math.random() * 40 })
    for (const l of lines) l.y += r.me.v * dt * 1.7
    lines = lines.filter(l => l.y < H)
    dust = dust.filter(p => (p.life -= dt) > 0); draw(); requestAnimationFrame(frame)
  }

  const on = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void) => addEventListener(name, run, { signal })
  const unit = () => W / stage.clientWidth
  on('pointerdown', e => { if (live && !grab && !(e.target as HTMLElement).closest('button')) { grab = { id: e.pointerId, px: e.clientX, x: r.me.x }; dir = 0 } })
  on('pointermove', e => {
    if (!live || dir) return
    if (e.pointerType === 'mouse') aim = (e.clientX - stage.getBoundingClientRect().x) * unit() - EDGE
    else if (grab?.id === e.pointerId) aim = Math.max(20, Math.min(ROAD - 20, grab.x + (e.clientX - grab.px) * unit() * 1.4))
  })
  for (const n of ['pointerup', 'pointercancel'] as const) on(n, e => { if (grab?.id === e.pointerId) grab = null })
  const way = (key: string) => (/^(ArrowLeft|a)$/i.test(key) ? -1 : /^(ArrowRight|d)$/i.test(key) ? 1 : 0)
  on('keydown', e => { const d = way(e.key); if (live && d) { dir = d; e.preventDefault() } })
  on('keyup', e => { if (dir && way(e.key) === dir) { dir = 0; aim = r.me.x } })
  on('blur', () => { dir = 0; grab = null }); on('resize', fit)
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden), { signal })
  $('#quit').onclick = quit
  fit(); begin(); requestAnimationFrame(n => { last = n; frame(n) })
  return quit
}
