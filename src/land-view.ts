import { AI_NAMES, pageOf, type GameSet } from './data'
import { at, field, finding, flagFor, H, LEVELS, share, SPEED, step, TICKS, usable, W, type Dir, type Land } from './land'
import { esc, face, link, weekText } from './recap'
import { sfx, wake } from './sfx'
import { offWall, queue, stick } from './steer'
import { josa } from './words'

type Options = { set: GameSet; skip: Set<string>; muted: () => boolean; sound: () => string; home: () => void; reward: (won: string[]) => string }

/** 로봇 셋과 하는 60초 땅따먹기. 깃발과 로봇이 향하는 순서는 AI의 답에서 오고, 달리는 방법은 규칙(land.ts)이 정한다. 하루 기록은 건드리지 않고 스티커만 준다. */
export function landGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  /** 그만두면 화면 전체에 건 입력을 모두 푼다. */
  const stop = new AbortController()
  const on = <K extends keyof WindowEventMap>(name: K, run: (e: WindowEventMap[K]) => void) => addEventListener(name, run, { signal: stop.signal })
  document.documentElement.classList.add('table-on')
  scrollTo({ top: 0, behavior: 'instant' })
  app.innerHTML = `<section class="land"><header><span id="time" aria-label="남은 시간">60</span><div id="rank"></div></header><canvas role="img" aria-label="땅따먹기 마당. 화면을 밀거나 화살표 키로 방향을 바꿔요. 선을 그리고 내 땅으로 돌아오면 그 안이 내 땅이 돼요."></canvas><div class="duo">${o.sound()}<button id="quit" class="line">그만하기</button></div><div id="panel" hidden></div></section>`
  const canvas = $<HTMLCanvasElement>('canvas'), g = canvas.getContext('2d')!, panel = $('#panel')
  const C = 12, SCALE = 3, FONT = 'Galmuri11, sans-serif'
  canvas.width = W * C * SCALE; canvas.height = H * C * SCALE
  const art = (n: string) => { const i = new Image(); i.src = `/art/${n}.webp`; return i }
  const cat = art('me'), bots = [0, 1, 2, 3, 4, 5].map(k => art(`robot-${k}`))
  /** 로봇의 땅은 그 로봇의 몸 색이다. 고양이의 보라색은 어느 로봇도 쓰지 않는다. */
  const COLOR = ['#e2604f', '#6fb6ea', '#f0b23a', '#58b368', '#f09ac0', '#e8dcc0'], MINE = '#a98bea'
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const pool = o.set.questions.filter(x => usable(x) && !o.skip.has(x.url ?? '')), any = () => pool[Math.floor(Math.random() * pool.length)]

  let q = pool.find(x => x.text.includes('치킨')) ?? any(), w: Land = field(q, `${Date.now()}`)
  let level = 1, alarm = 0
  let started = false, ended = false, owed = 0, last = 0, shake = 0, wins = 0, games = 0
  let was = w.bodies.map(b => ({ x: b.x, y: b.y })), turns: Dir[] = [], news: { text: string; color: string; life: number } | null = null
  /** 고양이는 규칙보다 이만큼 앞서 그린다. 꺾을 자리를 조금 지나서 밀어도 그 칸에서 꺾인다. */
  const LEAD = 0.4
  let shown = { x: w.bodies[0].x, y: w.bodies[0].y }, hold: { id: number; x: number; y: number; at: { x: number; y: number }; stick: ReturnType<typeof stick> } | null = null
  const MOVE: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
  let glow = new Float32Array(W * H)
  const color = (i: number) => (i ? COLOR[w.bodies[i].ai] : MINE), name = (i: number) => (i ? AI_NAMES[w.bodies[i].ai] : '나')
  const percent = (i: number) => Math.round((share(w, i) / (W * H)) * 100)

  /** 처음 생긴 일만 그때 한 번 말해 준다. */
  const told = new Set<string>()
  const tip = (id: string, line: string) => { if (told.has(id)) return; told.add(id); news = { text: line, color: '#fff3cf', life: 2.6 } }
  function text(s: string, x: number, y: number, size: number, fill: string, edge = '') {
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    if (edge) { g.lineWidth = 3; g.strokeStyle = edge; g.lineJoin = 'round'; g.strokeText(s, x, y) }
    g.fillStyle = fill; g.fillText(s, x, y)
  }
  /** 고양이가 보일 자리. 다음 칸으로 넘어가기 전이면 앞으로 갈 쪽으로 미리 나간다. */
  function ahead(part: number) {
    const b = w.bodies[0], v = part + LEAD
    if (!started || w.over) return { x: b.x, y: b.y }
    if (v < 1) return { x: was[0].x + (b.x - was[0].x) * v, y: was[0].y + (b.y - was[0].y) * v }
    const d = turns[0] ?? offWall(w) ?? b.dir, [dx, dy] = d ? MOVE[d] : [0, 0]
    return { x: Math.max(0, Math.min(W - 1, b.x + dx * (v - 1))), y: Math.max(0, Math.min(H - 1, b.y + dy * (v - 1))) }
  }
  /** 지금 내 선을 끊으러 오는 로봇들 */
  const hunters = () => (w.bodies[0].out.length ? w.bodies.flatMap((b, i) => (i && !b.wait && b.chase === 0 ? [i] : [])) : [])
  function draw() {
    const after = hunters(), beat = calm ? 0.8 : 0.55 + Math.sin(last / 70) * 0.35
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0); g.imageSmoothingEnabled = false
    g.fillStyle = '#1f5a50'; g.fillRect(0, 0, W * C, H * C)
    if (shake > 0 && !calm) g.translate(Math.sin(shake * 60) * 4 * shake, 0)
    g.fillStyle = '#23655a'
    for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2 * 2; x < W; x += 4) g.fillRect(x * C, y * C, C * 2, C * 2)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = at(x, y), o = w.owner[c], t = w.trail[c]
      if (o) {
        g.fillStyle = color(o - 1); g.fillRect(x * C, y * C, C, C)
        // 땅의 아래쪽 테두리로 두께를 준다.
        if (y === H - 1 || w.owner[at(x, y + 1)] !== o) { g.fillStyle = '#0000003d'; g.fillRect(x * C, y * C + C - 3, C, 3) }
        if (glow[c] > 0) { g.globalAlpha = glow[c]; g.fillStyle = '#fff'; g.fillRect(x * C, y * C, C, C); g.globalAlpha = 1 }
      }
      if (t) { const hot = t === 1 && after.length > 0; g.globalAlpha = hot ? beat : 0.6; g.fillStyle = hot ? '#ff2f2f' : color(t - 1); g.fillRect(x * C, y * C, C, C); g.globalAlpha = 1; g.fillStyle = '#fff8'; g.fillRect(x * C + 4, y * C + 4, C - 8, C - 8) }
    }
    // 로봇이 다음에 향할 깃발까지 점선을 긋는다. 순서는 AI의 답 그대로다.
    const aims = w.bodies.map((b, i) => (i && !b.wait && b.chase === null ? flagFor(w, i) : null))
    aims.forEach((f, i) => { if (f === null) return; const b = w.bodies[i], t = w.flags[f]; g.globalAlpha = 0.75; g.strokeStyle = color(i); g.lineWidth = 2; g.setLineDash([4, 6]); g.lineDashOffset = 0; g.beginPath(); g.moveTo((b.x + 0.5) * C, (b.y + 0.5) * C); g.lineTo((t.x + 0.5) * C, t.y * C); g.stroke(); g.setLineDash([]); g.globalAlpha = 1 })
    w.flags.forEach((f, k) => {
      const x = f.x * C + C / 2, y = f.y * C
      g.fillStyle = '#3b211c'; g.fillRect(x - 1, y - 8, 2, 18); g.font = `700 11px ${FONT}`
      const label = `${f.name} ${f.ais}`, wide = g.measureText(label).width + 8, left = Math.max(2, Math.min(W * C - wide - 2, x - wide / 2))
      g.fillRect(left - 1, y - 22, wide + 2, 17); // 많이 말한 깃발일수록 진하다.
      g.fillStyle = f.ais >= 5 ? '#ffd84d' : f.ais >= 3 ? '#ffeeb0' : '#fbf3df'; g.fillRect(left, y - 21, wide, 15); text(label, left + wide / 2, y - 13, 11, '#3b211c')
      aims.flatMap((t, i) => (t === k ? [i] : [])).forEach((i, n, all) => { const img = bots[w.bodies[i].ai]; if (img.naturalHeight) g.drawImage(img, x - all.length * 8 + n * 16, y - 40, 16, 17) })
    })
    if (!started) {
      // 말 대신 그림으로: 나갔다가 돌아오면 그 안이 내 땅이 된다.
      const b = w.bodies[0], x = (b.x + 0.5) * C, y = (b.y + 0.5) * C
      g.fillStyle = `${MINE}55`; g.fillRect(x, y - 96, 84, 96); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([7, 6]); g.lineDashOffset = calm ? 0 : -last / 40
      g.strokeRect(x, y - 96, 84, 96); g.setLineDash([])
    }
    const part = started && !w.over ? owed * SPEED : 1
    w.bodies.map((_, i) => i).sort((a, b) => w.bodies[a].y - w.bodies[b].y).forEach(i => {
      const b = w.bodies[i]
      if (b.wait) return
      const jump = Math.abs(was[i].x - b.x) + Math.abs(was[i].y - b.y) > 1, k = jump ? 1 : part
      const x = ((i ? was[i].x + (b.x - was[i].x) * k : shown.x) + 0.5) * C, y = ((i ? was[i].y + (b.y - was[i].y) * k : shown.y) + 0.5) * C
      const img = i ? bots[b.ai] : cat, tall = i ? 30 : 34, wide = img.naturalHeight ? (tall * img.naturalWidth) / img.naturalHeight : tall
      g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 7, 11, 4, 0, 0, 7); g.fill()
      g.drawImage(img, x - wide / 2, y - tall + 10, wide, tall)
      if (after.includes(i)) { const up = calm ? 0 : Math.abs(Math.sin(last / 90)) * 4; g.fillStyle = '#ff2f2f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - tall - 2 - up, 10, 0, 7); g.fill(); g.stroke(); text('!', x, y - tall - 1 - up, 15, '#fff') }
      // 다음에 갈 쪽을 화살촉으로 보여 준다.
      const d = i ? null : turns[0] ?? b.dir
      if (d) { const [dx, dy] = MOVE[d], ax = x + dx * 26, ay = y - 6 + dy * 28; g.fillStyle = '#fff'; g.strokeStyle = '#2a1713'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax + dx * 7, ay + dy * 7); g.lineTo(ax - dy * 7, ay + dx * 7); g.lineTo(ax + dy * 7, ay - dx * 7); g.closePath(); g.stroke(); g.fill() }
    })
    if (!started) {
      g.fillStyle = '#2a1713'; g.fillRect(12, 156, W * C - 24, 88)
      text(`${level}단계  땅을 제일 넓게!`, W * C / 2, 186, 22, '#ffd84d')
      text(matchMedia('(pointer: coarse)').matches ? '화면을 밀어서 시작' : '화살표 키를 눌러 시작', W * C / 2, 220, 16, '#fff')
    }
    if (after.length && !calm) { g.globalAlpha = beat * 0.7; g.strokeStyle = '#ff2f2f'; g.lineWidth = 10; g.strokeRect(0, 0, W * C, H * C); g.globalAlpha = 1 }
    if (news) { g.globalAlpha = Math.min(1, news.life * 2); const { text: line, color: tone } = news; const rows = line.split('\n'); g.font = `700 18px ${FONT}`; const broad = Math.max(...rows.map(x => g.measureText(x).width)) + 20; g.fillStyle = '#2a1713d9'; g.fillRect(W * C / 2 - broad / 2, 26, broad, rows.length * 22 + 6); rows.forEach((x, i) => text(x, W * C / 2, 40 + i * 22, 18, tone, '#2a1713')); g.globalAlpha = 1 }
    if (hold && started) {
      const r = canvas.getBoundingClientRect(), z = Math.min(r.width / (W * C), r.height / (H * C)), px = (v: number, o: number, size: number, full: number) => (v - o - (size - full * z) / 2) / z
      const x = px(hold.at.x, r.x, r.width, W * C), y = px(hold.at.y, r.y, r.height, H * C), [dx, dy] = MOVE[turns.at(-1) ?? w.bodies[0].dir ?? 'up']
      g.globalAlpha = 0.3; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.globalAlpha = 0.6; g.beginPath(); g.arc(x + dx * 18, y + dy * 18, 14, 0, 7); g.fill(); g.globalAlpha = 1
    }
    const left = Math.ceil((TICKS - w.tick) / SPEED)
    if (started && left <= 5 && left > 0) { g.globalAlpha = 0.5; text(`${left}`, W * C / 2, H * C / 2, 96, '#fff', '#2a1713'); g.globalAlpha = 1 }
    $('#time').textContent = `${left}`
  }
  function rank() {
    const all = w.bodies.map((_, i) => share(w, i)), best = Math.max(...all)
    $('#rank').innerHTML = w.bodies.map((_, i) => `<div style="--c:${color(i)}"${started && all[i] === best ? ' class="top"' : ''}>${name(i)}<b>${percent(i)}%</b></div>`).join('')
  }

  function advance() {
    was = w.bodies.map(b => ({ x: b.x, y: b.y }))
    const me = w.bodies[0], before = [...w.owner]
    // 쉬는 동안 민 방향은 남겨 두었다가 다시 시작할 때 쓴다.
    if (!me.wait) me.dir = turns.shift() ?? offWall(w) ?? me.dir
    for (const e of step(w)) {
      if (e.kind === 'take' && !e.who) { sfx('solo', o.muted(), Math.min(8, Math.floor(e.gain / 12)), 0.7); if (e.flags.length) { const f = w.flags[e.flags.reduce((p, k) => (w.flags[k].ais > w.flags[p].ais ? k : p))]; news = { text: `${f.name} 깃발!\nAI ${f.ais}곳이 말해 보너스 땅`, color: '#ffd84d', life: 1.8 } } else if (e.gain >= 30) news = { text: `+${e.gain}칸!`, color: '#ffd84d', life: 1 } }
      if (e.kind === 'cut' && !e.who) { news = { text: `${name(e.by)}에게 땅 절반을 뺏겼다!`, color: '#ff9a84', life: 1.8 }; shake = 0.6; turns = []; hold = null; held = null; sfx('dud', o.muted()); if (!calm && !o.muted()) navigator.vibrate?.(60) }
      if (e.kind === 'cut' && !e.by) { news = { text: `${name(e.who)} 땅 ${e.lost}칸을 빼앗았다!`, color: '#ffd84d', life: 1.5 }; sfx('stick', o.muted(), 4) }
    }
    w.owner.forEach((o, c) => { if (o === 1 && before[c] !== 1) glow[c] = 0.8 })
    // 새로 쫓기기 시작할 때만 소리로 알린다.
    const many = hunters().length
    if (many > alarm) { sfx('stick', o.muted(), 7, 0.9); if (!calm && !o.muted()) navigator.vibrate?.(30) }
    if (many) tip('hunt', '로봇이 내 선을 노려요!\n밟히면 땅 절반을 뺏겨요')
    else if (me.out.length >= 3) tip('out', '내 땅으로 돌아오면\n그 안이 모두 내 땅!')
    alarm = many
    rank()
    if (w.over && !ended) { ended = true; setTimeout(finish, 500) }
  }
  function frame(now: number) {
    if (stop.signal.aborted) return
    const dt = Math.min(0.1, (now - last) / 1000); last = now
    if (started && !w.over) for (owed += dt; owed >= 1 / SPEED && !w.over; owed -= 1 / SPEED) advance()
    const to = ahead(started && !w.over ? owed * SPEED : 1), jump = Math.abs(to.x - shown.x) + Math.abs(to.y - shown.y) > 3, k = jump ? 1 : 1 - Math.exp(-dt * 40)
    shown = { x: shown.x + (to.x - shown.x) * k, y: shown.y + (to.y - shown.y) * k }
    shake = Math.max(0, shake - dt)
    if (news && (news.life -= dt) <= 0) news = null
    for (let c = 0; c < glow.length; c++) if (glow[c] > 0) glow[c] -= dt * 2.5
    draw(); requestAnimationFrame(frame)
  }

  function begin(same: boolean) {
    wake()
    if (!same) { const old = q; for (let i = 0; i < 9 && q === old; i++) q = any() }
    w = field(q, `${Date.now()}`, level); alarm = 0; started = ended = false; owed = 0; turns = []; news = null; hold = held = null; shown = { x: w.bodies[0].x, y: w.bodies[0].y }; glow = new Float32Array(W * H)
    was = w.bodies.map(b => ({ x: b.x, y: b.y })); panel.hidden = true; rank()
  }
  /** AI의 답에서 찾은 것 한 줄. 겨룬 셋이 가장 먼저 말한 이름을 견준다. */
  function found() {
    const { firsts, most } = finding(q, w), same = firsts.map(t => firsts.filter(x => x.name === t.name)).sort((a, b) => b.length - a.length)[0], b = (n: string) => `<b>${esc(n)}</b>`
    const lead = same.length === 3 ? `겨룬 AI 셋 모두 ${b(same[0].name)}${josa(same[0].name, '을', '를')} 가장 먼저 말했어요.`
      : same.length === 2 ? `${same.map(t => AI_NAMES[t.ai]).map(esc).join(', ')} 둘 다 ${b(same[0].name)}${josa(same[0].name, '을', '를')} 가장 먼저 말했어요.`
      : `가장 먼저 말한 이름이 모두 달라요. ${firsts.map(t => `${esc(AI_NAMES[t.ai])} ${b(t.name)}`).join(', ')}`
    return `${lead}<br>깃발 중 가장 많이 나온 이름은 ${b(most.name)}, <span>AI ${most.ais}곳이 말했어요.</span>`
  }
  function finish() {
    if (stop.signal.aborted) return
    const all = w.bodies.map((_, i) => ({ i, n: share(w, i) })).sort((a, b) => b.n - a.n || b.i - a.i), place = all.findIndex(x => !x.i) + 1, done = level
    games++; if (place === 1) { wins++; level = Math.min(LEVELS.length, level + 1) }
    sfx(place === 1 ? 'win' : 'dud', o.muted())
    panel.innerHTML = `<h1 tabindex="-1">${place === 1 ? `${done}단계 승리!` : `${done}단계 ${place}등`}</h1>
      <p class="found">${found()}</p>
      ${o.reward(['soil', ...(place === 1 ? ['lord'] : [])])}
      <button id="again" class="main">${level > done ? `${level}단계 도전` : place === 1 ? '한 판 더' : '다시 도전'}</button><div class="pair"><button id="other" class="line">다른 질문으로</button><button id="home" class="line">처음으로</button></div>
      <details class="rest"><summary>더 보기</summary><ol class="gains">${all.map(x => `<li${x.i ? '' : ' class="mine"'} style="--c:${color(x.i)}">${face(x.i ? w.bodies[x.i].ai : -1)}<span>${esc(name(x.i))}</span><em>${percent(x.i)}%</em></li>`).join('')}</ol></details>
      <p class="note">${games}판 ${wins}승. 깃발은 “${esc(q.text)}”에 AI가 답한 이름이에요. 로봇은 AI가 말한 순서대로 깃발을 향하고, 달리는 방법은 게임이 정했어요.<br>${weekText(o.set.week)} 답변, 출처: ${link(pageOf(q), 'GenRank.com 원문')}</p>`
    panel.hidden = false
    $('#again').onclick = () => begin(true); $('#other').onclick = () => begin(false); $('#home').onclick = quit
    $('.land h1').focus({ preventScroll: true })
  }
  function quit() { stop.abort(); document.documentElement.classList.remove('table-on'); o.home() }

  let held: Dir | null = null
  function steer(d: Dir) {
    if (!panel.hidden || w.over) return
    if (!started) { started = true; wake() }
    const me = w.bodies[0]
    turns = me.wait ? [d] : queue(turns, me.dir, d)
  }
  on('pointerdown', e => { if (panel.hidden && !hold && !(e.target as HTMLElement).closest('button')) hold = { id: e.pointerId, x: e.clientX, y: e.clientY, at: { x: e.clientX, y: e.clientY }, stick: stick(e.clientX, e.clientY) } })
  on('pointermove', e => {
    if (hold?.id !== e.pointerId) return
    // 화면 갱신 사이에 지나간 자리까지 읽는다.
    const all = e.getCoalescedEvents?.() ?? []
    for (const p of all.length ? all : [e]) { const d = hold.stick.move(p.clientX, p.clientY); if (d && d !== held) steer((held = d)) }
    // 조이스틱 그림은 손가락에서 너무 멀어지지 않게 따라온다.
    const dx = e.clientX - hold.at.x, dy = e.clientY - hold.at.y, far = Math.hypot(dx, dy)
    if (far > 30) { hold.at.x += dx * (1 - 30 / far); hold.at.y += dy * (1 - 30 / far) }
  })
  for (const n of ['pointerup', 'pointercancel'] as const) on(n, e => { if (hold?.id === e.pointerId) { hold = null; held = null } })
  const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }
  on('keydown', e => { const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (d && panel.hidden) { e.preventDefault(); steer(d) } })

  $('#quit').onclick = quit
  rank()
  requestAnimationFrame(t => { last = t; frame(t) })
  return quit
}
