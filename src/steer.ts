import { H, W, type Dir, type Land } from './land.ts'

/** 손가락과 키보드 입력을 방향으로 바꾼다. 화면을 모른다. */
const FIRST = 10, TURN = 12, BACK = 18
const isFlat = (d: Dir) => d === 'left' || d === 'right'
const sign = (d: Dir) => (d === 'right' || d === 'down' ? 1 : -1)

/** 누른 자리에서 시작하는 조이스틱. 가던 쪽으로 미는 동안에는 기준점이 따라와서, 비스듬해도 꺾이지 않고 짧게 밀면 바로 꺾인다. */
export function stick(x0: number, y0: number) {
  let lastX = x0, lastY = y0, along = 0, across = 0, now: Dir | null = null
  return {
    move(x: number, y: number): Dir | null {
      const dx = x - lastX, dy = y - lastY
      if (!now) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < FIRST) return null
        now = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
        lastX = x; lastY = y
        return now
      }
      lastX = x; lastY = y
      const go = (isFlat(now) ? dx : dy) * sign(now)
      along = Math.min(0, along + go)
      across += isFlat(now) ? dy : dx
      // 가던 쪽으로 간 만큼 옆으로 샌 것을 잊는다.
      if (go > 0) across = Math.sign(across) * Math.max(0, Math.abs(across) - go * 0.6)
      if (Math.abs(across) >= TURN) now = isFlat(now) ? (across > 0 ? 'down' : 'up') : across > 0 ? 'right' : 'left'
      else if (along <= -BACK) now = ({ left: 'right', right: 'left', up: 'down', down: 'up' } as const)[now]
      else return now
      along = across = 0
      return now
    },
  }
}

/** 앞으로 꺾을 방향 둘까지 기억한다. 더 밀면 마지막 것을 바꾼다. */
export function queue(turns: Dir[], now: Dir | null, d: Dir): Dir[] {
  if ((turns.at(-1) ?? now) === d) return turns
  return turns.length < 2 ? [...turns, d] : [turns[0], d]
}

/** 고양이가 벽을 보고 있으면 내 땅에 가까워지는 쪽을 알려 준다. */
export function offWall(w: Land): Dir | null {
  const { x, y, dir } = w.bodies[0]
  if (!dir || !((dir === 'left' && x === 0) || (dir === 'right' && x === W - 1) || (dir === 'up' && y === 0) || (dir === 'down' && y === H - 1))) return null
  let to = { x: W / 2, y: H / 2 }, best = 999
  if (w.bodies[0].out.length) w.owner.forEach((o, c) => { if (o !== 1) return; const cx = c % W, cy = Math.floor(c / W), d = Math.abs(cx - x) + Math.abs(cy - y); if (d < best) { best = d; to = { x: cx, y: cy } } })
  if (isFlat(dir)) return (to.y === y ? y < H / 2 : to.y > y) ? 'down' : 'up'
  return (to.x === x ? x < W / 2 : to.x > x) ? 'right' : 'left'
}
