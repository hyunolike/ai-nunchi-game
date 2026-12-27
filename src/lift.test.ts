import { describe, expect, it } from 'vitest'
import { cut, lift, pass, release, start, touch } from './lift'

const ready = (n: number) => start(Array.from({ length: n }).reduce<ReturnType<typeof lift>>((s, _, p) => touch(s, p), lift(n, 6)))

describe('손가락을 떼서 고르는 판', () => {
  it('모두 올려야 시작하고, 시작 전에 떼면 고른 것이 아니다', () => {
    const one = touch(lift(2, 6), 0)
    expect(start(one).phase).toBe('ready')
    expect(release(one, 0)).toMatchObject({ phase: 'ready', picks: [null, null], held: [false, false] })
    expect(start(touch(one, 1)).phase).toBe('run')
  })
  it('떼는 순간 지나가던 작품을 고르고, 다시 올려도 바뀌지 않는다', () => {
    let s = pass(pass(ready(2)))
    s = release(s, 1)
    expect(s.picks).toEqual([null, 2])
    s = release(pass(touch(s, 1)), 1)
    expect(s.picks).toEqual([null, 2])
  })
  it('같은 작품이 지나가는 동안 떼면 누가 먼저든 같은 것을 고른다', () => {
    expect(release(release(ready(2), 1), 0).picks).toEqual([0, 0])
  })
  it('끊긴 터치는 고른 것이 아니고, 돌아올 때까지 멈춘다', () => {
    let s = cut(pass(ready(2)), 0)
    expect(s).toMatchObject({ phase: 'hold', picks: [null, null], at: 1 })
    expect(pass(s)).toBe(s)
    s = touch(s, 0)
    expect(s).toMatchObject({ phase: 'run', at: 1 })
  })
  it('멈춘 동안 다른 사람이 손을 떼도 고른 것이 아니다', () => {
    const s = release(cut(ready(2), 0), 1)
    expect(s.picks).toEqual([null, null])
    expect(touch(s, 0).phase).toBe('hold')
    expect(touch(touch(s, 0), 1).phase).toBe('run')
  })
  it('모두 떼면 바로 끝나고, 끝까지 버티면 고른 것이 없다', () => {
    expect(pass(release(ready(1), 0)).phase).toBe('over')
    let s = ready(1)
    for (let i = 0; i < 6; i++) s = pass(s)
    expect(s).toMatchObject({ phase: 'over', picks: [null] })
  })
})
