// 가장 최근에 완성된 테마 문제(data/themes)를 게임이 쓰는 src/data.json, src/records.json과 src/foresee.json으로 옮긴다. API를 부르지 않는다.
// --check 는 파일을 바꾸지 않고 둘이 같은지만 본다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { poolOf, realQuestion } from '../src/real.ts'
import { question } from '../src/rules.ts'
import { rowsOf, spots } from './facts.mjs'
import { firstsNow } from './firsts.mjs'
import { foreseeNow } from './foresee.mjs'
import { mapNow } from './map.mjs'
import { officeNow } from './office.mjs'
import { slamNow } from './slam.mjs'
import { buildMillion, buildRecords, unknownNames } from './records.mjs'

const list = dir => readdirSync(dir).filter(f => /^\d.*json$/.test(f)).map(f => f.slice(0, 10)).sort()
// data/games는 테마가 없던 때의 도전장을 여는 데만 쓴다.
const weeks = list('data/themes'), old = list('data/games')
const game = JSON.parse(readFileSync(`data/themes/${weeks.at(-1)}.json`, 'utf8'))
// 「진짜 1등 찾기」의 채점 기록. 사람이 확인한 연결만 싣고, 이번 주에 낼 수 있는 문제의 주소를 data.json에 함께 적는다.
const match = JSON.parse(readFileSync('data/records/match.json', 'utf8'))
const record = name => JSON.parse(readFileSync(`data/records/${name}.json`, 'utf8')), kobis = record('kobis')
const records = buildRecords(match, { kobis, ...Object.fromEntries(['ftc', 'world', 'knps', 'air', 'foreign', 'nation'].map(name => [name, record(name)])) })
// 꽝을 만들 수 없어 오늘의 문제에서 빠진 질문도 이 모드에는 낼 수 있다. 새 주가 열리기 전에는 지난주로 놀므로 두 주를 싣는다.
records.more = Object.fromEntries(weeks.slice(-2).map(week => {
  const own = new Set(JSON.parse(readFileSync(`data/themes/${week}.json`, 'utf8')).questions.map(q => q.slug))
  return [week, rowsOf(week).filter(r => !own.has(r.slug) && realQuestion({ text: r.text, url: r.slug, said: r.said, cards: [], answers: [] }, records))
    .map(({ slug, text, said }) => ({ slug, text, said: said.map(l => l?.filter(n => n in records.questions[slug].names) ?? null) }))]
}))
const real = poolOf(game.week, game.questions.map(q => ({ ...question(q.text, q.answers, q.duds, q.slug), said: q.said })), records).filter(q => realQuestion(q, records)).map(q => q.url)
const outs = { 'data/office.json': JSON.stringify(officeNow()) + '\n', 'data/slam.json': JSON.stringify(slamNow()) + '\n', 'src/foresee.json': JSON.stringify(foreseeNow()) + '\n', 'data/firsts.json': JSON.stringify(firstsNow()) + '\n', 'data/map.json': JSON.stringify(mapNow()) + '\n', 'src/million.json': JSON.stringify(buildMillion(kobis, record('also'), 'film-korean-best-general')) + '\n', 'src/records.json': JSON.stringify(records) + '\n', 'src/data.json': JSON.stringify({ weeks, old, real, themes: JSON.parse(readFileSync('data/pool.json', 'utf8')).themes, spots: spots(weeks.at(-1)), ...game }) + '\n' }
if (process.argv.includes('--check')) {
  for (const [file, text] of Object.entries(outs)) if (!existsSync(file) || readFileSync(file, 'utf8') !== text) { console.error(`${file}이 최신 문제와 다릅니다. pnpm data를 실행하세요.`); process.exit(1) }
} else {
  for (const [file, text] of Object.entries(outs)) writeFileSync(file, text)
  console.log(`${game.week} 주: 문제 ${game.questions.length}개, 가지고 있는 주 ${weeks.length}개`)
  console.log(`진짜 1등 찾기: 낼 수 있는 문제 ${real.length}개`)
  // 새 이름이 있어도 멈추지 않는다. 그 이름만 빠지고, 문제가 모자라면 버튼이 사라진다.
  for (const [slug, names] of Object.entries(unknownNames(match, game.questions))) console.warn(`확인하지 않은 이름: ${slug}: ${names.join(', ')}`)
  if (real.length < 6) console.warn('진짜 1등 찾기의 문제가 모자랍니다. data/records/match.json을 확인하세요.')
}
