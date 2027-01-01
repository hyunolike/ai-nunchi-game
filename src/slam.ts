/** 식탁 치기 보스전의 규칙과 두드림 감지. 화면과 소리는 slam-lab.ts에 있다. */
export type Film = { name: string; ais: number[]; value: number }
export type Turn = Film & { hint: boolean; twice: boolean; hit: boolean | null }
export type Fight = { turns: Turn[]; at: number; hp: number; full: number; hearts: number; level: number; streak: number }
export const HEARTS = 8, TURNS = 12, QUIET = 7, COMBO = 3
/** 이길 때마다 생각할 시간과 힌트가 준다. 시간은 이름을 다 부른 뒤부터의 ms다. */
export const LEVELS = [{ think: 2200, hints: 3 }, { think: 1800, hints: 2 }, { think: 1500, hints: 0 }, { think: 1200, hints: 0 }, { think: 900, hints: 0 }]
export const levelOf = (level: number) => LEVELS[Math.min(level, LEVELS.length) - 1]

/** 같은 씨앗이면 같은 보스다. */
export function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const mixed = <T>(list: T[], r: () => number) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

/** AI가 말한 영화의 반격을 더하면 마음이 다 닳게 고른다. 그래서 무턱대고 계속 치면 이기기 어렵다. */
export function begin(said: Film[], missing: Film[], seed: string, level = 1): Fight {
  const r = seeded(seed), { hints } = levelOf(level), quiet = mixed(missing, r).slice(0, QUIET)
  let loud: Film[] = []
  for (let i = 0; i < 200; i++) { loud = mixed(said, r).slice(0, TURNS - QUIET); if (loud.reduce((n, f) => n + f.ais.length, 0) >= HEARTS + 2) break }
  // 알려 주는 세 편에는 둘이 꼭 섞이고, 마지막은 공격할 수 있는 영화다.
  const first = mixed([quiet[0], loud[0], loud[1]], r), last = quiet[1], rest = mixed([...quiet.slice(2), ...loud.slice(2)], r)
  const turns = [...first, ...rest, last].map((f, i, a) => ({ ...f, hint: i < hints, twice: i === a.length - 1, hit: null }))
  const full = Math.round(quiet.reduce((n, f) => n + f.value, 0) * 0.9)
  return { turns, at: 0, hp: full, full, hearts: HEARTS, level, streak: 0 }
}
/** 이미 셋 넘게 잇달아 맞혔으면 1.5배다. 참아서 맞힌 것도 센다. */
export const damage = (t: Turn, streak = 0) => (t.ais.length ? 0 : Math.round(t.value * (t.twice ? 2 : 1) * (streak >= COMBO ? 1.5 : 1)))
/** 한 편에 한 번만 답한다. 치지 않으면 아무 일도 없지만 공격할 기회를 놓친다. */
export function answer(g: Fight, hit: boolean): Fight {
  const t = g.turns[g.at], turns = g.turns.map((x, i) => (i === g.at ? { ...x, hit } : x))
  return { ...g, turns, at: g.at + 1, hp: hit ? Math.max(0, g.hp - damage(t, g.streak)) : g.hp, streak: hit === !t.ais.length ? g.streak + 1 : 0, hearts: hit ? Math.max(0, g.hearts - t.ais.length) : g.hearts }
}
export const ended = (g: Fight): 'won' | 'lost' | null => (g.hp === 0 ? 'won' : g.hearts === 0 || g.at >= g.turns.length ? 'lost' : null)

/** 가만히 있을 때의 값에서 얼마나 갑자기 벗어났는지로 두드림을 안다. 단위는 m/s², 시각은 ms다. */
export const FLOOR = 0.5, REST = 350
export class Knock {
  limit = FLOOR; level = 0
  private base: number[] | null = null; private last = -1e9
  feed(a: number[], t: number): boolean {
    if (!this.base) { this.base = [...a]; return false }
    this.level = Math.hypot(...a.map((v, i) => v - this.base![i]))
    this.base = this.base.map((v, i) => v + (a[i] - v) * 0.08)
    if (this.level < this.limit || t - this.last < REST) return false
    this.last = t; return true
  }
}
/** 연습으로 친 세기와 스피커가 울린 세기로 기준을 정한다. 둘이 가까우면 말이 끝난 뒤에만 듣는다. */
export function tune(peaks: number[], still: number, voice: number): { limit: number; early: boolean } {
  const half = Math.min(...peaks) * 0.5, early = voice * 1.5 <= half
  return { limit: Math.max(FLOOR, still * 3, half), early }
}
