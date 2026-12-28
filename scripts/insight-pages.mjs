// AI 답에서 찾은 것. 먼저 맞혀 보고 실제 값을 본다. 스크립트가 꺼지면 답과 표가 모두 보인다.
import { readFileSync } from 'node:fs'
import { agreement, grouped, steady, twins } from '../src/findings.ts'
import { focus } from '../src/insight.ts'
import { josa } from '../src/words.ts'
import { changed, pool, rowsOf, weeks } from './facts.mjs'

/** /twin/에서 묻는 질문. 여섯 곳이 모두 답했고 첫 대답이 서너 가지로 갈린 취향 질문만 골랐다. */
export const TWIN = { week: '2026-12-20', slugs: ['cities-best-general', 'film-korean-best-general-4', 'restaurant-brands-best-general-3', 'music-streaming-apps-ko', 'fashion-casual-transactional-general', 'manga-series-all-time-ko', 'webtoons-best-general-5', 'tv-variety-best-general-6'] }
const FIXED = '2026-12-20'
const CODE = 'https://github.com/hyunolike/ai-nunchi-game/blob/main'

export function insightPages({ page, ext, brand, day, short, esc, q, bot, ai, ask, NAMES, GENRANK, SITE }) {
  const pct = x => `${Math.round(x * 100)}%`, row = new Map(rowsOf(FIXED).map(r => [r.slug, r]))
  const SKIP = '<p><button type="button" class="skip">맞히지 않고 바로 보기</button></p>'
  /** 스크립트가 켜져 있을 때만 답을 가린다. show()를 부르면 답이 열리고 읽는 자리가 그리로 간다. */
  const script = body => `<script>
(() => {
  const guess = document.querySelector('.guess'), told = document.querySelector('.told'), line = guess.querySelector('[role=status]'), skip = guess.querySelector('.skip')
  const show = text => { line.textContent = text; told.hidden = false; if (skip) skip.hidden = true }
  guess.hidden = false; told.hidden = true
  if (skip) skip.onclick = () => { show(''); guess.hidden = true; told.tabIndex = -1; told.focus() }
${body}
})()
</script>`
  const press = 'const on = (all, b) => all.forEach(x => x.setAttribute("aria-pressed", x === b))'
  const list = []
  const add = (id, name, about) => list.push({ id, name, about })

  // ── 한 주 뒤에도 같은 말을 할까 ──
  {
    const s = steady(weeks.map(changed)), rate = s.changed / s.of, order = [...s.ais].sort((a, b) => a.changed / a.of - b.changed / b.of), [calm, wild] = [order[0], order.at(-1)], last = weeks.at(-1)
    const lost = weeks.filter((w, i) => i && !changed(w).firsts), used = weeks.filter((w, i) => changed(w).firsts || (weeks[i + 1] && changed(weeks[i + 1]).firsts))
    const moved = new Map()
    for (const w of weeks) for (const x of changed(w).firsts ?? []) for (const m of x.list) moved.set(m.slug, (moved.get(m.slug) ?? 0) + 1)
    const now = new Map(rowsOf(last).map(r => [r.slug, r])), restless = [...moved].filter(([k]) => now.has(k)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5)
    const every = weeks.map(w => new Map(rowsOf(w).map(r => [r.slug, r]))), top = (m, k) => { const r = m.get(k); return r ? focus(r.said) : null }
    const firm = [...now.keys()].filter(k => { const t = every.map(m => top(m, k)); return t.every(x => x && x.of >= 5 && x.n / x.of >= 0.8 && x.groups[0].name === t[0].groups[0].name) })
    add('steady', '같은 AI에게 한 주 뒤 다시 물으면?', `첫 추천 ${s.of.toLocaleString('ko-KR')}번을 견줬어요.`)
    page({
      path: '/steady/', next: ['/agree/', '/guide/', '/weekly/'], title: `AI의 첫 추천, 한 주 뒤에는 ${pct(rate)}가 달라졌다`, h1: '같은 AI에게 한 주 뒤 다시 물으면?', crumbs: [['찾은 것', '/insights/']],
      desc: `같은 질문을 같은 AI에게 매주 물어 첫 추천이 달라졌는지 셌습니다. ${s.weeks}번의 비교에서 ${s.of}번 가운데 ${s.changed}번이 달랐습니다. 답변 원문으로 확인한 값이며 출처는 GenRank.com입니다.`,
      lead: '질문도 AI도 그대로예요. 한 주가 지나면 맨 먼저 추천하는 이름은 얼마나 달라질까요?',
      card: { id: 'steady', small: `${s.weeks + 1}주 동안 같은 질문`, text: '같은 AI에게 한 주 뒤 다시 물으면?', note: '첫 추천이 달라진 비율을 맞혀 보세요' },
      body: `<section class="guess" hidden><h2>먼저 맞혀 보세요</h2><p><label for="mine">첫 추천이 달라진 비율</label> <output id="much" for="mine">50%</output></p><p><input id="mine" type="range" min="0" max="100" step="5" value="50"></p><p class="weeknav"><button type="button" id="check">이만큼일 것 같아요</button></p><p class="say" role="status"></p>${SKIP}</section>
<div class="told"><section><h2>열 번 중 ${(rate * 10).toFixed(0)}번쯤 달라졌어요</h2><ul class="bars"><li id="me" hidden><span>내 예상</span><i></i><b></b></li><li><span>실제</span><i style="--w:${rate}"></i><b>${pct(rate)}</b><small>${s.of.toLocaleString('ko-KR')}번 가운데 ${s.changed}번</small></li></ul></section>
<section><h2>가장 한결같은 AI는 ${esc(NAMES[calm.k])}</h2><p>가장 적게 바뀐 곳은 ${pct(calm.changed / calm.of)}, 가장 많이 바뀐 곳은 ${esc(NAMES[wild.k])}, ${pct(wild.changed / wild.of)}예요.</p><ul class="bars">${order.map(a => `<li><span>${ai(a.k)}</span><i style="--w:${a.changed / a.of}"></i><b>${pct(a.changed / a.of)}</b><small>${a.of}번 가운데 ${a.changed}번</small></li>`).join('')}</ul></section>
<section><h2>첫 추천이 자주 바뀐 질문</h2><ul class="list">${restless.map(([k, n]) => `<li>${ask(now.get(k))} <small>${n}번 바뀜</small></li>`).join('')}</ul></section>
${firm.length ? `<section><h2>${weeks.length}주 내내 거의 한목소리였던 질문</h2><ul class="list">${firm.map(k => `<li>${ask(now.get(k))} <small>${brand(last, k, top(every.at(-1), k).groups[0].name)}</small></li>`).join('')}</ul></section>` : ''}
<section><h2>그래서 어떻게 보면 좋을까요</h2><p>한 번 들은 추천은 "이번에 나온 답"이에요. 중요한 선택이라면 며칠 뒤 다시 묻거나 다른 AI에게도 물어보고, 되풀이해서 나오는 이름을 살펴보세요.</p></section></div>
${script(`  const mine = guess.querySelector('#mine'), much = guess.querySelector('#much'), me = told.querySelector('#me'), real = ${Math.round(rate * 100)}
  mine.oninput = () => { much.textContent = mine.value + '%' }
  guess.querySelector('#check').onclick = () => {
    const off = Math.abs(mine.value - real)
    me.hidden = false; me.querySelector('i').style.setProperty('--w', mine.value / 100); me.querySelector('b').textContent = mine.value + '%'
    show((off <= 5 ? '거의 맞혔어요! ' : mine.value > real ? '생각보다 덜 달라졌어요. ' : '생각보다 많이 달라졌어요. ') + '실제로는 ' + real + '%예요.')
  }`)}`,
      source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${used.map(day).join(', ')}에 시작한 주</li>${lost.length ? `<li><b>빠진 주:</b> ${lost.map(day).join(', ')} 주는 앞 주의 답변 원문이 남아 있지 않아 견주지 못했습니다.</li>` : ''}<li><b>견준 것:</b> 이웃한 두 주에 모두 답한 같은 AI, 같은 질문의 첫 이름. 두 이름을 각자의 답변 원문에서 찾을 수 있을 때만 셌습니다.</li><li><b>뺀 것:</b> 표기만 바뀐 것인지 가릴 수 없던 ${s.unsure}번. 이 가운데 정말 달라진 것이 있으면 실제 비율은 더 높습니다.</li><li><b>조심할 점:</b> 한 주 한 번씩 물은 답입니다. 그사이 AI가 바뀌었는지, 물을 때마다 달라지는 것인지는 이 값으로 가를 수 없습니다. 검색을 쓰는 AI는 새 소식 때문에 달라질 수도 있습니다.</li><li>주마다의 기록은 <a href="/weekly/">주간 분석</a>에, 세는 코드는 ${ext(`${CODE}/scripts/verify.mjs`, 'scripts/verify.mjs')}에 있습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`,
    })
  }

  // ── 의견이 모이는 질문, 갈리는 질문 ──
  {
    const rows = [...row.values()], a = agreement(rows, 3), value = k => a.cats.find(c => pool.categories[c.category] === k), where = value('웹툰 및 웹소설 플랫폼'), what = value('웹툰')
    if (!where || !what) throw new Error('견줄 분야가 없습니다.')
    const ASK = ['webtoon-best-general', 'webtoons-best-general', 'ecommerce-best-general-2', 'chocolates-offer-quality-price-ko', 'travel-countries-best-general-2', 'tv-kdramas-best-general-6'].map(k => row.get(k) ?? row.get(`entertainment-${k}`)).map(r => ({ r, ...focus(r.said) }))
    const word = f => (f.n === f.of ? `${f.of}곳 모두 「${f.groups[0].name}」` : f.n === 1 ? `${f.of}곳이 모두 다른 답` : `${f.groups.length}가지로 갈림`)
    add('agree', 'AI의 의견은 언제 모이고 언제 갈릴까?', `질문 ${a.total}개의 첫 추천을 견줬어요.`)
    page({
      path: '/agree/', next: ['/guide/', '/steady/', '/twin/'], title: '어디서 볼지는 한목소리, 무엇을 볼지는 제각각: AI 6곳의 의견이 갈리는 질문', h1: 'AI의 의견은 언제 모이고 언제 갈릴까?', crumbs: [['찾은 것', '/insights/']],
      desc: `AI 6곳의 첫 추천을 질문 ${a.total}개에서 견줬습니다. 웹툰 앱은 평균 ${pct(where.value)}가 같은 이름을 먼저 말했고, 웹툰 작품은 ${pct(what.value)}였습니다. ${day(FIXED)} 주 측정, 출처 GenRank.com.`,
      lead: '같은 질문을 AI 여섯 곳에 했어요. 어떤 질문에는 모두 같은 이름을 먼저 말하고, 어떤 질문에는 여섯이 다 달라요.',
      card: { id: 'agree', small: `${short(FIXED)} 주 · 질문 ${a.total}개`, text: 'AI의 의견은 언제 모이고 언제 갈릴까?', note: `모두 같은 질문 ${a.all}개, 모두 다른 질문 ${a.none}개` },
      body: `<section class="guess" hidden><h2>모였을까요, 갈렸을까요?</h2><ol class="sort">${ASK.map(f => `<li data-same="${f.n / f.of >= 0.5 ? 1 : 0}" data-word="${esc(word(f))}"><p>${esc(f.r.text)}</p><span><button type="button" value="1">모였다</button><button type="button" value="0">갈렸다</button></span><small></small></li>`).join('')}</ol><p class="say" role="status"></p>${SKIP}</section>
<div class="told"><section><h2>어디서 볼지는 모이고, 무엇을 볼지는 갈려요</h2><p>웹툰을 볼 앱을 물으면 평균 ${pct(where.value)}가 같은 이름을 먼저 말해요. 볼 만한 웹툰을 물으면 ${pct(what.value)}로 뚝 떨어져요.</p><ul class="bars"><li><span>웹툰 앱</span><i style="--w:${where.value}"></i><b>${pct(where.value)}</b><small>질문 ${where.of}개</small></li><li><span>웹툰 작품</span><i style="--w:${what.value}"></i><b>${pct(what.value)}</b><small>질문 ${what.of}개</small></li></ul></section>
<section><h2>여섯 곳의 첫 추천이 겹친 정도</h2><ul class="bars">${a.cats.map(c => `<li><span><a href="/c/${c.category}/">${esc(pool.categories[c.category])}</a></span><i style="--w:${c.value}"></i><b>${pct(c.value)}</b><small>질문 ${c.of}개</small></li>`).join('')}</ul><p class="hint">질문이 세 개 이상인 분야만 실었어요. 여섯 곳이 모두 다르면 17%, 모두 같으면 100%예요.</p></section>
<section><h2>질문 ${a.total}개 가운데</h2><ul><li>모두 같은 이름부터 말한 질문은 ${a.all}개예요.</li><li>모두 다른 이름부터 말한 질문은 ${a.none}개예요.</li></ul></section>
<section><h2>그래서 어떻게 보면 좋을까요</h2><p>표의 위쪽에는 앱과 플랫폼이 많고, 아래쪽에는 작품과 먹을거리가 많아요. 의견이 갈리는 질문에서는 AI 하나의 추천을 정답처럼 받아들이기보다 여러 곳의 답을 후보로 모아 보세요.</p></section></div>
${script(`  ${press}
  const items = [...guess.querySelectorAll('.sort li')]; let right = 0, done = 0
  items.forEach(li => { const both = [...li.querySelectorAll('button')]; both.forEach(b => { b.onclick = () => {
    const ok = b.value === li.dataset.same
    on(both, b); both.forEach(x => { x.disabled = true })
    li.querySelector('small').textContent = (ok ? '맞혔어요. ' : '아쉬워요. ') + li.dataset.word
    right += ok; done++
    if (done === items.length) show(items.length + '개 중 ' + right + '개를 맞혔어요!')
    else line.textContent = li.querySelector('small').textContent
  } }) })`)}`,
      source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${day(FIXED)}에 시작한 주</li><li><b>겹친 정도:</b> 같은 이름을 가장 먼저 말한 AI 수 ÷ 답한 AI 수. 다섯 곳 이상이 답한 질문 ${a.total}개만 세고 분야마다 평균 냈습니다. 맞히기에서는 절반 이상 겹치면 「모였다」입니다.</li><li><b>조심할 점:</b> AI들이 말한 이름이 충분히 겹쳐 게임으로 만들 수 있던 질문만 골랐습니다. 전체 질문보다 의견이 모인 쪽으로 치우쳐 있습니다. 상품 이름을 자세히 적은 답은 같은 브랜드여도 다른 이름으로 셉니다.</li><li>분야 이름을 누르면 질문마다의 답과 원문이 있습니다. 세는 코드는 ${ext(`${CODE}/src/findings.ts`, 'src/findings.ts')}에 있습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`,
    })
  }

  // ── 정시 운항률을 물었더니 ──
  {
    const slug = 'travel-airlines-best-general', r = row.get(slug), { asOf, period, provider, url, also, grades } = JSON.parse(readFileSync('data/records/ontime.json', 'utf8'))
    const by = grouped(r.said, also), RANK = ['A++', 'A+', 'A', 'B++', 'B+', 'B', 'C++', 'C+', 'C', 'D++', 'D+', 'D'], n = k => by.get(k) ?? 0
    const link = k => brand(FIXED, slug, [k, ...(also[k] ?? [])].find(x => r.said.some(l => l?.includes(x))) ?? k).replace(/>[^<]*<\/a>$/, `>${esc(k)}</a>`)
    const best = Object.keys(grades).filter(k => grades[k] === 'A++'), said = Object.keys(grades).filter(n).sort((a, b) => n(b) - n(a) || RANK.indexOf(grades[a]) - RANK.indexOf(grades[b])), out = [...by].filter(([k]) => !grades[k]).sort((a, b) => b[1] - a[1]), often = out.filter(x => x[1] >= 3), of = r.said.filter(l => l?.length).length
    const silent = best.find(k => !n(k)), OPTIONS = [silent, '대한항공', '제주항공', '델타항공', '싱가포르항공', '터키항공'].sort((a, b) => a.localeCompare(b, 'ko'))
    add('on-time', '제시간에 뜨는 항공사, AI와 정부 평가는 같을까?', `국내에 취항하는 ${Object.keys(grades).length}곳의 등급과 견줬어요.`)
    page({
      path: '/on-time/', next: [['/c/services-travel-airlines/', '항공사 질문마다 AI가 한 답'], '/guide/', '/agree/'], title: '정시 운항률 높은 항공사를 AI 6곳에 묻고 국토교통부 등급과 견줬다', h1: '제시간에 뜨는 항공사, AI와 정부 평가는 같을까?', crumbs: [['찾은 것', '/insights/']],
      desc: `「${r.text}」에 AI ${of}곳이 말한 항공사를 국토교통부의 ${period} 운항 신뢰성 등급과 견줬습니다. 최고 등급 A++는 ${best.length}곳입니다. ${day(FIXED)} 주 측정, 출처 GenRank.com.`,
      lead: `「${esc(r.text)}」는 정부가 등급을 매기는 드문 질문이에요. AI ${of}곳의 답을 국토교통부의 ${period} 평가와 나란히 놓아 봤어요.`,
      card: { id: 'on-time', small: `${short(FIXED)} 주 · AI와 국토교통부`, text: '제시간에 뜨는 항공사, AI와 정부 평가는 같을까?', note: '최고 등급을 받은 항공사를 맞혀 보세요' },
      body: `<section class="guess" hidden><h2>먼저 맞혀 보세요</h2><p>이 가운데 국제선 운항 신뢰성에서 최고 등급 A++를 받은 곳은 어디일까요?</p><p class="weeknav">${OPTIONS.map(k => `<button type="button" value="${esc(k)}" data-grade="${grades[k]}">${esc(k)}</button>`).join('')}</p><p class="say" role="status"></p>${SKIP}</section>
<div class="told"><section><h2>최고 등급 두 곳, AI는 거의 말하지 않았어요</h2><p>국제선에서 A++를 받은 곳은 ${best.map(q).join(', ')}${josa(best.at(-1), '이에요', '예요')}. ${best.map(k => `${q(k)}${josa(k, '을', '를')} 말한 AI는 ${n(k) ? `${of}곳 중 ${n(k)}곳` : '한 곳도 없었어요'}`).sort((a, b) => a.includes('한 곳도') - b.includes('한 곳도')).join('이고, ').replace(/곳$/, '곳이에요')}.</p></section>
<section><h2>AI가 말한 항공사의 등급</h2><table><thead><tr><th scope="col">항공사</th><th scope="col">말한 AI</th><th scope="col">국제선 등급</th></tr></thead><tbody>${said.map(k => `<tr><td>${link(k)}</td><td>${n(k)}곳</td><td><b class="g g${grades[k][0]}">${grades[k]}</b></td></tr>`).join('')}</tbody></table></section>
<section><h2>평가표에 없는 항공사도 많았어요</h2><p>${often.map(([k, c]) => `${q(k)} ${c}곳`).join(', ')}이 말했지만 이 평가에는 없어요. 국내 평가는 우리나라에 취항하는 항공사를 다루는데, AI는 세계 순위에 나오는 이름을 섞어 답했기 때문으로 보여요.</p><p class="hint">표에 없는 다른 이름: ${out.filter(x => x[1] < 3).map(([k]) => esc(k)).join(', ')}</p></section>
<section><h2>그래서 어떻게 물으면 좋을까요</h2><p>질문에 기준을 넣어 보세요. "우리나라에서 출발하는 국제선", "2026년 상반기", "국토교통부 평가"처럼 어디의 언제 이야기인지 적으면 답과 기록을 견주기 쉬워요.</p></section></div>
${script(`  ${press}
  const all = [...guess.querySelectorAll('.weeknav button')], best = ${JSON.stringify(silent)}
  all.forEach(b => { b.onclick = () => { on(all, b); show(b.value === best ? '맞혔어요! 「' + best + '」이 A++예요.' : '아쉬워요. 「' + b.value + '」은 ' + b.dataset.grade + ', 「' + best + '」이 A++예요.') } })`)}`,
      source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${day(FIXED)}에 시작한 주. ${ext(`${GENRANK}/q/${slug}`, 'GenRank.com 원문')}</li><li><b>견준 것:</b> ${ext(url, provider)}(${day(asOf)} 발표)의 국제선 운항 신뢰성 등급. 국적사 11곳과 외항사 44곳이 대상입니다. 공공누리 제1유형으로 이용합니다.</li><li><b>등급의 뜻:</b> 제시간에 운항한 비율과 오래 늦은 비율을 절반씩 본 값입니다. 정시 운항률 하나만의 순위가 아닙니다.</li><li><b>조심할 점:</b> 질문에는 나라와 기간이 없어 세계 순위나 다른 해의 자료로 답했을 수 있습니다. 등급과 다르다고 틀린 답은 아닙니다. 영어 이름과 다른 표기는 표의 이름으로 묶었습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}, ${ext(url, '국토교통부')}</p></section>`,
    })
  }

  // ── 나와 닮은 AI ──
  {
    const { week, slugs } = TWIN, asked = slugs.map(k => row.get(k)), firsts = asked.map(r => r.said.map(l => l?.[0]))
    if (firsts.some(f => f.some(x => !x))) throw new Error('/twin/에 답이 없는 AI가 있습니다.')
    const options = firsts.map(f => [...new Set(f)].sort((a, b) => a.localeCompare(b, 'ko')))
    page({
      path: '/twin/', title: `나와 가장 닮은 AI는? 질문 ${asked.length}개로 알아보기`, h1: '나와 가장 닮은 AI는?', crumbs: [['찾은 것', '/insights/']],
      desc: `여행지, 영화, 햄버거, 음악 앱까지 질문 ${asked.length}개에 답하면 AI 6곳 가운데 첫 추천이 나와 가장 많이 겹친 곳을 알려 줍니다. ${day(week)} 주 측정, 출처 GenRank.com.`,
      lead: `질문 ${asked.length}개에 내 취향대로 골라 보세요. 같은 질문에 맨 먼저 같은 이름을 말한 AI를 찾아 드려요.`,
      card: { id: 'twin', small: `질문 ${asked.length}개, 1분`, text: '나와 가장 닮은 AI는?', note: 'AI 6곳의 실제 답과 견줘요' },
      body: `<section class="guess" hidden><p class="step"></p><h2 tabindex="-1"></h2><p class="weeknav choices"></p><p class="say" role="status"></p></section>
<section class="match" hidden><p class="faces"></p><h2 tabindex="-1"></h2><p class="same"></p><ul class="bars"></ul><p><button type="button" class="play" id="send">친구에게 보내기</button></p><p><a class="save" id="save" download="나와-닮은-AI.png" hidden>결과 그림 저장</a></p><p class="hint" id="sent" role="status"></p><p class="weeknav"><button type="button" id="again">다시 고르기</button><a href="/">AI 눈치게임 하러 가기</a><a href="/insights/">다른 이야기 보기</a></p></section>
<div class="told"><section><h2>AI마다 맨 먼저 말한 이름</h2>${asked.map((r, i) => `<h3>${ask(r)}</h3><ul class="cards firsts">${options[i].map(o => `<li data-pick="${esc(o)}">${brand(week, r.slug, o)} <small>${firsts[i].flatMap((x, k) => (x === o ? [esc(NAMES[k])] : [])).join(', ')}</small></li>`).join('')}</ul>`).join('')}</section></div>
<script>
(() => {
  const $ = s => document.querySelector(s), guess = $('.guess'), match = $('.match'), told = $('.told'), asked = ${JSON.stringify(asked.map(r => r.text)).replace(/</g, '\\u003c')}, options = ${JSON.stringify(options).replace(/</g, '\\u003c')}, firsts = ${JSON.stringify(firsts).replace(/</g, '\\u003c')}, names = ${JSON.stringify(NAMES)}
  ${twins.toString()}
  let picks = [], file = null
  /** 결과를 정사각형 그림으로 그린다. 기기 안에서만 그리고 올리지 않는다. */
  const draw = async (top, n) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), F = 'Galmuri11, sans-serif'
    c.width = c.height = 1080
    await Promise.all(['400', '700'].map(w => document.fonts.load(w + ' 48px Galmuri11', '닮은 AI'))).catch(() => {})
    const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h) }
    box(0, 0, 1080, 1080, '#5b3126'); box(48, 48, 984, 984, '#3b211c'); box(60, 60, 960, 960, '#fbe9c3'); box(60, 60, 960, 12, '#fff8e2')
    const write = (text, y, size, color, bold) => { do { g.font = (bold ? '700 ' : '') + size + 'px ' + F } while (g.measureText(text).width > 880 && (size -= 4) > 24); g.fillStyle = color; g.textAlign = 'center'; g.fillText(text, 540, y) }
    write('나와 가장 닮은 AI는?', 180, 60, '#b8322c', true)
    g.imageSmoothingEnabled = false
    const size = top.length > 3 ? 180 : top.length > 1 ? 250 : 330
    const bots = await Promise.all(top.map(x => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = '/art/robot-' + x.k + '-up.webp' })))
    bots.forEach((b, i) => { const s = size / Math.max(b.naturalWidth, b.naturalHeight), w = b.naturalWidth * s, h = b.naturalHeight * s; g.drawImage(b, 540 - (top.length * (size + 20) - 20) / 2 + i * (size + 20) + (size - w) / 2, 400 - h / 2, w, h) })
    top.length > 1 ? top.forEach((x, i) => write(names[x.k], 660 + i * 56 - top.length * 14, 48, '#3b211c', true)) : write(names[top[0].k], 680, 84, '#3b211c', true)
    write(asked.length + '문제 가운데 ' + n + '번 같은 답', top.length > 2 ? 850 : 790, 48, '#1f5a50', true)
    write('당신은 어느 AI와 닮았나요?', 900, 40, '#3b211c')
    write('ai-nunchi-game.hyunolike.dev/twin', 954, 32, '#6b4f40'); write('${day(week)} 주 답변, 출처: GenRank.com', 996, 28, '#6b4f40')
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png'))
    return blob && new File([blob], 'twin.png', { type: 'image/png' })
  }
  const next = focus => {
    const i = picks.length
    if (i === asked.length) return end()
    guess.hidden = false; match.hidden = true; told.hidden = true
    guess.querySelector('.step').textContent = (i + 1) + ' / ' + asked.length
    const h = guess.querySelector('h2'), box = guess.querySelector('.choices')
    h.textContent = asked[i]; box.textContent = ''
    options[i].forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o; b.onclick = () => { picks.push(o); next(true) }; box.append(b) })
    if (focus) h.focus()
  }
  const end = () => {
    const all = twins(picks, firsts), top = all.filter(x => x.top), who = top.map(x => names[x.k]).join(', ')
    guess.hidden = true; match.hidden = false; told.hidden = false
    match.querySelector('.faces').innerHTML = top.map(x => '<img src="/art/robot-' + x.k + '-up.webp" alt="" width="96" height="88">').join('')
    const h = match.querySelector('h2'); h.textContent = top.length > 1 ? '똑같이 닮은 AI가 ' + top.length + '곳이에요: ' + who : who + ', 나와 가장 닮았어요'
    match.querySelector('.same').textContent = asked.length + '문제 가운데 ' + all[0].n + '번 같은 이름을 먼저 말했어요.' + (all.filter(x => x.n === all[0].n).length > top.length ? ' 횟수가 같은 AI 가운데 남들이 덜 말한 답까지 겹친 곳이에요.' : '')
    match.querySelector('.bars').innerHTML = all.map(x => '<li><span>' + names[x.k] + '</span><i style="--w:' + x.n / asked.length + '"></i><b>' + x.n + '번</b></li>').join('')
    told.querySelectorAll('.firsts').forEach((ul, i) => ul.querySelectorAll('li').forEach(li => li.classList.toggle('picked', li.dataset.pick === picks[i])))
    $('#sent').textContent = ''
    // 보내기를 누르기 전에 그려 둔다. 누른 뒤에 기다리면 브라우저가 공유창을 막을 수 있다.
    const save = $('#save'), mine = picks
    file = null; save.hidden = true
    draw(top, all[0].n).then(f => { if (!f || mine !== picks) return; if (save.href) URL.revokeObjectURL(save.href); file = f; save.href = URL.createObjectURL(f); save.hidden = false }).catch(() => {})
    $('#send').onclick = async () => {
      const text = '나와 가장 닮은 AI는 ' + who + '! ' + asked.length + '문제 가운데 ' + all[0].n + '번 같은 답이었어요. 당신은?', url = '${SITE}/twin/'
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { text: text + ' ' + url, files: [file] } : { text, url })
        else { await navigator.clipboard.writeText(text + ' ' + url); $('#sent').textContent = '복사했어요. 친구에게 붙여 넣으세요.' }
      } catch (e) { if (e.name !== 'AbortError') $('#sent').textContent = '보내지 못했어요. 주소를 복사해 보내 주세요: ' + url }
    }
    h.focus()
  }
  $('#again').onclick = () => { picks = []; next(true) }
  next(false)
})()
</script>`,
      source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${day(week)}에 시작한 주</li><li><b>닮은 정도:</b> 내가 고른 이름과 AI가 맨 먼저 말한 이름이 같은 횟수입니다. 횟수가 같으면 다른 AI가 덜 말한 답이 겹친 쪽을 앞에 놓고, 그래도 같으면 모두 보여 줍니다. 보기는 모두 어느 AI의 첫 대답이고, AI마다 한 질문에 하나씩만 맞습니다. 그래서 길게 답하는 AI가 유리하지 않습니다.</li><li><b>조심할 점:</b> 재미로 보는 결과입니다. 한 번씩 물은 답이라 AI의 성격이나 품질을 뜻하지 않고, 다른 주에 물으면 결과가 달라질 수 있습니다.</li><li>고른 것은 저장하거나 보내지 않습니다. 결과 그림도 이 기기에서 그립니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`,
    })
  }

  // ── 모아 보기 ──
  const films = JSON.parse(readFileSync('data/films.json', 'utf8')), million = JSON.parse(readFileSync('src/million.json', 'utf8'))
  add('gap', `AI의 한국 영화 최고작에는 ${films.gap.years}년이 비어 있었다`, '영화인 240명이 뽑은 100편과 견줬어요.')
  add('tongues', '묻는 말을 바꾸면 명작도 바뀐다', '같은 질문을 영어, 일본어, 한국어로 물었어요.')
  add('million', `천만 한국 영화 ${million.films.length}편, AI는 몇 편이나 말했을까`, '영화진흥위원회 관객 기록과 견줬어요.')
  page({
    path: '/insights/', title: 'AI 6곳의 답에서 찾은 것: 맞혀 보고 확인하기', h1: 'AI 답에서 찾은 것',
    desc: 'AI 6곳의 추천은 얼마나 자주 바뀌고, 언제 의견이 갈리고, 공공 기록과는 얼마나 다를까요? 먼저 맞혀 보고 실제 데이터로 확인하는 글 모음입니다. 출처 GenRank.com.',
    lead: 'AI의 추천은 얼마나 믿고 참고하면 좋을까요? 먼저 맞혀 보고 실제 데이터로 확인해 보세요.',
    card: { id: 'insights', small: 'AI 6곳의 실제 답', text: 'AI 답에서 찾은 것', note: '먼저 맞혀 보고 확인하는 이야기' },
    body: `<a class="twin" href="/twin/"><span>${[0, 1, 2, 3, 4, 5].map(bot).join('')}</span><b>나와 가장 닮은 AI는?</b><small>질문 ${TWIN.slugs.length}개로 알아봐요</small></a>
<section><h2>고를 때 쓰기</h2><ul class="cards"><li><h3><a href="/map/">안 본 영화 지도</a></h3><p>본 영화를 지우면 AI의 답을 어디부터 읽을지 알려 드려요. AI가 말하지 않은 흥행작도 있어요.</p></li><li><h3><a href="/guide/">분야별 AI 추천 사용법</a></h3><p>한 곳에만 물어봐도 될지 분야마다 정리했어요.</p></li></ul></section>
<section><h2>맞혀 보고 확인하기</h2><ul class="cards">${list.map(x => `<li><h3><a href="/${x.id}/">${esc(x.name)}</a></h3><p>${esc(x.about)}</p></li>`).join('')}</ul></section>
<section><h2>매주 새로 나와요</h2><ul class="cards"><li><h3><a href="/weekly/">이번 주 AI의 답은 얼마나 달라졌을까</a></h3><p>새 측정이 나올 때마다 다시 세요.</p></li><li><h3><a href="/questions/">질문마다 AI 6곳의 답 보기</a></h3><p>AI가 말한 순서와 원문을 볼 수 있어요.</p></li></ul></section>`,
    source: `<section class="source"><h2>출처</h2><ul><li>AI의 답은 ${ext(GENRANK, 'GenRank.com')}이 매주 AI 6곳에 물어 공개한 것입니다. 측정 주와 원문은 글마다 적었습니다.</li><li>견준 기록은 국토교통부, 영화진흥위원회, 한국영상자료원에서 왔습니다.</li><li>이름이 많이 나왔다는 뜻이며 품질이나 순위가 아닙니다. <a href="/about-data/">계산식과 한계</a></li></ul></section>`,
  })
}
