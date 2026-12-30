// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const LENGTH = 42, ENDING = 40
export const SCENES = [{ id: 'hook', at: 0 }, { id: 'play', at: 3 }, { id: 'fact', at: 20 }, { id: 'seen', at: 24 }, { id: 'gift', at: 33.5 }, { id: 'end', at: 37.5 }]
export const at = id => SCENES.find(s => s.id === id).at
const until = id => SCENES[SCENES.findIndex(s => s.id === id) + 1].at
/** 찍어 둔 게임 화면을 어디부터 쓸지. [영상 시각, 찍은 화면의 시각] */
export const CLIPS = { play: [[3, .9], [6, 6.6], [12.9, 14.6]], seen: [[24, .3]], gift: [[33.5, 0]] }
export const clipAt = (id, t) => { const [a, from] = CLIPS[id].findLast(([a]) => t >= a) ?? CLIPS[id][0]; return from + Math.max(0, t - a) }
/** 찍은 화면의 시각이 영상에서 언제인지. 잘려 나간 곳이면 null */
export const filmAt = (id, c) => { const l = CLIPS[id]; for (const [i, [a, from]] of l.entries()) { const t = a + c - from; if (t >= a && t < (l[i + 1]?.[0] ?? until(id))) return t } return null }
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  play: [[3, .01, 195, 330, 1.9], [3.7, .5, 195, 330, 1.62], [12.2, .5, 195, 330, 2.2], [18.8, .6, 195, 330, 1.95]],
  fact: [[20, .01, 195, 330, 2], [20.6, .9, 195, 330, 2.3]],
  seen: [[24, .01, 195, 330, 1.62], [32.1, .4, 195, 330, 1.75]],
  gift: [[33.5, .01, 195, 170, 2.2], [35.3, .6, 195, 235, 2.35]],
}
export const TAPS = [{ scene: 'play', name: '3명', z: 1.9 }, { scene: 'gift', name: '보내기', z: 2.35 }]
export const LINES = [
  { scene: 'play', at: 3.1, to: 4.5, html: '<b>폰 하나</b>에<br>셋이 모여서' },
  { scene: 'play', at: 4.6, to: 6.4, html: '원하는 작품에서<br>손을 <b>떼요</b>' },
  { scene: 'play', at: 6.5, to: 9.3, html: '하늘과 분홍은<br><b>「오징어 게임」</b>' },
  { scene: 'play', at: 9.4, to: 12.1, html: '노랑은 버티다가<br><b>「사랑의 불시착」</b>' },
  { scene: 'play', at: 12.3, to: 14.1, html: '그런데<br><b>로봇도 다섯</b>이나?' },
  { scene: 'play', at: 14.2, to: 15.7, html: '일곱이 나눠서<br><b>1점</b>', punch: true },
  { scene: 'play', at: 15.8, to: 17.1, html: '노랑한테는<br>몇이나 왔을까?' },
  { scene: 'play', at: 17.2, to: 18.5, html: '혼자면 두 배,<br><b>6점!</b>', punch: true },
  { scene: 'play', at: 18.6, to: 20.4, html: '로봇은 AI의<br><b>진짜 답</b>대로 골라요' },
  { scene: 'fact', at: 20.2, to: 24.4, html: '<span class="big">23번</span><small>AI가 맨 먼저 권한 한국 영화 30번 가운데<br>적어도 이만큼은 150만 명 넘게 본 작품</small>', count: 23, unit: '번' },
  { scene: 'seen', at: 24.2, to: 26.2, html: '그래서 <b>본 사람</b>은<br>손을 떼요' },
  { scene: 'seen', at: 26.3, to: 28.8, html: '누가 봤으면<br><b>다음 후보!</b>' },
  { scene: 'seen', at: 29.2, to: 32.1, html: '이번엔<br>아무도 안 떼네?' },
  { scene: 'seen', at: 32.2, to: 33.9, html: '<b>아무도<br>안 봤다!</b>', punch: true },
  { scene: 'gift', at: 33.7, to: 37.9, html: '오늘은 이거!<br><b>친구에게</b> 보내요' },
]
