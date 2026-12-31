import { AI_NAMES, HOME } from './data'
import { day, man, shareText, sourceOf, type Firsts } from './erase'
import { steps } from './prize'
import { esc, link } from './recap'
import { forget, remember, seenBefore, type Settled } from './seen'
import { roomBox, seenCheck, wireRoom } from './seen-view'
import { sfx } from './sfx'
import { CATS, bot, cat, tag } from './together'
import { quickLine, quickList, saidOf, type Quick } from './quick-rules'
import { josa } from './words'

type Options = { people: number; data: Firsts; store: Storage | undefined; muted: () => boolean; sound: () => string; send: (told: HTMLElement, text: string, url: string) => Promise<void>; home: () => void; battle: () => void }

/** 첫 화면에서 인원을 누르면 바로 하는 「본 사람은 손 떼기」. AI가 맨 먼저 권한 영화부터 묻고, 아무도 안 본 영화에서 멈춘다. */
export function quick(app: HTMLElement, o: Options) {
  const { data: d, people } = o, $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  let scene = 0
  const leave = () => { scene++; document.documentElement.classList.remove('table-on'); o.home() }
  const draw = (html: string) => { scene++; app.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); $('#quit')?.addEventListener('click', leave); return scene }
  const start = (tap: boolean) => seenCheck({ app, people, tap, muted: o.muted, sound: o.sound, draw, live: () => scene, cats: CATS, cat, bot }, { head: '아무도 안 본 영화 찾기', skip: tap ? null : '누르고 있기 어렵다면', of: c => ({ ais: c.ais, said: saidOf(c, d) }) }, quickList(d, seenBefore(o.store)), r => {
    if (!r) return start(true)
    remember(o.store, r.passed.map(x => x.name))
    finish(r)
  })
  function finish(r: Settled<Quick>) {
    document.documentElement.classList.remove('table-on')
    const f = r.pick, go = steps('drama', f.name), line = quickLine(d, r, people), who = f.ais.map(k => AI_NAMES[k])
    draw(`<section class="party end quick"><div class="sheet"><p class="versus">${line}</p>
      <section class="gift"><h2>오늘은 이거!</h2><b>${f.s ? link(`${HOME}/e/${encodeURIComponent(f.s)}`, esc(f.name)) : esc(f.name)}</b><p class="none">${r.clean ? (people === 1 ? '아직 안 본 영화예요' : '우리 중 아무도 안 봤어요') : '모두 누가 본 영화라 가장 적게 본 것이에요'}</p><p>${who.length ? `${who.join(', ')}${josa(who.at(-1)!, '이', '가')} 맨 먼저 권했어요` : `${man(f.value!)}이 봤지만 AI ${d.models}곳이 말하지 않았어요`}</p><p class="src">${sourceOf(d, f)}</p><div>${go.map(x => link(x.url, x.label)).join('')}<button id="ask">친구에게 보내기</button></div><p id="asked" role="status"></p></section>
      ${roomBox(r, people, tag, `본 영화 ${r.passed.length}편을 지나왔어요`, '다음에는 묻지 않아요')}
      <button id="battle" class="main">로봇과 세 판 겨루기</button><button id="quit" class="line">처음으로</button>
      <p class="note">${day(d.week)}, 한국 영화 질문 ${d.asked.length}개에 AI ${d.models}곳이 맨 먼저 말한 횟수가 많은 영화부터 물었어요. 영화의 순위가 아니에요. 출처: ${link(HOME, 'GenRank.com')}</p></div></section>`)
    wireRoom(app, r, d.week, () => forget(o.store), line, '/')
    sfx('win', o.muted())
    $('#ask').onclick = () => void o.send($('#asked'), shareText(f.name, line), `${location.origin}/`)
    $('#battle').onclick = o.battle
  }
  // 여러 손가락을 받지 못하는 기기에서 여럿이면 눌러서 답한다.
  start(people > 1 && navigator.maxTouchPoints < 2)
  return leave
}
