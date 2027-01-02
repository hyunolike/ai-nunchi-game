// 빌드한 dist에 검색으로 읽을 수 있는 정적 페이지, 공유 그림, sitemap, 도전장용 데이터를 더한다.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { focus, pairs, profiles, splits } from '../src/insight.ts'
import { GUIDE, GUIDES } from '../src/guide.ts'
import { abroad, others } from '../src/lang.ts'
import { crowdBox, pickSpot, spotBox } from '../src/spot.ts'
import { eraseBox } from '../src/erase.ts'
import { titlePages } from './title-pages.mjs'
import { mapPage } from './map-page.mjs'
import { titlePath, titlesOf } from './titles.mjs'
import { counts, find, rare, saidBy } from '../src/million.ts'
import { question } from '../src/rules.ts'
import { askedBox, sampleBox } from '../src/sample.ts'
import { josa } from '../src/words.ts'
import { changed, kept, pool, rowsOf, spots, weekly, weeks } from './facts.mjs'
import { insightPages } from './insight-pages.mjs'
import { advice, guidePage, tag } from './guide-page.mjs'
import { guide } from '../src/findings.ts'
import { doorsBox } from '../src/doors.ts'
import { first } from '../src/slam-home.ts'
import { first as shelf } from '../src/office-home.ts'
import { drawCard } from './og.mjs'

const SITE = 'https://ai-nunchi-game.hyunolike.dev', GENRANK = 'https://www.genrank.com/ko-kr'
const LATEST = weeks.at(-1), SHORT = ['Claude', 'Gemini', 'GPT-6', '구글', '네이버', '브리핑']
const NAMES = weekly(LATEST).models.map(m => m.name)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const out = (path, text) => { mkdirSync(dirname(`dist/${path}`), { recursive: true }); writeFileSync(`dist/${path}`, text) }
const ext = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`
const day = w => `${Number(w.slice(0, 4))}년 ${Number(w.slice(5, 7))}월 ${Number(w.slice(8))}일`
const short = w => `${Number(w.slice(5, 7))}/${Number(w.slice(8))}`
const q = s => `「${esc(s)}」`
const bot = k => `<img src="/art/robot-${k}.webp" alt="" width="36" height="33" loading="lazy">`
const ai = k => `<span class="ai">${bot(k)}${esc(NAMES[k])}</span>`
const names = (n, a, b) => `${q(n)}${josa(n, a, b)}`
const playable = new Set(JSON.parse(readFileSync('src/data.json', 'utf8')).questions.map(x => x.slug))

const rows = Object.fromEntries(weeks.map(w => [w, rowsOf(w)]))
const now = rows[LATEST], bySlug = Object.fromEntries(weeks.map(w => [w, new Map(rows[w].map(r => [r.slug, r]))]))
const slugOf = (week, slug, name) => Object.values(weekly(week).questions[slug]?.answers ?? {}).flatMap(a => a ?? []).find(e => e.n === name)?.s
const brand = (week, slug, name) => { const s = slugOf(week, slug, name); return s ? ext(`${GENRANK}/e/${encodeURIComponent(s)}`, esc(name)) : esc(name) }
const ask = row => `<a href="/q/${row.slug}/">${esc(row.text)}</a>`
const count = said => { const m = new Map(); for (const l of said) l?.forEach(n => m.set(n, (m.get(n) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]) }

const pages = [], cards = []
/** 글 끝에서 권하는 다음 글. 이름은 여기 한곳에서 정한다. */
const NEXT = { '/insights/': 'AI 답에서 찾은 것 모두 보기', '/guide/': '분야별 AI 추천 사용법', '/twin/': '나와 가장 닮은 AI는?', '/steady/': '같은 AI에게 한 주 뒤 다시 물으면?', '/agree/': 'AI의 의견은 언제 모이고 언제 갈릴까?', '/on-time/': '제시간에 뜨는 항공사, AI와 정부 평가는 같을까?', '/map/': '안 본 영화 지도', '/gap/': 'AI의 한국 영화 최고작에서 비어 있는 시절', '/tongues/': '묻는 말을 바꾸면 명작도 바뀐다', '/million/': '천만 한국 영화, AI는 몇 편이나 말했을까', '/weekly/': '이번 주 AI의 추천은 얼마나 달라졌을까', '/questions/': 'AI에게 물은 질문 모두 보기' }
const PLAY = ['/', 'AI가 말하지 않은 영화로 로봇 여섯 잡기']
/** 페이지 하나. 데이터가 있는 페이지는 source로 측정 주와 원문을 꼭 밝힌다. */
function page({ path, title, desc, h1, lead = '', body, crumbs = [], source = '', canonical = path, card, index = true, head = '', next = [], play = PLAY }) {
  const url = SITE + canonical, og = `/og/${encodeURIComponent(card.id)}.png`
  if (!cards.some(c => c.id === card.id)) cards.push(card)
  const trail = [['첫 화면', '/'], ...crumbs, [h1, path]]
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url, inLanguage: 'ko', image: SITE + og, isPartOf: { '@type': 'WebSite', name: 'AI 눈치게임', url: `${SITE}/` }, ...(card.based ? { isBasedOn: card.based } : {}) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + to })) },
  ]
  out(`${decodeURIComponent(path.slice(1))}index.html`, `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="AI 눈치게임">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(card.text)}">
<meta name="twitter:card" content="summary_large_image">
${head}<meta name="theme-color" content="#4a2c22">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css">
<link rel="stylesheet" href="/pages.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="top"><a class="logo" href="/">AI 눈치게임</a><nav aria-label="주요 메뉴"><a href="/insights/">찾은 것</a><a href="/weekly/">주간</a><a href="/questions/">질문</a><a href="/about-data/">데이터</a></nav></header>
<main>
<nav class="crumbs" aria-label="현재 위치">${trail.slice(0, -1).map(([n, to]) => `<a href="${to}">${esc(n)}</a>`).join(' › ')}</nav>
<article>
<h1>${esc(h1)}</h1>
${lead ? `<p class="lead">${lead}</p>` : ''}
${body}
${next.length ? `<section class="next"><h2>이어서 보기</h2><ul>${next.map(x => (typeof x === 'string' ? [x, NEXT[x]] : x)).map(([to, name]) => `<li><a href="${to}">${esc(name)}</a></li>`).join('')}</ul></section>` : ''}
${source}
</article>
</main>
<footer><a class="play" href="${play[0]}">${esc(play[1])}</a><p>${ext(GENRANK, 'GenRank.com')} 데이터로 만든 웹 게임입니다. GenRank.com의 순위나 의견이 아닙니다.</p></footer>
</body>
</html>
`)
  if (index && canonical === path) pages.push(path)
}

const source = ({ week, what, links, extra = '' }) => `<section class="source"><h2>출처와 세는 법</h2><ul>
<li><b>측정 주:</b> ${day(week)}에 시작한 주${week === LATEST ? '' : ' (지난 데이터)'}</li>
<li><b>표본:</b> ${what}</li>
<li><b>원문:</b> ${links}</li>${extra}
<li>같은 브랜드의 여러 표기를 묶고 답이 아닌 이름을 뺀 뒤 AI 눈치게임이 센 값입니다. 이름이 많이 나왔다는 뜻이며 품질이나 순위가 아닙니다.</li>
<li>AI마다 한 질문에 한 주 한 번 물은 답이라 우연히 달라질 수 있습니다. <a href="/about-data/">계산식과 한계</a></li>
</ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`

// ── 질문 ──
const catName = k => pool.categories[k]
function finding(row) {
  const f = focus(row.said), [most, second] = count(row.said)
  const first = f.n > 1 ? `답한 AI ${f.of}곳 중 ${f.n}곳이 ${names(f.groups[0].name, '을', '를')} 가장 먼저 말했어요.` : `답한 AI ${f.of}곳이 가장 먼저 말한 이름이 모두 달랐어요.`
  const top = !second || most[1] > second[1] ? `가장 많은 AI가 말한 이름은 ${q(most[0])}, ${most[1]}곳입니다.` : `${q(most[0])}, ${names(second[0], '을', '를')} 비롯해 ${count(row.said).filter(c => c[1] === most[1]).length}개 이름이 ${most[1]}곳씩에서 나왔습니다.`
  return `${first} ${top}`
}
const plain = html => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))

const table = (row, week) => `<div class="scroll"><table class="order"><caption>AI 6곳이 말한 이름과 순서</caption><thead><tr><th scope="col">AI</th><th scope="col">말한 순서</th></tr></thead><tbody>${row.said.map((l, k) => `<tr><th scope="row">${ai(k)}</th><td>${l?.length ? `<ol>${l.map(n => `<li>${brand(week, row.slug, n)}</li>`).join('')}</ol>` : `<span class="none">${l ? '답변에 브랜드 이름이 없음' : '답변 없음'}</span>`}</td></tr>`).join('')}</tbody></table></div>`

const paged = titlesOf(), news = changed(LATEST)
for (const row of now) {
  const f = focus(row.said), seen = Object.entries(news.seen[row.slug] ?? {}), prev = news.prev
  const diff = (news.firsts ?? []).flatMap((x, k) => x.list.filter(m => m.slug === row.slug).map(m => ({ k, ...m })))
  const near = now.filter(r => r.category === row.category && r.slug !== row.slug), works = paged.filter(t => t.where.some(w => w.slug === row.slug))
  const lead = finding(row)
  page({
    path: `/q/${row.slug}/`, title: `${row.text} AI 6곳의 답 비교 (${short(LATEST)} 주)`, h1: row.text,
    desc: `「${row.text}」 ${plain(lead)} ${day(LATEST)} 주 측정, 출처 GenRank.com.`, lead,
    crumbs: [['질문', '/questions/'], [catName(row.category), `/c/${row.category}/`]],
    next: [[`/c/${row.category}/`, `${catName(row.category)}, AI에게 어떻게 물으면 좋을까`], '/twin/'], play: playable.has(row.slug) ? [`/play/?q=${row.slug}`, '이 질문으로 AI와 겨루기'] : PLAY,
    card: { id: `q-${row.slug}`, small: `${short(LATEST)} 주 · AI 6곳에 물었더니`, text: row.text, note: plain(f.n > 1 ? `${f.of}곳 중 ${f.n}곳이 먼저 말한 이름은?` : `${f.of}곳의 첫 대답이 모두 달랐다!`), based: `${GENRANK}/q/${row.slug}` },
    body: `${playable.has(row.slug) ? `<p><a class="play" href="/play/?q=${row.slug}">이 질문으로 AI와 겨루기</a></p>` : ''}
<section><h2>AI마다 무엇을 먼저 말했나</h2>${table(row, LATEST)}</section>
<section><h2>가장 먼저 말한 이름</h2><ul class="bars">${f.groups.map(g => `<li><span>${brand(LATEST, row.slug, g.name)}</span><i style="--w:${g.ais.length / f.of}"></i><b>${g.ais.length}곳</b><small>${g.ais.map(k => SHORT[k]).join(', ')}</small></li>`).join('')}</ul></section>
${news.weeks.length > 1 && seen.length ? `<section><h2>최근 ${news.weeks.length}주 동안 몇 곳이 말했나</h2><div class="scroll"><table class="weeks"><caption>답변에 이름이 나온 AI 수 / 답한 AI 수</caption><thead><tr><th scope="col">이름</th>${news.weeks.map(w => `<th scope="col">${short(w)}</th>`).join('')}</tr></thead><tbody>${seen.map(([n, cells]) => `<tr><th scope="row">${brand(LATEST, row.slug, n)}</th>${cells.map(c => (c ? `<td class="h${Math.round(c[1] ? c[0] / c[1] * 4 : 0)}">${c[0]}/${c[1]}</td>` : '<td>-</td>')).join('')}</tr>`).join('')}</tbody></table></div></section>` : ''}
${diff.length ? `<section><h2>지난주와 첫 대답이 달랐던 AI</h2><ul class="moves">${diff.map(m => `<li>${ai(m.k)} <span>${brand(prev, row.slug, m.from)} → ${brand(LATEST, row.slug, m.to)}</span></li>`).join('')}</ul></section>` : ''}
${works.length ? `<section><h2>이 답에 나온 작품</h2><ul class="list">${works.map(t => `<li><a href="${titlePath(t.s)}">${esc(t.name)}</a> <small>모두 답 ${t.answers}개</small></li>`).join('')}</ul></section>` : ''}
${near.length ? `<section><h2>${esc(catName(row.category))}의 다른 질문</h2><ul class="list">${near.map(r => `<li>${ask(r)}</li>`).join('')}</ul></section>` : ''}`,
    source: source({ week: LATEST, what: `질문 1개를 AI 6곳에 한 번씩 물어 이름을 말한 답 ${f.of}개`, links: `${ext(`${GENRANK}/q/${row.slug}`, '이 질문의 AI 답변 원문')}, ${ext(`${GENRANK}/c/${row.category}`, `${esc(catName(row.category))} 분야`)}. 브랜드 이름을 누르면 GenRank.com의 브랜드 페이지로 갑니다.` }),
  })
}

// ── 분야 ──
const guides = guide(now, kept()), tips = new Map(guides.map(g => [g.category, g]))
const cats = Object.keys(pool.categories).map(k => ({ k, name: catName(k), rows: now.filter(r => r.category === k) })).filter(c => c.rows.length)
for (const { k, name, rows: list } of cats) {
  const seen = new Map()
  let answers = 0
  for (const r of list) for (const l of r.said) if (l?.length) { answers++; for (const n of l) seen.set(n, { n: (seen.get(n)?.n ?? 0) + 1, slug: seen.get(n)?.slug ?? r.slug }) }
  const top = [...seen].sort((a, b) => b[1].n - a[1].n).slice(0, 10), apart = splits(list)[0]
  const lead = `질문 ${list.length}개에 AI 6곳이 한 답 ${answers}개에서 가장 자주 나온 이름은 ${q(top[0][0])}, ${top[0][1].n}번입니다.${apart ? ` 첫 대답이 가장 갈린 질문은 ${q(apart.row.text)}로, ${apart.of}곳이 ${apart.groups.length}가지 이름을 먼저 말했어요.` : ''}`
  page({
    path: `/c/${k}/`, title: `${name} AI 추천 비교: AI 6곳이 말한 브랜드 (${short(LATEST)} 주)`, h1: `${name}, AI 6곳은 뭐라고 했을까`, desc: `${plain(lead)} 출처 GenRank.com.`, lead,
    next: ['/guide/', '/agree/'], play: list.some(x => playable.has(x.slug)) ? [`/play/?q=${list.find(x => playable.has(x.slug)).slug}`, '이 분야 질문으로 AI와 겨루기'] : PLAY,
    crumbs: [['질문', '/questions/']], card: { id: `c-${k}`, small: `${short(LATEST)} 주 · AI 추천 비교`, text: name, note: `질문 ${list.length}개, 답 ${answers}개에서 찾은 이름`, based: `${GENRANK}/c/${k}` },
    body: `${tips.has(k) ? `<section><h2>이 분야, AI에게 물을 때</h2><p>${tag(tips.get(k))}</p>${advice(tips.get(k))}</section>\n` : ''}<section><h2>질문마다 첫 대답</h2><ul class="cards">${list.map(r => { const f = focus(r.said); return `<li><h3>${ask(r)}</h3><p>${f.groups.map(g => `${brand(LATEST, r.slug, g.name)} ${g.ais.length}곳`).join(' · ')}</p></li>` }).join('')}</ul></section>
<section><h2>자주 나온 이름</h2><ul class="bars">${top.map(([n, x]) => `<li><span>${brand(LATEST, x.slug, n)}</span><i style="--w:${x.n / answers}"></i><b>${x.n}번</b><small>답 ${answers}개 중</small></li>`).join('')}</ul></section>`,
    source: source({ week: LATEST, what: `질문 ${list.length}개, 이름이 있는 답 ${answers}개`, links: `${ext(`${GENRANK}/c/${k}`, `GenRank.com ${esc(name)} 분야`)}, ${list.map(r => ext(`${GENRANK}/q/${r.slug}`, esc(r.text))).join(', ')}` }),
  })
}

// ── 주간 분석 ──
const pct = x => `${Math.round(x * 100)}%`
function weeklyPage(week, path, canonical) {
  const list = rows[week], prev = weeks[weeks.indexOf(week) - 1], ps = profiles(list), pr = pairs(list).filter(p => p.of >= 30), sp = splits(list)
  const news = changed(week), row = new Map(list.map(r => [r.slug, r])), moves = (news.moves ?? []).slice(0, 10).map(m => ({ ...m, row: row.get(m.slug) }))
  const answers = list.reduce((n, r) => n + r.said.filter(l => l?.length).length, 0), compared = (news.firsts ?? []).map((x, k) => ({ k, ...x })).filter(x => x.of >= 30)
  const firstTurn = compared.reduce((n, a) => n + a.changed, 0), firstOf = compared.reduce((n, a) => n + a.of, 0), unsure = compared.reduce((n, a) => n + a.unsure, 0)
  const steady = [...compared].sort((a, b) => a.changed / a.of - b.changed / b.of)
  const lead = firstOf ? `AI의 첫 추천은 ${firstOf}번 가운데 ${firstTurn}번(${pct(firstTurn / firstOf)})이 지난주와 달랐어요.` : `질문 ${list.length}개에 AI가 한 답 ${answers}개를 모았습니다.${prev ? ' 이번에는 지난주와 견주지 못했어요. 지난주 답변의 원문이 남아 있지 않아, 이름이 정말 바뀌었는지 확인할 수 없었기 때문이에요.' : ''}`
  const best = moves[0], split = sp.find(x => x.row.slug !== best?.row.slug), top3 = [
    best && `${q(best.row.text)}에서 ${q(best.name)}${josa(best.name, '을', '를')} 말한 AI가 ${best.from}곳에서 ${best.to}곳으로 ${best.to > best.from ? '늘었어요' : '줄었어요'}.`,
    steady.length > 1 && `첫 추천이 가장 덜 달라진 곳은 ${esc(NAMES[steady[0].k])}(${pct(steady[0].changed / steady[0].of)}), 가장 많이 달라진 곳은 ${esc(NAMES[steady.at(-1).k])}(${pct(steady.at(-1).changed / steady.at(-1).of)})예요.`,
    split && `첫 추천이 가장 갈린 질문은 ${q(split.row.text)}예요. ${split.of}곳이 ${split.groups.length}가지 이름을 먼저 말했어요.`,
  ].filter(Boolean)
  const move = m => `<li><b class="${m.to > m.from ? 'up' : 'down'}">${m.from}곳 → ${m.to}곳</b> <span>${brand(m.to ? week : prev, m.row.slug, m.name)} <small>${link(m.row)}, ${m.of}곳 비교</small></span></li>`
  const link = r => (bySlug[LATEST].has(r.slug) ? ask(r) : esc(r.text))
  page({
    path, canonical, title: `${firstOf ? '주간 AI 추천 변화' : '주간 AI 추천'} (${day(week)} 주)`, h1: firstOf ? `${short(week)} 주, AI의 추천은 얼마나 달라졌을까` : `${short(week)} 주, AI는 무엇을 추천했을까`, desc: `${plain(lead)} ${plain(top3[0] ?? '')} ${day(week)} 주 측정, 출처 GenRank.com.`, lead, next: ['/steady/', '/guide/', '/twin/'],
    crumbs: path === '/weekly/' ? [] : [['주간 분석', '/weekly/']], card: { id: `w-${week}`, small: `${day(week)} 주`, text: firstOf ? `AI의 첫 추천, 일주일 만에 ${pct(firstTurn / firstOf)}가 달랐다` : '주간 AI 추천 분석', note: `질문 ${list.length}개 · AI 답 ${answers}개` },
    body: `<nav class="weeknav" aria-label="다른 주">${weeks.map(w => (w === week ? `<b>${short(w)}</b>` : `<a href="/weekly/${w}/">${short(w)}</a>`)).join('')}</nav>
<section><h2>이번 주 소식 ${top3.length === 1 ? '한' : top3.length === 2 ? '두' : '세'} 줄</h2><ol class="news">${top3.map(x => `<li>${x}</li>`).join('')}</ol></section>
${moves.length ? `<section><h2>말한 AI 수가 크게 달라진 이름</h2><p>두 주 모두 답한 AI만 견주어 3곳 이상 차이 나고, 답변 원문에서도 확인된 이름입니다.</p><ul class="moves">${moves.slice(0, 5).map(move).join('')}</ul>${moves.length > 5 ? `<details><summary>나머지 ${moves.length - 5}개 보기</summary><ul class="moves">${moves.slice(5).map(move).join('')}</ul></details>` : ''}</section>` : ''}
${compared.length ? `<section><h2>첫 대답이 달라진 횟수</h2><ul class="bars">${steady.map(a => `<li><span>${ai(a.k)}</span><i style="--w:${a.changed / a.of}"></i><b>${a.changed}/${a.of}</b><small>${pct(a.changed / a.of)}</small></li>`).join('')}</ul>${unsure ? `<p class="hint">표기만 바뀐 것인지 원문으로 가릴 수 없던 ${unsure}번은 뺐습니다.</p>` : ''}</section>` : ''}
<section><h2>AI마다 다른 말버릇</h2><div class="scroll"><table class="traits"><thead><tr><th scope="col">AI</th><th scope="col">한 번에 말한 이름</th><th scope="col">다수와 같은 첫 이름</th><th scope="col">혼자만 말한 이름</th></tr></thead><tbody>${ps.map(p => `<tr><th scope="row">${ai(p.k)}</th>${p.answered ? `<td>평균 ${p.length.toFixed(1)}개<small>답 ${p.answered}개</small></td><td><span class="n">${p.follow}/${p.judged}</span><small>${p.judged ? pct(p.follow / p.judged) : '-'}</small></td><td><span class="n">${p.lone}/${p.names}</span><small>${pct(p.lone / p.names)}</small></td>` : '<td colspan="3">이 주에는 재지 않음</td>'}</tr>`).join('')}</tbody></table></div><p class="hint">이름을 많이 말하는 AI일수록 혼자 말한 이름도 많아지기 쉽습니다.</p></section>
${pr.length ? `<section><h2>가장 닮은 AI, 가장 다른 AI</h2><ul class="pairs">${[['가장 닮은 둘', pr[0]], ['가장 다른 둘', pr.at(-1)]].map(([t, p]) => `<li><h3>${t}</h3><p>${ai(p.a)} ${ai(p.b)}</p><p>앞의 세 이름이 평균 <b>${pct(p.value)}</b> 겹침 <small>둘 다 답한 질문 ${p.of}개</small></p></li>`).join('')}</ul></section>` : ''}
<section><h2>첫 대답이 가장 갈린 질문</h2><ul class="list">${sp.slice(0, 5).map(s => `<li>${link(s.row)} <small>${s.of}곳이 ${s.groups.length}가지</small></li>`).join('')}</ul></section>
<section><h2>첫 대답이 가장 모인 질문</h2><ul class="list">${[...sp].sort((a, b) => b.n / b.of - a.n / a.of || b.of - a.of || a.row.slug.localeCompare(b.row.slug)).slice(0, 5).map(s => `<li>${link(s.row)} <small>${s.of}곳 중 ${s.n}곳이 ${brand(week, s.row.slug, s.groups[0].name)}</small></li>`).join('')}</ul></section>`,
    source: source({ week, what: `${cats.length}개 분야의 질문 ${list.length}개, 이름이 있는 답 ${answers}개${prev && firstOf ? `. 견준 앞 주는 ${day(prev)}` : ''}`, links: `질문마다 GenRank.com 원문이 있습니다. <a href="/questions/">질문 모아 보기</a>`, extra: `\n<li>질문은 ${day('2026-12-20')} 주에 AI들이 말한 이름이 충분히 겹쳐 게임으로 만들 수 있던 것만 골랐습니다. 그래서 전체 질문보다 의견이 모인 쪽으로 치우쳐 있고, AI 전체의 성격을 대표하지 않습니다.</li>` }),
  })
}
for (const w of weeks) weeklyPage(w, `/weekly/${w}/`)
weeklyPage(LATEST, '/weekly/', `/weekly/${LATEST}/`)

// ── 질문 목록과 데이터 설명 ──
const history = slug => weeks.filter(w => bySlug[w].has(slug)).length
const FIND = `<div class="find" hidden><label for="find">질문 찾기</label><input id="find" type="search" placeholder="라면, 여행, 드라마" autocomplete="off"><label for="jump">분야로 가기</label><select id="jump"><option value="">분야를 골라 주세요</option>${cats.map(c => `<option value="${c.k}">${esc(c.name)}</option>`).join('')}</select><p role="status"></p></div>
<script>
addEventListener('DOMContentLoaded', () => {
  const box = document.querySelector('.find'), find = box.querySelector('input'), jump = box.querySelector('select'), line = box.querySelector('p'), parts = [...document.querySelectorAll('section[id^="c-"]')]
  box.hidden = false
  const plain = s => s.toLowerCase().replace(/\\s/g, '')
  const show = () => {
    const word = plain(find.value); let n = 0
    parts.forEach(part => {
      const all = plain(part.querySelector('h2').textContent).includes(word), items = [...part.querySelectorAll('li')]
      items.forEach(li => { li.hidden = !(all || plain(li.querySelector('a').textContent).includes(word)); n += !li.hidden })
      part.hidden = items.every(li => li.hidden)
    })
    line.textContent = !word ? '' : n ? '질문 ' + n + '개를 찾았어요.' : '찾는 질문이 없어요. 다른 낱말로 찾아보세요.'
  }
  find.oninput = show
  jump.onchange = () => { if (!jump.value) return; find.value = ''; show(); const to = document.getElementById('c-' + jump.value); to.scrollIntoView(); to.querySelector('a').focus({ preventScroll: true }) }
  show()
})
</script>
`
page({
  path: '/questions/', title: `AI에게 물은 질문 ${now.length}개와 AI 6곳의 답`, h1: `AI에게 물은 질문 ${now.length}개`, desc: `라면, 항공사, 웹툰, 모바일 게임까지 ${cats.length}개 분야 질문 ${now.length}개에 AI 6곳이 무엇을 먼저 말했는지 비교합니다. 출처 GenRank.com.`,
  lead: `궁금한 질문을 고르면 AI 6곳이 말한 순서를 볼 수 있어요. 「${weeks.length}주 기록」처럼 표시한 질문은 그동안의 변화도 보여요.`, next: ['/guide/', '/insights/'], card: { id: 'questions', small: 'AI 6곳의 답 비교', text: `AI에게 물은 질문 ${now.length}개`, note: `${cats.length}개 분야` },
  body: FIND + cats.map(c => `<section id="c-${c.k}"><h2><a href="/c/${c.k}/">${esc(c.name)}</a></h2><ul class="list">${c.rows.map(r => `<li>${ask(r)} ${history(r.slug) > 1 ? `<small class="long">${history(r.slug)}주 기록</small> ` : ''}<small>${ext(`${GENRANK}/q/${r.slug}`, '원문')}</small></li>`).join('')}</ul></section>`).join('\n'),
  source: source({ week: LATEST, what: `질문 ${now.length}개를 AI 6곳에 한 번씩`, links: `질문마다 붙은 「원문」을 누르면 ${ext(GENRANK, 'GenRank.com')}의 그 질문으로 갑니다.` }),
})
page({
  path: '/about-data/', title: '데이터와 계산식: AI 눈치게임', h1: '데이터를 어디서 받아 어떻게 세나요', desc: 'AI 눈치게임이 GenRank.com API에서 받는 데이터, 점수와 집중도 계산식, 고른 기준과 한계를 설명합니다.',
  next: ['/insights/', '/guide/', '/questions/'],
  lead: '점수와 분석은 모두 GenRank.com이 매주 AI 6곳에 물어 공개한 답변에서 나옵니다. 지어낸 값은 없습니다.', card: { id: 'about', small: 'AI 눈치게임', text: '데이터를 어디서 받아 어떻게 세나요', note: '출처 GenRank.com' },
  body: `<section><h2>받는 데이터</h2><ul><li><code>GET /runs</code>: 새 측정이 끝났는지 확인합니다.</li><li><code>GET /questions/results</code>: 이번 주 질문의 AI별 답변, 나온 이름과 순서를 받습니다.</li><li><code>GET /questions/{slug}/results?week=</code>: 지난 주의 같은 질문을 받습니다.</li></ul><p>AI 6곳은 ${NAMES.map(esc).join(', ')}입니다. 가지고 있는 주는 ${weeks.map(day).join(', ')}입니다.</p></section>
<section><h2>질문을 고른 기준</h2><p>${cats.length}개 분야에서 AI들이 말한 이름이 충분히 겹친 질문만 골랐습니다. 이름이 겹쳐야 눈치 싸움이 되기 때문입니다. 병원, 법률, 금융처럼 판단이 조심스러운 분야는 넣지 않았습니다. 그래서 이 질문들은 전체를 대표하지 않습니다.</p></section>
<section><h2>게임 점수</h2><ul><li>별 = 그 이름을 말한 AI 수</li><li>혼자 고르면 별 × 2, 겹치면 별 ÷ 고른 사람 수(버림, 최소 1점)</li><li>마지막 판은 모두 2배, 꽝을 고르면 그 판은 0점</li><li>로봇은 그 AI가 실제로 말한 순서대로, 아직 열리지 않은 딱지를 고릅니다. 내가 멈추거나 꽝을 뽑아도 세 번째 차례까지 마저 고릅니다.</li><li>엿보기는 한 게임에 한 번, 로봇 하나가 그 판의 딱지를 말한 순서를 보여 줍니다.</li><li>꽝은 답변 원문 어디에도, 한글과 영어 어떤 표기로도 나오지 않은 이름입니다.</li><li>"답을 다 알았다면" 점수는 내가 고를 수 있던 모든 순서를 같은 규칙으로 돌려 본 최고점입니다.</li></ul></section>
<section><h2>분석 계산식</h2><ul><li><b>첫 대답 집중도</b> = 같은 이름을 가장 먼저 말한 AI 수 ÷ 이름을 말한 AI 수</li><li><b>닮은 정도</b> = 두 AI의 앞 세 이름 중 겹치는 수 ÷ 합친 수. 둘 다 답한 질문의 평균</li><li><b>다수와 같은 첫 이름</b> = 나머지 AI가 가장 많이 먼저 말한 이름과 같은 횟수 ÷ 다수가 있는 질문 수</li><li><b>혼자만 말한 이름</b> = 그 질문에서 그 AI만 말한 이름 수 ÷ 그 AI가 말한 이름 수</li><li><b>주별 변화</b> = 두 주 모두 답한 같은 AI, 같은 질문만 비교. GenRank.com이 같은 이름을 주마다 다른 표기로 기록한 경우가 있어, 두 주의 답변 원문에서 다시 찾아 확인된 것만 씁니다.</li></ul></section>
<section><h2>한계</h2><ul><li>AI마다 한 질문에 한 주 한 번 물은 답입니다. 다시 물으면 달라질 수 있어 작은 차이에 뜻을 두지 않습니다.</li><li>별과 분석은 GenRank.com이 답변에서 뽑은 이름을 셉니다. "아마존 앱"처럼 더 자세한 이름으로 뽑히면 "아마존"에 세지 않으므로, 원문에서 글자를 직접 찾은 수와 다를 수 있습니다.</li><li>같은 브랜드의 여러 표기를 손으로 묶었습니다. 묶지 못한 이름이 있을 수 있습니다.</li><li>이름이 나왔다는 것은 추천이나 품질을 뜻하지 않습니다.</li></ul></section>
<section><h2>새 데이터가 오지 않으면</h2><p>새 측정이 끝나면 만든 사람이 직접 받아 검사한 뒤 올립니다. 응답이 없거나 비었거나 답이 모자라면 저장하지 않습니다. 게임은 마지막으로 확인된 주의 데이터로 이어지고, 늦어지면 화면 아래에 알립니다.</p></section>`,
  source: `<section class="source"><p>출처: ${ext(GENRANK, 'GenRank.com')} · 만든 방법과 코드: ${ext('https://github.com/hyunolike/ai-nunchi-game', 'GitHub')}</p></section>`,
})

// ── 묻는 말에 따라 달라지는 답. 첫 작품은 scripts/tongues.mjs가 답변 원문에서 찾는다. ──
const tongues = JSON.parse(readFileSync('data/tongues.json', 'utf8'))
{
  const { week, models, asked, changed, questions } = tongues, [drama] = questions, short3 = models.map(m => m.split(' ')[0])
  const WORDS = { en: ['영어', 'en-us'], ja: ['일본어', 'ja-jp'], ko: ['한국어', 'ko-kr'] }, langs = Object.keys(WORDS)
  const same = f => new Set(f).size === 1
  // 첫 화면에서 이미 보여 준 AI의 답은 문제로 내지 않는다.
  const shown = drama.firsts.findIndex(f => new Set(f).size === 3), three = drama.firsts.findIndex((f, k) => k !== shown && f[0] !== f[2])
  const table = r => `<section class="tongue"><h2>${esc(r.topic)}</h2><table><caption>답에 맨 먼저 나온 작품</caption><thead><tr><th scope="col">AI</th>${langs.map(l => `<th scope="col">${WORDS[l][0]}</th>`).join('')}</tr></thead><tbody>${r.firsts.map((f, k) => `<tr${same(f) ? '' : ' class="moved"'}><th scope="row">${esc(short3[k])}</th>${same(f) ? `<td colspan="3">셋 다 ${q(f[0])}</td>` : f.map(n => `<td>${esc(n)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="hint">원문: ${langs.map(l => ext(`https://www.genrank.com/${WORDS[l][1]}/q/${r.asked[l].slug}`, WORDS[l][0])).join(', ')}</p></section>`
  const moved = r => r.firsts.filter(f => !same(f)).length, all = questions.filter(r => moved(r) === models.length).map(r => r.topic), none = questions.filter(r => !moved(r)).map(r => r.topic)
  page({
    path: '/tongues/', crumbs: [['찾은 것', '/insights/']], next: ['/gap/', '/twin/', '/guide/'], title: `언어만 바꿔 물어도 AI의 첫 추천은 ${asked}번 중 ${changed}번 달랐다`, h1: '묻는 말을 바꾸면 명작도 바뀐다',
    desc: `드라마, 영화, 만화의 역대 최고작을 같은 AI에게 영어, 일본어, 한국어로 물었습니다. ${asked}번 중 ${changed}번은 맨 먼저 말한 작품이 달랐습니다. ${day(week)} 주 측정, 출처 GenRank.com.`,
    lead: `같은 AI에게 역대 최고작을 세 언어로 물었어요. ${asked}번 중 ${changed}번은 언어만 바꿔도 맨 먼저 말한 작품이 달랐어요.`,
    card: { id: 'tongues', small: `${short(week)} 주 · 같은 AI에게 세 언어로`, text: '묻는 말을 바꾸면 명작도 바뀐다', note: `${asked}번 중 ${changed}번은 첫 추천이 달랐다` },
    body: `<section class="guess" hidden><h2>먼저 맞혀 보세요</h2><p>${esc(short3[three])}에게 한국 드라마 최고작을 영어로 물었더니 ${q(drama.firsts[three][0])}이라고 했어요. 한국어로 물으면 무엇을 먼저 말했을까요?</p><p class="weeknav">${[...new Set(drama.firsts.flat())].sort().map(n => `<button type="button" value="${esc(n)}">${esc(n)}</button>`).join('')}</p><p class="hint" role="status"></p></section>
<div class="told"><section><h2>영어로는 한마음, 한국어로는 제각각</h2><p>한국 드라마 최고작을 영어로 물으면 세 AI가 모두 ${q(drama.firsts[0][0])}부터 말했어요. 한국어로 물으면 ${drama.firsts.map((f, k) => `${esc(short3[k])}는 ${q(f[2])}`).join(', ')}로 모두 달랐어요.</p><p>일곱 분야 가운데 세 AI가 모두 답을 바꾼 것은 ${all.join(', ')}이고, 아무도 바꾸지 않은 것은 ${none.join(', ')}이에요.</p></section>
${questions.map(table).join('\n')}</div>
<p><a class="play" href="/play/?together">친구와 AI의 답 맞히기</a></p>
<script>
// 스크립트가 켜져 있을 때만 답을 가리고 먼저 맞히게 한다.
(() => {
  const guess = document.querySelector('.guess'), told = document.querySelector('.told'), line = guess.querySelector('.hint'), answer = ${JSON.stringify(drama.firsts[three][2])}
  guess.hidden = false; told.hidden = true
  guess.querySelectorAll('button').forEach(b => { b.onclick = () => {
    guess.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b))
    line.textContent = (b.value === answer ? '맞혔어요! ' : '아쉬워요. ') + '답은 「' + answer + '」이에요.'
    told.hidden = false
  } })
})()
</script>`,
    source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${day(week)}에 시작한 주. 세 언어 모두 같은 주의 답입니다.</li><li><b>물은 것:</b> 뜻이 같은 질문 ${questions.length}개를 ${models.map(esc).join(', ')}에게 세 언어로 한 번씩 물은 답 ${asked * 3}개입니다.</li><li><b>첫 작품만 본 이유:</b> 영어 답이 가장 길어서, 말한 작품의 수를 견주면 언어가 아니라 답의 길이를 재게 됩니다.</li><li><b>세는 법:</b> 답변 본문에 맨 먼저 나온 작품을 견줍니다. 본문 대신 GenRank가 매긴 1위로 견줘도 ${changed}번으로 같습니다. 세는 코드는 ${ext('https://github.com/hyunolike/ai-nunchi-game/blob/main/scripts/tongues.mjs', 'scripts/tongues.mjs')}에 있습니다.</li><li><b>뺀 것:</b> Google의 두 검색 AI는 저장된 답에서 목록이 빠진 것이 있어 견주지 않았습니다.</li><li><b>조심할 점:</b> 한 번씩 물은 답이라 같은 언어로 다시 물어도 달라질 수 있습니다. 한국어 질문을 일주일 뒤 다시 물었을 때도 첫 이름의 31%가 달랐으므로, 차이가 모두 언어 때문이라고 말할 수는 없습니다. 작품의 순위나 품질을 뜻하지 않습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`,
  })
}

// ── 한국 영화 최고작에서 비어 있는 시절. scripts/films.mjs가 센다. ──
const films = JSON.parse(readFileSync('data/films.json', 'utf8'))
{
  const { week, slug, models, gap, inCanon, films: said, later, canon } = films, KMDB = 'https://www.kmdb.or.kr/eng/list/detail/242/0003'
  const first = Math.min(...Object.keys(canon)), last = Math.max(...said.map(f => f[1])), x = y => (y - first) * 4 + 4, mid = (x(gap.from) + x(gap.to) + 3) / 2, wide = x(last) + 8
  const marks = (year, n, up, name) => `<g><title>${year}년: ${esc(name)}</title>${Array.from({ length: n }, (_, i) => `<rect x="${x(year)}" y="${up ? 78 - i * 10 : 118 + i * 10}" width="3" height="9"/>`).join('')}</g>`
  const byYear = Map.groupBy(said, f => f[1])
  const strip = `<svg class="years" viewBox="0 0 ${wide} 182" role="img" aria-label="${first}년부터 ${last}년까지의 연도 띠. AI가 말한 작품은 ${gap.from - 1}년까지 나오다가 ${gap.to + 1}년부터 다시 나옵니다.">
<rect class="hole" x="${x(gap.from) - 1}" y="26" width="${gap.years * 4 + 1}" height="62"/>
<text x="4" y="16">AI ${models}곳이 말한 ${said.length}편</text><text class="none" x="${mid}" y="64" text-anchor="middle">${gap.years}년 동안 0편</text>
<g class="ai-row">${[...byYear].map(([y, list]) => marks(y, list.length, true, list.map(f => f[0]).join(', '))).join('')}</g>
<path d="M4 89.5H${wide - 4}M4 115.5H${wide - 4}"/><text class="tick" x="4" y="108">${first}</text><text class="tick" x="${x(gap.from)}" y="108">${gap.from}</text><text class="tick" x="${x(gap.to) + 3}" y="108" text-anchor="end">${gap.to}</text><text class="tick" x="${wide - 4}" y="108" text-anchor="end">${last}</text>
<g class="canon-row">${Object.entries(canon).map(([y, n]) => marks(Number(y), n, false, `100선 ${n}편`)).join('')}</g><text x="4" y="176">영화인 240명이 뽑은 100편</text></svg>`
  page({
    path: '/gap/', crumbs: [['찾은 것', '/insights/']], next: ['/map/', '/million/', '/tongues/'], title: `AI ${models}곳이 꼽은 한국 영화 최고작에는 ${gap.years}년이 비어 있었다`, h1: `AI의 한국 영화 최고작에는 ${gap.years}년이 비어 있었다`,
    desc: `역대 최고의 한국 영화를 AI ${models}곳에게 물었더니 ${gap.from}~${gap.to}년 작품이 하나도 없었습니다. 영화인 240명이 뽑은 100선에는 ${inCanon}편이 있습니다. ${day(week)} 주 측정, 출처 GenRank.com.`,
    lead: `AI가 말한 작품은 ${gap.from - 1}년 「오발탄」에서 ${gap.to + 1}년 「살인의 추억」으로 건너뛰어요. 그 사이 영화는 AI가 말한 ${said.length}편 중 0편, 영화인 240명이 뽑은 100편 중에서는 ${inCanon}편이에요. 그런데 한 주 뒤에는 답이 조금 달라졌어요.`,
    card: { id: 'gap', small: `${short(week)} 주 · AI ${models}곳의 답`, text: `AI의 한국 영화 최고작에는 ${gap.years}년이 비어 있었다`, note: `AI 0편, 전문가 100선에는 ${inCanon}편` },
    body: `${strip}
<div><section><h2>전문가의 100편에서는 ${inCanon}편이 그 시절 영화</h2><p>영화인들은 절반이 넘는 ${inCanon}편을 그 ${gap.years}년에서 골랐어요. 100선의 6위 「바보들의 행진」(1975), 공동 8위 「8월의 크리스마스」(1998), 10위 「돼지가 우물에 빠진 날」(1996)이 모두 여기에 있어요. 「서편제」와 「쉬리」, 「공동경비구역 JSA」도 마찬가지예요.</p><p>${day(week)} 주에 Claude와 GPT-6, 구글은 답변에서 이 100선을 직접 근거로 들었어요. 그런데도 빈칸에 있는 작품은 하나도 말하지 않았어요.</p></section>
<section><h2>한 주 뒤 다시 물었더니 ${later.films.length}편이 나왔어요</h2><p>${day(later.week)} 주에는 AI ${later.said}곳이 이 시절 영화를 말했어요. 모두 합쳐 ${later.of}편 중 ${later.films.length}편이에요. 빈칸은 줄었지만, 100편 중 ${inCanon}편인 전문가 목록과는 여전히 차이가 커요.</p><ul class="list">${later.films.map(([n, y, k]) => `<li>${brand(later.week, slug, n)} (${y}) <small>AI ${k}곳</small></li>`).join('')}</ul></section>
<section><h2>${day(week)} 주에 AI가 말한 ${said.length}편</h2><table><thead><tr><th scope="col">연도</th><th scope="col">작품</th><th scope="col">말한 AI</th></tr></thead><tbody>${said.map(([n, y, k], i) => `${y > gap.to && said[i - 1]?.[1] < gap.from ? `<tr class="hole"><td colspan="3">${gap.from}~${gap.to}년: 없음</td></tr>` : ''}<tr><td>${y}</td><td>${brand(week, slug, n)}</td><td>${k}곳</td></tr>`).join('')}</tbody></table></section></div>
<p><a class="play" href="/play/?together">친구와 AI의 답 맞히기</a></p>`,
    source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${day(week)}에 시작한 주</li><li><b>물은 것:</b> 「역대 최고의 한국 영화는?」을 AI ${models}곳에 한 번씩 물은 답입니다. ${ext(`${GENRANK}/q/${slug}`, 'GenRank.com 원문')}</li><li><b>견준 것:</b> 한국영상자료원 ${ext(KMDB, '한국영화 100선(2024)')}. 1934~2022년에 나온 영화가 대상이고, 연도는 그 목록의 제작 연도입니다.</li><li><b>세는 법:</b> 같은 작품은 한 번만 세고, 이웃한 두 작품 사이에서 가장 오래 비어 있는 기간을 찾습니다. 세는 코드는 ${ext('https://github.com/hyunolike/ai-nunchi-game/blob/main/scripts/films.mjs', 'scripts/films.mjs')}에 있습니다.</li><li><b>그대로 견줄 수 없는 점:</b> AI는 한 곳이 2~10편만 말했고 100선은 100편입니다. AI가 그 시절 영화를 모른다는 뜻이 아닙니다.</li><li><b>한 주의 답입니다:</b> 11월 29일 주에는 Claude와 Gemini의 답변에 「8월의 크리스마스」와 「박하사탕」이 나왔고, ${day(later.week)} 주에도 이 시절 영화가 ${later.films.length}편 나왔습니다. 다시 물으면 달라질 수 있습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}, ${ext(KMDB, '한국영상자료원 KMDb')}</p></section>`,
  })
}

// ── 천만 한국 영화 25편과 AI의 답. 측정 주를 고정한다. 영화 목록은 scripts/records.mjs가 받은 기록이다. ──
{
  const week = '2026-12-20', { slug, films: all, asOf, provider, url } = JSON.parse(readFileSync('src/million.json', 'utf8')), { questions, models } = JSON.parse(readFileSync(`data/weeks/${week}.json`, 'utf8'))
  const q = questions[slug], said = models.map(m => q.answers[m.id]?.map(x => x.n) ?? null), n = counts(all, said), by = saidBy(all, said), of = n.filter(x => x !== null).length
  const order = models.map((m, k) => ({ name: m.name, k })).filter(m => n[m.k] !== null).sort((a, b) => n[b.k] - n[a.k]), top = order[0], low = order.at(-1), miss = all[rare(all, said, all.map((_, i) => i))], missed = by[all.indexOf(miss)].length
  const man = v => `${Math.floor(v / 10000).toLocaleString('ko-KR')}만`, nameOf = i => { const said = Object.values(q.answers).flatMap(l => l ?? []).find(x => find(all, x.n) === i); return said ? brand(week, slug, said.n).replace(esc(said.n), esc(all[i].name)) : esc(all[i].name) }
  page({
    path: '/million/', crumbs: [['찾은 것', '/insights/']], next: ['/map/', '/gap/', '/guide/'], play: ['/play/?million', '나는 몇 편? 90초 도전'], title: `천만 한국 영화 ${all.length}편, AI ${of}곳은 몇 편이나 말했을까`, h1: `천만 한국 영화 ${all.length}편, AI ${of}곳은 몇 편이나 말했을까`,
    desc: `「${q.text}」를 AI ${of}곳에 물어 영화진흥위원회 기록과 견줬습니다. ${top.name}는 ${n[top.k]}편, ${low.name}은 ${n[low.k]}편을 말했습니다. ${day(week)} 주 측정, 출처 GenRank.com.`,
    lead: `같은 질문인데 많이 말한 AI는 ${n[top.k]}편, 적게 말한 AI는 ${n[low.k]}편이었어요. ${man(miss.value)} 명이 본 「${esc(miss.name)}」${josa(miss.name, '을', '를')} 말한 AI는 ${of}곳 중 ${missed}곳뿐이에요.`,
    card: { id: 'million', small: `${short(week)} 주 · AI ${of}곳의 답`, text: `천만 한국 영화 ${all.length}편, AI는 몇 편이나 말했을까`, note: `많게는 ${n[top.k]}편, 적게는 ${n[low.k]}편` },
    body: `<div><section><h2>AI마다 말한 편수</h2><ul class="bars">${order.map(m => `<li><span>${esc(m.name)}</span><i style="--w:${n[m.k] / all.length}"></i><b>${n[m.k]}편</b></li>`).join('')}</ul></section>
<p><a class="play" href="/play/?million">나는 몇 편? 90초 도전</a></p>
<section><h2>천만 한국 영화 ${all.length}편</h2><table><thead><tr><th scope="col">영화</th><th scope="col">관객</th><th scope="col">말한 AI</th></tr></thead><tbody>${all.map((f, i) => `<tr><td>${nameOf(i)} (${f.year})</td><td>${man(f.value)}</td><td>${by[i].length}곳</td></tr>`).join('')}</tbody></table></section></div>`,
    source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> ${day(week)}에 시작한 주</li><li><b>물은 것:</b> 「${esc(q.text)}」를 AI ${of}곳에 한 번씩 물은 답입니다. ${ext(`${GENRANK}/q/${slug}`, 'GenRank.com 원문')}</li><li><b>견준 것:</b> ${ext(url, provider)}에서 누적 관객이 천만 명을 넘은 한국 영화. ${day(asOf)}에 확인했습니다.</li><li><b>세는 법:</b> 「광해」와 「광해, 왕이 된 남자」처럼 같은 영화의 다른 이름은 한 편으로 셉니다. 함께 나온 외국 영화와 천만을 넘지 않은 영화는 세지 않았습니다. 세는 코드는 ${ext('https://github.com/hyunolike/ai-nunchi-game/blob/main/src/million.ts', 'src/million.ts')}에 있습니다.</li><li><b>조심할 점:</b> 질문은 전부 말해 달라는 뜻이 아닙니다. 검색 AI는 짧게 답하는 편이라 편수가 적다고 그 영화를 모른다는 뜻은 아닙니다. 한 번씩 물은 답이라 다시 물으면 달라질 수 있습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}, ${ext(url, provider)}</p></section>`,
  })
}

guidePage({ page, ext, day, esc, guides, catName, week: LATEST, weeks, GENRANK })
insightPages({ page, ext, brand, day, short, esc, q, bot, ai, ask, NAMES, GENRANK, SITE })

// ── 소개 영상. README와 같은 파일을 복사해 쓴다. 영상을 새로 찍으면 측정 주와 장면 시각도 맞춘다. ──
const FILM_WEEK = '2026-12-27', YOUTUBE = 'https://www.youtube.com/shorts/I7Z7453vM-w'
mkdirSync('dist/video', { recursive: true })
for (const f of ['intro.mp4', 'intro.jpg']) copyFileSync(`docs/images/${f}`, `dist/video/${f}`)
page({
  path: '/video/', title: '소개 영상: AI 눈치게임', h1: 'AI 눈치게임 소개 영상', desc: 'AI 6곳이 말하지 않은 영화를 날려 로봇 여섯을 잡는 모습을 33초 영상으로 소개합니다.',
  lead: 'AI가 말하지 않은 영화로 로봇 여섯을 잡아요. 33초면 다 볼 수 있어요.', card: { id: 'video', small: '33초 소개 영상', text: 'AI가 말하지 않은 영화로 로봇 여섯 잡기', note: '실제 게임 화면' },
  head: `<meta property="og:video" content="${SITE}/video/intro.mp4">
<meta property="og:video:type" content="video/mp4">
<meta property="og:video:width" content="1280">
<meta property="og:video:height" content="720">
`,
  body: `<video class="film" src="/video/intro.mp4" poster="/video/intro.jpg" width="1280" height="720" controls playsinline preload="metadata" aria-label="AI 눈치게임 소개 영상">이 브라우저에서는 영상을 재생할 수 없습니다.</video>
<button class="play sound" type="button" hidden>소리 켜고 처음부터 보기</button>
<p class="hint">소리를 꺼도 자막으로 볼 수 있어요. 휴대폰에 꽉 차는 세로 영상은 ${ext(YOUTUBE, 'YouTube에서 보기')}</p>
<script>
// 브라우저는 소리 없는 영상만 저절로 재생하게 둔다. 움직임 줄이기를 켰거나 재생이 막히면 멈춘 채 둔다.
(() => {
  const film = document.querySelector('.film'), sound = document.querySelector('.sound')
  sound.onclick = () => { film.muted = false; film.currentTime = 0; film.play() }
  film.onvolumechange = () => { sound.hidden = !film.muted }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  film.muted = true
  film.play().catch(() => { if (film.paused) film.muted = false })
})()
</script>
<section><h2>영상에 나오는 장면</h2><ul><li>AI 6곳이 말하지 않은 영화를 누르면 로봇에게 날아가고, 그 영화의 관객 수가 대미지가 돼요</li><li>AI가 말한 영화를 고르면 말한 AI 수만큼 반격당해요</li><li>관객 상위 한국 영화 100편 중 61편은 질문 6개에서 AI 6곳이 말하지 않았어요</li><li>잡은 로봇 수에 따라 카드와 엠블럼을 얻어요. 영상은 답을 아는 채로 한 판이에요</li></ul></section>`,
  source: `<section class="source"><h2>출처</h2><ul><li>실제 게임 화면을 찍었고, 음악과 효과음은 직접 만들었습니다.</li><li>영상 속 AI 답변의 측정 주: ${day(FILM_WEEK)}. 출처: ${ext(GENRANK, 'GenRank.com')}, 영화진흥위원회 역대 박스오피스</li></ul></section>`,
})

// ── 작품 ──
mapPage({ page, ext, ai, esc, q, short, day, GENRANK })
titlePages({ page, ext, source, ai, esc, q, short, day, catName, LATEST, GENRANK, NAMES })

// ── 첫 화면에도 스크립트 없이 읽을 내용을 넣는다. 게임이 켜지면 바뀐다. ──
const spot = pickSpot(spots(LATEST), playable)
const home = readFileSync('dist/play/index.html', 'utf8'), slot = '<main id="app"></main>'
const top = readFileSync('dist/index.html', 'utf8')
for (const x of [home, top]) if (!x.includes(slot)) throw new Error('게임 자리가 없는 첫 화면이 있습니다.')
out('index.html', top.replace(slot, () => `<main id="app">${first(JSON.parse(readFileSync('data/slam.json', 'utf8')))}</main>`))
const office = readFileSync('dist/office/index.html', 'utf8'); if (!office.includes(slot)) throw new Error('탕비실 채우기에 선반 자리가 없습니다.')
out('office/index.html', office.replace(slot, () => `<main id="app">${shelf(JSON.parse(readFileSync('data/office.json', 'utf8')))}</main>`))
pages.push('/office/'); cards.push({ id: 'office', small: '신입의 첫 간식 주문', text: '탕비실 채우기', note: '절반 이상이 빼면 탈락' })
// 시험판 주소로 온 사람도 첫 화면으로 보낸다. 기록은 같은 기기의 같은 칸을 쓴다.
out('lab/slam.html', `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/"><title>로봇 여섯 잡기</title><a href="/">로봇 여섯 잡기로 가기</a></html>`)
// 쓰는 언어의 문제 묶음을 미리 받게 해서, 언어를 나누어도 첫 화면이 늦어지지 않게 한다.
const MARKS = { ko: 'apps:', en: 'korea:', ja: 'anime:' }, packs = readdirSync('dist/assets').filter(f => /^data.*\.js$/.test(f))
const packOf = lang => { const f = packs.filter(f => readFileSync(`dist/assets/${f}`, 'utf8').slice(0, 2000).includes(MARKS[lang])); if (f.length !== 1) throw new Error(`${lang} 문제 묶음을 찾지 못했습니다: ${packs}`); return `<link rel="modulepreload" crossorigin href="/assets/${f[0]}">\n</head>` }
const JP_FONT = html => html.replaceAll('pretendardvariable-dynamic-subset.min.css', 'pretendardvariable-jp-dynamic-subset.min.css')
/** 한국어가 아닌 언어판의 첫 HTML. 게임이 켜지기 전에도 그 언어로 읽을 수 있게 한다. */
const WORLDS = {
  en: {
    locale: 'en_US', at: 'en-us', name: 'AI Nunchi Game', title: 'AI Nunchi Game: do you know K-pop better than AI?', html: h => h,
    desc: 'Six AIs were asked about K-pop, anime, Hollywood and reggaeton. Guess what they said, dodge the robots and score double. A free 2-minute browser game from Korea.',
    alt: 'Five robots crowd onto BTS for 1 point while a cat has TWICE all to itself for 10',
    lead: 'Guess <b>what AIs said</b><br>about K-pop, anime and more.<br>Dodge robots, <b>score double!</b>', pick: list => `Pick a country to start: ${list.join(', ')}.`, questions: 'Questions in the game', from: week => `AI answers measured the week of ${week} · Source: `, more: 'More',
  },
  ja: {
    locale: 'ja_JP', at: 'ja-jp', name: 'AIヌンチゲーム', title: 'AIヌンチゲーム：AI6つを出し抜け！', html: JP_FONT,
    desc: 'アニメ、K-POP、グミに旅行先まで。AIが何と答えたかを当てて、ロボットとかぶらなければ点数2倍。本物のAIの回答で遊ぶ、無料の2分ゲームです。',
    alt: 'ロボット5体は「千と千尋の神隠し」に集まって1点、ねこは「AKIRA」をひとりじめして10点を取る絵',
    lead: 'AIが<b>何と答えたか</b>を当てるゲーム。<br>ロボットとかぶらなければ<b>2倍！</b>', pick: list => `${list.join('、')}から1つ選んで始めます。`, questions: 'ゲームに出る質問', from: week => `AIの回答の測定週：${week} · 出典：`, more: 'その他',
  },
}
const swap = (html, pairs) => pairs.reduce((h, [a, b]) => { if (!h.match(a)) throw new Error(`언어판에서 바꿀 곳이 없습니다: ${a}`); return h.replace(a, () => b) }, html)
const measured = {}
const played = JSON.parse(readFileSync('src/data.json', 'utf8')).questions.map(x => ({ ...question(x.text, x.answers, x.duds, x.slug), theme: x.theme, links: x.links }))
for (const [lang, w] of Object.entries(WORLDS)) {
  const game = JSON.parse(readFileSync(`src/data.${lang}.json`, 'utf8')), found = pickSpot(game.spots, new Set(game.questions.map(x => x.slug)), new Set()), site = `https://www.genrank.com/${w.at}`
  measured[`/${lang}/`] = game.week
  out(`${lang}/index.html`, w.html(swap(home, [
    ['<html lang="ko">', `<html lang="${lang}">`], [/<title>.*?<\/title>/, `<title>${w.title}</title>`], [/(?<=<meta name="description" content=").*?(?=">)/, w.desc],
    [/(?<=<link rel="canonical" href=").*?(?=">)/, `${SITE}/${lang}/`], ['ko_KR', w.locale], [/(?<=og:site_name" content=").*?(?=">)/, w.name], [/(?<=og:title" content=").*?(?=">)/, w.title], [/(?<=og:description" content=").*?(?=">)/, w.desc],
    [`${SITE}/og-play.jpg`, `${SITE}/og-${lang}.jpg`], [/(?<=og:image:alt" content=").*?(?=">)/, w.alt], ['</head>', packOf(lang)],
    [slot, `<main id="app"><section class="home"><div class="sheet"><h1>${w.name}</h1><p class="lead">${w.lead}</p><p class="lead">${w.pick(Object.values(game.themes).map(esc))}</p></div>${found ? spotBox(found, game.week, lang) : ''}<div class="sheet"><div class="guide">${GUIDES[lang]}</div></div><div class="sheet"><h2>${w.questions}</h2>${Object.entries(game.themes).map(([k, name]) => `<h3>${esc(name)}</h3><ul>${game.questions.filter(x => x.theme === k).map(x => `<li>${ext(`${site}/q/${x.slug}`, esc(x.text))}</li>`).join('')}</ul>`).join('')}</div></section><footer>${w.from(game.week)}${ext(site, 'GenRank.com')}<nav aria-label="${w.more}">${others('', lang).join('')}</nav></footer></main>`],
  ])))
  for (const week of game.weeks) out(`data/${lang}-${week}.json`, readFileSync(`src/data.${lang}.json`, 'utf8'))
}
out('play/index.html', home.replace('</head>', () => packOf('ko')).replace(slot, `<main id="app"><section class="home"><div class="sheet"><h1>AI 눈치게임</h1>${eraseBox(JSON.parse(readFileSync('data/firsts.json', 'utf8')), null)}<p class="lead"><b>아무도 안 본 영화 찾기</b><br>1명부터 4명까지 폰 하나에 손가락을 올려요. AI가 맨 먼저 권한 영화부터 한 편씩 나오고, 본 사람은 손을 떼요. 아무도 떼지 않은 영화가 오늘 볼 것이에요.</p><p class="lead"><b>손가락 눈치게임</b><br>AI 6곳이 말한 작품이 지나갈 때 손을 떼서 골라요. 로봇과 안 겹치면 두 배예요.</p><p class="lead"><b>오늘의 문제</b><br>${Object.values(pool.themes).map(esc).join(', ')} 가운데 하나를 골라 로봇 여섯과 겨뤄요.</p><p class="lead"><b>AI와 땅따먹기</b><br>60초 동안 땅을 제일 넓게 차지해요.</p><p class="lead"><b>진짜 1위 맞히기</b><br>1위가 아닌 이름을 하나씩 지워 1위만 남겨요.</p></div>${crowdBox(JSON.parse(readFileSync('data/crowd.json', 'utf8')))}${doorsBox}${sampleBox(played, LATEST, SHORT)}${spot ? spotBox(spot, LATEST) : ''}${askedBox(played, LATEST)}${abroad}<div class="sheet"><div class="guide">${GUIDE}</div></div></section><footer>AI 답변 측정 주 ${LATEST} · 출처: ${ext(GENRANK, 'GenRank.com')}<nav aria-label="더 보기"><a href="/t/">작품별로 보기</a><a href="/weekly/">이번 주 AI 분석</a><a href="/questions/">질문 모아 보기</a><a href="/about-data/">데이터와 계산식</a>${cats.map(c => `<a href="/c/${c.k}/">${esc(c.name)}</a>`).join('')}</nav></footer></main>`))

// ── 나머지 파일 ──
for (const f of readdirSync('data/games').filter(f => /^\d.*json$/.test(f))) { mkdirSync('dist/data', { recursive: true }); copyFileSync(`data/games/${f}`, `dist/data/${f}`) }
for (const f of readdirSync('data/themes').filter(f => /^\d.*json$/.test(f))) copyFileSync(`data/themes/${f}`, `dist/data/t-${f}`)
out('data/version.json', JSON.stringify({ week: LATEST, compared: Boolean(changed(LATEST).moves) }) + '\n')
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/play/', ...Object.keys(measured), ...pages].map(p => `<url><loc>${SITE}${p}</loc><lastmod>${/^\/weekly\/\d/.test(p) ? p.slice(8, 18) : measured[p] ?? LATEST}</lastmod></url>`).join('\n')}\n</urlset>\n`)
out('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)
mkdirSync('dist/og', { recursive: true })
for (const c of cards) writeFileSync(`dist/og/${c.id}.png`, drawCard(c))
for (const need of ['pages.css', 'art/robot-0.webp', 'og.jpg', 'og-play.jpg', 'og-en.jpg', 'og-ja.jpg']) if (!existsSync(`dist/${need}`)) throw new Error(`dist/${need}이 없습니다.`)
console.log(`페이지 ${pages.length}개, 공유 그림 ${cards.length}장, 주 ${weeks.length}개`)
