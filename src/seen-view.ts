import { josa } from './words'
import { again, asked, cutAsk, letGo, moveOn, putOn, settled, type Candidate, type Named, type Settled } from './seen'
import { esc, weekText } from './recap'
import { sfx } from './sfx'

/** 작품 하나를 읽고 떼는 시간. 누가 떼면 남은 사람도 뗄 1.2초만 더 기다린다. */
const EACH = 3000, LEFT = 1200
export type Table = {
  app: HTMLElement; people: number; tap: boolean; muted: () => boolean; sound: () => string
  draw: (html: string) => number; live: () => number; cats: readonly (readonly [string, string, string])[]
  cat: (p: number) => string; bot: (k: number, up?: boolean) => string
}

/** 작품마다 손을 드는 로봇과 한 줄 설명, 머리글, 가운데 작은 단추. skip이 null이면 단추가 없다. */
export type Look<T> = { head: string; of: (c: T) => { ais: number[]; said: string }; skip: string | null }
/** 세 판이 끝난 뒤에 쓰는 모양. 그 작품을 말한 로봇이 모두 손을 든다. */
export const LAST: Look<Candidate> = { head: '마지막 확인', skip: '안 묻고 정하기', of: c => { const ais = c.question.cards.find(x => x.name === c.name)!.ais; return { ais, said: `AI ${ais.length}곳이 말한 작품` } } }
/** 한 작품씩 보여 주고, 본 사람은 손을 떼게 한다. 가운데 단추를 누르면 null을 넘긴다. */
export function seenCheck<T extends Named>(t: Table, look: Look<T>, list: T[], end: (s: Settled<T> | null) => void) {
  const { app, people, tap } = t, facing = people > 2, name = (p: number) => t.cats[p][0]
  const rule = people === 1 ? '이미 본 작품이면 떼요' : '본 사람은 손을 떼요'
  const told = tap ? (people === 1 ? '이미 본 작품이면 고양이를 눌러요' : '본 사람은 자기 고양이를 눌러요') : rule
  const side = (cls: string, html: string) => (facing ? `<${cls === 'q' ? 'p' : 'b'} class="${cls} flip" aria-hidden="true">${html}</${cls === 'q' ? 'p' : 'b'}>` : '')
  document.documentElement.classList.add('table-on')
  const me = t.draw(`<section class="party table lift seen${tap ? '' : ' ready'}${people === 1 ? ' alone' : ''}"><header><span>${look.head}</span><div>${t.sound()}<button id="quit">그만하기</button></div></header>
    <div class="stage"><div class="film">${facing ? side('q', told) : `<p class="q">${told}</p>`}${side('title', '')}<i><u></u></i><b class="title" role="status"></b>${facing ? `<p class="q">${told}</p>` : ''}</div>
      <p class="bots"></p><p class="said"></p>${look.skip ? `<button id="skip">${look.skip}</button>` : ''}</div>
    <div class="call"><p id="call" role="status"></p>${tap ? '<button id="count">시작</button>' : ''}</div>
    ${Array.from({ length: people }, (_, p) => `<${tap ? 'button' : 'div'} class="paw p${p} at${p}" data-p="${p}">${t.cat(p)}<span>${t.cats[p][1]} ${name(p)}</span></${tap ? 'button' : 'div'}>`).join('')}</section>`)
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!, paws = [...app.querySelectorAll<HTMLElement>('.paw')], ids: (number | null)[] = paws.map(() => null)
  const film = $('.film'), bar = $('.film u'), off = new AbortController()
  let s = asked(list, people), spent = 0, until = EACH, last = 0, open = false
  const here = () => me === t.live(), say = (html: string) => { $('#call').innerHTML = html }
  const title = (text: string) => app.querySelectorAll('.title').forEach(b => { b.textContent = text })
  const paint = () => {
    $('.seen').classList.toggle('ready', !tap && s.phase !== 'run')
    paws.forEach((paw, p) => { const saw = s.saw[s.at].includes(p); paw.classList.toggle('held', !tap && s.held[p]); paw.classList.toggle('off', saw); if (tap) paw.setAttribute('aria-pressed', `${saw}`) })
    film.classList.toggle('saw', s.saw[s.at].length > 0)
  }
  const invite = () => say(tap ? (s.at ? '다음 후보예요' : '시작을 누르면 한 편씩 물어요') : s.at ? '다음 후보!<br>다시 꾹 눌러요' : `이번엔 확인!<br>${people === 1 ? '' : '모두 '}꾹 눌러요`)
  /** 손이 모두 모이기 전에는 제목을 가려 둔다. 먼저 읽고 안 올리는 사람이 없게 한다. */
  const cover = () => { open = false; spent = 0; until = EACH; title('?'); $('.bots').innerHTML = ''; $('.said').textContent = ''; bar.style.scale = '1 1'; invite(); paint() }
  const show = () => {
    const c = s.list[s.at], { ais, said } = look.of(c)
    open = true; title(c.name); film.classList.remove('in'); void film.offsetWidth; film.classList.add('in')
    $('.bots').innerHTML = ais.map(k => t.bot(k, true)).join(''); $('.said').textContent = said
    say(people === 1 ? '봤나요?' : '누가 봤나요?'); sfx('stick', t.muted())
  }
  /** 손을 뗀 사람이 생기거나 없어졌을 때 남은 시간과 말을 맞춘다. */
  const changed = () => {
    const who = s.saw[s.at]
    until = who.length ? Math.min(EACH, until === EACH ? spent + LEFT : until) : EACH
    say(who.length ? (people === 1 ? '봤군요!' : `${who.map(name).join(', ')}${josa(name(who.at(-1)!), '이', '가')} 봤어요!`) : '누가 봤나요?')
    paint()
  }
  const run = () => { if (!open) show(); last = performance.now(); paint() }
  const down = (p: number, id: number) => {
    if (ids[p] !== null || s.phase === 'over') return
    ids[p] = id
    const was = s
    s = putOn(s, p); paint()
    if (was.phase !== 'run' && s.phase === 'run') run()
    else if (was.phase === 'run') changed()
  }
  const up = (p: number, broken: boolean) => {
    if (ids[p] === null) return
    ids[p] = null
    const was = s
    s = broken ? cutAsk(s, p) : letGo(s, p); paint()
    if (was.phase === 'run' && s.phase === 'run') { sfx('stick', t.muted(), p * 3); changed() }
    else if (s.phase === 'hold') say(`${name(p)} 고양이가 끊겼어요. 다시 누르면 이어서 해요`)
  }
  /** 눌러서 답할 때는 한 번 누르면 봤다는 뜻이고, 다시 누르면 없던 일이 된다. */
  const poke = (p: number) => {
    if (s.phase === 'hold') { s = again(s); say('이어서 해요'); return run() }
    if (s.phase !== 'run') return
    s = s.saw[s.at].includes(p) ? putOn(s, p) : letGo(s, p); sfx('stick', t.muted(), p * 3); changed()
  }
  const stop = (r: Settled<T> | null) => { off.abort(); end(r) }
  if (look.skip) $('#skip').onclick = () => stop(null)
  if (tap) {
    $('#count').onclick = () => { $('#count').hidden = true; s = again(s); run() }
    paws.forEach((paw, p) => { paw.onclick = () => poke(p) })
    $('#count').focus({ preventScroll: true })
  } else {
    paws.forEach((paw, p) => {
      paw.onpointerdown = e => { if (ids[p] === null) { paw.setPointerCapture(e.pointerId); down(p, e.pointerId) } }
      paw.onpointerup = e => { if (e.pointerId === ids[p]) up(p, false) }
      paw.onpointercancel = e => { if (e.pointerId === ids[p]) up(p, true) }
      paw.oncontextmenu = e => e.preventDefault()
    })
    ;(document.activeElement as HTMLElement | null)?.blur()
  }
  const key = (e: KeyboardEvent) => {
    if (!here()) return off.abort()
    if (tap) { const p = Number(e.key) - 1; if (e.type === 'keydown' && !e.repeat && paws[p]) poke(p); return }
    if (people > 1 || e.code !== 'Space' || (e.target as HTMLElement).tagName === 'BUTTON') return
    e.preventDefault()
    if (e.type === 'keydown') { if (!e.repeat) down(0, -1) } else if (ids[0] === -1) up(0, false)
  }
  const lost = () => {
    if (!here()) return off.abort()
    if (tap) { if (document.hidden && s.phase === 'run') { s = { ...s, phase: 'hold' }; say('멈췄어요. 고양이를 누르면 이어서 해요') } }
    else if (document.hidden || ids.includes(-1)) ids.forEach((id, p) => { if (id !== null) up(p, true) })
  }
  document.addEventListener('keydown', key, off); document.addEventListener('keyup', key, off)
  document.addEventListener('visibilitychange', lost, off); addEventListener('blur', lost, off)
  cover()
  requestAnimationFrame(function tick(now: number) {
    if (!here()) return off.abort()
    if (off.signal.aborted) return
    if (s.phase === 'run') { spent += Math.max(0, Math.min(now - last, 100)); bar.style.scale = `${Math.max(0, 1 - spent / until)} 1` }
    last = now
    if (s.phase === 'run' && spent >= until) {
      s = moveOn(s)
      if (s.phase === 'over') {
        const r = settled(s)
        off.abort()
        if (r.clean) { film.classList.add('solo'); say(people === 1 ? '<b>안 봤다!</b>' : '<b>아무도 안 봤다!</b>'); sfx('solo', t.muted()) } else say('모두 본 것뿐이네요')
        return void setTimeout(() => { if (here()) end(r) }, 1200)
      }
      if (tap) { s = again(s); open = false; spent = 0; until = EACH; show(); paint() } else cover()
    }
    requestAnimationFrame(tick)
  })
}

/** 그 방에서만 나오는 결과. 아무도 떼지 않고 첫 작품으로 정해졌으면 보일 것이 없다. */
export function roomBox<T extends Named>(r: Settled<T> | null, people: number, tag: (p: number) => string, line = r ? roomLine(r) : '', next = '다음에는 나중에 물어요'): string {
  if (!r?.passed.length) return ''
  return `<section class="room"><h2>${line}</h2><ul>${r.passed.map(x => `<li><s>${esc(x.name)}</s><span>${people === 1 ? '봤어요' : x.who.map(tag).join('')}</span></li>`).join('')}</ul><button id="room">이 결과를 그림으로 보내기</button><p id="roomed" role="status"></p><p class="kept">본 작품은 이 기기에만 기억해 두고 ${next}. <button id="forget">기억 지우기</button></p></section>`
}
/** 아무도 안 본 것이 나올 때까지만 물었으므로 비율로 말하지 않고 몇 편째인지 말한다. */
export const roomLine = (r: Settled<Named>) => (r.clean ? `AI가 말한 작품 ${r.passed.length}편은 벌써 봤고, ${r.passed.length + 1}편째에 찾았어요` : `물어본 ${r.passed.length}편을 모두 누가 봤어요`)

/** 결과를 정사각형 그림으로 그린다. 기기 안에서만 그리고 올리지 않는다. */
export async function roomCard(r: Settled<Named>, week: string): Promise<File | null> {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  if (!g) return null
  c.width = c.height = 1080
  await Promise.all(['400', '700'].map(w => document.fonts.load(`${w} 48px Galmuri11`, r.pick.name))).catch(() => {})
  const box = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, w, h) }
  const write = (text: string, y: number, size: number, color: string, bold = false) => {
    do { g.font = `${bold ? '700 ' : ''}${size}px Galmuri11, sans-serif` } while (g.measureText(text).width > 880 && (size -= 4) > 24)
    g.fillStyle = color; g.textAlign = 'center'; g.fillText(text, 540, y); return g.measureText(text).width
  }
  box(0, 0, 1080, 1080, '#5b3126'); box(48, 48, 984, 984, '#3b211c'); box(60, 60, 960, 960, '#fbe9c3'); box(60, 60, 960, 12, '#fff8e2')
  write('벌써 본 작품', 160, 48, '#3b211c', true)
  const step = Math.min(76, 380 / r.passed.length)
  r.passed.forEach((x, i) => { const y = 415 - (r.passed.length - 1) * step / 2 + i * step, w = write(x.name, y, 44, '#8a5a3c'); box(540 - w / 2 - 12, y - 18, w + 24, 6, '#b8322c') })
  box(100, 640, 880, 220, '#ffd05a')
  write(r.clean ? '아무도 안 본 오늘의 작품' : '가장 적게 본 작품', 705, 40, '#7a4a1e', true); write(r.pick.name, 805, 80, '#b8322c', true)
  write('AI 눈치게임 ai-nunchi-game.hyunolike.dev', 940, 34, '#3b211c'); write(`${weekText(week)} 답변, 출처: GenRank.com`, 988, 28, '#6b4f40')
  const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png'))
  return blob && new File([blob], 'ai-nunchi-room.png', { type: 'image/png' })
}
/** 그림을 함께 보낼 수 있으면 보내고, 아니면 이 기기에 저장한다. */
export function wireRoom(app: HTMLElement, r: Settled<Named> | null, week: string, erase: () => void, line = r ? roomLine(r) : '', path = '/play/?together') {
  const go = app.querySelector<HTMLButtonElement>('#room'), told = app.querySelector<HTMLElement>('#roomed')
  if (!r || !go || !told) return
  // 누른 뒤에 그리면 브라우저가 공유창을 막을 수 있어 미리 그린다.
  let file: File | null = null
  const drawn = roomCard(r, week).then(f => { file = f }).catch(() => {})
  go.onclick = async () => {
    if (!file) await drawn
    if (!file) { told.textContent = '그림을 만들지 못했어요.'; return }
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `${line}: 「${r.pick.name}」 ${location.origin}${path}` })
      const a = document.createElement('a'), url = URL.createObjectURL(file)
      a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000)
      told.textContent = '그림을 저장했어요.'
    } catch (e) { if ((e as Error).name !== 'AbortError') told.textContent = '보내지 못했어요. 다시 눌러 주세요.' }
  }
  const wipe = app.querySelector<HTMLButtonElement>('#forget')!
  wipe.onclick = () => { erase(); wipe.parentElement!.textContent = '기억을 지웠어요.' }
}
