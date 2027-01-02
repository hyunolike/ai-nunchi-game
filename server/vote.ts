import { GOALS, PEOPLE, PICKS, unpack, type Vote } from '../src/office.ts'
import { KEEP, SITE } from './limits.ts'

/** 탕비실 채우기의 표를 모으는 서버(Cloudflare Workers, D1). 간식 번호와 표만 30일 둔다. 명세: docs/features/office/spec.md O17 */
type Statement = { bind(...v: unknown[]): Statement; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }> ; run(): Promise<unknown> }
export type Env = { DB: { prepare(sql: string): Statement; batch(l: Statement[]): Promise<unknown> }; LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }
type Room = { key: string; host: string; open: number }
const ours = (o: string | null) => o === SITE || /^http:\/\/localhost:\d+$/.test(o ?? '')
const int = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max
const vote = (v: unknown): v is Vote => { const x = v as Vote; return !!x && typeof x.who === 'string' && /^[0-9a-z]{4}$/.test(x.who) && int(x.rev, 1296) && int(x.no, 2 ** PICKS) }

/** POST /r/방 하나로 만들고, 표를 더하고, 지금 상태를 읽고, 개표한다. 개표 전에는 인원만 알려 준다. */
async function answer(q: Request, env: Env, now: number): Promise<[number, object]> {
  const id = /^\/r\/([0-9a-z]{12})$/.exec(new URL(q.url).pathname)?.[1]
  if (!id || q.method !== 'POST') return [404, { error: 'not found' }]
  if (!ours(q.headers.get('origin'))) return [403, { error: 'origin' }]
  // 주소는 잦은 요청을 막는 데만 쓰고 남기지 않는다.
  if (env.LIMIT && !(await env.LIMIT.limit({ key: q.headers.get('cf-connecting-ip') ?? '' })).success) return [429, { error: 'busy' }]
  const text = await q.text(); let b: { key?: unknown; host?: unknown; votes?: unknown; open?: unknown }
  try { b = JSON.parse(text.length > 4000 ? '' : text) ?? {} } catch { return [400, { error: 'body' }] }
  const votes = b.votes ?? [], host = typeof b.host === 'string' && /^[0-9a-z]{16}$/.test(b.host) ? b.host : null
  if (typeof b.key !== 'string' || !unpack(`v2-${b.key}`) || !Array.isArray(votes) || votes.length > PEOPLE || !votes.every(vote)) return [400, { error: 'body' }]
  const read = () => env.DB.prepare('SELECT key, host, open FROM rooms WHERE id = ?').bind(id).first<Room>()
  let room = await read()
  if (!room) {
    // 방은 신입의 기기만 만든다.
    if (!host) return [404, { error: 'room' }]
    await env.DB.prepare('INSERT OR IGNORE INTO rooms (id, key, host, open, made) VALUES (?, ?, ?, 0, ?)').bind(id, b.key, host, now).run(); room = (await read())!
  }
  if (room.key !== b.key) return [409, { error: 'key' }]
  // 개표한 뒤에 온 표는 더하지 않고, 같은 사람의 표는 나중에 고친 것만 남긴다.
  if (!room.open && votes.length) await env.DB.batch((votes as Vote[]).map(v => env.DB.prepare(`INSERT INTO votes (room, who, rev, no) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT open FROM rooms WHERE id = ?1) = 0 AND ((SELECT COUNT(*) FROM votes WHERE room = ?1) < ${PEOPLE} OR EXISTS (SELECT 1 FROM votes WHERE room = ?1 AND who = ?2)) ON CONFLICT (room, who) DO UPDATE SET rev = excluded.rev, no = excluded.no WHERE excluded.rev > votes.rev`).bind(id, v.who, v.rev, v.no)))
  // 인원이 차면 누구나, 두 표부터는 신입만 개표한다.
  const goal = GOALS.find(g => g === parseInt(room!.key[0], 36))!
  if (b.open === true && !room.open) { await env.DB.prepare('UPDATE rooms SET open = 1 WHERE id = ?1 AND (SELECT COUNT(*) FROM votes WHERE room = ?1) >= ?2').bind(id, host === room.host ? Math.min(2, goal) : goal).run(); room = (await read())! }
  const all = (await env.DB.prepare('SELECT who, rev, no FROM votes WHERE room = ? ORDER BY who').bind(id).all<Vote>()).results
  return [200, { n: all.length, open: Boolean(room.open), ...(room.open ? { votes: all } : {}) }]
}
export default {
  async fetch(q: Request, env: Env) {
    const origin = q.headers.get('origin')
    const [status, body] = await answer(q, env, Date.now()).catch((e): [number, object] => { console.error(e); return [500, { error: 'server' }] })
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(ours(origin) ? { 'access-control-allow-origin': origin! } : {}) } })
  },
  /** 하루 한 번, 30일이 지난 투표를 지운다. */
  async scheduled(_: unknown, env: Env) {
    const old = Date.now() - KEEP
    await env.DB.batch([env.DB.prepare('DELETE FROM votes WHERE room IN (SELECT id FROM rooms WHERE made < ?)').bind(old), env.DB.prepare('DELETE FROM rooms WHERE made < ?').bind(old)])
  },
}
