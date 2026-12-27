import { LANG, t } from './lang'
import { AIS, THEME_ROUNDS, TURNS, aiTotals, busted, isDud, rank, total, type Round } from './rules'

/** 한 게임을 끝냈을 때 스티커를 줄지 보는 데 필요한 것 */
export type Game = { rounds: Round[]; peeked: boolean; themes: string[]; all: number }
type Goal = { id: string; name: string; how: string; won: (g: Game) => boolean }

const turns = (g: Game) => g.rounds.flatMap(r => r.turns.map(t => ({ t, r })))
/** 별이 있는 딱지를 혼자 골랐는지 */
export const alone = (r: Round, n: number) => { const t = r.turns[n]; return !isDud(r.question.cards[t.me]) && !t.ais.includes(t.me) }
/** 게임 전체에서 혼자 맞힌 것이 가장 길게 이어진 수. 판이 바뀌어도 이어진다. */
export function run(rounds: Round[]) {
  let now = 0, best = 0
  for (const r of rounds) r.turns.forEach((_, n) => { now = alone(r, n) ? now + 1 : 0; best = Math.max(best, now) })
  return best
}
/** 지금 막 고른 것까지 몇 번 이어서 혼자 맞혔는지 */
export function hot(rounds: Round[]) {
  let now = 0
  for (const r of rounds) r.turns.forEach((_, n) => { now = alone(r, n) ? now + 1 : 0 })
  return now
}

/** 오늘의 문제가 아닌 세 게임에서 받는 것. 게임마다 끝까지 하면 하나, 잘하면 하나다. 세 게임은 한국어판에만 있다. */
const OTHERS: Goal[] = LANG !== 'ko' ? [] : ([
  ['finger', '손끝 눈치', '손가락 눈치게임을 끝까지 하면 받아요'],
  ['soil', '첫 땅', 'AI와 땅따먹기를 끝까지 하면 받아요'],
  ['shop', '가게 탐방', '진짜 1위 맞히기를 끝까지 하면 받아요'],
  ['solo', '나만의 선택', '손가락 눈치게임에서 AI가 말한 작품을 혼자 고르면 받아요'],
  ['crown', '진짜 1위', '진짜 1위 맞히기에서 1위를 한 번 맞히면 받아요'],
  ['lord', '땅 주인', 'AI와 땅따먹기에서 1등 하면 받아요'],
] as const).map(([id, name, how]) => ({ id, name, how, won: () => false }))

/** 쉬운 것부터. 결과 화면의 다음 목표도 이 순서로 고른다. */
export const GOALS: Goal[] = [
  { id: 'paw', name: t('첫 발도장', 'Paw Print', 'はじめの一歩'), how: t('세 판을 끝까지 하면 받아요', 'Finish all three rounds', '3回戦を最後まで遊ぶともらえます'), won: () => true },
  { id: 'hug', name: t('독차지', 'All Mine', 'ひとりじめ'), how: t('로봇과 안 겹치고 혼자 맞히면 받아요', 'Pick a right card no robot picks', 'ロボットとかぶらずに当てるともらえます'), won: g => g.rounds.some(r => r.turns.some((_, n) => alone(r, n))) },
  ...OTHERS,
  { id: 'clover', name: t('세 장 성공', 'Triple', '3枚成功'), how: t('한 판에서 세 장을 꽝 없이 고르면 받아요', 'Pick three cards in one round with no dud', '1回戦でハズレなしに3枚選ぶともらえます'), won: g => g.rounds.some(r => r.turns.length === TURNS && !busted(r)) },
  { id: 'star', name: t('왕별', 'Big Star', '大きな星'), how: t('딱지 하나로 10점 이상 얻으면 받아요', 'Score 10 or more with a single card', '札1枚で10点以上取るともらえます'), won: g => turns(g).some(({ t, r }) => t.gain >= 10 && !busted(r)) },
  { id: 'umbrella', name: t('꽝 피하기', 'Dud Dodger', 'ハズレよけ'), how: t('판마다 두 장 이상 고르고도 꽝이 없으면 받아요', 'Pick two or more every round and never hit a dud', '毎回2枚以上選んで、ハズレなしならもらえます'), won: g => g.rounds.every(r => !busted(r) && r.turns.length > 1) },
  { id: 'flame', name: t('2연속 독차지', 'On Fire', '2連続ひとりじめ'), how: t('두 번 이어서 혼자 맞히면 받아요', 'Go solo twice in a row', '2回続けてひとりで当てるともらえます'), won: g => run(g.rounds) >= 2 },
  { id: 'coins', name: t('30점 돌파', '30 Club', '30点突破'), how: t('한 게임에서 30점 이상 얻으면 받아요', 'Score 30 or more in one game', '1ゲームで30点以上取るともらえます'), won: g => total(g.rounds) >= 30 },
  { id: 'trophy', name: t('1등', 'Champion', '1位'), how: t('로봇 여섯을 한 번에 모두 이기면 받아요', 'Beat all six robots in one game', 'ロボット6体すべてに勝つともらえます'), won: g => rank(g.rounds) === 1 },
  { id: 'suitcase', name: t('이야기 여행', 'World Tour', 'テーマめぐり'), how: t('여섯 가지 이야기를 모두 해 보면 받아요', 'Play every country', '6つのテーマをぜんぶ遊ぶともらえます'), won: g => g.themes.length >= g.all },
  { id: 'blindfold', name: t('눈 감고 1등', 'Blindfolded', '目かくしで1位'), how: t('엿보기도 꽝도 없이 1등 하면 받아요', 'Win with no peeking and no duds', 'のぞき見もハズレもなしで1位になるともらえます'), won: g => rank(g.rounds) === 1 && !g.peeked && !g.rounds.some(busted) },
  { id: 'rocket', name: t('마지막 판 역전', 'Comeback', '大逆転'), how: t('마지막 판 전에 4등 이하였다가 1등 하면 받아요', 'Be 4th or lower before the last round, then win', '最後の回の前に4位以下から、1位になるともらえます'), won: g => rank(g.rounds.slice(0, -1)) >= 4 && rank(g.rounds) === 1 },
  // 꽝을 목표로 권하지 않도록 맨 뒤에 둔다.
  { id: 'ticket', name: t('꽝도 추억', 'Oh Well', 'ハズレも思い出'), how: t('꽝을 한 번 뽑으면 받아요', 'Hit a dud once', 'ハズレを1回引くともらえます'), won: g => g.rounds.some(busted) },
]
export const robotId = (k: number) => `robot-${k}`
export const IDS = [...Array.from({ length: AIS }, (_, k) => robotId(k)), ...GOALS.map(g => g.id)]

/** 이번 게임으로 새로 받는 스티커. 로봇은 한 게임에 하나, 이긴 로봇 가운데 아직 없는 가장 센 로봇이다. */
export function earned(g: Game, has: (id: string) => boolean = () => false) {
  if (g.rounds.length !== THEME_ROUNDS || g.rounds.some(r => !r.over)) return []
  const mine = total(g.rounds)
  const robot = aiTotals(g.rounds).map((s, k) => ({ s, id: robotId(k) })).filter(x => mine > x.s && !has(x.id)).sort((a, b) => b.s - a.s)[0]
  return [...(robot ? [robot.id] : []), ...GOALS.filter(x => !has(x.id) && x.won(g)).map(x => x.id)]
}

const KEY = 'ai-nunchi.stickers.v1'
type Book = { got: Record<string, string>; themes: string[] }
type Store = Pick<Storage, 'getItem' | 'setItem'> | undefined
export function book(store: Pick<Storage, 'getItem'> | undefined): Book {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? '{}') as Partial<Book> | null, got = raw?.got
    return {
      got: got && typeof got === 'object' ? Object.fromEntries(IDS.flatMap(id => (typeof got[id] === 'string' ? [[id, got[id]]] : []))) : {},
      themes: Array.isArray(raw?.themes) ? raw.themes.filter(t => typeof t === 'string') : [],
    }
  } catch { return { got: {}, themes: [] } }
}

/** 새로 받은 스티커를 붙이고 알려 준다. 이미 있는 것은 그대로 둔다. */
function put(store: Store, day: string, was: Book, themes: string[], fresh: string[]) {
  const next: Book = { got: { ...was.got, ...Object.fromEntries(fresh.map(id => [id, day])) }, themes }
  try { store?.setItem(KEY, JSON.stringify(next)) } catch { /* 저장 공간이 막혀 있으면 이번만 보여 준다 */ }
  return { book: next, fresh }
}
/** 다른 세 게임에서 이룬 것으로 스티커를 받는다. */
export function award(store: Store, day: string, won: string[]) {
  const was = book(store)
  return put(store, day, was, was.themes, OTHERS.map(g => g.id).filter(id => won.includes(id) && !was.got[id]))
}
export function collect(store: Store, day: string, theme: string | null, game: Omit<Game, 'themes'>) {
  const was = book(store), themes = [...new Set([...was.themes, ...(theme ? [theme] : [])])]
  return put(store, day, was, themes, earned({ ...game, themes }, id => !!was.got[id]))
}

/** 다음에 노려 볼 목표. 쉬운 목표부터, 목표를 다 이뤘으면 남은 로봇이다. */
export function next(b: Book) {
  const goal = GOALS.find(g => !b.got[g.id])
  if (goal) return { id: goal.id, name: goal.name, how: goal.how }
  const id = IDS.find(x => !b.got[x])
  return id ? { id, name: t('남은 로봇', 'Remaining robots', '残りのロボット'), how: t('아직 없는 로봇보다 높은 점수를 얻으면 받아요', 'Outscore a robot you have not beaten yet', 'まだ勝っていないロボットより高い点を取るともらえます') } : null
}
