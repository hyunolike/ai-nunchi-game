// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const LENGTH = 38, ENDING = 36
export const SCENES = [{ id: 'hook', at: 0 }, { id: 'play', at: 3 }, { id: 'gift', at: 24.5 }, { id: 'gap', at: 29.5 }, { id: 'end', at: 34 }]
export const at = id => SCENES.find(s => s.id === id).at
const until = id => SCENES[SCENES.findIndex(s => s.id === id) + 1].at
/** 찍어 둔 게임 화면을 어디부터 쓸지. [영상 시각, 찍은 화면의 시각] */
export const CLIPS = { play: [[3, .9], [7.6, 6.6]], gift: [[24.5, 0]] }
export const clipAt = (id, t) => { const [a, from] = CLIPS[id].findLast(([a]) => t >= a) ?? CLIPS[id][0]; return from + Math.max(0, t - a) }
/** 찍은 화면의 시각이 영상에서 언제인지. 잘려 나간 곳이면 null */
export const filmAt = (id, c) => { const l = CLIPS[id]; for (const [i, [a, from]] of l.entries()) { const t = a + c - from; if (t >= a && t < (l[i + 1]?.[0] ?? until(id))) return t } return null }
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  play: [[3, .01, 195, 330, 1.9], [3.7, .5, 195, 330, 1.62], [13.6, .5, 195, 330, 2.2], [21.4, .6, 195, 330, 1.95]],
  gift: [[24.5, .01, 195, 170, 2.2], [26.9, .6, 195, 235, 2.35]],
  gap: [[29.5, .01, 195, 330, 2.1], [30.4, .9, 195, 545, 2.3]],
}
export const TAPS = [{ scene: 'play', name: '3명', z: 1.9 }, { scene: 'gift', name: '보내기', z: 2.35 }]
export const LINES = [
  { scene: 'play', at: 3.1, to: 4.2, html: '<b>폰 하나</b>에<br>셋이 모여서' },
  { scene: 'play', at: 4.3, to: 6.1, html: '고양이를<br><b>꾹</b> 누르고 있다가' },
  { scene: 'play', at: 6.2, to: 8.1, html: '원하는 작품에서<br>손을 <b>떼요</b>' },
  { scene: 'play', at: 8.2, to: 11, html: '하늘과 분홍은<br><b>「오징어 게임」</b>' },
  { scene: 'play', at: 11.1, to: 13.6, html: '노랑은 버티다가<br><b>「사랑의 불시착」</b>' },
  { scene: 'play', at: 13.8, to: 16.8, html: '그런데<br><b>로봇도 다섯</b>이나?' },
  { scene: 'play', at: 16.9, to: 18.4, html: '일곱이 나눠서<br><b>1점</b>', punch: true },
  { scene: 'play', at: 18.5, to: 19.8, html: '노랑한테는<br>몇이나 왔을까?' },
  { scene: 'play', at: 19.9, to: 21.4, html: '혼자면 두 배,<br><b>6점!</b>', punch: true },
  { scene: 'play', at: 21.6, to: 24.9, html: '로봇은 AI의<br><b>진짜 답</b>대로 골라요<small>GenRank.com이 매주 AI 6곳에 물은 답</small>' },
  { scene: 'gift', at: 24.7, to: 26.9, html: '세 판이면<br><b>오늘 볼 것</b> 결정!', punch: true },
  { scene: 'gift', at: 27, to: 29.9, html: '볼 수 있는 곳 찾고<br><b>친구에게</b> 보내요' },
  { scene: 'gap', at: 29.7, to: 34.4, html: '<span class="big">41년</span><small>AI가 말한 한국 영화 최고작에는<br>이만큼 비어 있었어요</small>', count: 41 },
]
