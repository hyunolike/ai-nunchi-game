import { AI_NAMES, pageOf, type GameSet } from './data'
import { LANE, LOCK, ME, ROAD, crowd, drive, hunted, laneOf, nextFork, place, race, shown, type Car, type Item, type Race } from './race'
import { quiet, sound } from './race-sound'
import { esc, link, weekText } from './recap'

type Options = { set: GameSet; skip: Set<string>; muted: () => boolean; sound: () => string; home: () => void; reward: (won: string[]) => string }

const PAINT = ['#e2604f', '#5b9bd5', '#f0b23a', '#6fbf62', '#ee9dbb', '#efe0b8', '#f79a2b']
const ITEM: Record<Item, string> = { boost: '부스터', missile: '미사일', eraser: '지우개', shield: '방어막' }
/** 그림은 가로 360칸에 그린다. 글자가 없으므로 두 배만 키운다. */
const W = 360
/** 내 차까지의 거리와 그 자리의 크기. 멀어질수록 NEAR * BACK / 거리로 작아진다. */
const BACK = 260, NEAR = 1.15, FAR = 2400
/** 이 탭에서 가장 빠른 기록. 기기에는 남기지 않는다. */
let best = 0

/** AI가 몰릴 이름을 맞혀 아이템을 얻는 미니카. 로봇의 길은 AI의 답에서 오고(race.ts), 하루 기록은 건드리지 않는다. */
export function raceGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  /** 그만두면 화면 전체에 건 입력을 모두 푼다. */
  const stop = new AbortController(), signal = stop.signal
  const pool = o.set.questions.filter(q => !o.skip.has(q.url ?? '')), draws = () => race(pool, `${Date.now()}/${Math.random()}`)
  document.documentElement.classList.add('table-on')
  scrollTo({ top: 0, behavior: 'instant' })
  app.innerHTML = `<section class="race"><div class="track"><canvas role="img" aria-label="세 길 미니카 트랙과 백미러. 화면을 밀거나 왼쪽, 오른쪽 화살표로 길을 바꾸고 스페이스 바로 아이템을 써요."></canvas>
    <header><div class="stat"><span id="place"></span>${o.sound()}<button id="quit">그만하기</button><span id="time"></span></div><p id="q"></p><div id="signs"></div></header>
    <p id="shout" role="status"></p><p id="dash" aria-hidden="true">스침<i></i><i></i><i></i></p><button id="item" disabled></button><div id="panel" hidden></div></div></section>`
  const canvas = $<HTMLCanvasElement>('canvas'), g = canvas.getContext('2d')!, panel = $('#panel'), say = $('#shout'), stage = $('.track'), slot = $<HTMLButtonElement>('#item'), pips = $('#dash')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const pic = (name: string) => Object.assign(new Image(), { src: `/art/${name}.webp` })
  const back = PAINT.map((_, k) => pic(`kart-${k}`)), face = AI_NAMES.map((_, k) => pic(`kart-${k}-front`)), gear = Object.fromEntries(['boost', 'missile', 'eraser', 'shield', 'box'].map(n => [n, pic(`gear-${n}`)]))
  type Bit = { x: number; d: number; up: number; vx: number; vd: number; vu: number; life: number; c: string }
  let grab: { id: number; px: number; x: number; at: number; far: number } | null = null
  let H = 700, top = 140, r: Race = draws(), live = false, wait = 0, aim = ROAD / 2, last = 0, games = 0, seen = '', held = '', dir = 0, use = false, note = 0, bits: Bit[] = [], push = 0, shake = 0, flash = 0, rank = 7, hits = 0, told = false

  function fit() { const b = stage.getBoundingClientRect(); H = Math.round((W * b.height) / b.width); canvas.width = W * 2; canvas.height = H * 2; top = Math.round($('header').getBoundingClientRect().height * W / b.width) }
  const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }

  // 원근. 빨라지면 카메라가 조금 멀어진다.
  const glass = () => ({ y: top + 6, h: Math.max(44, Math.min(64, H * 0.08)), w: 176 })
  const sky = () => Math.max(H * 0.36, glass().y + glass().h + 10), feet = () => H * 0.8
  const scale = (ahead: number) => (NEAR * BACK) / (ahead + BACK + push)
  const turn = () => (calm ? 0 : Math.sin(r.me.d / 900) * 1.7e-4)
  function spot(x: number, d: number, up = 0) {
    const z = d - r.me.d, s = scale(z), far = Math.max(0, z), eye = ROAD / 2 + (r.me.x - ROAD / 2) * 0.55
    return { x: W / 2 + (x - eye + turn() * far * far) * s, y: sky() + ((feet() - sky()) / NEAR) * s - up * s, s }
  }
  const art = (im: HTMLImageElement, x: number, y: number, w: number) => { if (im.complete && im.naturalWidth) { const h = (w * im.naturalHeight) / im.naturalWidth; g.drawImage(im, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h)) } }

  function road() {
    const hor = sky(), deep = (feet() - hor) / NEAR
    box(0, 0, W, hor + 2, '#1d2b4a'); box(0, hor - 26, W, 28, '#2c4068')
    box(0, hor, W, H - hor, '#8d4421')
    // 책상 너머의 문구. 길이 굽으면 옆으로 흐른다.
    const slide = -turn() * 2.2e5
    for (let n = -2; n < 14; n++) { const x = n * 34 + (slide % 34), h = 12 + ((n * 7 + 21) % 5) * 5; box(x, hor - h, 26, h + 2, '#16213b'); box(x + 4, hor - h + 4, 18, 3, PAINT[(n + 14) % 6] + '88') }
    for (let y = Math.ceil(hor) + 1; y < H; y += y < hor + 60 ? 1 : 2) {
      const s = (y - hor) / deep, z = (NEAR * BACK) / s - BACK - push; if (z > FAR) continue
      const d = r.me.d + z, far = Math.max(0, z), eye = ROAD / 2 + (r.me.x - ROAD / 2) * 0.55, left = W / 2 + (turn() * far * far - eye) * s, odd = Math.floor(d / 90) % 2 !== 0, wide = ROAD * s, hgt = y < hor + 60 ? 1 : 2
      box(0, y, W, hgt, odd ? '#9a4c26' : '#8d4421')
      box(left - 14 * s, y, wide + 28 * s, hgt, odd ? '#e2604f' : '#fff4dc')
      box(left, y, wide, hgt, odd ? '#5a5560' : '#565159')
      const f = r.forks.find(k => d > k.at - LOCK && d < k.at)
      if (f) {
        // 고르는 곳은 색이 다르고, 길이 정해진 뒤에만 정답을 칠한다.
        box(left, y, wide, hgt, odd ? '#3f6a78' : '#3a6270')
        if (shown(r, f)) box(left + f.answer * LANE * s, y, LANE * s, hgt, odd ? '#3f8f5f' : '#388456')
        for (const l of [1, 2]) box(left + l * LANE * s - 2 * s, y, Math.max(1, 5 * s), hgt, '#ffd05a')
        if (d < f.at - LOCK + 26) box(left, y, wide, hgt, '#ffd05a')
      } else if (odd) for (const l of [1, 2]) box(left + l * LANE * s - 1.5 * s, y, Math.max(1, 3 * s), hgt, '#a39daa')
      const e = d - r.length; if (e > 0 && e < 60) for (let i = 0; i < 12; i++) box(left + (i * wide) / 12, y, wide / 12 + 1, hgt, (i + Math.floor(e / 20)) % 2 ? '#fff' : '#241612')
    }
  }
  function side(n: number) {
    const left = n % 2 === 0, p = spot(left ? -62 : ROAD + 62, n * 150), s = p.s, c = PAINT[n % 6], X = (x: number, y: number, w: number, h: number, k: string) => box(p.x + x * s, p.y - y * s, Math.max(1, w * s), Math.max(1, h * s), k)
    if (n % 5 === 0) { X(-12, 130, 24, 130, '#3b1c14'); X(-9, 106, 18, 104, c); X(-9, 127, 18, 22, '#fde3b4'); X(-3, 127, 6, 8, '#3b1c14') }
    else if (n % 5 < 3) { X(-28, 72, 56, 72, '#3b1c14'); X(-24, 68, 48, 64, c); X(-16, 58, 32, 10, '#fff4dc') }
    else { X(-16, 38, 32, 38, '#3b1c14'); X(-12, 34, 24, 30, '#ffd05a') }
  }
  /** 길마다 아이템 상자가 걸린 문. 어느 상자가 진짜인지는 길이 정해진 뒤에 보인다. */
  function gate(at: number, open: boolean, answer: number) {
    const a = spot(0, at), b = spot(ROAD, at), s = a.s, h = 130 * s
    for (const l of [0, 1, 2, 3]) { const x = a.x + l * LANE * s; box(x - 4 * s, a.y - h, 8 * s, h, '#3b1c14'); box(x - 2 * s, a.y - h, 4 * s, h, '#f0b23a') }
    box(a.x - 4 * s, a.y - h, b.x - a.x + 8 * s, 14 * s, '#3b1c14'); box(a.x - 2 * s, a.y - h + 2 * s, b.x - a.x + 4 * s, 9 * s, '#f0b23a')
    for (const l of [0, 1, 2]) if (!open || l === answer) art(gear.box, a.x + (l + 0.5) * LANE * s, a.y - 44 * s, 42 * s)
  }
  function car(c: Car, k: number) {
    const p = spot(c.x, c.d), w = 58 * p.s; if (p.y > H + w || p.s > 2.4) return
    const wob = c.hurt && !calm ? Math.sin(c.hurt * 26) * 12 * p.s : 0, lean = k === ME && !calm ? Math.max(-3, Math.min(3, (aim - c.x) / 14)) : 0
    box(p.x - w * 0.46, p.y - 4 * p.s, w * 0.92, 8 * p.s, '#0004')
    // 캐릭터는 돌리지 않는다. 맞으면 좌우로 흔들리며 깜빡인다.
    if (!(c.hurt && !calm && Math.floor(c.hurt * 14) % 2)) art(back[k], p.x + wob + lean, p.y + 2 * p.s, w)
    if (c.fast) for (const x of [-0.16, 0.06]) { const f = calm ? 1 : 0.7 + (Math.floor(r.t * 24 + x * 9) % 2) * 0.6; box(p.x + x * w, p.y - 3 * p.s, 0.1 * w, 16 * p.s * f, '#ffd05a'); box(p.x + (x + 0.025) * w, p.y - 3 * p.s, 0.05 * w, 10 * p.s * f, '#fff4dc') }
    if (c.shield) { g.globalAlpha = c.shield < 1.2 && !calm && Math.floor(c.shield * 8) % 2 ? 0.25 : 0.7; const R = w * 0.62, q = Math.max(1, 3 * p.s), cy = p.y - w * 0.45; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; box(p.x + Math.cos(a) * R - q, cy + Math.sin(a) * R - q, q * 2, q * 2, i % 4 ? '#94dcec' : '#fff') } g.globalAlpha = 1 }
  }
  /** 쫓아오는 차의 얼굴이 보이는 백미러 */
  function mirror() {
    const m = glass(), x0 = W / 2 - m.w / 2, hot = !!hunted(r), blink = hot && (calm || Math.floor(r.t * 10) % 2 === 0), hor = m.y + m.h * 0.3
    box(x0 - 4, m.y - 4, m.w + 8, m.h + 8, '#241612'); box(x0 - 2, m.y - 2, m.w + 4, m.h + 4, blink ? '#ff4a3a' : '#d8dde0')
    g.save(); g.beginPath(); g.rect(x0, m.y, m.w, m.h); g.clip()
    box(x0, m.y, m.w, m.h, '#2c4068')
    const at = (x: number, gap: number) => { const s = 150 / (gap + 150); return { x: W / 2 + (x - r.me.x * 0.5 - ROAD / 4) * s * 0.62, y: hor + (m.h * 0.78) * s, s } }
    for (let y = Math.ceil(hor); y < m.y + m.h; y++) { const s = (y - hor) / (m.h * 0.78), gap = 150 / Math.max(0.05, s) - 150, odd = Math.floor((r.me.d - gap) / 90) % 2 !== 0, l = at(0, gap).x; box(x0, y, m.w, 1, odd ? '#9a4c26' : '#8d4421'); box(l, y, ROAD * s * 0.62, 1, odd ? '#5a5560' : '#4f4a55') }
    for (const t of r.things) { const gap = r.me.d - t.at; if (t.kind === 'eraser' && t.by !== undefined && !t.gone && gap > 0 && gap < 700) { const p = at(t.x, gap); art(gear.eraser, p.x, p.y, 26 * p.s) } }
    for (const k of [...r.bots.keys()].filter(i => r.bots[i].d < r.me.d - 8 && r.bots[i].d > r.me.d - 900).sort((a, b) => r.bots[a].d - r.bots[b].d)) { const b = r.bots[k], p = at(b.x, r.me.d - b.d); art(face[k], p.x, p.y + 2, 46 * p.s) }
    for (const s of r.shots) if (s.d < r.me.d && s.d > r.me.d - 900) { const p = at(s.x, r.me.d - s.d); art(gear.missile, p.x, p.y - 4 * p.s, 30 * p.s) }
    g.restore()
  }
  function paint() {
    const jolt = shake > 0 && !calm ? (Math.floor(shake * 40) % 2 ? 1 : -1) * Math.ceil(shake * 16) : 0
    g.setTransform(2, 0, 0, 2, jolt * 2, 0); g.imageSmoothingEnabled = false
    road()
    // 먼 것부터 그린다.
    const all: { d: number; run: () => void }[] = [], low = r.me.d - 190, high = r.me.d + FAR, put = (d: number, run: () => void) => { if (d > low && d < high) all.push({ d, run }) }
    for (let n = Math.max(0, Math.floor(low / 150)); n * 150 < high; n++) put(n * 150, () => side(n))
    for (const f of r.forks) put(f.at, () => gate(f.at, shown(r, f), f.answer))
    for (const t of r.things) if (!t.gone || t.kind === 'boost') put(t.at, () => {
      const p = spot(t.x, t.at), s = p.s
      if (t.kind === 'eraser') { box(p.x - 30 * s, p.y - 3 * s, 64 * s, 7 * s, '#0003'); art(gear.eraser, p.x, p.y + 8 * s, (t.by === undefined ? 70 : 48) * s) }
      else for (const n of [0, 1, 2]) { const q = spot(t.x, t.at + n * 34); for (let i = -2; i < 3; i++) box(q.x + i * 12 * q.s - 6 * q.s, q.y - (2 - Math.abs(i)) * 5 * q.s, 12 * q.s, 5 * q.s, n === Math.floor(calm ? 0 : r.t * 9) % 3 ? '#fff4dc' : '#ffd05a') }
    })
    r.bots.forEach((b, k) => put(b.d, () => car(b, k)))
    for (const s of r.shots) put(s.d, () => { const p = spot(s.x, s.d, 16); box(p.x - 8 * p.s, p.y + 14 * p.s, 16 * p.s, 4 * p.s, '#0004'); art(gear.missile, p.x, p.y, 38 * p.s) })
    put(r.me.d, () => car(r.me, ME))
    all.sort((a, b) => b.d - a.d).forEach(x => x.run())
    for (const b of bits) { const p = spot(b.x, b.d, b.up), q = Math.max(2, 7 * p.s); if (b.d > low) box(p.x - q / 2, p.y - q / 2, q, q, b.c) }
    // 빠를 때 바깥으로 흐르는 줄
    if (r.me.v > 470 && !calm) { g.globalAlpha = 0.5; for (let i = 0; i < 14; i++) { const a = i * 2.4, t = (r.t * 2.6 + i * 0.37) % 1, R = 90 + t * 260, x = W / 2 + Math.cos(a) * R, y = sky() + 60 + Math.abs(Math.sin(a)) * R; box(x, y, 2 + t * 2, 10 + t * 22, '#fff4dc') } g.globalAlpha = 1 }
    if (flash > 0 && !calm) { g.globalAlpha = Math.min(0.5, flash); box(0, 0, W, H, '#ff4a3a'); g.globalAlpha = 1 }
    if (hunted(r)) { g.globalAlpha = calm ? 0.5 : 0.35 + 0.3 * Math.sin(r.t * 20); box(0, top, 8, H, '#ff4a3a'); box(W - 8, top, 8, H, '#ff4a3a'); g.globalAlpha = 1 }
    mirror()
  }
  function hud() {
    $('#place').textContent = `${place(r)}등`; $('#time').textContent = `${r.t.toFixed(1)}초`
    const have = `${r.me.item}|${r.me.n}`
    if (have !== held) {
      const more = r.me.item && !held.startsWith(r.me.item); held = have; slot.disabled = !r.me.item
      slot.innerHTML = r.me.item ? `<img src="/art/gear-${r.me.item}.webp" alt="">${ITEM[r.me.item]}${r.me.n > 1 ? ' 2' : ''}` : '<img src="/art/gear-box.webp" alt="">없음'
      slot.setAttribute('aria-label', r.me.item ? `${ITEM[r.me.item]} ${r.me.n}개 쓰기` : '아이템 없음'); slot.classList.toggle('new', !!more)
    }
    pips.querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < r.dash))
    const f = nextFork(r), open = !!f && shown(r, f), mine = open && f ? (r.took[r.forks.indexOf(f)] ?? r.me.lane) : laneOf(r.me.x), sign = `${f?.at}|${open}|${mine}`; if (sign === seen) return
    seen = sign
    $('#q').textContent = f ? f.q.text : '결승선까지 달리세요!'
    $('#signs').innerHTML = f ? f.names.map((n, l) => `<div class="sign${open ? (l === f.answer ? ' ans' : l === mine ? ' miss' : '') : ''}${l === mine ? ' on' : ''}"><b>${esc(n)}</b><span>${open ? f.went.flatMap((w, k) => (w === l ? [`<img src="/art/robot-${k}.webp" alt="">`] : [])).join('') : ''}</span></div>`).join('') : ''
  }
  const shout = (s: string, sec = 0.9, sub = '') => { say.textContent = s; if (sub) say.append(Object.assign(document.createElement('small'), { textContent: sub })); note = sec }
  const burst = (x: number, d: number, n: number, colors: string[]) => { if (!calm) for (let i = 0; i < n; i++) bits.push({ x, d, up: 16, vx: Math.random() * 320 - 160, vd: r.me.v + Math.random() * 260 - 130, vu: 60 + Math.random() * 190, life: 0.35 + Math.random() * 0.3, c: colors[i % colors.length] }) }
  const SPARK = ['#ffd05a', '#fff4dc', '#f79a2b']

  function begin() { sound.start(); r = draws(); aim = r.me.x; dir = 0; use = false; grab = null; seen = held = ''; bits = []; push = shake = flash = hits = 0; rank = 7; live = true; wait = 2.4; note = 0; games++; panel.hidden = true; slot.hidden = pips.hidden = false; hud(); fit() }
  /** 문마다 로봇이 가장 몰린 이름과 그 로봇들 */
  const packed = () => r.forks.map((f, i) => ({ f, n: crowd(f.went)[f.answer], name: f.names[f.answer], bots: f.went.flatMap((w, k) => (w === f.answer ? [k] : [])), mine: r.took[i] === f.answer ? '정답!' : `나는 ${f.names[r.took[i]]}` }))
  function finish() {
    live = false; const p = place(r), record = best > 0 && r.t < best; best = best ? Math.min(best, r.t) : r.t
    sound.goal(p === 1); slot.hidden = pips.hidden = true
    const all = packed(), most = [...all].sort((a, b) => b.n - a.n)[0], right = r.forks.filter((f, i) => r.took[i] === f.answer).length
    setTimeout(() => {
      if (signal.aborted) return
      say.textContent = ''
      panel.innerHTML = `<h1 tabindex="-1">${p}등!</h1><p>${r.t.toFixed(1)}초${record ? ', 최고 기록!' : games > 1 ? `, 최고 ${best.toFixed(1)}초` : ''}<br>문 ${r.forks.length}곳 중 ${right}곳 정답${hits ? `, 로봇을 ${hits}번 맞혔어요.` : ''}</p>
        <p class="found">“${esc(most.f.q.text)}”에<br>AI ${most.n}곳이 <b>${esc(most.name)}</b> 길로 몰렸어요.</p>
        ${o.reward([])}<button id="again" class="main">한 판 더</button><button id="home" class="line">처음으로</button>
        <details class="rest"><summary>문 여섯 곳 다시 보기</summary><ol>${all.map(x => `<li>${link(pageOf(x.f.q), x.f.q.text)}<div><b>${esc(x.name)}</b><span>${x.bots.map(k => `<img src="/art/robot-${k}.webp" alt="${esc(AI_NAMES[k])}">`).join('')}</span><em>${esc(x.mine)}</em></div></li>`).join('')}</ol></details>
        <p class="note">로봇은 세 이름 가운데 그 AI가 답변에서 먼저 말한 길로 갔고, 가장 많이 몰린 이름이 정답이에요. 아이템과 빠르기는 게임이 정했어요.<br>${weekText(o.set.week)} 답변, 출처: ${link(pageOf(most.f.q), 'GenRank.com 원문')}</p>`
      panel.hidden = false; panel.scrollTop = 0; $('#again').onclick = begin; $('#home').onclick = quit; $('h1').focus({ preventScroll: true })
    }, 700)
  }
  function quit() { stop.abort(); sound.stop(); document.documentElement.classList.remove('table-on'); o.home() }
  function happen(e: string) {
    const me = r.me
    if (e === 'hit') { shout('빙글빙글!'); sound.hit(); shake = 0.45; flash = 0.4; burst(me.x, me.d, 18, SPARK); if (!calm && !o.muted()) navigator.vibrate?.(90) }
    else if (e === 'bump' || e === 'ram' || e === 'rammed') {
      sound.fx('crash'); shake = Math.max(shake, e === 'bump' ? 0.2 : 0.28); burst(r.spot.x, r.spot.d, e === 'bump' ? 8 : 12, SPARK)
      if (!note) shout(e === 'rammed' ? '뒤에서 받혔다!' : '쾅!', 0.45); if (!calm && !o.muted()) navigator.vibrate?.(25)
    }
    else if (e === 'right') { const first = !told; told = true; shout('정답!', first ? 1.8 : 0.9, first ? '톡 눌러 아이템 쓰기' : ITEM[me.item!]); sound.fx('right'); burst(me.x, me.d + 30, 14, ['#4fae7a', '#ffd05a', '#fff4dc']) }
    else if (e === 'wrong') { const f = r.forks[r.took.length - 1]; shout('빈손!', 1, `AI는 ${f.names[f.answer]}`); sound.fx('wrong') }
    else if (e === 'boost' || e === 'use-boost') { shout('쌩!', 0.5); sound.boost() }
    else if (e === 'burst') { shout('스침 부스터!', 0.7); sound.boost() }
    else if (e === 'close') { if (!note) shout('아슬아슬!', 0.5); sound.fx('close') }
    else if (e === 'use-missile') sound.fx('shoot')
    else if (e === 'use-eraser') sound.fx('drop')
    else if (e === 'use-shield') sound.fx('guard')
    else if (e === 'guard') { shout('막았다!', 0.7); sound.fx('guard'); burst(me.x, me.d, 12, ['#94dcec', '#fff']) }
    else if (e === 'got') { hits++; shout('명중!', 0.7); sound.hit(); burst(r.spot.x, r.spot.d, 16, SPARK) }
    else if (e === 'alarm') { shout('미사일! 비켜요', 0.9); sound.fx('alarm') }
    else if (e === 'dodge') { shout('피했다!', 0.7); sound.fx('close') }
    else if (e === 'goal') { shout(`${place(r)}등!`, 9); finish() }
  }
  function frame(now: number) {
    if (signal.aborted) return
    quiet(o.muted())
    const dt = Math.min(0.04, (now - last) / 1000); last = now
    if (live && wait > 0) { const n = Math.ceil(wait / 0.8), was = say.firstChild?.textContent; wait -= dt; if (was !== `${n}`) { shout(`${n}`, 0, 'AI가 가장 많이 고를 이름은?'); sound.count() } if (wait <= 0) { shout('출발!'); sound.go() } }
    else if (live && dt > 0) {
      if (dir) aim = r.me.x + dir * 60
      for (let i = 0; i < 2 && live; i++) { drive(r, aim, dt / 2, use); use = false; for (const e of r.events) happen(e) }
      if (r.me.fast && !calm) bits.push({ x: r.me.x + Math.random() * 24 - 12, d: r.me.d - 20, up: 6, vx: 0, vd: r.me.v * 0.4, vu: 20, life: 0.3, c: '#ffd05a' })
      const pos = place(r)
      if (pos < rank && r.t > 1) { sound.pass(); $('#place').classList.remove('up'); void $('#place').offsetWidth; $('#place').classList.add('up') }
      rank = pos; sound.run(r.me.v, !nextFork(r) || nextFork(r) === r.forks.at(-1))
      if (note && (note -= dt) <= 0) { note = 0; say.textContent = '' }
      hud()
    }
    push += ((live && wait <= 0 && !calm ? Math.max(-30, Math.min(70, (r.me.v - 396) * 0.45)) : 0) - push) * Math.min(1, dt * 4); shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt)
    for (const b of bits) { b.life -= dt; b.x += b.vx * dt; b.d += b.vd * dt; b.up = Math.max(0, b.up + b.vu * dt); b.vu -= 620 * dt }
    bits = bits.filter(b => b.life > 0).slice(-90); paint(); requestAnimationFrame(frame)
  }

  const on = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void) => addEventListener(name, run, { signal })
  const unit = () => W / stage.clientWidth
  on('pointerdown', e => { if (live && !grab && !(e.target as HTMLElement).closest('button')) { grab = { id: e.pointerId, px: e.clientX, x: r.me.x, at: performance.now(), far: 0 }; dir = 0 } })
  on('pointermove', e => {
    if (!live) return
    if (grab?.id === e.pointerId) grab.far = Math.max(grab.far, Math.abs(e.clientX - grab.px))
    if (dir) return
    if (e.pointerType === 'mouse') aim = ((e.clientX - stage.getBoundingClientRect().x) * unit() - W / 2) / NEAR * 1.15 + ROAD / 2
    else if (grab?.id === e.pointerId) aim = Math.max(24, Math.min(ROAD - 24, grab.x + (e.clientX - grab.px) * unit() * 1.4))
  })
  // 밀지 않고 톡 누르면 아이템을 쓴다.
  on('pointerup', e => { if (grab?.id === e.pointerId) { if (live && wait <= 0 && grab.far < 10 && performance.now() - grab.at < 260) use = true; grab = null } })
  on('pointercancel', e => { if (grab?.id === e.pointerId) grab = null })
  // 다른 손가락으로 밀고 있을 때도 바로 나가도록 누르는 순간에 쓴다.
  slot.addEventListener('pointerdown', () => { if (live && wait <= 0) use = true }, { signal })
  slot.addEventListener('click', e => { if (!e.detail && live && wait <= 0) use = true }, { signal })
  const way = (key: string) => (/^(ArrowLeft|a)$/i.test(key) ? -1 : /^(ArrowRight|d)$/i.test(key) ? 1 : 0)
  on('keydown', e => {
    const d = way(e.key); if (live && d) { dir = d; e.preventDefault() }
    if (live && e.key === ' ' && !(e.target as HTMLElement).closest('button:not(#item)')) { e.preventDefault(); if (!e.repeat && wait <= 0) use = true }
  })
  on('keyup', e => { if (dir && way(e.key) === dir) { dir = 0; aim = r.me.x } })
  on('blur', () => { dir = 0; grab = null }); on('resize', fit)
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden), { signal })
  $('#quit').onclick = quit
  begin(); requestAnimationFrame(n => { last = n; frame(n) })
  return quit
}
