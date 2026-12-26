// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const LENGTH = 46, ENDING = 44
export const SCENES = [{ id: 'hook', at: 0 }, { id: 'play', at: 4 }, { id: 'next', at: 19.5 }, { id: 'friend', at: 35 }, { id: 'weekly', at: 39 }, { id: 'end', at: 42 }]
export const at = id => SCENES.find(s => s.id === id).at
const until = id => SCENES[SCENES.findIndex(s => s.id === id) + 1].at
/** 찍어 둔 게임 화면을 어디부터 쓸지. [영상 시각, 찍은 화면의 시각] */
export const CLIPS = { play: [[4, 4.4], [9, 10.9]], next: [[19.5, 0], [31.05, 13.45]] }
export const clipAt = (id, t) => { const [a, from] = CLIPS[id].findLast(([a]) => t >= a) ?? CLIPS[id][0]; return from + Math.max(0, t - a) }
/** 찍은 화면의 시각이 영상에서 언제인지. 잘려 나간 곳이면 null */
export const filmAt = (id, c) => { const l = CLIPS[id]; for (const [i, [a, from]] of l.entries()) { const t = a + c - from; if (t >= a && t < (l[i + 1]?.[0] ?? until(id))) return t } return null }
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  play: [[4, .01, 195, 330, 2.1], [4.7, .9, 225, 600, 2.5], [7.3, .7, 235, 640, 2.8], [9, .8, 165, 560, 2.5], [11.4, .6, 150, 570, 2.75], [13.1, .7, 225, 570, 2.4], [15.6, .5, 195, 430, 2.2], [17.2, .7, 195, 462, 2.3]],
  next: [[19.5, .01, 195, 325, 1.7], [21.9, .7, 150, 190, 3.1], [25.7, .7, 195, 590, 2.1], [26.8, .6, 195, 330, 2.1], [27.7, .7, 225, 585, 2.5], [29.8, .5, 235, 590, 2.8], [31.05, .5, 195, 345, 2.4]],
  weekly: [[39, .01, 195, 330, 2.4], [39.9, 1, 195, 760, 2.4]],
}
export const TAPS = [
  { scene: 'play', name: '첫 딱지', z: 2.5 }, { scene: 'play', name: '둘째 딱지', z: 2.5 }, { scene: 'play', name: '셋째 딱지', z: 2.4 },
  { scene: 'next', name: '다르게', z: 2.1 }, { scene: 'next', name: '다시 고른 딱지', z: 2.5 },
]
export const LINES = [
  { scene: 'play', at: 4.1, to: 5.7, html: 'AI가 말했을<br><b>이름</b>을 골라요' },
  { scene: 'play', at: 5.8, to: 7.6, html: '나도 로봇도<br><b>「오징어 게임」</b>' },
  { scene: 'play', at: 7.7, to: 9.8, html: '몰리면<br>나눠서 <b>1점</b>', punch: true },
  { scene: 'play', at: 9.9, to: 11.7, html: '아무도 안 고른<br><b>「우영우」</b>는?' },
  { scene: 'play', at: 11.8, to: 13.9, html: '혼자면<br><b>2배, 6점!</b>', punch: true },
  { scene: 'play', at: 14, to: 15.9, html: '한 장 더?<br><b>꽝이면 0점</b>' },
  { scene: 'play', at: 16, to: 17.1, html: '끝까지 성공!<br><b>보너스 +3</b>', punch: true },
  { scene: 'play', at: 17.2, to: 19.9, html: 'AI의<br><b>진짜 대답</b>이에요<small>GenRank.com이 매주 AI에게 물은 답</small>' },
  { scene: 'next', at: 19.7, to: 22.4, html: '아깝다,<br><b>2등!</b><small>목표를 이루면 스티커를 받아요</small>', punch: true },
  { scene: 'next', at: 22.65, to: 26.1, html: '모을수록<br>고양이가 <b>진화!</b>', punch: true, cats: true },
  { scene: 'next', at: 26.2, to: 28.3, html: '놓친 10점,<br>바로 <b>되찾기</b>' },
  { scene: 'next', at: 28.4, to: 30.1, html: '이번엔<br>아무도 없는 곳' },
  { scene: 'next', at: 30.2, to: 31.5, html: '2점이<br><b>12점!</b>', punch: true },
  { scene: 'next', at: 31.6, to: 35.4, html: '2등이 아니라<br><b>1등!</b><small>한 판만 달랐다면</small>', punch: true },
  { scene: 'friend', at: 35.2, to: 37.2, html: '링크 하나로<br><b>도전장</b>' },
  { scene: 'friend', at: 37.3, to: 39.4, html: '서로 고른 걸<br><b>나란히</b> 봐요' },
  { scene: 'weekly', at: 39.2, to: 42.4, html: '<span class="big">31%</span><small>일주일 만에 AI의 첫 대답이<br>이만큼 달라졌어요</small>', count: true },
]
