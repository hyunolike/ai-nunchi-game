import { colorOf, isDud, type Round } from './rules.ts'
import { lesson } from './insight.ts'
import { LANG, t as L } from './lang.ts'

/** 결과에서 "오늘은 이거"로 내미는 이름 하나. stars는 그 이름을 말한 AI 수다. */
export type Prize = { name: string; stars: number; alone: boolean; round: Round }

/** 혼자 맞힌 것 가운데 가장 많은 AI가 말한 이름. 없으면 가장 아깝게 놓친 이름을 내민다. 꽝은 권하지 않는다. */
export function prize(rounds: Round[]): Prize | null {
  const all: Prize[] = rounds.flatMap(r => r.turns.flatMap(t => {
    const card = r.question.cards[t.me]
    return !isDud(card) && !t.ais.includes(t.me) ? [{ name: card.name, stars: card.ais.length, alone: true, round: r }] : []
  }))
  if (all.length) return all.reduce((a, b) => (b.stars > a.stars ? b : a))
  const lost = rounds.flatMap(r => { const x = lesson(r, colorOf); return x && !isDud(r.question.cards[x.better]) ? [{ r, x }] : [] }).sort((a, b) => b.x.missed * b.r.boost - a.x.missed * a.r.boost)[0]
  if (!lost) return null
  const card = lost.r.question.cards[lost.x.better]
  return { name: card.name, stars: card.ais.length, alone: false, round: lost.r }
}

const WATCH = ['drama', 'variety', 'anime', 'music', 'korea', 'japan', 'usa', 'latin'], GO = ['travel', 'food']
/** 이름을 들고 바로 할 일. 특정 영상이나 가게를 고르지 않고 찾는 화면만 연다. */
export function nextStep(theme: string | null, name: string): { label: string; url: string } {
  const q = encodeURIComponent(name)
  if (theme && WATCH.includes(theme)) return { label: L('영상 찾아보기', 'Find it on YouTube', '動画を探す'), url: `https://www.youtube.com/results?search_query=${q}` }
  if (theme && GO.includes(theme)) return { label: L('지도에서 찾기', 'Find it on the map', 'マップで探す'), url: `https://www.google.com/maps/search/?api=1&query=${q}` }
  return { label: L('검색해 보기', 'Look it up', 'もっと知る'), url: LANG === 'ko' ? `https://search.naver.com/search.naver?query=${q}` : `https://www.google.com/search?q=${q}` }
}
/** 결과에서 보여 줄 다음 할 일. 한국어판의 드라마와 영화는 볼 수 있는 곳부터 찾게 한다. */
export function steps(theme: string | null, name: string): { label: string; url: string }[] {
  if (LANG !== 'ko' || theme !== 'drama') return [nextStep(theme, name)]
  return [{ label: '볼 수 있는 곳', url: `https://kinolights.com/search?keyword=${encodeURIComponent(name)}` }, { label: '예고편 보기', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} 예고편`)}` }]
}
