// 「로봇 여섯 잡기」 영상의 편집표. 화면(film.html), 촬영(slam-play.mjs), 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 0.5초가 한 박.
export const LENGTH = 33, ENDING = 30
export const SCENES = [{ id: 'hook', at: 0 }, { id: 'game', at: 3.5 }, { id: 'fact', at: 18.5 }, { id: 'card', at: 23 }, { id: 'end', at: 29 }]
export const until = id => SCENES[SCENES.findIndex(s => s.id === id) + 1]?.at ?? LENGTH
/** 게임 화면을 어디부터 쓸지. [영상 시각, 촬영 기록의 이름, 거기서 몇 초 뒤부터] */
const CUTS = [[3.5, '문제 0', .5], [5.25, '고름 2', -.3], [8, '문제 5', 0], [11, '능력 0', .1], [12.5, '고름 17', -.25], [14, '고름 46', -.25], [15.5, '고름 48', -.25], [23, '끝', .2]]
const ENDS = [5.25, 8, 11, 12.5, 14, 15.5, 18.5, 29]
/** [영상 시작, 영상 끝, 촬영 화면의 시작] */
export const clips = marks => CUTS.map(([at, name, more], i) => [at, ENDS[i], marks.find(m => m.name === name).at + more])
/** 장면이 종이처럼 넘어가는 동안에도 앞 장면이 보여서 조금 더 찍는다. */
export const ranges = marks => clips(marks).map(([a, z, from]) => [from, from + z - a + .5])
/** 촬영 화면의 시각이 영상에서 언제인지. 잘려 나간 곳이면 null */
export const filmAt = (marks, c) => { for (const [a, z, from] of clips(marks)) if (c >= from - 1e-6 && c < from + z - a) return a + c - from; return null }
export const LINES = [
  { scene: 'game', at: 3.6, to: 5.2, html: '누르면 로봇에게<br><b>날아가서 한 방!</b>' },
  { scene: 'game', at: 5.3, to: 7.9, html: '대미지는<br><b>진짜 관객 수</b>' },
  { scene: 'game', at: 8.1, to: 9.5, html: 'AI가 말한<br>영화를 고르면?' },
  { scene: 'game', at: 9.55, to: 10.9, html: '말한 AI 수만큼<br><b>반격당한다!</b>' },
  { scene: 'game', at: 11.1, to: 12.4, html: '한 마리 잡으면<br><b>능력 하나</b>' },
  { scene: 'game', at: 12.6, to: 15.4, html: '계속 맞힐수록<br><b>점점 세진다</b>' },
  { scene: 'game', at: 15.6, to: 18.4, html: '마지막<br><b>여섯 번째 로봇!</b>' },
  { scene: 'card', at: 23.2, to: 25, html: '찾은 영화는<br><b>바로 보러 가기</b>' },
  { scene: 'card', at: 25.2, to: 28.9, html: '잡은 만큼<br><b>카드와 엠블럼</b>' },
]
