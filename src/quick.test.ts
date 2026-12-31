import { describe, expect, it } from 'vitest'
import data from '../data/firsts.json'
import map from '../data/map.json'
import { LONGEST, quickLine, quickList, saidOf } from './quick-rules'
import { asked, letGo, moveOn, putOn, settled } from './seen'

const all = quickList(data, new Set()), first = data.films[0], names = (l: { name: string }[]) => l.map(f => f.name)
/** 앞의 n편을 모두 본 사람 하나 */
const after = (list: typeof all, n: number) => { let s = putOn(asked(list, 1), 0); for (let i = 0; i < n; i++) s = putOn(moveOn(letGo(s, 0)), 0); return settled(moveOn(s)) }

describe('아무도 안 본 영화 찾기', () => {
  it('맨 먼저 권한 횟수가 많은 순서로 묻고, 열두 편을 넘지 않는다', () => {
    expect(names(all)).toEqual(names(data.films).slice(0, LONGEST))
    expect(all.length).toBeLessThanOrEqual(LONGEST)
  })
  it('손을 드는 로봇과 질문은 원문에서 그 영화를 맨 먼저 말한 것뿐이다', () => {
    for (const f of data.films) {
      const at = map.asked.flatMap(a => a.said.flatMap((l, k) => (l?.[0] === f.name ? [[a.slug, k] as const] : [])))
      expect(at.length, f.name).toBe(f.n)
      expect(f.ais, f.name).toEqual([...new Set(at.map(x => x[1]))].sort())
      expect([...f.asked].sort(), f.name).toEqual([...new Set(at.map(x => x[0]))].sort())
    }
  })
  it('지운 영화는 묻지 않고, 권한 영화를 다 봤으면 말하지 않은 흥행작을 잇는다', () => {
    expect(names(quickList(data, new Set([first.name])))).not.toContain(first.name)
    const rest = quickList(data, new Set(names(data.films)))
    expect(rest[0]).toMatchObject({ name: data.missing.films[0].name, ais: [], value: data.missing.films[0].value })
    expect(saidOf(rest[0], data)).toContain(`AI ${data.models}곳이 말하지 않은 영화`)
    expect(quickList(data, new Set(names([...data.films, ...data.missing.films])))).toEqual([])
  })
  it('지운 것과 손을 뗀 것을 모두 센 자리를 말한다', () => {
    expect(quickLine(data, after(all, 0), 3)).toBe('우리 셋은 AI가 가장 많이 권한 영화를 안 봤어요')
    expect(quickLine(data, after(all, 2), 3)).toBe('우리 셋은 AI 추천 3편째에 안 본 영화를 찾았어요')
    expect(quickLine(data, after(all, 6), 4)).toBe('우리 넷은 AI 추천 7편째에야 안 본 영화를 찾았어요')
    expect(quickLine(data, after(quickList(data, new Set([first.name])), 1), 1)).toBe('나는 AI 추천 3편째에 안 본 영화를 찾았어요')
    expect(quickLine(data, after(quickList(data, new Set(names(data.films))), 0), 2)).toBe(`우리 둘은 AI가 맨 먼저 권한 ${data.films.length}편을 모두 봤어요`)
  })
})
