import { LANG, PLACES, t as L, type Lang } from './lang'
import { HOME } from './data'
import { link, weekText } from './recap'

const GITHUB = 'https://github.com/hyunolike/ai-nunchi-game'
/** 그림, 이름, 한 줄 설명이 있는 메뉴 한 칸 */
const tile = (url: string, art: string, name: string, about: string) =>
  `<a href="${url}"${url.startsWith('/') ? '' : ' target="_blank" rel="noopener"'}><img src="${import.meta.env.BASE_URL}art/${art}.webp" alt=""><b>${name}</b><small>${about}</small></a>`

/** 가게 계산대처럼 생긴 푸터. late는 새 측정이 늦어지는 중인지이고, 매주 바뀌는 한국어판에서만 알린다. */
export const footer = (week: string, late: boolean) => `<footer class="foot">
  ${late && LANG === 'ko' ? `<p class="late" role="status">새 측정 데이터가 늦어지고 있어 ${weekText(week)} 데이터로 놀아요.</p>` : ''}
  <nav class="more" aria-label="${L('더 보기', 'More', 'その他')}">${L(
    tile('/weekly/', 'st-trophy', '주간 분석', '이번 주 AI의 답') + tile('/questions/', 'robot-1', '질문 모음', '원문과 함께 보기') + tile('/about-data/', 'st-star', '계산식', '데이터 세는 법'),
    tile(HOME, 'robot-1', 'AI answers', 'On GenRank.com') + tile(GITHUB, 'st-rocket', 'Source code', 'On GitHub'),
    tile(HOME, 'robot-1', 'AIの回答', 'GenRank.comで見る') + tile(GITHUB, 'st-rocket', 'ソースコード', 'GitHubで見る'))}</nav>
  <nav class="tongues" aria-label="${L('언어', 'Language', '言語')}">${(Object.keys(PLACES) as Lang[]).map(l => `<a href="${PLACES[l][0]}" lang="${l}" hreflang="${l}"${l === LANG ? ' aria-current="true"' : ''}><img src="${import.meta.env.BASE_URL}flags/${l}.svg" alt="" width="24" height="16">${PLACES[l][1]}</a>`).join('')}</nav>
  <p class="data">${L(`AI 답변 측정 주 ${week}`, `AI answers measured in ${weekText(week)}`, `AIの回答は${weekText(week)}に測定`)}<br>${L('출처: ', 'Source: ', '出典：')}${link(HOME, 'GenRank.com')}</p>
  <p class="fine">${L('꽝은 이 질문의 답변에 나오지 않은 이름일 뿐, 품질과는 상관없어요. 딱지는 답변 속 이름 일부이고 순위가 아니에요.', 'A dud only means no AI said that name for this question. It says nothing about quality. Cards are a sample of the names, not a ranking.', 'ハズレは、この質問でどのAIも挙げなかった名前というだけで、品質とは関係ありません。札は回答に出た名前の一部で、順位ではありません。')}</p>
</footer>`
