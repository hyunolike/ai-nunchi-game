// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const LENGTH = 46, ENDING = 44
export const SCENES = [{ id: 'hook', at: 0 }, { id: 'erase', at: 5 }, { id: 'play', at: 14 }, { id: 'seen', at: 28 }, { id: 'race', at: 34 }, { id: 'end', at: 42 }]
export const at = id => SCENES.find(s => s.id === id).at
const until = id => SCENES[SCENES.findIndex(s => s.id === id) + 1].at
/** 찍어 둔 게임 화면을 어디부터 쓸지. [영상 시각, 찍은 화면의 시각] */
export const CLIPS = { erase: [[5, .4]], play: [[14, 1.1], [15.3, 6.8], [17.5, 9.9], [19.8, 14.6]], seen: [[28, .6], [30.4, 6.9]], race: [[34, 5.2], [39, 38.2]] }
export const clipAt = (id, t) => { const [a, from] = CLIPS[id].findLast(([a]) => t >= a) ?? CLIPS[id][0]; return from + Math.max(0, t - a) }
/** 찍은 화면의 시각이 영상에서 언제인지. 잘려 나간 곳이면 null */
export const filmAt = (id, c) => { const l = CLIPS[id]; for (const [i, [a, from]] of l.entries()) { const t = a + c - from; if (t >= a && t < (l[i + 1]?.[0] ?? until(id))) return t } return null }
/** 첫 장면: 12월 27일 주에 AI 6곳이 맨 먼저 권한 한국 영화 30번 가운데 많이 나온 세 편. data/firsts.json과 같아야 한다. */
export const FIRST = { of: 30, films: [['기생충', 7], ['살인의 추억', 4], ['8월의 크리스마스', 3]], move: 1.9, ask: 3.6 }
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  erase: [[5, .01, 195, 330, 1.62], [5.4, .5, 195, 300, 2], [7.7, .6, 195, 372, 2.3]],
  play: [[14, .01, 195, 330, 1.9], [14.7, .5, 195, 330, 1.62], [19.4, .5, 195, 330, 2.2], [25.5, .6, 195, 330, 1.95]],
  seen: [[28, .01, 195, 330, 1.62]],
  race: [[34, .01, 195, 330, 1.62], [36.6, .3, 195, 300, 1.8], [38.99, .01, 195, 330, 1.62]],
}
export const TAPS = [...['기생충', '살인의 추억', '8월의 크리스마스'].map(name => ({ scene: 'erase', name, z: 2 })), { scene: 'erase', name: '봤어요', z: 2.3 }, { scene: 'play', name: '3명', z: 1.9 }]
export const LINES = [
  { scene: 'erase', at: 5.2, to: 7.6, html: '<b>본 영화</b>를<br>지우면' },
  { scene: 'erase', at: 7.7, to: 10.1, html: 'AI가 <b>말하지 않은</b><br>영화가 나와요' },
  { scene: 'erase', at: 10.2, to: 11.8, html: '이것도 봤으면<br><b>다음 영화!</b>' },
  { scene: 'erase', at: 11.9, to: 14.4, html: '<b>943만 명</b>이<br>본 영화인데도요<small>한국 영화 질문의 답에는 없던 이름</small>' },
  { scene: 'play', at: 14.1, to: 15.4, html: '이번엔<br><b>셋이서</b>' },
  { scene: 'play', at: 15.5, to: 17.4, html: '둘은<br><b>「오징어 게임」</b>' },
  { scene: 'play', at: 17.5, to: 19.7, html: '노랑은 버티다가<br><b>「사랑의 불시착」</b>' },
  { scene: 'play', at: 19.8, to: 21, html: '그런데<br><b>로봇도 다섯</b>이나?' },
  { scene: 'play', at: 21.1, to: 22.4, html: '일곱이 나눠서<br><b>1점</b>', punch: true },
  { scene: 'play', at: 22.5, to: 24, html: '노랑한테는<br>몇이나 왔을까?' },
  { scene: 'play', at: 24.1, to: 25.5, html: '혼자면 두 배,<br><b>6점!</b>', punch: true },
  { scene: 'play', at: 25.6, to: 28.4, html: '로봇은 AI의<br><b>진짜 답</b>대로 골라요' },
  { scene: 'seen', at: 28.2, to: 30.3, html: '<b>본 사람</b>은<br>손을 떼요' },
  { scene: 'seen', at: 30.5, to: 31.9, html: '이번엔<br>아무도 안 떼네?' },
  { scene: 'seen', at: 32, to: 34.4, html: '<b>아무도<br>안 봤다!</b>', punch: true },
  { scene: 'race', at: 34.2, to: 35.5, html: '혼자일 땐<br><b>미니카</b>' },
  { scene: 'race', at: 35.6, to: 36.7, html: '로봇 다섯이<br><b>한 길로!</b>' },
  { scene: 'race', at: 36.8, to: 38.9, html: '나는 빈 길로<br><b>쌩!</b>', punch: true },
  { scene: 'race', at: 40.1, to: 42.4, html: '7등에서<br><b>1등!</b>', punch: true },
]
