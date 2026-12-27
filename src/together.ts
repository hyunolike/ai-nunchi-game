import { AI_NAMES, pageOf, type GameSet } from './data'
import { chosen, partyQuestions, PARTY_ROUNDS, show, sums, winners, type Pick, type Shown } from './party'
import { nextStep } from './prize'
import { esc, face, link, weekText } from './recap'
import { isDud } from './rules'
import { sfx, wake } from './sfx'
import { josa } from './words'

/** 사람마다 색과 모양이 다른 고양이. 색을 구분하기 어려워도 모양으로 안다. */
const CATS = [['하늘', '●', 'cat-bored'], ['노랑', '▲', 'cat-1-bored'], ['분홍', '♥', 'cat-2-bored'], ['초록', '■', 'cat-3-bored']] as const
const art = `${import.meta.env.BASE_URL}art/`
const cat = (p: number) => `<img src="${art}${CATS[p][2]}.webp" alt="" draggable="false">`
const tag = (p: number) => `<span class="who p${p}">${CATS[p][1]} ${CATS[p][0]}</span>`
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

type Options = { set: GameSet; skip: Set<string>; muted: () => boolean; send: (told: HTMLElement, text: string, url: string) => Promise<void>; home: () => void; star: { box: () => string; wire: () => void } }

/** 휴대폰 하나로 2~4명이 함께 하는 게임. 혼자 하는 게임의 기록과 스티커는 건드리지 않는다. */
export function together(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let people = 3, secret = navigator.maxTouchPoints < 2, list = partyQuestions(o.set.questions.filter(q => q.theme === 'drama'), `${Date.now()}`, o.skip), shown: Shown[] = []
  /** 화면이 바뀌면 앞 화면에서 기다리던 일은 그만둔다. */
  let scene = 0
  const leave = () => { scene++; document.documentElement.classList.remove('table-on'); o.home() }
  const draw = (html: string) => { scene++; app.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); $('#quit')?.addEventListener('click', leave); return scene }

  function setup() {
    document.documentElement.classList.remove('table-on')
    draw(`<section class="party ready"><div class="sheet"><h1>여럿이 눈치게임</h1>
      <p class="lead">폰을 가운데 놓고 드라마·영화로 세 판.<br><b>안 겹칠 것 같은 작품</b>을 골라요.</p>
      <h2 id="many">몇 명이서 해요?</h2><div class="many" role="group" aria-labelledby="many">${[2, 3, 4].map(n => `<button data-n="${n}" aria-pressed="${n === people}">${n}명</button>`).join('')}</div>
      <h2 id="how2">어떻게 고를까요?</h2><div class="many ways" role="group" aria-labelledby="how2"><button data-way="drag" aria-pressed="${!secret}">다 같이 끌기<small>셋 세면 동시에</small></button><button data-way="secret" aria-pressed="${secret}">돌려 가며 몰래<small>한 사람씩</small></button></div>
      <button id="go" class="main">시작</button><button id="quit" class="line">처음으로</button></div></section>`)
    app.querySelectorAll<HTMLElement>('[data-n]').forEach(b => { b.onclick = () => { people = Number(b.dataset.n); press('[data-n]', b) } })
    app.querySelectorAll<HTMLElement>('[data-way]').forEach(b => { b.onclick = () => { secret = b.dataset.way === 'secret'; press('[data-way]', b) } })
    $('#go').onclick = () => { wake(); shown = []; next() }
  }
  const press = (all: string, on: HTMLElement) => app.querySelectorAll(all).forEach(b => b.setAttribute('aria-pressed', `${b === on}`))
  const next = () => (shown.length === PARTY_ROUNDS ? finish() : secret ? whisper(0, []) : board())
  const step = () => `${shown.length + 1} / ${PARTY_ROUNDS}판${shown.length + 1 === PARTY_ROUNDS ? ', 점수 2배' : ''}`
  const boost = () => (shown.length + 1 === PARTY_ROUNDS ? 2 : 1)

  /** 고양이를 끌어다 놓는 판. 고양이를 누른 손가락을 끝까지 그 사람의 것으로 본다. */
  function board() {
    const q = list[shown.length], facing = people > 2
    document.documentElement.classList.add('table-on')
    const me = draw(`<section class="party table${facing ? ' facing' : ''}"><header><span>${step()}</span><button id="quit">그만하기</button></header>
      ${facing ? `<p class="q flip" aria-hidden="true">${esc(q.text)}</p>` : ''}
      <ul class="spread">${q.cards.map((c, i) => `<li data-i="${i}">${facing ? `<b class="flip" aria-hidden="true">${esc(c.name)}</b>` : ''}<b>${esc(c.name)}</b><span class="on"></span></li>`).join('')}</ul>
      <p class="q">${esc(q.text)}</p>
      <div class="call"><p id="call" role="status">고양이를 딱지로 끌어 놓고 기다려요</p><button id="count">셋 세기</button></div>
      ${Array.from({ length: people }, (_, p) => `<div class="paw p${p} at${p}" data-p="${p}">${cat(p)}<span>${CATS[p][1]} ${CATS[p][0]}</span></div>`).join('')}</section>`)
    const paws = [...app.querySelectorAll<HTMLElement>('.paw')], cards = [...app.querySelectorAll<HTMLElement>('.spread li')], held = new Set<number>()
    let locked = false, counting = false
    const under = (paw: HTMLElement): Pick => {
      const b = paw.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2
      const i = cards.findIndex(c => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom })
      return i < 0 ? null : i
    }
    paws.forEach((paw, p) => {
      let id: number | null = null, dx = 0, dy = 0, x = 0, y = 0
      paw.onpointerdown = e => {
        if (id !== null || locked) return
        id = e.pointerId; dx = e.clientX - x; dy = e.clientY - y
        paw.setPointerCapture(id); paw.classList.add('held'); held.add(p)
        if (held.size === people) void count()
      }
      paw.onpointermove = e => {
        if (e.pointerId !== id || locked) return
        const box = paw.getBoundingClientRect(), left = box.x - x, top = box.y - y
        x = Math.min(innerWidth - box.width - left, Math.max(-left, e.clientX - dx)); y = Math.min(innerHeight - box.height - top, Math.max(-top, e.clientY - dy))
        paw.style.translate = `${x}px ${y}px`
      }
      // 손을 떼거나 기기가 가로채도 고양이는 놓인 자리에 남는다.
      paw.onpointerup = paw.onpointercancel = e => { if (e.pointerId === id) { id = null; held.delete(p); paw.classList.remove('held') } }
    })
    async function count() {
      if (counting) return
      counting = true
      $('#count').hidden = true
      for (const word of ['하나', '둘', '셋!']) {
        $('#call').innerHTML = `<b>${word}</b>`
        sfx('stick', o.muted(), word === '셋!' ? 5 : 0)
        await wait(word === '셋!' ? 350 : 1300)
        if (me !== scene) return
      }
      locked = true
      reveal(paws.map(under))
    }
    $('#count').onclick = () => void count()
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
      <ul class="flipped">${s.question.cards.map((c, i) => ({ c, i })).sort((a, b) => b.c.ais.length - a.c.ais.length).map(({ c, i }) => `<li${isDud(c) ? ' class="dud"' : ''}><b>${esc(c.name)}</b><small>${isDud(c) ? '꽝' : `AI ${c.ais.length}곳이 말함`}</small><span>${s.picks.map((x, p) => (x === i ? tag(p) : '')).join('')}${s.ais.map((x, k) => (x === i ? face(k) : '')).join('')}</span></li>`).join('')}</ul>
      <ol class="gains">${s.gains.map((g, p) => `<li>${tag(p)}<b>${g ? `+${g}점` : '0점'}</b><small>${why(s, p)}</small><em>모두 ${totals[p]}점</em></li>`).join('')}</ol>
      <p class="note">로봇은 AI가 가장 먼저 말한 이름을 골랐어요. ${weekText(o.set.week)} 답변, 출처: ${link(pageOf(s.question), 'GenRank.com 원문')}</p>
      <button id="on" class="main">${shown.length === PARTY_ROUNDS ? '오늘 볼 것 정하기' : '다음 판'}</button><button id="quit" class="line">그만하기</button></div></section>`)
    sfx(solo ? 'solo' : 'dud', o.muted())
    if (!calm) $('.flipped').classList.add('pop')
    $('#on').onclick = next
  }
  const why = (s: Shown, p: number) => {
    const i = s.picks[p]
    if (i === null) return '딱지 밖에 있었어요'
    if (isDud(s.question.cards[i])) return 'AI가 말하지 않은 이름'
    const cats = s.picks.filter((x, n) => x === i && n !== p).length, bots = s.ais.filter(x => x === i).length
    return cats || bots ? `${[cats && `고양이 ${cats}명`, bots && `로봇 ${bots}명`].filter(Boolean).join(', ')}과 나눔` : '혼자 골라서 2배'
  }

  function finish() {
    const totals = sums(shown, people), win = winners(totals), pick = chosen(shown, people), go = nextStep('drama', pick.name)
    const said = pick.question.answers.flatMap((l, k) => (l.includes(pick.name) ? [AI_NAMES[k]] : []))
    draw(`<section class="party end"><div class="sheet"><p class="versus">${win.length === people ? '모두 비겼어요!' : `${win.map(tag).join(' ')} 고양이 승리!`}</p>
      <section class="gift"><h2>오늘은 이거!</h2><b>${esc(pick.name)}</b><p>${pick.by === null ? '' : `${CATS[pick.by][0]} 고양이가 골랐고, `}${said.join(', ')}${josa(said.at(-1)!, '이', '가')} 말했어요</p><div>${link(go.url, go.label)}<button id="ask">친구에게 보내기</button></div><p id="asked" role="status"></p></section>
      <ol class="gains">${totals.map((t, p) => ({ t, p })).sort((a, b) => b.t - a.t).map(({ t, p }) => `<li>${tag(p)}<b>${t}점</b></li>`).join('')}</ol>
      <p class="note">AI가 말한 이름일 뿐 작품의 순위가 아니에요. ${weekText(o.set.week)} 답변, 출처: ${link(pageOf(pick.question), 'GenRank.com 원문')}</p>
      <button id="more" class="main">한 번 더</button><button id="quit" class="line">처음으로</button></div>${o.star.box()}</section>`)
    o.star.wire()
    sfx('win', o.muted())
    $('#ask').onclick = () => void o.send($('#asked'), `우리 오늘은 「${pick.name}」 보자!\nAI 눈치게임에서 정했어.`, `${location.origin}/?together`)
    $('#more').onclick = () => { list = partyQuestions(o.set.questions.filter(q => q.theme === 'drama'), `${Date.now()}`, new Set([...o.skip, ...list.map(q => q.url ?? '')])); setup() }
  }
  setup()
}
