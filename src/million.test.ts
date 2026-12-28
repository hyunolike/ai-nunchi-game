import { describe, expect, it } from 'vitest'
import data from './million.json'
import game from './data.json'
import { beaten, counts, find, next, rare, saidBy, vague, type Film } from './million'

const films: Film[] = [
  { name: '명량', year: 2014, value: 9, also: [] }, { name: '광해, 왕이 된 남자', year: 2012, value: 8, also: ['광해'] },
  { name: '신과함께-죄와 벌', year: 2017, value: 7, also: ['신과함께1'] }, { name: '신과함께-인과 연', year: 2018, value: 6, also: ['신과함께2'] }, { name: '범죄도시2', year: 2022, value: 5, also: [] }, { name: '범죄도시3', year: 2023, value: 4, also: [] },
]
describe('적은 제목을 찾는다', () => {
  it('띄어쓰기와 문장부호가 달라도, 줄여 불러도 찾는다', () => {
    expect(find(films, ' 신과 함께: 죄와벌 ')).toBe(2)
    expect(find(films, '범죄도시 2')).toBe(4)
    expect(find(films, '광해')).toBe(1)
    expect(find(films, '명량'.normalize('NFD'))).toBe(0)
  })
  it('없는 제목이나 빈칸은 찾지 않는다', () => { for (const t of ['아바타', '', ' !', '범죄도시', '범죄도시4']) expect(find(films, t)).toBeNull() })
  it('여러 편에 걸리는 제목은 몇 편인지 되묻는다. 한 편뿐이면 되묻지 않는다', () => {
    expect(vague(films, '범죄도시')).toBe(true)
    expect(vague(films, '신과 함께')).toBe(true)
    for (const t of ['명', '광해, 왕', '아바타', '']) expect(vague(films, t)).toBe(false)
  })
})
describe('AI와 견준다', () => {
  const said = [['명량', '광해', '광해, 왕이 된 남자', '아바타'], null, ['명량', '명량'], []]
  it('같은 영화를 두 이름으로 말해도 한 편이고, 답이 없는 AI는 겨루지 않는다', () => {
    expect(saidBy(films, said)[1]).toEqual([0])
    expect(counts(films, said)).toEqual([2, null, 1, 0])
  })
  it('비기면 내가 앞서고, 한 편도 못 적으면 아무도 이기지 못한다', () => {
    expect(beaten([2, null, 1, 0], 1)).toBe(2)
    expect(beaten([2, null, 1, 0], 0)).toBe(0)
  })
  it('다음 로봇까지 남은 편수를 말하고, 다 이겼으면 없다', () => {
    expect(next([5, null, 3], 1)).toEqual({ k: 2, left: 2 })
    expect(next([5, null, 3], 5)).toBeNull()
  })
  it('AI가 가장 많이 빠뜨린 것을 고르고, 같으면 관객이 많은 쪽이다', () => {
    expect(rare(films, said, [0, 1])).toBe(1)
    expect(rare(films, said, [5, 4])).toBe(4)
    expect(rare(films, said, [])).toBeNull()
  })
})
describe('실린 자료', () => {
  it('천만을 넘은 영화만 관객이 많은 순서로 있고, 부르는 이름이 겹치지 않는다', () => {
    const all = data.films as Film[]
    expect(all.length).toBeGreaterThanOrEqual(25)
    expect(all.every(f => f.value >= 10_000_000)).toBe(true)
    expect(all.map(f => f.value)).toEqual([...all.map(f => f.value)].sort((a, b) => b - a))
    all.forEach((f, i) => { for (const n of [f.name, ...f.also]) expect([n, find(all, n)]).toEqual([n, i]) })
  })
  it('12월 20일 주에 AI가 말한 편수는 원문의 이름을 센 것과 같다', () => {
    if (game.week !== '2026-12-20') return
    const q = game.questions.find(x => x.slug === data.slug)!
    expect(counts(data.films as Film[], q.said)).toEqual([24, 22, 25, 10, 7, 6])
  })
})
