import { describe, expect, it } from 'vitest'
import { LATEST } from './data'
import { W, field, usable, type Dir } from './land'
import { offWall, queue, stick } from './steer'

/** 손가락이 지나간 자리를 넣으면 바뀐 방향만 돌려준다. */
const trace = (points: [number, number][]) => { const s = stick(points[0][0], points[0][1]), seen: Dir[] = []; for (const [x, y] of points.slice(1)) { const d = s.move(x, y); if (d && d !== seen.at(-1)) seen.push(d) } return seen }
const line = (x0: number, y0: number, x1: number, y1: number, n = 20) => Array.from({ length: n + 1 }, (_, i): [number, number] => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n])

describe('손가락 조작', () => {
  it('비스듬히 길게 밀어도 한 번만 꺾인다', () => {
    expect(trace(line(100, 100, 260, 160))).toEqual(['right'])
    expect(trace(line(100, 300, 60, 120))).toEqual(['up'])
    expect(trace(line(100, 100, 260, 160, 2))).toEqual(['right'])
  })
  it('손을 떼지 않고 네모를 그리면 그대로 네 번 꺾인다', () => {
    expect(trace([...line(100, 200, 100, 120), ...line(100, 120, 180, 120), ...line(180, 120, 180, 200), ...line(180, 200, 100, 200)])).toEqual(['up', 'right', 'down', 'left'])
  })
  it('길게 민 뒤에도 조금만 움직이면 바로 꺾인다', () => {
    expect(trace([...line(100, 100, 260, 100), ...line(260, 100, 260, 114, 4)])).toEqual(['right', 'down'])
  })
  it('손가락이 떨리는 정도로는 꺾이지 않는다', () => {
    expect(trace([[100, 100], [105, 103], [98, 96], [104, 106], [100, 100]])).toEqual([])
  })
})
describe('방향 기억하기', () => {
  it('두 번까지 기억하고, 더 밀면 마지막 것을 바꾼다. 같은 방향은 쌓지 않는다', () => {
    expect(queue([], 'up', 'up')).toEqual([])
    expect(queue([], 'up', 'left')).toEqual(['left'])
    expect(queue(['left'], 'up', 'down')).toEqual(['left', 'down'])
    expect(queue(['left', 'down'], 'up', 'right')).toEqual(['left', 'right'])
  })
})
describe('벽', () => {
  const w = field(LATEST.questions.filter(usable)[0], 'a'), me = w.bodies[0]
  it('벽에 닿으면 내 땅 쪽으로 저절로 꺾고, 벽이 아니면 그대로 둔다', () => {
    Object.assign(me, { x: 0, y: 20, dir: 'left', out: [600] })
    expect(offWall(w)).toBe('down')
    Object.assign(me, { x: W - 1, y: 41, dir: 'down', out: [600] })
    expect(offWall(w)).toBe('left')
    Object.assign(me, { x: 10, y: 20, dir: 'left' })
    expect(offWall(w)).toBeNull()
  })
})
