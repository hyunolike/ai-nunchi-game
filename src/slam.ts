/** 왕로봇 여섯을 차례로 잡는 혼자 하는 보스전의 규칙. 화면과 소리는 slam-view.ts에 있다. */
/** asked는 그 영화가 답으로 나온 질문의 자리다. 결과에서 그 질문의 원문을 잇는다. */
export type Film = { name: string; ais: number[]; value: number; asked?: number[] }
export type Pool = { said: Film[]; missing: Film[]; models: string[] }
export type Move = 'left' | 'right' | 'late'
export type Perk = 'big' | 'small' | 'combo' | 'heart' | 'ear' | 'slow' | 'keep' | 'last'
export type Run = { seed: string; order: number[]; boss: number; drawn: number; used: string[]; cards: [Film, Film]; hp: number; full: number; hearts: number; mult: number; perks: Perk[]; grudges: string[] }
export type Blow = { right: boolean; base: number; times: number; damage: number; hurt: number; gain: number; revenge: boolean }
/** 놓친 영화와, 그때 맞혔으면 들어갔을 대미지 */
export type Miss = { film: Film; damage: number; boss: number }
/** 한 판의 증명서. beat는 잡은 로봇, sum은 찾은 영화의 관객 합계다. */
export type Card = { beat: number[]; films: number; sum: number; best: string; hit: number; week: string }

export const HEARTS = 10, BOSSES = 6, EASY = 2
/** 보스 체력. 단위는 명이고, 관객 수에 배수를 곱한 대미지로 깎는다. */
export const HP = [0.3, 1, 1.8, 2.7, 3.6, 5].map(v => v * 1e8)
/** 두 장을 보고 고를 시간(ms) */
export const TIME = [6000, 5400, 4800, 4300, 3800, 3300]
export const PERKS: Record<Perk, { name: string; text: string }> = {
  big: { name: '대작 사냥', text: '관객 700만 넘는 영화는 대미지 2배' },
  small: { name: '작은 거인', text: '관객 600만 안 되는 영화는 대미지 3배' },
  combo: { name: '연타', text: '맞힐 때마다 공격력 +1 더' },
  heart: { name: '국밥 한 그릇', text: '하트 5개 회복' },
  ear: { name: '엿듣기', text: '보스마다 처음 두 번은 답을 미리 봄' },
  slow: { name: '느긋한 손', text: '생각할 시간 1초 더' },
  keep: { name: '강심장', text: '틀려도 공격력이 줄지 않음' },
  last: { name: '벼랑 끝', text: '하트가 4개 이하면 대미지 3배' },
}

/** 같은 씨앗이면 같은 판이다. */
export function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** 말하지 않은 영화 하나와, 지금 보스인 AI가 실제로 말한 영화 하나. 한 판에 같은 영화는 다시 나오지 않는다. */
function draw(g: Omit<Run, 'cards'>, pool: Pool): Run {
  const r = seeded(`${g.seed}/${g.boss}/${g.drawn}`), fresh = (list: Film[]) => list.filter(f => !g.used.includes(f.name)), one = (...lists: Film[][]) => { const l = lists.find(x => x.length)!; return l[Math.floor(r() * l.length)] }
  const own = pool.said.filter(f => f.ais.includes(g.order[g.boss]))
  const all = fresh(pool.missing), owed = all.filter(f => g.grudges.includes(f.name))
  // 전에 놓친 영화가 있으면 가끔 다시 나온다. 미리 알려 주면 답이 드러나므로 맞힌 뒤에만 말한다.
  const quiet = owed.length && r() < 0.35 ? one(owed) : one(all, pool.missing), loud = one(fresh(own), fresh(pool.said), own)
  return { ...g, cards: r() < 0.5 ? [quiet, loud] : [loud, quiet], drawn: g.drawn + 1, used: [...g.used, quiet.name, loud.name] }
}
/** 한국 영화를 적게 말한 AI부터 많이 말한 AI 순서로 나온다. */
export const order = (pool: Pool) => pool.models.map((_, k) => k).sort((a, b) => count(pool, a) - count(pool, b) || a - b)
export const count = (pool: Pool, k: number) => pool.said.filter(f => f.ais.includes(k)).length
export const begin = (pool: Pool, seed: string, grudges: string[] = []): Run => draw({ seed, order: order(pool), boss: 0, drawn: 0, used: [], hp: HP[0], full: HP[0], hearts: HEARTS, mult: 1, perks: [], grudges }, pool)

const has = (g: Run, p: Perk) => g.perks.includes(p)
/** 처음 두 번은 답을 보여 주고 시간을 재지 않는다. 설명을 읽는 대신 해 보고 안다. */
export const lesson = (g: Run) => g.boss === 0 && g.drawn <= EASY
export const peek = (g: Run) => lesson(g) || (has(g, 'ear') && g.drawn <= EASY)
export const time = (g: Run) => (lesson(g) ? Infinity : TIME[g.boss] + (has(g, 'slow') ? 1000 : 0))

/** AI가 말하지 않은 영화를 고르면 관객 수 × 공격력으로 때린다. 말한 영화를 고르면 말한 AI 수만큼 맞고, 늦으면 한 대 맞는다. */
export function judge(g: Run, move: Move): Blow {
  const none = { right: false, base: 0, times: 1, damage: 0, hurt: 0, gain: 0, revenge: false }
  if (move === 'late') return { ...none, hurt: 1 }
  const film = g.cards[move === 'left' ? 0 : 1], v = film.value
  if (film.ais.length) return { ...none, hurt: film.ais.length }
  const revenge = g.grudges.includes(film.name)
  const times = g.mult * (revenge ? 2 : 1) * (has(g, 'big') && v > 7e6 ? 2 : 1) * (has(g, 'small') && v < 6e6 ? 3 : 1) * (has(g, 'last') && g.hearts <= 4 ? 3 : 1)
  return { ...none, right: true, base: v, times, damage: v * times, gain: has(g, 'combo') ? 2 : 1, revenge }
}
export function play(g: Run, move: Move, pool: Pool): Run {
  const b = judge(g, move), hitName = b.revenge ? g.cards[move === 'left' ? 0 : 1].name : ''
  const next = { ...g, grudges: g.grudges.filter(n => n !== hitName), hp: Math.max(0, g.hp - b.damage), hearts: Math.max(0, g.hearts - b.hurt), mult: b.right ? g.mult + b.gain : has(g, 'keep') ? g.mult : Math.ceil(g.mult / 2) }
  return next.hp && next.hearts ? draw(next, pool) : next
}
/** 보스를 잡으면 셋 가운데 하나를 고른다. 이미 가진 것은 나오지 않는다. */
export function offers(g: Run): Perk[] {
  const r = seeded(`${g.seed}/고르기/${g.boss}`), left = (Object.keys(PERKS) as Perk[]).filter(p => p === 'heart' ? g.hearts < HEARTS : !has(g, p)), out: Perk[] = []
  while (out.length < 3 && left.length) out.push(left.splice(Math.floor(r() * left.length), 1)[0])
  return out
}
/** 다음 보스로 가면 하트를 둘 채우고 배수는 처음부터 다시 쌓는다. */
export function advance(g: Run, perk: Perk, pool: Pool): Run {
  const boss = g.boss + 1
  return draw({ ...g, boss, drawn: 0, hp: HP[boss], full: HP[boss], mult: 1, hearts: Math.min(HEARTS, g.hearts + 2 + (perk === 'heart' ? 5 : 0)), perks: perk === 'heart' ? g.perks : [...g.perks, perk] }, pool)
}

/** 이번 보스에게서 놓친 영화 하나만 맞혔어도 잡았을지 본다. 남은 체력보다 큰 것만 말한다. */
export const almost = (g: Run, missed: Miss[]): Miss | null => missed.filter(m => m.boss === g.boss && m.damage >= g.hp).sort((a, b) => b.damage - a.damage)[0] ?? null
/** 등급은 운이 아니라 잡은 로봇 수로만 정한다. */
export const GRADES = [{ from: 0, name: '종이', title: '눈치 새싹' }, { from: 2, name: '은박', title: '영화 탐정' }, { from: 4, name: '금박', title: '영화 사냥꾼' }, { from: 6, name: '무지개', title: 'AI를 이긴 사람' }]
export const grade = (beat: number) => GRADES.findLastIndex(x => beat >= x.from)
export const better = (a: Card, b: Card | null) => !b || a.beat.length > b.beat.length || (a.beat.length === b.beat.length && a.sum > b.sum)
/** 카드를 제 등급 칸에 남기고, 비어 있는 아래 칸도 채운다. 엠블럼을 모으려고 일부러 질 까닭이 없게 한다. */
export const pin = (cards: (Card | null)[], c: Card): (Card | null)[] => { const k = grade(c.beat.length); return cards.map((old, i) => (i === k ? (better(c, old) ? c : old) : i < k ? old ?? c : old)) }
