import { AI_NAMES, pageOf, type GameSet } from './data'
import { beaten, counts, find, next, rare, saidBy, SECONDS, vague, type Film } from './million'
import DATA from './million.json'
import { esc, face, link, weekText } from './recap'
import { sfx } from './sfx'
import { josa } from './words'

type Options = { set: GameSet; muted: () => boolean; sound: () => string; send: (told: HTMLElement, text: string, url: string) => Promise<void>; home: () => void }

/** 천만 관객을 넘은 한국 영화를 떠오르는 대로 적어 AI가 말한 편수와 겨룬다. 하루 기록과 스티커는 건드리지 않는다. */
export function millionGame(app: HTMLElement, o: Options) {
  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const films = DATA.films as Film[], q = o.set.questions.find(x => x.url === DATA.slug)!, said = q.said ?? q.answers, ais = counts(films, said), by = saidBy(films, said), rivals = ais.filter(n => n !== null).length
  /** 적게 말한 AI부터 세워, 편수가 늘 때마다 왼쪽부터 따라잡는다. */
  const order = ais.flatMap((n, k) => (n === null ? [] : [{ n, k }])).sort((a, b) => a.n - b.n)
  let mine: number[] = [], timer = 0, left = SECONDS
  const quit = () => { clearInterval(timer); o.home() }
  const draw = (html: string) => { app.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); $('#quit').onclick = quit }
  const from = () => `<p class="note">${weekText(o.set.week)} 답변, 출처: ${link(pageOf(q), 'GenRank.com 원문')}<br>관객 수는 ${DATA.asOf.replace(/(\d+)-0?(\d+)-0?(\d+)/, '$1년 $2월 $3일')} 기준, 출처: ${link(DATA.url, DATA.provider)}</p>`
  const ladder = () => `<ol class="ladder" aria-label="AI가 말한 편수">${order.map(({ n, k }) => `<li${mine.length >= n && mine.length ? ' class="won"' : ''}>${face(k)}<b>${n}편</b></li>`).join('')}</ol>`

  function start() {
    clearInterval(timer)
    mine = []; left = SECONDS
    draw(`<section class="party ten"><div class="sheet"><p class="versus">90초 천만 영화</p><h1 tabindex="-1">천만 영화, 몇 편이나 떠올릴 수 있어요?</h1>
      <p class="lead">관객 천만을 넘은 한국 영화는 <b>${films.length}편</b>이에요.<br>생각나는 제목을 적어 로봇을 하나씩 따라잡아요.</p>${ladder()}
      <button id="go" class="main">90초 시작</button><button id="slow" class="line">시간 없이 하기</button><div class="duo">${o.sound()}<button id="quit" class="line">처음으로</button></div>${from()}</div></section>`)
    $('h1').focus({ preventScroll: true })
    $('#go').onclick = () => play(true)
    $('#slow').onclick = () => play(false)
  }

  function play(timed: boolean) {
    draw(`<section class="party ten on"><div class="sheet"><p class="clock">${timed ? `<span role="timer" aria-label="남은 시간"><b id="left">${left}</b>초</span>` : ''}<span><b id="mine">0</b> / ${films.length}편</span></p>
      <form autocomplete="off"><label for="title">천만 영화 제목</label><div><input id="title" type="text" enterkeyhint="done" autocapitalize="off" spellcheck="false" maxlength="30"><button class="main">적기</button></div></form>
      <p id="news" role="status">제목을 적고 엔터를 눌러요. 틀려도 깎이지 않아요.</p><div id="rungs">${ladder()}</div><ul id="found" aria-label="맞힌 영화"></ul>
      <button id="done" class="line">그만하고 결과 보기</button><div class="duo">${o.sound()}<button id="quit" class="line">처음으로</button></div></div></section>`)
    const input = $<HTMLInputElement>('#title'), news = (text: string, good = false) => { const el = $('#news'); el.textContent = text; el.classList.toggle('good', good) }
    input.focus({ preventScroll: true })
    $('#done').onclick = finish
    $<HTMLFormElement>('form').onsubmit = e => {
      e.preventDefault()
      const text = input.value.trim(), i = find(films, text)
      input.focus({ preventScroll: true })
      if (!text) return
      if (i === null) {
        sfx('dud', o.muted())
        input.select()
        return news(vague(films, text) ? '비슷한 제목이 여러 편이에요. 몇 편인지까지 적어 주세요.' : `「${text}」${josa(text, '은', '는')} 천만 한국 영화 목록에 없어요.`)
      }
      input.value = ''
      if (mine.includes(i)) return news(`「${films[i].name}」${josa(films[i].name, '은', '는')} 벌써 적었어요.`)
      const before = beaten(ais, mine.length)
      mine.push(i)
      const now = beaten(ais, mine.length), ahead = next(ais, mine.length), n = by[i].length
      sfx(now > before ? 'win' : 'solo', o.muted())
      $('#mine').textContent = `${mine.length}`
      $('#rungs').innerHTML = ladder()
      $('#found').insertAdjacentHTML('afterbegin', `<li>${esc(films[i].name)}</li>`)
      news(`${n < rivals ? `AI ${rivals - n}곳이 빠뜨린 영화예요!` : 'AI도 모두 말한 영화예요.'} ${now > before ? `로봇 ${now}곳을 따라잡았어요!` : ahead ? `${ahead.left}편 더 적으면 ${AI_NAMES[ahead.k]}${josa(AI_NAMES[ahead.k], '을', '를')} 따라잡아요.` : ''}`, true)
      if (mine.length === films.length) finish()
    }
    if (timed) timer = window.setInterval(() => {
      // 다른 앱에 다녀오는 동안에는 시간이 가지 않는다.
      if (document.hidden) return
      left--
      $('#left').textContent = `${left}`
      $('.clock').classList.toggle('hot', left <= 10)
      if (left <= 0) finish()
      else if (left <= 5) sfx('tick', o.muted())
    }, 1000)
  }

  function finish() {
    clearInterval(timer)
    const n = mine.length, won = beaten(ais, n), lost = films.map((_, i) => i).filter(i => !mine.includes(i)), best = rare(films, said, mine), miss = rare(films, said, lost)
    const tell = (i: number, tail: string) => `${by[i].length ? `AI ${rivals}곳 중 ${by[i].length}곳만 말한` : 'AI가 아무도 말하지 않은'} 「${esc(films[i].name)}」${tail}`
    const line = best !== null && by[best].length < rivals ? `${tell(best, josa(films[best].name, '을', '를'))} 떠올렸어요!` : miss !== null && by[miss].length < rivals ? `${tell(miss, josa(films[miss].name, '이', '가'))} 있었어요.` : 'AI도 모두 말한 영화들이에요.'
    draw(`<section class="party ten end"><div class="sheet"><p class="versus">로봇 ${rivals}곳 중 ${won}곳을 따라잡았어요</p><h1 tabindex="-1">${films.length}편 중 ${n}편</h1>
      <p class="story">${line}</p>${ladder()}
      <button id="ask" class="main">친구에게 도전장 보내기</button><p id="asked" role="status"></p><button id="more" class="line">한 번 더</button><button id="quit" class="line">처음으로</button>
      <h2>천만 한국 영화 ${films.length}편</h2><ol class="all">${films.map((f, i) => `<li${mine.includes(i) ? ' class="mine"' : ''}><b>${esc(f.name)}</b><em>${Math.floor(f.value / 10_000).toLocaleString('ko-KR')}만</em><small>${f.year}년, AI ${by[i].length}곳이 말함${mine.includes(i) ? ', <strong>나도 적음</strong>' : ''}</small></li>`).join('')}</ol>
      <p class="note">AI에게는 “${esc(q.text)}”라고 물었어요. 전부 말해 달라고 한 것은 아니라서, 말하지 않은 영화를 모른다는 뜻은 아니에요. <a href="/million/">표로 자세히 보기</a></p>${from()}</div></section>`)
    $('h1').focus({ preventScroll: true })
    sfx(won === rivals ? 'win' : 'stick', o.muted())
    $('#more').onclick = start
    $('#ask').onclick = () => void o.send($('#asked'), `천만 한국 영화 ${films.length}편 중에 ${n}편 떠올렸어. AI ${rivals}곳 중 ${won}곳을 따라잡았는데, 너는 몇 편?`, `${location.origin}/?million`)
  }
  start()
  return quit
}
