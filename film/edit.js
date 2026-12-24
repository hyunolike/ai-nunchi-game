// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const SHIFT = 0.33, LENGTH = 40
export const SCENES = [{ id: 'play', at: 0 }, { id: 'weekly', at: 21 }, { id: 'q', at: 27 }, { id: 'friend', at: 30 }, { id: 'end', at: 36 }]
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  play: [[0, .01, 200, 330, 2.35], [1.4, 1.2, 232, 372, 2.75], [5.4, 1.1, 205, 200, 2.7], [10.2, 1.0, 215, 440, 2.35], [12.3, .8, 245, 460, 2.7], [14.2, .8, 195, 480, 2.3], [16.3, .8, 200, 575, 3.0], [17.7, .8, 195, 420, 2.3]],
  weekly: [[21, .01, 195, 330, 2.5], [23.8, 1.1, 195, 900, 2.5]],
  q: [[27, .01, 195, 420, 2.4], [27.25, .85, 215, 800, 2.7]],
}
export const TAPS = [
  { scene: 'play', at: 1.53, x: 276.5, y: 424, z: 2.6 }, { scene: 'play', at: 10.53, x: 276.5, y: 486, z: 2.4 },
  { scene: 'play', at: 18.03, x: 195, y: 657, z: 2.3 }, { scene: 'q', at: 28.25, x: 160, y: 788, z: 2.7 },
]
export const LINES = [
  { scene: 'play', at: .1, to: 2.2, html: 'AI 6곳에게<br>물었더니' },
  { scene: 'play', at: 2.25, to: 3.95, html: '전부<br><b>「디즈니+」</b>' },
  { scene: 'play', at: 4, to: 6.4, html: '몰리면<br>나눠서 <b>1점</b>', punch: true },
  { scene: 'play', at: 6.5, to: 10.3, html: '머리 위는<br>AI가 <b>노리는 색</b><small>실제로 답한 순서대로 움직여요</small>' },
  { scene: 'play', at: 10.4, to: 12.9, html: '안 몰린 곳을<br>고르면' },
  { scene: 'play', at: 13, to: 14.9, html: '혼자서<br><b>2배, 6점!</b>', punch: true },
  { scene: 'play', at: 15, to: 18.2, html: '판이 끝나면<br><b>바로 복기</b><small>다 알았다면 16점, 나는 7점</small>' },
  { scene: 'play', at: 18.3, to: 21.6, html: 'AI마다<br><b>말한 순서</b>까지' },
  { scene: 'weekly', at: 21.3, to: 24.3, html: '<span class="big">31%</span><small>일주일 만에 AI의 첫 대답이<br>이만큼 달라졌어요</small>', count: true },
  { scene: 'weekly', at: 24.5, to: 27.6, html: '지난주 <b>6곳</b>,<br>이번 주 <b>2곳</b><small>쇼핑 앱 「폴센트」를 말한 AI</small>' },
  { scene: 'q', at: 27.3, to: 30.6, html: '이름을 누르면<br><b>GenRank 원문</b>' },
  { scene: 'friend', at: 30.3, to: 32.9, html: '점심시간<br><b>2분</b>이면 한 판' },
  { scene: 'friend', at: 33, to: 36.6, html: '친구도 <b>같은</b><br>다섯 문제' },
]
