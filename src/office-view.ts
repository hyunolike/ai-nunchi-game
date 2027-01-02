import data from '../data/office.json'
import { isMuted, setMuted } from './mute'
import { GOALS, MANY, PICKS, RANKS, cast, count, fill, keyOf, merge, pack, points, rankOf, swap, unpack, type Fate, type Item, type Office, type Old, type Round, type Vote } from './office'
import { call, code, type State } from './office-room'
import { START, art, chips, esc, face, shelves, source, start, steps, talk, tray, word } from './office-home'
import { origin, weekName } from './slam-home'

/** 탕비실 채우기. 신입이 간식 여섯을 고르고, 동료의 표로 살아남는다. 고른 것과 표는 링크와 이 기기에만 있다. */
document.documentElement.dataset.on = '1'
document.querySelectorAll('#stuck, #slow').forEach(e => e.remove())
try { sessionStorage.removeItem('ai-nunchi.reload') } catch { /* 저장소를 막은 브라우저 */ }
const d = data as Office, app = document.querySelector<HTMLElement>('#app')!
const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!, all = (s: string) => [...app.querySelectorAll<HTMLElement>(s)]
const live = document.querySelector('#live')!, say = (t: string) => { live.textContent = ''; setTimeout(() => { live.textContent = t }, 30) }
const byId = new Map<string, Item | Old>([...d.old, ...d.items].map(i => [i.id, i]))
const still = matchMedia('(prefers-reduced-motion: reduce)'), wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

// 기록
const KEY = 'ai-nunchi.office.v2', ID = /^[0-9a-z]{7}$/
/** made는 내가 만든 투표, open은 개표를 본 투표, paid는 점수를 받은 투표다. */
type Save = { kinds: string[]; shelf: string[]; picks: string[]; made: string[]; open: string[]; paid: string[]; who: Record<string, string>; rounds: Record<string, Vote[]>; rooms: Record<string, string>; hosts: Record<string, string>; bought: string[]; hate: string[]; found: string[]; score: number }
const save: Save = { kinds: START, shelf: [], picks: [], made: [], open: [], paid: [], who: {}, rounds: {}, rooms: {}, hosts: {}, bought: [], hate: [], found: [], score: 0 }
try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>, strings = (l: unknown) => (Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []), ids = (l: unknown) => strings(l).filter(x => ID.test(x))
  const kinds = d.kinds.map(k => k.id).filter(k => strings(old.kinds).includes(k)); if (kinds.length) save.kinds = kinds
  save.shelf = ids(old.shelf); save.picks = ids(old.picks).filter(id => save.shelf.includes(id)).slice(0, PICKS); save.bought = ids(old.bought); save.hate = ids(old.hate)
  save.made = strings(old.made); save.open = strings(old.open); save.paid = strings(old.paid); save.found = strings(old.found).slice(-200)
  if (Number.isInteger(old.score) && old.score! > 0) save.score = old.score!
  for (const [k, who] of Object.entries(old.who ?? {})) {
    // 링크와 같은 검사를 거쳐 망가진 기록을 걸러 낸다.
    const r = typeof who === 'string' && /^[0-9a-z]{4}$/.test(who) && Array.isArray(old.rounds?.[k]) ? unpack(pack({ goal: parseInt(k[0], 36), shelf: k.slice(1).match(/.{1,7}/g) ?? [], votes: old.rounds![k] })) : null
    if (!r) continue
    save.who[k] = who; save.rounds[k] = r.votes
    const room = old.rooms?.[k], host = old.hosts?.[k]
    if (typeof room === 'string' && /^[0-9a-z]{12}$/.test(room)) { save.rooms[k] = room; if (typeof host === 'string' && /^[0-9a-z]{16}$/.test(host)) save.hosts[k] = host }
  }
} catch { /* 저장 공간이 막혀도 이 화면에서는 이어진다. */ }
const keep = () => {
  const last = Object.keys(save.who).slice(-8), mine = (l: string[]) => l.filter(k => last.includes(k))
  save.who = Object.fromEntries(last.map(k => [k, save.who[k]])); save.rounds = Object.fromEntries(last.map(k => [k, save.rounds[k] ?? []])); for (const o of [save.rooms, save.hosts]) for (const k of Object.keys(o)) if (!last.includes(k)) delete o[k]
  save.made = mine(save.made); save.open = mine(save.open); save.paid = mine(save.paid)
  try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* 위와 같다. */ }
}
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]
const mine = (k: string) => (save.who[k] ??= (seed() % 36 ** 4).toString(36).padStart(4, '0'))

// 소리
let ctx: AudioContext | null = null
const store = (() => { try { return localStorage } catch { return undefined } })()
let muted = isMuted(store)
function tone(from: number, to: number, long: number, after = 0) {
  if (!ctx || muted) return
  const t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = 'square'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long)
}

/** 누른 순간에만 소리를 켤 수 있다. */
function wake() { try { ctx ??= new AudioContext(); void ctx.resume() } catch { /* 소리가 없는 브라우저 */ } }
/** 화면을 바꿀 때마다 1 는다. 떠난 화면의 개표가 이어지지 않게 한다. */
let scene = 0
function sheet(html: string) {
  scene++; app.innerHTML = `<div class="head"><a href="/">AI 눈치게임</a><button id="sound" class="sub" aria-pressed="${!muted}">소리 ${muted ? '꺼짐' : '켜짐'}</button></div><section class="sheet office">${html}</section>`
  $('#sound').onclick = () => { muted = !muted; setMuted(store, muted); $('#sound').textContent = `소리 ${muted ? '꺼짐' : '켜짐'}`; $('#sound').setAttribute('aria-pressed', `${!muted}`) }
}
const badge = () => { const k = rankOf(save.score), next = RANKS[k + 1]; return `<p class="rank">지금 직급 <b>${RANKS[k][1]}</b>${next ? ` <small>${next[1]}까지 ${next[0] - save.score}점</small>` : ''}</p>` }
const find = (i: Old) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(`${i.name} ${d.asked[i.ask].word.split(',')[0].replace(/ 브랜드$|^선물용 /g, '')}`)}`
const shop = (i: Old) => `<a href="${esc(find(i))}" target="_blank" rel="noopener" aria-label="${esc(i.name)} 상품 찾기">상품 찾기</a>`

const pending = () => save.made.filter(k => !save.open.includes(k)).at(-1)
const backTo = () => (pending() ? '<button id="back" class="sub">투표 중인 간식 보러 가기</button>' : '')
function bindBack() { const k = pending(); if (k) $('#back').onclick = () => go({ goal: parseInt(k[0], 36), shelf: k.slice(1).match(/.{7}/g)!, votes: save.rounds[k], room: save.rooms[k] }) }
/** 시작 화면. 단추를 눌러야 선반이 열린다. */
function home() {
  sheet(start(d, badge(), backTo())); bindBack()
  $('#start').onclick = () => { wake(); to('pick'); opening() }
}
/** 게임이 시작됐다는 신호. 누르는 것을 막지 않고 곧 사라진다. */
function opening() {
  const t = `간식 ${PICKS}개를 골라라!`; say(t); [392, 523, 659, 784].forEach((n, k) => tone(n, n, 0.12, k * 0.1))
  if (still.matches) return
  const p = document.createElement('p'); p.className = 'go'; p.setAttribute('aria-hidden', 'true'); p.innerHTML = `<small>${save.made.length ? '이번 임무' : '첫 임무'}</small>${t}`; app.append(p); setTimeout(() => p.remove(), 1500)
}
/** 간식 여섯을 고르는 화면 */
function maker() {
  if (!save.shelf.length || save.shelf.some(id => !d.items.some(i => i.id === id))) { save.picks = []; save.shelf = fill(d, save.kinds, save.bought.length || save.hate.length || save.made.length ? seed() : 1, [], [...save.bought, ...save.hate]) }
  sheet(`${steps(0)}<h1>간식 ${PICKS}개를 골라라!</h1><p>동료 <b>절반 이상</b>이 싫어하면 탈락이에요.</p>${shelves(d, save.shelf, save.picks)}<p class="hint">노란 꼬리표를 누르면 AI의 답을 볼 수 있어요</p><h2>다른 종류도 올리기</h2>${chips(d, save.kinds)}<div class="bar6">${tray(d, save.picks.map(id => byId.get(id)!))}</div>${backTo()}<hr>${source(d)}`)
  const again = (focus: string) => { const y = scrollY; keep(); maker(); scrollTo(0, y); $(focus).focus({ preventScroll: true }) }
  bindBack()
  for (const b of all('.pick')) b.onclick = () => {
    const id = b.dataset.id!, on = save.picks.includes(id); wake()
    if (!on && save.picks.length === PICKS) return toast(`${PICKS}개를 다 골랐어요. 하나를 빼고 골라 주세요`)
    save.picks = on ? save.picks.filter(x => x !== id) : [...save.picks, id]; again(`[data-id="${id}"]`); say(`${PICKS}개 중 ${save.picks.length}개 골랐어요`)
    if (on) tone(300, 200, 0.1); else { const n = 440 + save.picks.length * 70; tone(n, n, 0.1); if (save.picks.length === PICKS) tone(1047, 1047, 0.25, 0.12) }
  }
  for (const b of all('.tag')) b.onclick = () => detail(byId.get(b.dataset.look!) as Item)
  for (const b of all('[data-kind]')) b.onclick = () => {
    const k = b.dataset.kind!, on = save.kinds.includes(k)
    if (on && save.kinds.length === 1) return toast('한 가지는 골라야 해요')
    save.kinds = d.kinds.map(x => x.id).filter(x => (x === k ? !on : save.kinds.includes(x)))
    save.picks = save.picks.filter(id => save.kinds.includes(d.asked[byId.get(id)!.ask].kind)); save.shelf = fill(d, save.kinds, seed(), save.picks, [...save.bought, ...save.hate]); again(`[data-kind="${k}"]`); say('선반을 새로 채웠어요')
  }
  $('#pass').onclick = () => to('team')
}
/** 몇 명에게 물을지 고르면 바로 투표 링크가 생긴다. */
function team() {
  sheet(`${steps(1)}<h1>몇 명에게 물어볼까?</h1>${talk('떨린다…<br>다들 좋아하겠죠?', 'shock')}<div class="team">${GOALS.map((g, k) => `<button data-goal="${g}"><b>${g}명</b><small>${['금방 개표해요', '팀 점심 내기로', '온 부서의 심판'][k]}</small></button>`).join('')}</div><p class="hint">이만큼 투표하면 개표할 수 있어요</p><button id="undo" class="sub">다시 고르기</button>`)
  $('#undo').onclick = () => to('pick')
  for (const b of all('[data-goal]')) b.onclick = () => {
    const r: Round = { goal: Number(b.dataset.goal), shelf: save.picks, votes: [] }, k = keyOf(r)
    mine(k); save.rounds[k] ??= []; save.rooms[k] ??= code(12); save.hosts[k] ??= code(16); save.made = [...save.made.filter(x => x !== k), k]; save.shelf = []; save.picks = []; keep(); go({ ...r, votes: save.rounds[k], room: save.rooms[k] })
  }
}
function detail(i: Item) {
  const box = document.createElement('dialog'), to = swap(d, save.shelf, i.id, passed)
  box.setAttribute('aria-labelledby', 'name')
  box.innerHTML = `<h2 id="name">${esc(i.name)}</h2>${i.pic ? `<figure><img src="/food/${i.pic.file}" alt="${esc(i.name)} 포장 사진"><figcaption>${i.pic.size ? `사진 속 제품 ${esc(i.pic.size)}. ` : ''}지금 포장과 다를 수 있어요<br>사진: 한국식품안전관리인증원</figcaption></figure>` : ''}<p class="big">AI ${i.of}곳 가운데 <b>${i.n}곳</b>이 말했어요</p>${i.log ? `<p>최근 ${d.span}주: ${i.log.map(n => `${n}곳`).join(', ')}${Math.min(...i.log) >= MANY ? `<br>${d.span}주 내내 ${Math.min(...i.log)}곳 이상이 말했어요` : ''}</p>` : ''}<p class="do">${origin(d, i.ask, '질문 원문')}${shop(i)}</p><p class="src">「${esc(d.asked[i.ask].text)}」 ${weekName(d.week)}. 출처: GenRank.com</p>${to ? '<button id="swap">다른 것으로 바꾸기</button>' : '<p>같은 종류에서 바꿀 것이 더 없어요</p>'}<button id="close" class="sub">닫기</button>`
  app.append(box); box.showModal()
  box.onclose = () => { box.remove(); app.querySelector<HTMLElement>(`[data-look="${i.id}"]`)?.focus() }
  box.onclick = e => { if (e.target === box) box.close() }
  box.querySelector<HTMLElement>('#close')!.onclick = () => box.close()
  const b = box.querySelector<HTMLElement>('#swap')
  if (b) b.onclick = () => {
    passed.push(i.id); save.shelf = save.shelf.map(x => (x === i.id ? to! : x)); save.picks = save.picks.filter(x => x !== i.id); keep(); box.onclose = null; box.close()
    const y = scrollY; maker(); scrollTo(0, y); $(`[data-look="${to}"]`).focus({ preventScroll: true }); say(`${i.name} 대신 ${byId.get(to!)!.name}`)
  }
}
const passed: string[] = []

/** 서버에 닿는지. 처음에는 닿는다고 보고, 한 번 못 닿으면 표를 링크에 담는다. */
let off = false, sent = ''
/** 아직 보내지 않은 표를 보내고 모인 인원을 받는다. */
async function sync(r: Round, open = false): Promise<State | null> {
  if (!r.room) return null
  const k = keyOf(r), text = r.room + JSON.stringify(r.votes), s = await call(r.room, { key: k, host: save.hosts[k], votes: sent === text ? undefined : r.votes, open })
  off = !s; if (s) { sent = text; r.n = s.n }
  return s
}
/** 이 화면에 있는 동안 표를 지켜본다. 오래 기다릴수록 뜸하게 묻는다. */
async function follow(r: Round, on: (s: State | null) => void) {
  const me = scene, from = Date.now(); if (!r.room) return
  for (;;) {
    if (!document.hidden) { const s = await sync(r); if (scene !== me) return; on(s); if (scene !== me) return }
    const age = Date.now() - from, long = age < 60000 ? 3000 : age < 600000 ? 10000 : 30000
    await new Promise<void>(done => { const end = () => { clearTimeout(t); document.removeEventListener('visibilitychange', end); done() }, t = setTimeout(end, long); document.addEventListener('visibilitychange', end) })
    if (scene !== me) return
  }
}
/** 표는 서버에 닿지 않을 때만 링크에 담는다. */
const link = (r: Round) => pack(r.room && !off ? { ...r, votes: [] } : r)

/** 지금 화면을 주소에 적는다. 주소만 복사해도 투표가 이어진다. */
function go(r: Round, list = false) { history.pushState({ list }, '', `#${link(r)}`); route() }
function to(step: 'pick' | 'team' | null) { history.pushState(step && { step }, '', '/office/'); route() }
const fresh = () => to('pick')
const url = (r: Round) => `${location.origin}/office/#${link(r)}`
async function copy(text: string, done: string) {
  try { await navigator.clipboard.writeText(text) } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove()
    if (!ok) return toast('복사하지 못했어요. 주소창의 주소를 복사해 주세요')
  }
  toast(done)
}
function toast(t: string) { document.querySelector('.toast')?.remove(); const p = document.createElement('p'); p.className = 'toast'; p.textContent = t; document.body.append(p); say(t); setTimeout(() => p.remove(), 2600) }
async function send(r: Round, title: string) {
  if (navigator.share) try { return await navigator.share({ title, url: url(r) }) } catch (e) { if ((e as Error).name === 'AbortError') return }
  await copy(url(r), '링크를 복사했어요. 대화방에 붙여 넣으세요')
}
const cast6 = (r: Round, tail: (id: string, k: number) => string) => `<div class="shelf six6">${r.shelf.map(tail).join('')}</div>`
const gone = '<b>지난 답</b><small>지금은 없는 이름</small>'
const body = (id: string) => { const i = byId.get(id); return i ? face(d, i) : gone }
const sum = (r: Round) => Math.max(r.n ?? 0, r.votes.length)
const meter = (r: Round) => `<p class="count"><b>${sum(r)}</b> / ${r.goal}명 투표</p><div class="seats" aria-hidden="true">${Array.from({ length: Math.max(r.goal, sum(r)) }, (_, k) => `<i${k < sum(r) ? ' class="on"' : ''}></i>`).join('')}</div>`
const ready = (r: Round) => sum(r) >= r.goal

/** 모인 인원이나 연결이 달라졌을 때만 다시 그린다. 누르던 단추는 그대로 둔다. */
function awaitVotes(r: Round, paint: (r: Round) => void) {
  const n = sum(r), was = off
  void follow(r, s => {
    if (s?.open) return void reveal(r, s.votes)
    if (sum(r) === n && off === was) return
    const at = (document.activeElement as HTMLElement | null)?.id, more = sum(r) > n; paint(r); if (at) document.getElementById(at)?.focus({ preventScroll: true })
    history.replaceState(history.state, '', `#${link(r)}`); if (more) { tone(660, 880, 0.12); say(`${r.goal}명 중 ${sum(r)}명 투표`) }
  })
}
/** 신입이 표를 기다리는 화면 */
function waiting(r: Round) {
  const ok = ready(r), n = sum(r)
  sheet(`${steps(ok ? 2 : 1)}<h1>${ok ? '표가 다 모였어요!' : '동료의 표를 기다려요'}</h1>${meter(r)}${ok ? '<button id="open">개표하기</button><p class="hint">누가 살아남았을까요?</p>' : `<button id="send">투표 링크 보내기</button><button id="here" class="sub">이 화면에서 돌아가며 투표</button><p class="hint">${off ? '지금은 자동으로 모으지 못해요. 동료가 돌려준 링크를 이 기기에서 열면 표가 합쳐져요.' : '링크로 투표하면 여기에 저절로 모여요.'} 결과는 개표할 때까지 아무도 몰라요.</p>${n >= 2 ? `<button id="open" class="sub">지금까지 온 ${n}표로 개표하기</button>` : ''}`}${cast6(r, id => `<div class="slot">${body(id)}</div>`)}<button id="new" class="sub">새로 고르기</button><hr>${source(d)}`)
  if (!ok) { $('#send').onclick = () => void send(r, '신입의 첫 간식 주문, 투표해 주세요'); $('#here').onclick = () => { turn(r); scrollTo(0, 0) } }
  app.querySelector<HTMLElement>('#open')?.addEventListener('click', () => void reveal(r))
  $('#new').onclick = fresh; awaitVotes(r, waiting)
}
/** 한 기기를 돌려 가며 투표한다. 앞사람이 무엇을 뺐는지 보이지 않게 사이에 이 화면을 둔다. */
function turn(r: Round) {
  sheet(`${steps(1)}<h1>${sum(r) + 1}번째 동료 차례</h1>${talk('이 화면을 동료에게<br>넘겨 주세요!', 'happy')}${meter(r)}<button id="mine">받았어요, 투표할게요</button><button id="stop" class="sub">그만 돌리기</button><p class="hint">앞사람의 표는 보이지 않아요</p>`)
  $('#stop').onclick = () => { waiting(r); scrollTo(0, 0) }
  $('#mine').onclick = () => { voting(r, 0, code(4)); scrollTo(0, 0) }
}
/** 동료가 싫은 것을 빼는 화면. 보내기 전에는 표로 세지 않는다. guest는 신입의 기기를 넘겨받은 사람이다. */
function voting(r: Round, no = 0, guest = '') {
  sheet(`<h1>신입의 첫 간식 주문</h1>${talk('제가 고른 간식이에요.<br>싫은 건 눌러서 빼 주세요!', 'shock')}<p><b>절반 이상이 빼면 탈락</b>이에요. 이름은 남지 않아요.</p>${meter(r)}${cast6(r, (id, k) => `<button class="slot" data-k="${k}" aria-pressed="false">${body(id)}<span>${'n' in (byId.get(id) ?? {}) ? `AI ${(byId.get(id) as Item).n}곳` : '지난주 답'}</span></button>`)}<button id="send">모두 좋아요</button><p class="hint">${guest ? '투표하면 다음 동료에게 넘기는 화면이 나와요.' : r.room && !off ? '누르면 내 표가 바로 모여요. 링크를 돌려보내지 않아도 돼요.' : '누르면 내 표가 담긴 링크가 나와요. 받은 대화방에 올려 주세요.'}</p><hr>${source(d)}`)
  const draw = () => {
    for (const b of all('[data-k]')) { const k = Number(b.dataset.k), on = Boolean(no & (1 << k)), i = byId.get(r.shelf[k]), img = b.querySelector<HTMLImageElement>('.who'); b.setAttribute('aria-pressed', `${on}`); if (i && img) img.src = art(d, i, on ? 'sad' : 'idle') }
    const n = no.toString(2).replaceAll('0', '').length; $('#send').textContent = n ? `${n}개 빼고 투표하기` : '모두 좋아요'
  }
  for (const b of all('[data-k]')) b.onclick = () => { no ^= 1 << Number(b.dataset.k); draw() }
  draw()
  $('#send').onclick = async () => {
    wake(); const k = keyOf(r), who = guest || mine(k), next: Round = { ...r, votes: cast(r.votes, who, no) }, me = scene; save.rounds[k] = next.votes; keep()
    for (const b of all('.office button')) (b as HTMLButtonElement).disabled = true
    $('#send').textContent = '표를 보내는 중…'
    const s = await sync(next); if (scene !== me) return
    history.replaceState(history.state, '', `#${link(next)}`); scrollTo(0, 0)
    if (s?.open) { if (!s.votes?.some(v => v.who === who)) toast('이미 개표한 투표예요. 결과를 보여 드릴게요'); return void reveal(next, s.votes) }
    tone(523, 784, 0.15)
    if (guest) return ready(next) ? waiting(next) : turn(next)
    // 서버에 닿지 않았을 때만 표가 담긴 링크를 돌려보낸다.
    if (!s) void send(next, '투표했어요')
    voted(next)
  }
}
function voted(r: Round) {
  const ok = ready(r), my = r.votes.find(v => v.who === mine(keyOf(r)))!, link = off || !r.room
  sheet(`<h1>투표했어요!</h1>${meter(r)}<p>${ok ? '표가 다 모였어요. 바로 개표할 수 있어요!' : link ? '링크를 대화방에 올리면 신입이 표를 모아 개표해요.' : '표가 신입에게 전해졌어요.<br>개표하면 이 화면에 결과가 나와요.'}</p>${ok ? '<button id="open">개표하기</button>' : ''}<button id="send"${ok || !link ? ' class="sub"' : ''}>${link ? '내 표가 담긴 링크 보내기' : '다른 동료에게도 알리기'}</button><button id="edit" class="sub">투표 고치기</button><button id="new" class="sub">나도 간식 골라 보기</button><hr>${source(d)}`)
  app.querySelector<HTMLElement>('#open')?.addEventListener('click', () => void reveal(r))
  $('#send').onclick = () => void send(r, link ? '투표했어요' : '신입의 첫 간식 주문, 투표해 주세요'); $('#edit').onclick = () => { voting(r, my.no); scrollTo(0, 0) }; $('#new').onclick = () => to(null); awaitVotes(r, voted)
}

/** 개표. 하나씩 불려 나와 남거나 짐을 싼다. 한 번 개표한 표는 더 늘지 않는다. */
async function reveal(r: Round, got?: Vote[]) {
  wake()
  if (!got && r.room) {
    const me = scene, b = app.querySelector<HTMLButtonElement>('#open'); if (b) b.disabled = true
    const s = await sync(r, true); if (scene !== me) return
    if (b) b.disabled = false
    if (s && !s.votes) return toast('아직 개표할 표가 모자라요')
    got = s?.votes
  }
  if (got) r = { ...r, votes: merge(got), n: got.length }
  else if (r.votes.length < Math.min(sum(r), r.goal)) return toast('연결이 안 돼서 표를 가져오지 못했어요. 잠시 뒤 다시 눌러 주세요')
  const k = keyOf(r), fates = count(r); save.open = [...save.open.filter(x => x !== k), k]; save.rounds[k] = r.votes; mine(k); keep()
  if (still.matches) return result(r, true)
  sheet(`${steps(2)}<h1>개표</h1><p class="big" id="call" role="status">두구두구…</p>${cast6(r, id => `<div class="slot" data-f="${id}">${body(id)}</div>`)}<button id="skip" class="sub">바로 결과 보기</button>`)
  scrollTo(0, 0); const me = scene; $('#skip').onclick = () => result(r, true)
  for (const f of fates) {
    const box = $(`[data-f="${f.id}"]`), i = byId.get(f.id), img = box.querySelector<HTMLImageElement>('.who'), name = i?.name ?? '지난 답'
    await wait(500); if (scene !== me) return
    box.classList.add('now'); $('#call').textContent = `${name}…`; for (let t = 0; t < 5; t++) tone(160, 150, 0.07, t * 0.16)
    await wait(1000); if (scene !== me) return
    if (i && img) img.src = art(d, i, f.out ? 'sad' : 'happy')
    box.classList.remove('now'); box.classList.add(f.out ? 'out' : 'safe'); $('#call').textContent = f.out ? `${name} 탈락! ${f.no}명이 뺐어요` : `${name} 생존!`
    if (f.out) tone(300, 70, 0.5); else { tone(523, 523, 0.1); tone(784, 784, 0.2, 0.1) }
    await wait(700); if (scene !== me) return
  }
  await wait(600); if (scene === me) result(r, true)
}
function result(r: Round, now = false) {
  const k = keyOf(r), made = save.made.includes(k), fates = count(r), safe = fates.filter(f => !f.out), out = fates.filter(f => f.out), dug = safe.filter(f => (byId.get(f.id) as Item | undefined)?.n === 1), got = points(d, fates)
  let up = ''
  if (made && !save.paid.includes(k)) {
    const was = rankOf(save.score); save.score += got; save.paid.push(k); save.found = [...new Set([...save.found, ...dug.map(f => byId.get(f.id)!.name)])]; save.hate = [...new Set([...save.hate, ...out.map(f => f.id)])].slice(-60); keep()
    if (rankOf(save.score) > was) up = `<p class="up">승진! ${RANKS[was][1]} → <b>${RANKS[rankOf(save.score)][1]}</b></p>`
  }
  if (now && safe.length > out.length) [523, 659, 784, 1047].forEach((n, t) => tone(n, n, 0.16, t * 0.1))
  const line = (f: Fate) => { const i = byId.get(f.id); return `<div class="slot ${f.out ? 'lost' : 'safe'}">${i ? face(d, i, f.out ? 'sad' : 'happy') : gone}<span>${f.out ? `탈락, ${f.no}명` : dug.includes(f) ? '발굴!' : '생존'}</span></div>` }
  const mood = safe.length >= 3 ? 'happy' : 'shock'
  sheet(`<h1>${safe.length ? `간식 ${safe.length}개 생존!` : '모두 탈락…'}</h1><p>${r.votes.length}명이 투표했어요</p><div class="shelf six6">${[...safe, ...out].map(line).join('')}</div>${made ? `${up}<div class="card"><img src="/art/cat-${mood}.webp" alt="" height="96"><p><small>탕비실 사원증</small><b>${RANKS[rankOf(save.score)][1]}</b><span>모은 점수 ${save.score}점, 이번 +${got}</span>${RANKS[rankOf(save.score) + 1] ? `<span>${RANKS[rankOf(save.score) + 1][1]}까지 ${RANKS[rankOf(save.score) + 1][0] - save.score}점</span>` : ''}<span>발굴한 간식 ${save.found.length}개</span></p></div>${safe.length ? '<button id="list">살 것 목록 보기</button>' : ''}<button id="new" class="sub">다음 주문 고르기</button>` : `<p>${dug.length ? `AI 한 곳만 말한 ${dug.map(f => `「${esc(byId.get(f.id)!.name)}」`).join(', ')}도 살아남았어요.` : '신입에게 결과를 알려 주세요.'}</p><button id="new">나도 간식 골라 보기</button>`}<hr>${source(d)}`)
  $('#new').onclick = () => to(made ? 'pick' : null); app.querySelector<HTMLElement>('#list')?.addEventListener('click', () => go(r, true)); scrollTo(0, 0); if (now) say(`간식 ${safe.length}개 생존, ${out.length}개 탈락`)
}

/** 장보기 목록 */
function listing(r: Round) {
  const buy = count(r).filter(f => !f.out).flatMap(f => byId.get(f.id) ?? [])
  sheet(`<h1>살 것 ${buy.length}가지</h1><p>${r.votes.length}명의 투표에서 살아남은 간식이에요.</p><ul class="buy">${buy.map(i => `<li><span>${esc(i.name)}<small>${word(d, i)}</small></span>${shop(i)}</li>`).join('')}</ul><button id="copy">목록 복사</button><button id="done" class="sub">이대로 샀어요</button><hr>${source(d)}`)
  $('#copy').onclick = () => void copy(`사무실 간식 살 것 ${buy.length}가지\n${buy.map(i => `- ${i.name} (${d.asked[i.ask].word})`).join('\n')}\n\n${r.votes.length}명의 투표에서 살아남았어요. 알레르기와 성분은 포장지를 확인하세요.\nAI ${d.models}곳의 답에서 골랐어요. ${weekName(d.week)}, 출처: GenRank.com\n${location.origin}/office/`, '장보기 목록을 복사했어요')
  $('#done').onclick = () => { save.bought = buy.map(i => i.id); save.hate = save.hate.filter(id => !save.bought.includes(id)); save.shelf = []; save.picks = []; keep(); fresh(); toast('기억했어요. 다음 선반은 다른 것부터 채워요') }
}

function route() {
  document.querySelector('.toast')?.remove()
  const got = unpack(location.hash)
  if (!got) {
    const step = (history.state as { step?: string } | null)?.step
    if (step === 'team' && save.picks.length === PICKS) team(); else if (step || (save.picks.length && !location.hash)) maker(); else home()
    if (location.hash) toast('링크가 잘려서 첫 화면을 열었어요')
  }
  else {
    const k = keyOf(got), open = save.open.includes(k), r: Round = { ...got, votes: open ? save.rounds[k] : merge(save.rounds[k] ?? [], got.votes) }
    if (got.room && got.room !== save.rooms[k]) { save.rooms[k] = got.room; delete save.hosts[k] }
    r.room = save.rooms[k]; const who = mine(k); save.rounds[k] = r.votes; keep(); history.replaceState(history.state, '', `#${link(r)}`)
    if ((history.state as { list?: boolean } | null)?.list && open) listing(r)
    else if (open) result(r)
    else if (save.made.includes(k)) waiting(r)
    else if (r.votes.some(v => v.who === who)) voted(r)
    else if (ready(r)) { sheet(`<h1>표가 다 모였어요!</h1>${meter(r)}${cast6(r, id => `<div class="slot">${body(id)}</div>`)}<button id="open">개표하기</button><hr>${source(d)}`); $('#open').onclick = () => void reveal(r) }
    else { voting(r); void follow(r, s => { if (s?.open) void reveal(r, s.votes) }) }
  }
  scrollTo(0, 0)
}
// 다음 화면의 고양이가 늦게 뜨지 않게 미리 받는다.
for (const m of ['happy', 'shock']) new Image().src = `/art/cat-${m}.webp`
addEventListener('popstate', route)
route()
