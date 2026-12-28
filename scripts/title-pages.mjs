// 작품마다 한 장: AI 몇 곳이 어느 질문에서 몇 번째로 말했는지. 볼 것을 묻는 질문의 답만 쓴다.
import { readFileSync } from 'node:fs'
import { josa } from '../src/words.ts'
import { steps } from '../src/prize.ts'
import { LEAST, titlePath, titlesOf } from './titles.mjs'

/** 관객 기록은 이름이 하나뿐인 한국 영화에만 붙인다. 이름이 같은 다른 영화의 수를 붙이지 않기 위해서다. */
function audience() {
  const { source, values } = JSON.parse(readFileSync('data/records/kobis.json', 'utf8')), all = Object.values(values)
  return t => { const hit = all.filter(v => v.name === t.name); return hit.length === 1 && t.where.every(w => w.category === 'content-film-korean') ? { ...hit[0], source } : null }
}
/** 이 기기에서 본 작품에 넣고 뺀다. 첫 화면과 손가락 게임이 같은 기억을 쓴다. */
const seenButton = name => `<p><button type="button" class="save" id="seen" data-name="${name}" hidden></button></p>
<script>
(() => {
  const b = document.getElementById('seen'), KEY = 'ai-nunchi.seen.v1', name = b.dataset.name
  const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
  const show = () => { const on = read().includes(name); b.textContent = on ? '본 작품이에요. 누르면 되돌려요' : '이 작품 봤어요'; b.setAttribute('aria-pressed', on) }
  try { localStorage.getItem(KEY) } catch { return }
  b.hidden = false
  b.onclick = () => { const l = read(); try { localStorage.setItem(KEY, JSON.stringify(l.includes(name) ? l.filter(x => x !== name) : [...l, name].slice(-300))) } catch {} show() }
  show()
})()
</script>`

export function titlePages({ page, ext, source, ai, esc, q, short, day, catName, LATEST, GENRANK, NAMES }) {
  const list = titlesOf(), has = new Map(list.map(t => [t.name, t.s])), film = audience()
  const to = name => (has.has(name) ? `<a href="${titlePath(has.get(name))}">${esc(name)}</a>` : esc(name))
  for (const t of list) {
    const who = [...new Set(t.where.flatMap(w => w.at.map(([k]) => k)))], seen = film(t), path = titlePath(t.s), near = t.near.filter(n => has.has(n)).slice(0, 6)
    const lead = `AI ${NAMES.length}곳 가운데 ${who.length}곳이 ${q(t.name)}${josa(t.name, '을', '를')} 말했어요. 질문 ${t.where.length}개의 답 ${t.answers}개에 나왔고, ${t.first ? `그중 ${t.first}번은 맨 먼저 나온 이름이에요` : '맨 먼저 나온 적은 없어요'}.`
    page({
      path, title: `${t.name}: AI ${who.length}곳이 추천한 작품 (${short(LATEST)} 주)`, h1: `${t.name}, AI는 언제 추천할까`,
      desc: `AI ${NAMES.length}곳 가운데 ${who.length}곳이 「${t.name}」${josa(t.name, '을', '를')} 말했습니다. 「${t.where[0].text}」 등 질문 ${t.where.length}개에서 몇 번째로 나왔는지 봅니다. ${day(LATEST)} 주 측정, 출처 GenRank.com.`, lead,
      crumbs: [['작품', '/t/']], next: ['/t/', `/q/${t.where[0].slug}/`, `/c/${t.where[0].category}/`].map(x => (x === '/t/' ? [x, 'AI가 말한 작품 모두 보기'] : x.startsWith('/q/') ? [x, t.where[0].text] : [x, `${catName(t.where[0].category)}, AI 6곳의 답`])), play: ['/', '안 본 작품으로 정하기'],
      card: { id: `t-${t.s}`, small: `${short(LATEST)} 주 · AI 6곳에 물었더니`, text: t.name, note: t.first ? `답 ${t.answers}개에 나오고 ${t.first}번은 맨 먼저` : `답 ${t.answers}개에 나온 작품`, based: `${GENRANK}/e/${encodeURIComponent(t.s)}` },
      body: `${seenButton(esc(t.name))}
<section><h2>어느 질문에서 몇 번째로 나왔나</h2><div class="scroll"><table class="order"><caption>질문마다 이 작품을 말한 AI와 순서</caption><thead><tr><th scope="col">질문</th><th scope="col">말한 AI와 순서</th></tr></thead><tbody>${t.where.map(w => `<tr><th scope="row"><a href="/q/${w.slug}/">${esc(w.text)}</a></th><td>${[...w.at].sort((a, b) => a[1] - b[1]).map(([k, i]) => `<div>${ai(k)} ${i}번째</div>`).join('')}</td></tr>`).join('')}</tbody></table></div></section>
${seen ? `<section><h2>얼마나 많이 본 영화인가</h2><p>전국 극장 관객 ${seen.value.toLocaleString('ko-KR')}명 (${seen.year}년 영화, ${seen.asOf} 기준). 출처: ${ext(seen.source.url, esc(seen.source.provider))}</p></section>` : ''}
${near.length ? `<section><h2>같은 답에 함께 나온 작품</h2><ul class="list">${near.map(n => `<li>${to(n)}</li>`).join('')}</ul></section>` : ''}
<section><h2>찾아보기</h2><ul class="list">${steps('drama', t.name).map(s => `<li>${ext(s.url, esc(s.label))}</li>`).join('')}<li>${ext(`${GENRANK}/e/${encodeURIComponent(t.s)}`, 'GenRank.com에서 이 작품 보기')}</li></ul></section>`,
      source: source({ week: LATEST, what: `이 작품이 나온 질문 ${t.where.length}개의 답 ${t.answers}개`, links: `${ext(`${GENRANK}/e/${encodeURIComponent(t.s)}`, esc(t.name))}, ${t.where.map(w => ext(`${GENRANK}/q/${w.slug}`, esc(w.text))).join(', ')}` }),
    })
  }
  const groups = [...new Set(list.map(t => t.where[0].category))].map(k => [k, list.filter(t => t.where[0].category === k)])
  page({
    path: '/t/', title: `AI가 말한 드라마, 영화, 예능 ${list.length}편 (${short(LATEST)} 주)`, h1: `AI가 말한 작품 ${list.length}편`, desc: `드라마, 영화, 예능, 애니메이션을 AI 6곳에 물어 답 ${LEAST}개 이상에 나온 작품 ${list.length}편입니다. 작품마다 어느 AI가 몇 번째로 말했는지 봅니다. 출처 GenRank.com.`,
    lead: `볼 것을 묻는 질문의 답 ${LEAST}개 이상에 나온 작품이에요. 가장 자주 나온 이름은 ${q(list[0].name)}, 답 ${list[0].answers}개입니다.`, next: ['/questions/', '/insights/'], play: ['/', '안 본 작품으로 정하기'],
    card: { id: 'titles', small: `${short(LATEST)} 주 · AI 6곳의 답`, text: `AI가 말한 작품 ${list.length}편`, note: '드라마, 영화, 예능, 애니메이션' },
    body: groups.map(([k, l]) => `<section><h2>${esc(catName(k))}</h2><ul class="list">${l.map(t => `<li>${to(t.name)} <small>답 ${t.answers}개${t.first ? `, 맨 먼저 ${t.first}번` : ''}</small></li>`).join('')}</ul></section>`).join('\n'),
    source: source({ week: LATEST, what: `볼 것을 묻는 질문에 AI 6곳이 한 답. 방송사와 회사 이름은 뺐습니다`, links: '작품마다 원문이 있습니다' }),
  })
  return has
}
