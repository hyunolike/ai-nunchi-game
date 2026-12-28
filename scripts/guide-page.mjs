// 분야별 AI 추천 사용법. 분야 페이지도 같은 카드를 쓴다. 기준은 docs/features/one-path/spec.md에 있다.
const pct = x => `${Math.round(x * 100)}%`
const KIND = { 모임: ['in', '의견이 모여요', '한 곳에만 물어도 다른 AI가 먼저 말하는 이름을 들을 때가 많아요. 모두가 말한다고 나에게 맞는 것은 아니니 쓰임새는 따로 확인하세요.'], 반반: ['half', '반반이에요', '두 곳 이상에 물어 겹치는 이름부터 살펴보세요.'], 갈림: ['out', '의견이 갈려요', 'AI 하나의 추천은 여러 후보 가운데 하나예요. 두세 곳에 묻고, 예산이나 쓰임새를 함께 적어 보세요.'] }
const TURN = { 같음: () => '한 주 뒤에 물어도 대체로 같은 이름이 먼저 나왔어요.', 가끔: g => `한 주 뒤에는 열 번 중 ${Math.round(g.rate * 10)}번쯤 다른 이름이 먼저 나왔어요.`, 자주: () => '한 주 뒤에는 다른 이름이 먼저 나올 때가 많았어요. 급하지 않다면 한 번 더 물어보세요.' }

export const tag = g => `<b class="k k-${KIND[g.kind][0]}">${KIND[g.kind][1]}</b>`
export const advice = g => `<p>${KIND[g.kind][2]}${g.turn ? ` ${TURN[g.turn](g)}` : ''}</p>
<ul class="bars"><li><span>첫 추천이 겹친 정도</span><i style="--w:${g.value}"></i><b>${pct(g.value)}</b><small>${g.asked > 1 ? `질문 ${g.asked}개의 평균` : '질문 1개뿐이라 참고만 하세요'}</small></li>${g.turn ? `<li><span>한 주 뒤 달라진 비율</span><i style="--w:${g.rate}"></i><b>${pct(g.rate)}</b><small>${g.of}번 가운데 ${g.changed}번</small></li>` : ''}</ul>${g.turn ? '' : '<p class="hint">한 주치 기록뿐이라 한 주 뒤에도 같은지는 아직 몰라요.</p>'}`

export function guidePage({ page, ext, day, esc, guides, catName, week, weeks, GENRANK }) {
  const kinds = Object.keys(KIND).map(k => [k, guides.filter(g => g.kind === k).sort((a, b) => (a.asked === 1) - (b.asked === 1))]), top = guides.filter(g => g.asked >= 3), [first, last] = [top[0], top.at(-1)]
  page({
    path: '/guide/', title: `분야별 AI 추천 사용법: ${guides.length}개 분야, 한 곳에만 물어도 될까`, h1: '분야별 AI 추천 사용법', crumbs: [['인사이트', '/insights/']],
    desc: `지도 앱부터 초콜릿까지 ${guides.length}개 분야에서 AI 6곳의 첫 추천이 얼마나 겹치고 한 주 뒤에도 같은지 견줘, 어떻게 물으면 좋을지 정리했습니다. ${day(week)} 주 측정, 출처 GenRank.com.`,
    lead: 'AI 한 곳에만 물어봐도 괜찮을까요? 고르려는 분야를 누르면 AI 6곳의 실제 답으로 알려 드려요.',
    card: { id: 'guide', small: `${guides.length}개 분야 · AI 6곳의 실제 답`, text: '분야별 AI 추천 사용법', note: '한 곳에만 물어봐도 될까?' },
    next: ['/agree/', '/steady/', '/twin/'],
    body: `<section class="pick" hidden><h2><label for="what">무엇을 고르고 있어요?</label></h2><select id="what"><option value="">분야를 골라 주세요</option>${[...guides].sort((a, b) => catName(a.category).localeCompare(catName(b.category), 'ko')).map(g => `<option value="${g.category}">${esc(catName(g.category))}</option>`).join('')}</select><div class="answer" role="status"></div></section>
<section><h2>한눈에 보기</h2><p>의견이 모이는 분야는 ${kinds[0][1].length}개, 반반은 ${kinds[1][1].length}개, 갈리는 분야는 ${kinds[2][1].length}개예요. 질문이 세 개 이상인 분야에서는 「${esc(catName(first.category))}」 쪽이 가장 많이 모였고, 「${esc(catName(last.category))}」 쪽이 가장 많이 갈렸어요.</p></section>
${kinds.map(([k, list]) => `<section><h2>${KIND[k][1]}</h2><div class="fold">${list.map(g => `<details id="g-${g.category}"><summary><span>${esc(catName(g.category))} <small>질문 ${g.asked}개</small></span><b>${pct(g.value)}</b></summary>${advice(g)}<p><a href="/c/${g.category}/">질문마다 AI가 한 답 보기</a></p></details>`).join('')}</div></section>`).join('\n')}
<script>
(() => {
  const pick = document.querySelector('.pick'), what = pick.querySelector('select'), answer = pick.querySelector('.answer')
  pick.hidden = false
  what.onchange = () => {
    const from = document.getElementById('g-' + what.value)
    answer.innerHTML = from ? '<h3></h3>' + from.innerHTML.replace(/<summary>[^]*?<\\/summary>/, '') : ''
    if (from) answer.querySelector('h3').textContent = what.selectedOptions[0].text + ': ' + from.closest('section').querySelector('h2').textContent
  }
  what.onchange()
})()
</script>`,
    source: `<section class="source"><h2>출처와 세는 법</h2><ul><li><b>측정 주:</b> 겹친 정도는 ${day(week)}에 시작한 주, 한 주 뒤 달라진 비율은 ${day(weeks[0])}부터 ${weeks.length}주의 기록입니다.</li><li><b>겹친 정도:</b> 같은 이름을 가장 먼저 말한 AI 수 ÷ 답한 AI 수. 평균이 3분의 2 이상이면 「의견이 모여요」, 절반이 안 되면 「의견이 갈려요」입니다. 이 기준은 AI 눈치게임이 정했습니다.</li><li><b>달라진 비율:</b> 두 주의 답변 원문에서 확인한 것만 셉니다. 비교가 열 번이 안 되면 싣지 않습니다.</li><li><b>조심할 점:</b> 의견이 모인다고 맞는 답이라는 뜻은 아닙니다. AI들이 말한 이름이 충분히 겹친 질문만 골랐고, 질문이 적은 분야는 다른 질문에서 결과가 달라질 수 있습니다.</li></ul><p>출처: ${ext(GENRANK, 'GenRank.com')}</p></section>`,
  })
}
