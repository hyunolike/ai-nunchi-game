// 가장 최근에 완성된 문제(data/games)를 게임이 쓰는 src/data.json으로 옮긴다. API를 부르지 않는다.
// --check 는 파일을 바꾸지 않고 둘이 같은지만 본다.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { spots } from './facts.mjs'

const weeks = readdirSync('data/games').filter(f => /^\d.*json$/.test(f)).map(f => f.slice(0, 10)).sort()
const game = JSON.parse(readFileSync(`data/games/${weeks.at(-1)}.json`, 'utf8'))
const text = JSON.stringify({ weeks, spots: spots(weeks.at(-1)), ...game }) + '\n'
if (process.argv.includes('--check')) {
  if (readFileSync('src/data.json', 'utf8') !== text) { console.error('src/data.json이 최신 문제와 다릅니다. pnpm data를 실행하세요.'); process.exit(1) }
} else {
  writeFileSync('src/data.json', text)
  console.log(`${game.week} 주: 문제 ${game.questions.length}개, 가지고 있는 주 ${weeks.length}개`)
}
