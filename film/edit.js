// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const SHIFT = -0.18, LENGTH = 40
export const SCENES = [{ id: 'play', at: 0 }, { id: 'friend', at: 22 }, { id: 'weekly', at: 28 }, { id: 'q', at: 32 }, { id: 'end', at: 36 }]
export const at = id => SCENES.find(s => s.id === id).at
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  play: [[0, .01, 195, 390, 2.15], [1.3, 1.1, 215, 430, 2.5], [2.8, .9, 195, 330, 2.1], [5.1, .9, 225, 600, 2.5], [7.6, .7, 235, 640, 2.8], [9.3, .8, 165, 560, 2.5], [11.7, .6, 150, 570, 2.75], [13.4, .7, 225, 570, 2.4], [15.9, .5, 195, 430, 2.2], [17.6, .7, 195, 462, 2.3]],
  weekly: [[28, .01, 195, 330, 2.4], [29.6, 1.2, 195, 760, 2.4]],
  q: [[32, .01, 195, 330, 2.4], [32.4, .85, 215, 590, 2.6]],
}
export const TAPS = [
  { scene: 'play', name: '테마', z: 2.5 }, { scene: 'play', name: '첫 딱지', z: 2.5 }, { scene: 'play', name: '둘째 딱지', z: 2.4 }, { scene: 'play', name: '셋째 딱지', z: 2.4 },
  { scene: 'q', at: 33.35, x: 180, y: 560, z: 2.6 },
]
export const LINES = [
  { scene: 'play', at: .1, to: 2.3, html: 'AI들은<br><b>뭐라고 답했을까?</b>' },
  { scene: 'play', at: 2.4, to: 4.5, html: '좋아하는<br><b>이야기</b>를 고르고' },
  { scene: 'play', at: 4.6, to: 6.5, html: 'AI가 말했을<br><b>이름</b>을 골라요' },
  { scene: 'play', at: 6.6, to: 7.9, html: '로봇 다섯도<br><b>「오징어 게임」</b>' },
  { scene: 'play', at: 7.95, to: 10, html: '몰리면<br>나눠서 <b>1점</b>', punch: true },
  { scene: 'play', at: 10.1, to: 11.95, html: '아무도 안 고른<br><b>「우영우」</b>는?' },
  { scene: 'play', at: 12, to: 14, html: '혼자서<br><b>2배, 6점!</b>', punch: true },
  { scene: 'play', at: 14.1, to: 16.1, html: '한 장 더?<br><b>꽝이면 0점</b>' },
  { scene: 'play', at: 16.2, to: 18, html: '끝까지 성공!<br><b>보너스 +3</b>', punch: true },
  { scene: 'play', at: 18.3, to: 22.5, html: 'AI의<br><b>진짜 대답</b>이에요<small>GenRank.com이 매주 AI에게 물은 답</small>' },
  { scene: 'friend', at: 22.3, to: 24.6, html: '링크 하나로<br><b>도전장</b>' },
  { scene: 'friend', at: 24.7, to: 28.5, html: '서로 고른 걸<br><b>나란히</b> 봐요' },
  { scene: 'weekly', at: 28.3, to: 32.5, html: '<span class="big">31%</span><small>일주일 만에 AI의 첫 대답이<br>이만큼 달라졌어요</small>', count: true },
  { scene: 'q', at: 32.3, to: 36.5, html: '이름마다<br><b>GenRank 원문</b>' },
]
