// 「안 본 영화 지도」(/map/). 본 영화를 지우면 AI마다 몇 번째부터 읽을지 알려 주고, 관객이 많은데 AI가 말하지 않은 영화를 보여 준다. 스크립트가 없으면 답을 모두 펼쳐 둔다.
import { readFileSync } from 'node:fs'
import { askAgain, reach } from '../src/map.ts'
import { steps } from '../src/prize.ts'
import { titlePath } from './titles.mjs'

const LABEL = { 'korean-films-all-time-ko': '최고작', 'korean-movies-internationally-acclaimed-ko': '해외 인정', 'film-korean-best-general-2': '범죄 스릴러', 'film-korean-best-general-3': '로맨스', 'film-korean-best-general-4': '공포' }
/** 처음에 보여 주는 지도 밖 영화 */
const FIRST = 12
export const man = n => `${Math.round(n / 1e4).toLocaleString('ko-KR')}만 명`

export function mapPage({ page, ext, ai, esc, q, short, day, GENRANK }) {
  const d = JSON.parse(readFileSync('data/map.json', 'utf8')), { outside: o, shared: s } = d, [one, two] = o.films, twice = o.films.filter(f => f.twice).length
  const film = n => `<span data-film="${esc(n)}">${d.pages[n] ? `<a href="${titlePath(d.pages[n])}">${esc(n)}</a>` : esc(n)}</span>`
  const out = f => `<li><span data-film="${esc(f.name)}" data-people="${man(f.value)}">${esc(f.name)}</span> <small>${f.year}년, ${man(f.value)}</small></li>`
  page({
    path: '/map/', crumbs: [['찾은 것', '/insights/']], next: ['/gap/', '/million/', ['/t/', 'AI가 말한 작품 모두 보기']], play: ['/play/', '안 본 작품으로 정하기'],
    title: `안 본 영화 지도: 흥행작 ${o.of}편 중 ${o.films.length}편은 AI가 말하지 않았다`, h1: '안 본 영화 지도',
    desc: `본 영화를 지우면 AI ${d.models.length}곳의 답을 몇 번째부터 읽을지 알려 줍니다. 관객이 많은 한국 영화 ${o.of}편 가운데 ${o.films.length}편은 AI의 답에 없었습니다. ${day(d.week)} 주 측정, 출처 GenRank.com과 영화진흥위원회.`,
    lead: `관객이 많은 한국 영화 ${o.of}편 가운데 <b>${o.films.length}편</b>은 AI ${d.models.length}곳이 말하지 않았어요. 본 영화를 지우면 AI의 답을 어디부터 읽을지 알려 드려요.`,
    card: { id: 'map', small: `${short(d.week)} 주 · AI ${d.models.length}곳의 답과 관객 기록`, text: `흥행작 ${o.of}편 중 ${o.films.length}편은 AI가 말하지 않았다`, note: '안 본 영화 지도', based: `${GENRANK}/c/content-film-korean` },
    body: `<div id="map">
<nav class="weeknav tabs" aria-label="질문 고르기" hidden>${d.asked.map((a, i) => `<button type="button" data-tab="${i}" aria-pressed="${!i}">${esc(LABEL[a.slug] ?? a.text)}</button>`).join('')}<a href="#outside">AI가 말하지 않은 ${o.films.length}편</a></nav>
<div class="route" role="status" hidden></div>
${d.asked.map((a, i) => `<section data-asked="${i}"><h2><a href="/q/${a.slug}/">${esc(a.text)}</a></h2><ul class="lanes">${a.said.map((l, k) => `<li><p>${ai(k)}<b class="at"></b></p>${l?.length ? `<ol>${l.map(n => `<li>${film(n)}</li>`).join('')}</ol>` : '<p>답에 작품 이름이 없어요.</p>'}</li>`).join('')}</ul></section>`).join('\n')}
<section class="again" hidden><h2>본 영화를 빼고 다시 물어보기</h2><p id="ask"></p><p class="do"><button type="button" class="save" id="copy">이 말 복사하기</button> <button type="button" class="save" id="card">내 지도 그림으로 보내기</button></p><p id="told" role="status"></p><p class="hint">쓰는 AI에 붙여 넣으세요. 이렇게 물은 답은 재 보지 않았으니, 본 영화가 또 나올 수도 있어요.</p></section>
<section id="outside"><h2>지도 밖의 흥행작 ${o.films.length}편</h2><p>${q(one.name)} ${man(one.value)}, ${q(two.name)} ${man(two.value)}. 많은 사람이 극장에서 봤지만 이번 주 한국 영화 질문 ${o.questions}개의 답에는 없었어요. ${twice}편은 지난주에도 없었어요.</p><p id="missed" role="status"></p><ul class="outs">${o.films.slice(0, FIRST).map(out).join('')}</ul><details><summary>나머지 ${o.films.length - FIRST}편 보기</summary><ul class="outs">${o.films.slice(FIRST).map(out).join('')}</ul></details><p class="hint">AI가 틀렸다는 뜻은 아니에요. 최고작이나 로맨스를 물었으니 흥행작을 꼭 말할 까닭은 없어요.</p></section>
</div>
<section><h2>왜 뒤까지 읽어야 할까</h2><p>이름을 여덟 개 이상 말한 답 ${s.answers}개를 보면, 맨 앞 이름은 <b>${s.share[0]}%</b>가 다른 AI의 답에도 있었어요. 여덟 번째 이름은 <b>${s.share.at(-1)}%</b>예요. 뒤로 갈수록 그 AI만 말한 이름이 많아져요.</p><ul class="bars" aria-label="자리마다 다른 AI도 말한 비율">${s.share.map((n, i) => `<li><span>${i + 1}번째 이름</span><i style="--w:${n / 100}"></i><b>${n}%</b></li>`).join('')}</ul></section>
<script type="application/json" id="data">${JSON.stringify({ week: d.week, models: d.models, asked: d.asked, outside: o.films, find: Object.fromEntries([...new Set([...d.asked.flatMap(a => a.said.flatMap(l => l ?? [])), ...o.films.map(f => f.name)])].map(n => [n, steps('drama', n)[0].url])) }).replace(/</g, '\\u003c')}</script>
<script>
(() => {
  const reach = ${reach.toString()}
  const askAgain = ${askAgain.toString()}
  const root = document.getElementById('map'), $ = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)]
  const d = JSON.parse(document.getElementById('data').textContent), KEY = 'ai-nunchi.seen.v1', esc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
  const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : [] } catch { return [] } }
  // 저장 공간이 막혀 있어도 이 화면에서는 지운 것이 남는다.
  let seen = read(), tab = 0
  const known = [...new Set([...d.asked.flatMap(a => a.said.flatMap(l => l || [])), ...d.outside.map(f => f.name)])]
  const mine = () => known.filter(n => seen.includes(n)), link = n => '<a href="' + esc(d.find[n]) + '" target="_blank" rel="noopener">볼 수 있는 곳</a>'
  all('[data-film]').forEach(x => {
    const b = document.createElement('button')
    b.type = 'button'; b.dataset.film = x.dataset.film; b.textContent = x.dataset.film
    b.onclick = () => {
      const n = b.dataset.film, off = seen.includes(n), next = l => (off ? l.filter(x => x !== n) : [...l.filter(x => x !== n), n].slice(-300))
      seen = next(seen)
      try { localStorage.setItem(KEY, JSON.stringify(next(read()))) } catch {}
      show()
    }
    x.replaceWith(b)
  })
  function show() {
    const a = d.asked[tab], at = reach(a.said, seen), open = at.filter(x => x.at), best = open.length ? Math.min(...open.map(x => x.at)) : 0, said = n => a.said.filter(l => l && l.includes(n)).length, pick = open.filter(x => x.at === best).sort((x, y) => said(y.name) - said(x.name))[0], hit = a.said.flatMap(l => l || []).filter(n => seen.includes(n)).length
    all('[data-tab]').forEach((b, i) => b.setAttribute('aria-pressed', i === tab))
    all('[data-asked]').forEach((x, i) => { x.hidden = i !== tab })
    all('button[data-film]').forEach(b => b.setAttribute('aria-pressed', seen.includes(b.dataset.film)))
    all('[data-asked="' + tab + '"] .at').forEach((b, k) => { b.textContent = at[k].at ? at[k].at + '번째부터' : at[k].of ? '모두 봤어요' : '' })
    // 지우기 전에는 이 질문에서 가장 많은 AI가 말한 두 편을 본 사람의 결과를 보기로 보여 준다.
    const names = [...new Set(a.said.flatMap(l => l || []))], two = names.sort((x, y) => said(y) - said(x)).slice(0, 2), egs = reach(a.said, two).filter(x => x.at).sort((x, y) => x.at - y.at || said(y.name) - said(x.name)), eg = egs[0], far = egs.at(-1)
    $('.route').innerHTML = !hit ? '<b>본 영화를 눌러 지워 보세요</b>' + (eg ? '<p><span class="eg">보기</span> ' + two.map(n => '「' + esc(n) + '」').join(', ') + ' 두 편을 봤다면 「' + esc(eg.name) + '」부터 보세요.' + (far.at > 1 ? ' ' + esc(d.models[far.k]) + '의 답은 ' + far.at + '번째부터 읽으면 돼요.' : '') + '</p>' : '')
      : !best ? '<b>이 질문의 영화는 모두 봤어요!</b><p>다른 질문이나 아래 지도 밖의 영화를 보세요.</p>'
      : '<b>「' + esc(pick.name) + '」부터 보세요</b><p>안 본 영화 중 맨 앞에 있어요. ' + esc(d.models[pick.k]) + '의 답에서 ' + pick.at + '번째고, 모두 ' + said(pick.name) + '곳이 말했어요. ' + link(pick.name) + '</p><p>이 질문의 답에서 본 영화를 ' + hit + '번 건너뛰었어요.</p>'
    const out = d.outside.filter(f => seen.includes(f.name)).length, left = d.outside.find(f => !seen.includes(f.name))
    $('#missed').innerHTML = (out ? 'AI가 말하지 않은 영화 가운데 <b>' + out + '편</b>을 봤어요. ' : '') + (left ? '안 본 것 중 관객이 가장 많은 영화는 「' + esc(left.name) + '」. ' + link(left.name) : '모두 봤어요!')
    $('.again').hidden = !mine().length
    $('#ask').textContent = askAgain(a.text, mine())
    $('#told').textContent = ''
  }
  all('[data-tab]').forEach((b, i) => { b.onclick = () => { tab = i; show() } })
  $('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('#ask').textContent); $('#told').textContent = '복사했어요.' }
    catch { getSelection().selectAllChildren($('#ask')); $('#told').textContent = '복사하지 못했어요. 위 글을 길게 눌러 복사하세요.' }
  }
  /** 지금 질문의 지도를 정사각형 그림으로 그린다. 기기 안에서만 그리고 올리지 않는다. */
  function draw() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), a = d.asked[tab]
    c.width = c.height = 1080
    const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h) }
    const write = (text, x, y, size, color, align = 'left', wide = 860) => { do { g.font = '700 ' + size + 'px Galmuri11, sans-serif' } while (g.measureText(text).width > wide && (size -= 4) > 20); g.fillStyle = color; g.textAlign = align; g.fillText(text, x, y) }
    box(0, 0, 1080, 1080, '#3b211c'); box(48, 48, 984, 984, '#fbe9c3')
    write('나의 안 본 영화 지도', 540, 140, 56, '#b8322c', 'center'); write(a.text, 540, 206, 36, '#3b211c', 'center')
    reach(a.said, seen).forEach((x, k) => {
      const y = 262 + k * 98
      box(100, y, 880, 84, k % 2 ? '#f3dcae' : '#fff8e2')
      write(d.models[k], 124, y + 54, 32, '#3b211c', 'left', 370)
      write(x.at ? x.at + '번째 「' + x.name + '」부터' : x.of ? '모두 봤어요' : '작품 이름 없음', 956, y + 54, 32, '#1f5a50', 'right', 440)
    })
    write('AI가 말하지 않은 흥행작 ' + d.outside.length + '편 중 ' + d.outside.filter(f => seen.includes(f.name)).length + '편을 봤어요', 540, 906, 36, '#3b211c', 'center')
    write(location.host + '/map/', 540, 962, 32, '#b8322c', 'center')
    write(d.week + ' 주 답변, 출처: GenRank.com, 영화진흥위원회', 540, 1006, 24, '#6b4f40', 'center')
    return new Promise(ok => c.toBlob(b => ok(b && new File([b], 'ai-nunchi-map.png', { type: 'image/png' })), 'image/png'))
  }
  $('#card').onclick = async () => {
    try {
      const file = await draw()
      if (!file) throw 0
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file], text: '나의 안 본 영화 지도 ' + location.origin + '/map/' })
      const l = document.createElement('a'), url = URL.createObjectURL(file)
      l.href = url; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(url), 10000)
      $('#told').textContent = '그림을 저장했어요.'
    } catch (e) { if (!e || e.name !== 'AbortError') $('#told').textContent = '그림을 보내지 못했어요. 다시 눌러 주세요.' }
  }
  $('.tabs').hidden = $('.route').hidden = false
  // 다른 화면에서 지우고 돌아오면 다시 읽는다.
  addEventListener('pageshow', e => { if (e.persisted) { seen = read(); show() } })
  show()
})()
</script>`,
    source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>AI의 답:</b> ${day(d.week)}에 시작한 주. ${d.asked.map(a => ext(`${GENRANK}/q/${a.slug}`, q(a.text))).join(', ')}. 관객 수로 답이 정해지는 ${ext(`${GENRANK}/q/film-korean-best-general`, '「천만 관객 넘은 한국 영화 뭐 있어?」')}는 지도에 그리지 않았지만, 지도 밖의 영화를 찾을 때는 함께 봤어요.</li><li><b>관객 기록:</b> ${ext(o.source.url, esc(o.source.provider))}, ${esc(o.source.about)} (${o.asOf}에 받음). 그중 관객이 많은 ${o.of}편과 견줬어요.</li><li><b>이름 견주기:</b> 띄어쓰기와 문장부호를 빼고, 한쪽 이름이 다른 쪽에 들어 있으면 말한 것으로 쳤어요. AI가 말한 영화를 말하지 않았다고 하지 않기 위해서예요.</li><li><b>자리마다 겹친 비율:</b> 이번 주 질문 ${d.total}개의 답 가운데 이름이 여덟 개 이상인 답만 놓고 셌어요.</li><li>AI마다 한 질문에 한 주 한 번 물은 답이라 우연히 달라질 수 있어요. 앞에 나온 이름이 더 좋다는 뜻은 아니에요. 세는 코드: ${ext('https://github.com/hyunolike/ai-nunchi-game/blob/main/scripts/map.mjs', 'scripts/map.mjs')}. <a href="/about-data/">계산식과 한계</a></li><li>지운 영화는 이 기기에만 남아요.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`,
  })
}
