// 미니카를 미리 달려 보는 곳. 게임과 같은 규칙(src/race.ts)을 써서, 영상에 쓸 판을 고르고 촬영할 때 손가락을 어디로 밀지 정한다.
// node film/race-drive.mjs   → 쓸 만한 판의 씨앗을 찾아 보여 준다.
import { readFileSync } from 'node:fs'
import { dailyRounds, question } from '../src/rules.ts'
import { drive, inside, middle, nextFork, place, race, told, laneOf } from '../src/race.ts'
const raw = JSON.parse(readFileSync('src/data.json')), DAY = '2026-12-29'
/** src/data.ts와 같은 방법으로 읽는다. */
const data = { week: raw.week, questions: raw.questions.map(q => ({ ...question(q.text, q.answers, q.duds, q.slug), said: q.said, links: q.links, theme: q.theme })) }
/** 게임처럼 오늘의 문제를 뺀다. */
const today = new Set([...new Set(data.questions.map(q => q.theme))].flatMap(t => dailyRounds(data.questions.filter(q => q.theme === t), DAY, data.week, 3)).map(r => r.question.url))
const pool = data.questions.filter(q => !today.has(q.url))
export const start = seed => race(pool, seed)
/** 화면에 보이는 것만 보고 갈 길을 정한다: 로봇이 넷 넘게 정하면 가장 빈 길, 그 전에는 지우개를 피하고 발판을 밟는다. */
export function want(r, was) {
  const f = nextFork(r), at = laneOf(was)
  if (inside(f, r.me.d)) return middle(r.me.lane)
  const row = r.things.filter(o => !o.gone && o.at > r.me.d - 10 && o.at < r.me.d + 330), shut = row.filter(o => o.kind === 'eraser').map(o => o.lane)
  if (f && told(r, f).length >= 4) { const n = [0, 1, 2].map(l => told(r, f).filter(k => f.went[k] === l).length), few = Math.min(...n); const free = [0, 1, 2].filter(l => n[l] === few); return middle(free.includes(at) ? at : free.sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]) }
  if (shut.length) return middle(shut.includes(at) ? [0, 1, 2].filter(l => !shut.includes(l)).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0] : at)
  const gift = row.find(o => o.kind === 'boost'); return middle(gift ? gift.lane : at)
}
/** 손가락은 화면 가운데(195)에서 시작하고 한 장에 9px까지만 움직인다. 돌려주는 값은 게임이 받을 자리다. */
export const finger = (px, to) => { const goal = 195 + (to - 150) / (360 / 390) / 1.4; return Math.round(px + Math.max(-9, Math.min(9, goal - px))) }
export const aimOf = px => Math.max(20, Math.min(280, 150 + (px - 195) * (360 / 390) * 1.4))
export { drive, place, inside, nextFork, told }
if (process.argv[1].endsWith('race-drive.mjs')) {
  const good = []
  for (let i = 0; i < 3000; i++) {
    const day = 1798542000000 + i, r = start(`${day}/0.5`); let px = 195, hits = 0; const log = []
    for (let n = 0; n < 3600 && !r.done; n++) { px = finger(px, want(r, aimOf(px))); for (const _ of [0, 1]) { const before = place(r); drive(r, aimOf(px), 1 / 120); for (const e of r.events) { if (e === 'hit') hits++; if (['alone', 'jam', 'enter'].includes(e)) { const f = r.forks[r.took.length - 1], c = [0, 1, 2].map(l => f.went.filter(w => w === l).length); log.push({ e, t: r.t, was: before, q: f.q.text, names: f.names, c, me: r.took.at(-1) }) } } } }
    if (place(r) !== 1 || hits) continue
    for (const [k, x] of log.entries()) if (x.e === 'alone' && Math.max(...x.c) === 5 && x.was >= 3) good.push({ day, t: +r.t.toFixed(1), fork: k, at: +x.t.toFixed(1), was: x.was, q: x.q, names: x.names.join('/'), c: x.c.join(''), rest: log.filter(y => y.e === 'alone').length })
  }
  console.log(good.length); console.table(good.filter(g => /영화|라면|드라마|치킨|커피|간식|편의점|예능/.test(g.q)).sort((a, b) => b.was - a.was).slice(0, 25)); console.table([...new Set(good.map(g => g.q + ' ' + g.names))].slice(0, 5))
}
