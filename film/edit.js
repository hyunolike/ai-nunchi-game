// 편집표. 화면(film.html)과 소리(render.mjs)가 같은 시각을 쓴다. 단위는 초, 음악은 0.5초가 한 박.
export const SHIFT = -0.18, LENGTH = 44
export const SCENES = [{ id: 'play', at: 0 }, { id: 'weekly', at: 25 }, { id: 'q', at: 31 }, { id: 'friend', at: 34 }, { id: 'end', at: 40 }]
// [시작, 걸리는 시간, 가운데 x, 가운데 y, 배율]
export const CAMS = {
  play: [[0, .01, 200, 330, 2.35], [1.4, 1.2, 232, 372, 2.75], [5.4, 1.1, 205, 200, 2.7], [9.0, .7, 195, 400, 2.3], [11.2, .7, 200, 470, 2.5], [16.3, .8, 235, 460, 2.7], [18.2, .8, 195, 480, 2.3], [20.3, .8, 200, 575, 3.0], [21.7, .8, 195, 420, 2.3]],
  weekly: [[25, .01, 195, 330, 2.5], [27.8, 1.1, 195, 900, 2.5]],
  q: [[31, .01, 195, 420, 2.4], [31.25, .85, 215, 800, 2.7]],
}
export const TAPS = [
  { scene: 'play', name: '첫 딱지', z: 2.6 }, { scene: 'play', name: '로봇', z: 2.5 }, { scene: 'play', name: '엿보기', z: 2.3 },
  { scene: 'play', name: '둘째 딱지', z: 2.5 }, { scene: 'play', name: '펼치기', z: 2.3 }, { scene: 'q', at: 32.25, x: 160, y: 788, z: 2.7 },
]
export const LINES = [
  { scene: 'play', at: .1, to: 2.2, html: 'AI 6곳에게<br>물었더니' },
  { scene: 'play', at: 2.25, to: 3.95, html: '전부<br><b>「디즈니+」</b>' },
  { scene: 'play', at: 4, to: 6.4, html: '몰리면<br>나눠서 <b>1점</b>', punch: true },
  { scene: 'play', at: 6.5, to: 8.85, html: '머리 위는<br>AI가 <b>노리는 색</b><small>실제로 답한 순서대로 움직여요</small>' },
  { scene: 'play', at: 9, to: 11.1, html: '로봇마다<br><b>성격</b>이 달라요<small>실제 답변 75개로 계산</small>' },
  { scene: 'play', at: 11.2, to: 14.1, html: '한 번은<br><b>답안지 엿보기</b><small>번호는 AI가 말한 순서</small>' },
  { scene: 'play', at: 14.2, to: 16.9, html: '남들이 나중에<br>말한 걸 고르면' },
  { scene: 'play', at: 17, to: 18.9, html: '혼자서<br><b>2배, 6점!</b>', punch: true },
  { scene: 'play', at: 19, to: 22.2, html: '판이 끝나면<br><b>바로 복기</b><small>다 알았다면 16점, 나는 7점</small>' },
  { scene: 'play', at: 22.3, to: 25.6, html: 'AI마다<br><b>말한 순서</b>까지' },
  { scene: 'weekly', at: 25.3, to: 28.3, html: '<span class="big">31%</span><small>일주일 만에 AI의 첫 대답이<br>이만큼 달라졌어요</small>', count: true },
  { scene: 'weekly', at: 28.5, to: 31.6, html: '지난주 <b>6곳</b>,<br>이번 주 <b>2곳</b><small>쇼핑 앱 「폴센트」를 말한 AI</small>' },
  { scene: 'q', at: 31.3, to: 34.6, html: '이름을 누르면<br><b>GenRank 원문</b>' },
  { scene: 'friend', at: 34.3, to: 36.9, html: '점심시간<br><b>2분</b>이면 한 판' },
  { scene: 'friend', at: 37, to: 40.6, html: '친구도 <b>같은</b><br>다섯 문제' },
]
