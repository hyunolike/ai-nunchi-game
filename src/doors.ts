/** 첫 화면에서 분석으로 가는 문. 게임과 정적 페이지(scripts/build-pages.mjs)가 함께 쓴다. */
const door = (to: string, art: string, name: string, about: string) => `<a href="${to}"><img src="/art/${art}.webp" alt="" width="96" height="96"><span><b>${name}</b><small>${about}</small></span></a>`
export const doorsBox = `<section class="doors"><h2>AI의 답 알아보기</h2><div class="rows">${
  door('/twin/', 'robot-1-up', '나와 가장 닮은 AI는?', '질문 8개에 답하면 찾아 드려요')}${
  door('/guide/', 'st-suitcase', '분야별 AI 추천 사용법', '한 곳에만 물어봐도 될까요?')}${
  door('/insights/', 'st-star', 'AI 답에서 찾은 것', '먼저 맞혀 보고 확인해요')}</div></section>`
