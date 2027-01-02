// 시험용. D1과 같은 SQLite를 메모리에 띄워 server/vote.ts를 그대로 돌린다.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite')

export function memory() {
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync('server/migrations/0001_rooms.sql', 'utf8'))
  const prepare = (sql, v = []) => ({ bind: (...v) => prepare(sql, v), first: async () => db.prepare(sql).get(...v) ?? null, all: async () => ({ results: db.prepare(sql).all(...v).map(r => ({ ...r })) }), run: async () => db.prepare(sql).run(...v) })
  return { DB: { prepare, batch: async l => { for (const s of l) await s.run() } } }
}
