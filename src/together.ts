import { AI_NAMES, brandOf, pageOf, type GameSet } from './data'
import { cut, lift, pass, release, start, touch } from './lift'
import { chosen, partyQuestions, PARTY_ROUNDS, show, sums, winners, type Pick, type Shown } from './party'
import { oracleBox, wireOracle } from './oracle-view'
import { steps } from './prize'
import { esc, face, link, weekText } from './recap'
import { isDud, type Question } from './rules'
import { sfx, wake } from './sfx'
import { josa } from './words'

/** 사람마다 색과 모양이 다른 고양이. 색을 구분하기 어려워도 모양으로 안다. */
const CATS = [['하늘', '●', 'cat-bored'], ['노랑', '▲', 'cat-1-bored'], ['분홍', '♥', 'cat-2-bored'], ['초록', '■', 'cat-3-bored']] as const
const art = `${import.meta.env.BASE_URL}art/`
const cat = (p: number) => `<img src="${art}${CATS[p][2]}.webp" alt="" draggable="false">`
const tag = (p: number) => `<span class="who p${p}">${CATS[p][1]} ${CATS[p][0]}</span>`
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

/** 작품 이름을 GenRank.com의 그 작품 페이지로 잇는다. */
const named = (q: Question, name: string) => { const url = brandOf(q, name); return url ? link(url, esc(name)) : esc(name) }

/** people이 있으면 인원을 묻지 않고 바로 시작한다. */
type Options = { people?: number; today: string; store: Storage | undefined; set: GameSet; skip: Set<string>; muted: () => boolean; send: (told: HTMLElement, text: string, url: string) => Promise<void>; home: () => void; reward: (won: string[]) => string; star: { box: () => string; wire: () => void } }

/** 휴대폰 하나로 1~4명이 로봇과 겨루는 게임. 하루 기록은 건드리지 않고 스티커만 준다. */
export function together(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const touches = navigator.maxTouchPoints > 1
  let people = 1, way: 'lift' | 'tap' | 'secret' = 'lift', list = partyQuestions(o.set.questions.filter(q => q.theme === 'drama'), `${Date.now()}`, o.skip), shown: Shown[] = []
  /** 화면이 바뀌면 앞 화면에서 기다리던 일은 그만둔다. */
  let scene = 0
  const leave = () => { scene++; document.documentElement.classList.remove('table-on'); o.home() }
  const draw = (html: string) => { scene++; app.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); $('#quit')?.addEventListener('click', leave); return scene }

  function setup() {
    document.documentElement.classList.remove('table-on')
    draw(`<section class="party ready"><div class="sheet"><h1>손가락 눈치게임</h1>
      <p class="lead">드라마와 영화가 하나씩 지나가요.<br>AI가 말했을 작품에서 <b>손을 떼요.</b><br>로봇과 안 겹치면 <b>두 배!</b></p>
      <h2 id="many">몇 명이서 해요?</h2><div class="many" role="group" aria-labelledby="many">${[1, 2, 3, 4].map(n => `<button data-n="${n}" aria-pressed="${n === people}">${n}명</button>`).join('')}</div>
      <button id="go" class="main">시작</button>
      <details class="other"><summary>손을 대고 있기 어렵다면</summary><div class="many ways" role="group" aria-label="고르는 방법">${([['lift', '손가락 떼기', '누르고 있다가'], ['tap', '눌러서 고르기', '안 누르고 있어도'], ['secret', '돌려 가며 몰래', '한 사람씩']] as const).map(([w, name, how]) => `<button data-way="${w}" aria-pressed="${w === way}">${name}<small>${how}</small></button>`).join('')}</div></details>
      <button id="quit" class="line">처음으로</button></div></section>`)
    app.querySelectorAll<HTMLElement>('[data-n]').forEach(b => { b.onclick = () => { people = Number(b.dataset.n); press('[data-n]', b); if (!touches) pickWay(people > 1 ? 'tap' : 'lift') } })
    app.querySelectorAll<HTMLElement>('[data-way]').forEach(b => { b.onclick = () => { pickWay(b.dataset.way as typeof way) } })
    $('#go').onclick = () => { wake(); shown = []; next() }
  }
  /** 여러 손가락을 받지 못하는 기기에서 여럿이면 눌러서 고른다. */
  const pickWay = (w: typeof way) => { way = w; press('[data-way]', $(`[data-way=${w}]`)) }
  const press = (all: string, on: HTMLElement) => app.querySelectorAll(all).forEach(b => b.setAttribute('aria-pressed', `${b === on}`))
  const next = () => (shown.length === PARTY_ROUNDS ? finish() : way === 'secret' ? whisper(0, []) : hold(way === 'tap'))
  const step = () => `${shown.length + 1} / ${PARTY_ROUNDS}판${shown.length + 1 === PARTY_ROUNDS ? ', 점수 2배' : ''}`
  const boost = () => (shown.length + 1 === PARTY_ROUNDS ? 2 : 1)

  /** 손가락을 올려 두고, 작품이 지나갈 때 떼서 고르는 판. 로봇도 고른 작품에서 손을 뗀다. tap이면 누르고 있지 않고, 고를 때 한 번 누른다. */
  function hold(tap: boolean) {
    const q = list[shown.length], facing = people > 2, ais = show(q, [], 1).ais, each = 3000
    document.documentElement.classList.add('table-on')
    const flip = (cls: string) => (facing ? `<b class="flip ${cls}" aria-hidden="true"></b>` : '')
    const me = draw(`<section class="party table lift${tap ? '' : ' ready'}${people === 1 ? ' alone' : ''}"><header><span>${step()}</span><button id="quit">그만하기</button></header>
      <div class="stage">
        <div class="film">${facing ? `<p class="q flip" aria-hidden="true">${esc(q.text)}</p>` : `<p class="q">${esc(q.text)}</p>`}${flip('title')}<i><u></u></i><b class="title"></b>${facing ? `<p class="q">${esc(q.text)}</p>` : ''}</div>
        <p class="bots">${ais.map((x, k) => (x === null ? '' : `<span data-k="${k}">${face(k)}</span>`)).join('')}</p></div>
      <div class="call"><p id="call" role="status"></p>${tap ? '<button id="count">시작</button>' : ''}</div>
      ${Array.from({ length: people }, (_, p) => `<${tap ? 'button' : 'div'} class="paw p${p} at${p}" data-p="${p}">${cat(p)}<span>${CATS[p][1]} ${CATS[p][0]}</span></${tap ? 'button' : 'div'}>`).join('')}</section>`)
    const paws = [...app.querySelectorAll<HTMLElement>('.paw')], ids: (number | null)[] = paws.map(() => null), bar = $('.film u'), film = $('.film')
    const ask = tap ? `원하는 작품에서 자기 고양이를 눌러요${touches ? '' : people > 1 ? `. 숫자 1~${people}도 돼요` : '. 숫자 1도 돼요'}` : people === 1 ? (navigator.maxTouchPoints ? '고양이를 꾹 누르고 있어요' : '고양이나 스페이스 바를 꾹 누르고 있어요') : '각자 고양이를 꾹 누르고 있어요'
    let s = lift(people, q.cards.length), counting = 0, spent = 0, last = 0
    const say = (html: string) => { $('#call').innerHTML = html }
    const title = (text: string) => app.querySelectorAll('.title').forEach(b => { b.textContent = text })
    const paint = () => { app.querySelector('.lift')?.classList.toggle('ready', !tap && s.phase === 'ready'); paws.forEach((paw, p) => { paw.classList.toggle('held', !tap && s.held[p]); paw.classList.toggle('off', s.picks[p] !== null) }) }
    const card = () => { title(q.cards[s.at].name); film.classList.remove('in'); void film.offsetWidth; film.classList.add('in') }
    title('?'); say(ask)
    const down = (p: number, id: number) => {
      if (ids[p] !== null) return
      ids[p] = id; s = touch(s, p); paint()
      if (s.phase === 'ready' && s.held.every(Boolean)) void count()
      else if (s.phase === 'run') say('이어서 해요')
    }
    const up = (p: number, broken: boolean) => {
      if (ids[p] === null) return
      ids[p] = null
      const before = s
      s = broken ? cut(s, p) : release(s, p); paint()
      if (s.phase === 'ready') { counting++; title('?'); say(ask) }
      else if (s.phase === 'hold') say(`${CATS[p][0]} 고양이가 끊겼어요. 다시 누르면 이어서 해요`)
      else if (s.picks[p] !== before.picks[p]) sfx('stick', o.muted(), p * 3)
    }
    /** 눌러서 고를 때는 모두 올린 것으로 치고, 누르는 순간을 떼는 순간으로 본다. */
    const all = () => { paws.forEach((_, p) => { s = touch(s, p) }); paint() }
    const poke = (p: number) => {
      if (s.phase === 'hold') { all(); return say('이어서 해요') }
      if (s.phase !== 'run' || s.picks[p] !== null) return
      s = release(s, p); paint(); sfx('stick', o.muted(), p * 3)
    }
    if (tap) {
      $('#count').onclick = () => { $('#count').hidden = true; all(); void count() }
      paws.forEach((paw, p) => { paw.onclick = () => poke(p) })
    } else paws.forEach((paw, p) => {
      paw.onpointerdown = e => { if (ids[p] === null) { paw.setPointerCapture(e.pointerId); down(p, e.pointerId) } }
      paw.onpointerup = e => { if (e.pointerId === ids[p]) up(p, false) }
      paw.onpointercancel = e => { if (e.pointerId === ids[p]) up(p, true) }
      paw.oncontextmenu = e => e.preventDefault()
    })
    const key = (e: KeyboardEvent) => {
      if (me !== scene) return
      if (tap) { const p = Number(e.key) - 1; if (e.type === 'keydown' && !e.repeat && paws[p]) poke(p); return }
      if (people > 1 || e.code !== 'Space' || (e.target as HTMLElement).tagName === 'BUTTON') return
      e.preventDefault()
      if (e.type === 'keydown') { if (!e.repeat) down(0, -1) } else if (ids[0] === -1) up(0, false)
    }
    const lost = () => { if (tap) { if (document.hidden && me === scene) paws.forEach((_, p) => { s = cut(s, p) }); if (s.phase === 'hold') say('멈췄어요. 고양이를 누르면 이어서 해요'); return } if (me === scene && (document.hidden || ids.includes(-1))) ids.forEach((id, p) => { if (id !== null) up(p, true) }) }
    const off = new AbortController()
    document.addEventListener('keydown', key, off); document.addEventListener('keyup', key, off)
    document.addEventListener('visibilitychange', lost, off); addEventListener('blur', lost, off)
    if (tap) $('#count').focus({ preventScroll: true })
    else (document.activeElement as HTMLElement | null)?.blur()
    async function count() {
      const mine = ++counting
      for (const word of ['셋', '둘', '하나']) {
        say(`<b>${word}</b>`); sfx('stick', o.muted())
        await wait(700)
        if (me !== scene) return off.abort()
        if (mine !== counting) return
      }
      s = start(s); say(`고르고 싶은 작품에서 <b>${tap ? '누르세요!' : '떼세요!'}</b>`); card(); last = performance.now()
      requestAnimationFrame(tick)
    }
    function tick(now: number) {
      if (me !== scene) return off.abort()
      const gap = Math.min(now - last, 100)
      last = now
      if (s.phase === 'run') spent += s.picks.every(x => x !== null) ? gap * 4 : gap
      bar.style.scale = `${Math.max(0, 1 - spent / each)} 1`
      if (spent >= each) {
        const gone = ais.flatMap((x, k) => (x === s.at ? [k] : []))
        gone.forEach(k => $(`[data-k="${k}"]`).classList.add('gone'))
        say(gone.length ? `「${esc(q.cards[s.at].name)}」에서<br>로봇 ${gone.length}대가 뗐어요!` : '아무 로봇도 안 뗐어요')
        s = pass(s); spent = 0
        if (s.phase === 'over') { off.abort(); return void setTimeout(() => { if (me === scene) reveal(s.picks) }, 900) }
        card()
      }
      requestAnimationFrame(tick)
    }
  }

  /** 한 사람씩 몰래 고르는 판. 버튼뿐이라 키보드로도 한다. */
  function whisper(p: number, picks: Pick[]) {
    document.documentElement.classList.remove('table-on')
    if (p === people) return reveal(picks)
    const q = list[shown.length], name = CATS[p][0]
    draw(`<section class="party pass"><div class="sheet"><p class="versus">${step()}</p>${cat(p)}<h1>${tag(p)} 고양이 차례</h1><p class="lead">폰을 건네받고, 혼자만 보고 있을 때 누르세요.</p><button id="look" class="main">딱지 보기</button><button id="quit" class="line">그만하기</button></div></section>`)
    $('#look').onclick = () => {
      draw(`<section class="party pass"><div class="sheet"><p class="versus">${tag(p)} ${step()}</p><h1>${esc(q.text)}</h1><div class="choices">${q.cards.map((c, i) => `<button data-i="${i}">${esc(c.name)}</button>`).join('')}</div><button id="quit" class="line">그만하기</button></div></section>`)
      app.querySelectorAll<HTMLElement>('[data-i]').forEach(b => { b.onclick = () => whisper(p + 1, [...picks, Number(b.dataset.i)]) })
      $<HTMLElement>('[data-i]').focus({ preventScroll: true })
    }
    $('#look').setAttribute('aria-label', `${name} 고양이, 딱지 보기`)
  }

  function reveal(picks: Pick[]) {
    const s = show(list[shown.length], picks, boost())
    shown.push(s)
    document.documentElement.classList.remove('table-on')
    const totals = sums(shown, people), solo = s.gains.some((g, p) => g > 0 && [...s.picks, ...s.ais].filter(i => i === s.picks[p]).length === 1)
    draw(`<section class="party shown"><div class="sheet"><p class="versus">${shown.length} / ${PARTY_ROUNDS}판</p><h1>${esc(s.question.text)}</h1>
      <ul class="flipped">${s.question.cards.map((c, i) => ({ c, i })).sort((a, b) => b.c.ais.length - a.c.ais.length).map(({ c, i }) => `<li${isDud(c) ? ' class="dud"' : ''}><b>${isDud(c) ? esc(c.name) : named(s.question, c.name)}</b><small>${isDud(c) ? '꽝' : `AI ${c.ais.length}곳이 말함`}</small><span>${s.picks.map((x, p) => (x === i ? tag(p) : '')).join('')}${s.ais.map((x, k) => (x === i ? face(k) : '')).join('')}</span></li>`).join('')}</ul>
      <ol class="gains">${s.gains.map((g, p) => `<li>${tag(p)}<b>${g ? `+${g}점` : '0점'}</b><small>${why(s, p)}</small><em>모두 ${totals[p]}점</em></li>`).join('')}</ol>
      <p class="note">로봇은 여섯 작품 가운데 그 AI가 가장 먼저 말한 이름을 골랐어요. ${weekText(o.set.week)} 답변, 출처: ${link(pageOf(s.question), '이 질문의 GenRank.com 원문')}</p>
      <button id="on" class="main">${shown.length === PARTY_ROUNDS ? '오늘 볼 것 정하기' : '다음 판'}</button><button id="quit" class="line">그만하기</button></div></section>`)
    sfx(solo ? 'solo' : 'dud', o.muted())
    if (!calm) $('.flipped').classList.add('pop')
    $('#on').onclick = next
  }
  const why = (s: Shown, p: number) => {
    const i = s.picks[p]
    if (i === null) return way === 'lift' ? '끝까지 안 뗐어요' : '끝까지 안 골랐어요'
    if (isDud(s.question.cards[i])) return 'AI가 말하지 않은 이름'
    const cats = s.picks.filter((x, n) => x === i && n !== p).length, bots = s.ais.filter(x => x === i).length
    return cats || bots ? `${[cats && `고양이 ${cats}명`, bots && `로봇 ${bots}명`].filter(Boolean).join(', ')}과 나눔` : '혼자 골라서 2배'
  }

  function finish() {
    const solo = shown.some(s => s.gains.some((g, p) => g > 0 && [...s.picks, ...s.ais].filter(i => i === s.picks[p]).length === 1))
    const totals = sums(shown, people), win = winners(totals), pick = chosen(shown, people), go = steps('drama', pick.name)
    const said = pick.question.answers.flatMap((l, k) => (l.includes(pick.name) ? [AI_NAMES[k]] : []))
    draw(`<section class="party end"><div class="sheet"><p class="versus">${people === 1 ? `세 판에 ${totals[0]}점!` : win.length === people ? '모두 비겼어요!' : `${win.map(tag).join(' ')} 고양이 승리!`}</p>
      <section class="gift"><h2>오늘은 이거!</h2><b>${named(pick.question, pick.name)}</b><p>${pick.by === null ? '' : `${CATS[pick.by][0]} 고양이가 골랐고, `}${said.join(', ')}${josa(said.at(-1)!, '이', '가')} 말했어요</p><div>${go.map(x => link(x.url, x.label)).join('')}<button id="ask">친구에게 보내기</button></div><p id="asked" role="status"></p></section>
      <ol class="gains">${totals.map((t, p) => ({ t, p })).sort((a, b) => b.t - a.t).map(({ t, p }) => `<li>${tag(p)}<b>${t}점</b></li>`).join('')}</ol>
      ${oracleBox(pick.question, pick.name, o.set.week, o.store, o.today)}
      ${o.reward(['finger', ...(solo ? ['solo'] : [])])}
      <button id="more" class="main">한 번 더</button><button id="quit" class="line">처음으로</button>
      <p class="note">AI가 말한 이름일 뿐 작품의 순위가 아니에요. ${weekText(o.set.week)} 답변, 출처: ${link(pageOf(pick.question), '이 질문의 GenRank.com 원문')}</p></div>${o.star.box()}</section>`)
    o.star.wire()
    wireOracle(app, pick.question, pick.name, o.set.week, o.store, o.today)
    sfx('win', o.muted())
    $('#ask').onclick = () => void o.send($('#asked'), `우리 오늘은 「${pick.name}」 보자!\nAI ${said.length}곳이 말한 작품이야. 볼 수 있는 곳: ${go[0].url}`, `${location.origin}/?together`)
    $('#more').onclick = () => { list = partyQuestions(o.set.questions.filter(q => q.theme === 'drama'), `${Date.now()}`, new Set([...o.skip, ...list.map(q => q.url ?? '')])); setup() }
  }
  if (o.people) { people = o.people; way = !touches && people > 1 ? 'tap' : 'lift'; next() } else setup()
}
