import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { client } from '../scripts/genrank.mjs'
// @ts-expect-error 타입이 없는 스크립트
import { collect, recompare } from '../scripts/collect.mjs'
// @ts-expect-error 타입이 없는 스크립트
import { MODELS } from '../scripts/snapshot.mjs'

type Handler = (req: IncomingMessage, res: ServerResponse, n: number) => void
let root: string, dir: string, stop: () => void, seen: string[], waits: number[]
const LAST = '2026-12-20', NEW = '2026-12-27'
const pool = JSON.parse(readFileSync('data/pool.json', 'utf8')).questions as { slug: string; category: string; text: string }[]
const last = JSON.parse(readFileSync(`data/weeks/${LAST}.json`, 'utf8'))
const runs = { runs: [{ week_start: NEW, scope: 'national', status: 'completed' }, { week_start: LAST, scope: 'national', status: 'completed' }] }

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'nunchi-'))
  dir = root
  mkdirSync(join(root, 'games'))
  mkdirSync(join(root, 'changes'))
  copyFileSync(`data/weeks/${LAST}.json`, join(dir, `${LAST}.json`))
  seen = []
  waits = []
})
afterEach(() => { stop?.(); rmSync(root, { recursive: true, force: true }) })

async function api(handler: Handler, extra = {}) {
  let n = 0
  const server = createServer((req, res) => { seen.push(req.url!); handler(req, res, ++n) })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  stop = () => { server.closeAllConnections(); server.close() }
  return client({ key: 'test', base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, dir: join(root, 'cache'), wait: async (ms: number) => { waits.push(ms) }, log: () => {}, ...extra })
}
const send = (res: ServerResponse, status: number, body: unknown, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)) }
const run = (a: unknown) => collect({ api: a, dir, games: join(root, 'games'), changed: join(root, 'changes'), raw: join(root, 'cache'), pool, log: () => {} })
const files = () => readdirSync(dir).filter(f => f.endsWith('.json')).sort()
const untouched = () => { expect(existsSync(join(root, 'games', `${NEW}.json`))).toBe(false); expect(files()).toEqual([`${LAST}.json`]); expect(JSON.parse(readFileSync(join(dir, `${LAST}.json`), 'utf8'))).toEqual(last) }

/** 지난주 기록을 API 응답 모양으로 되돌린다. */
function result(slug: string, change: { week?: string; empty?: boolean; without?: string } = {}) {
  const q = last.questions[slug]
  return {
    question: { slug, text: q.text }, week_start: change.week ?? NEW, methodology_version: '7.3', models: last.models.map((m: { id: string; name: string }) => ({ model_id: m.id, name: m.name })),
    responses: MODELS.map((id: string) => {
      const list = q.answers[id]
      return { model_id: id, status: list && !change.empty && id !== change.without ? 'ok' : 'empty', measured_at: `${NEW}T00:00:00Z`, response_text: '', entities: change.empty || id === change.without ? [] : (list ?? []).map((e: { n: string; s: string }, i: number) => ({ name: e.n, slug: e.s, rank: i + 1, role: 'answer' })) }
    }),
  }
}
const asked = (req: IncomingMessage) => new URL(req.url!, 'http://x').searchParams.get('slugs')!.split(',')
const good: Handler = (req, res) => (req.url!.startsWith('/runs') ? send(res, 200, runs) : send(res, 200, { results: asked(req).map(s => result(s)) }))

it('새 주를 받으면 기록을 하나 더하고 지난 기록은 그대로 둔다', async () => {
  const a = await api(good)
  expect(await run(a)).toEqual({ status: 'new', week: NEW })
  expect(files()).toEqual([`${LAST}.json`, `${NEW}.json`])
  const made = JSON.parse(readFileSync(join(dir, `${NEW}.json`), 'utf8'))
  expect(Object.keys(made.questions)).toHaveLength(pool.length)
  expect(made.questions[pool[0].slug].answers).toEqual(last.questions[pool[0].slug].answers)
  expect(JSON.parse(readFileSync(join(root, 'games', `${NEW}.json`), 'utf8')).questions.length).toBeGreaterThanOrEqual(35)
  // 측정 목록 1번과 25개씩 여섯 번. 분당 한도를 지키려고 사이를 띄운다.
  expect(seen).toHaveLength(1 + Math.ceil(pool.length / 25))
  expect(waits.slice(1).every(ms => ms > 1500)).toBe(true)
  // 이미 받은 주는 다시 받지 않는다.
  expect((await run(a)).status).toBe('same')
  expect(seen).toHaveLength(2 + Math.ceil(pool.length / 25))
})
it('503이면 알려 준 시간만큼 쉬고 다시 묻는다', async () => {
  const a = await api((req, res, n) => (n === 2 ? send(res, 503, { code: 'UNAVAILABLE' }, { 'retry-after': '7' }) : good(req, res, n)))
  expect((await run(a)).status).toBe('new')
  expect(waits).toContain(7000)
})
it('계속 503이면 세 번에서 멈추고 마지막 정상 데이터를 유지한다', async () => {
  const a = await api((_, res) => send(res, 503, { code: 'UNAVAILABLE' }))
  expect(await run(a)).toMatchObject({ status: 'kept', week: LAST, code: 'UNAVAILABLE' })
  expect(seen).toHaveLength(3)
  untouched()
})
it('하루 한도를 다 쓰면 다시 묻지 않고 바로 멈춘다', async () => {
  const a = await api((req, res, n) => (n === 1 ? good(req, res, n) : send(res, 429, { code: 'QUOTA_EXCEEDED' }, { 'retry-after': '40000' })))
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'QUOTA_EXCEEDED' })
  expect(seen).toHaveLength(2)
  untouched()
})
it('응답이 너무 느리면 기다리지 않고 유지한다', async () => {
  const a = await api(() => {}, { timeout: 60 })
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'TIMEOUT' })
  untouched()
})
it('본문이 비었거나 깨졌으면 유지한다', async () => {
  const a = await api((_, res) => send(res, 200, ''))
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'EMPTY' })
  untouched()
})
it('200이어도 답변이 대부분 비었거나 다른 주면 저장하지 않는다', async () => {
  let a = await api((req, res) => (req.url!.startsWith('/runs') ? send(res, 200, runs) : send(res, 200, { results: asked(req).map(s => result(s, { empty: true })) })))
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'BAD_DATA' })
  untouched()
  stop()
  rmSync(join(root, 'cache'), { recursive: true, force: true })
  a = await api((req, res) => (req.url!.startsWith('/runs') ? send(res, 200, runs) : send(res, 200, { results: asked(req).map(s => result(s, { week: LAST })) })))
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'BAD_DATA' })
  untouched()
})
it('AI 한 곳의 답이 통째로 빠지면 저장하지 않는다', async () => {
  const a = await api((req, res) => (req.url!.startsWith('/runs') ? send(res, 200, runs) : send(res, 200, { results: asked(req).map(s => result(s, { without: MODELS[2] })) })))
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'BAD_DATA', reason: expect.stringContaining('GPT-6 Luna') })
  untouched()
})
it('키가 없으면 부르지 않고 유지한다', async () => {
  const a = await api(good, { key: '' })
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'NO_KEY' })
  expect(seen).toHaveLength(0)
})
it('바뀌지 않은 응답은 저장해 둔 것을 쓴다', async () => {
  const a = await api((req, res) => (req.headers['if-none-match'] === '"v1"' ? res.writeHead(304).end() : send(res, 200, { hello: 1 }, { etag: '"v1"' })))
  expect(await a.get('/x', 'x')).toEqual({ hello: 1 })
  expect(await a.get('/x', 'x')).toEqual({ hello: 1 })
  expect(seen).toHaveLength(2)
})
/** 하루에 정해진 몫만 답하는 서버. 묶음은 질문 수만큼 센다. */
const daily = (limit: number) => { let used = 0; return { next: () => { used = 0 }, handler: ((req, res, n) => { const cost = req.url!.startsWith('/runs') ? 1 : asked(req).length; if (used + cost > limit) return send(res, 429, { code: 'QUOTA_EXCEEDED' }); used += cost; good(req, res, n) }) as Handler } }
it('하루 100번이어도 받은 묶음은 다시 묻지 않고 다음 날 이어 받아 이틀에 끝낸다', async () => {
  const day = daily(100), a = await api(day.handler)
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'QUOTA_EXCEEDED' })
  untouched()
  const first = seen.filter(u => u.includes('slugs=') ).slice(0, 3)
  day.next()
  seen.length = 0
  expect(await run(a)).toEqual({ status: 'new', week: NEW })
  for (const u of first) expect(seen).not.toContain(u)
  expect(Object.keys(JSON.parse(readFileSync(join(dir, `${NEW}.json`), 'utf8')).questions)).toHaveLength(pool.length)
})
it('검사를 통과하지 못한 묶음은 버리고 다음에 새로 받는다', async () => {
  let bad = true
  const a = await api((req, res, n) => (bad && !req.url!.startsWith('/runs') ? send(res, 200, { results: asked(req).map(s => result(s, { empty: true })) }) : good(req, res, n)))
  expect(await run(a)).toMatchObject({ status: 'kept', code: 'BAD_DATA' })
  bad = false
  expect((await run(a)).status).toBe('new')
})
it('질문 목록이 바뀌면 전에 받은 묶음을 잘못 쓰지 않는다', async () => {
  const day = daily(60), a = await api(day.handler)
  expect((await run(a)).status).toBe('kept')
  day.next()
  const other = [...pool].reverse(), b = daily(1000)
  stop()
  const c = await api(b.handler)
  expect(await collect({ api: c, dir, games: join(root, 'games'), changed: join(root, 'changes'), raw: join(root, 'cache'), pool: other, log: () => {} })).toEqual({ status: 'new', week: NEW })
  expect(Object.keys(JSON.parse(readFileSync(join(dir, `${NEW}.json`), 'utf8')).questions)).toHaveLength(pool.length)
})

const again = (a: unknown) => recompare({ api: a, dir, changed: join(root, 'changes'), raw: join(root, 'cache'), pool, log: () => {} })
const change = () => JSON.parse(readFileSync(join(root, 'changes', `${NEW}.json`), 'utf8'))
/** 지난 주는 질문 하나씩 답한다. limit만큼 답한 뒤에는 한도에 걸린다. */
const past = (limit = 1000) => { let used = 0; return { next: () => { used = 0 }, handler: ((req, res, n) => { const m = /^\/questions\/([^/]+)\/results\?.*week=([\d-]+)/.exec(req.url!); if (!m) return good(req, res, n); if (++used > limit) return send(res, 429, { code: 'QUOTA_EXCEEDED' }); send(res, 200, result(decodeURIComponent(m[1]), { week: m[2] })) }) as Handler } }
it('지난주 원문이 없어 비어 있던 비교를 받아서 채우고, 답변과 문제는 고치지 않는다', async () => {
  const a = await api(past().handler)
  expect((await run(a)).status).toBe('new')
  expect(change().moves).toBeNull()
  const kept = [join(dir, `${NEW}.json`), join(root, 'games', `${NEW}.json`)].map(f => readFileSync(f, 'utf8'))
  seen.length = 0
  expect(await again(a)).toBe('filled')
  expect(change().moves).toEqual([])
  expect(change().firsts).toHaveLength(MODELS.length)
  expect(seen).toHaveLength(Object.keys(last.questions).length)
  expect([join(dir, `${NEW}.json`), join(root, 'games', `${NEW}.json`)].map(f => readFileSync(f, 'utf8'))).toEqual(kept)
  // 채운 뒤에는 더 묻지 않는다.
  seen.length = 0
  expect(await again(a)).toBe('full')
  expect(seen).toEqual([])
})
it('하루 한도에 걸리면 비운 채로 두고, 다음 날 남은 질문만 받아 채운다', async () => {
  const day = past(100), a = await api(day.handler)
  await run(a)
  expect(await again(a)).toBe('later')
  expect(change().moves).toBeNull()
  day.next()
  seen.length = 0
  expect(await again(a)).toBe('filled')
  expect(seen).toHaveLength(Object.keys(last.questions).length - 100)
})
it('받은 원문이 저장된 답과 다르면 견주지 않는다', async () => {
  const a = await api(past().handler)
  await run(a)
  const file = join(dir, `${NEW}.json`), made = JSON.parse(readFileSync(file, 'utf8'))
  delete made.questions[pool[0].slug]
  writeFileSync(file, JSON.stringify(made))
  expect(await again(a)).toBe('later')
  expect(change().moves).toBeNull()
})
