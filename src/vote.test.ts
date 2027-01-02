import { beforeEach, describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 시험용 모듈
import { memory } from '../server/memory.mjs'
import { KEEP, SITE } from '../server/limits'
import server, { type Env } from '../server/vote'

const KEY = `3${[0, 1, 2, 3, 4, 5].map(k => `000000${k}`).join('')}`, ROOM = 'a1b2c3d4e5f6', HOST = '0123456789abcdef'
let env: Env
beforeEach(() => { env = memory() as Env })
const raw = (body: string, room = ROOM, origin = SITE) => server.fetch(new Request(`https://x.dev/r/${room}`, { method: 'POST', body, headers: { origin } }), env)
const post = async (b: object, room = ROOM) => { const r = await raw(JSON.stringify({ key: KEY, ...b }), room); return { status: r.status, ...((await r.json()) as { n: number; open: boolean; votes?: { who: string; no: number }[] }) } }
const v = (who: string, no = 0, rev = 0) => ({ who, no, rev })

describe('표를 모으는 서버', () => {
  it('신입의 기기만 방을 만들고, 개표 전에는 인원만 알려 준다', async () => {
    expect((await post({ votes: [v('aaaa')] })).status).toBe(404)
    expect(await post({ host: HOST })).toEqual({ status: 200, n: 0, open: false })
    expect(await post({ votes: [v('aaaa', 1)] })).toEqual({ status: 200, n: 1, open: false })
    expect(await post({ host: HOST, votes: [v('bbbb')] })).toEqual({ status: 200, n: 2, open: false })
  })
  it('같은 사람의 표는 나중에 고친 것만 센다', async () => {
    await post({ host: HOST, votes: [v('aaaa', 1, 1), v('bbbb')] }); await post({ votes: [v('aaaa', 2, 0)] }); await post({ votes: [v('bbbb', 4, 1)] })
    expect((await post({ host: HOST, open: true })).votes).toEqual([v('aaaa', 1, 1), v('bbbb', 4, 1)])
  })
  it('두 표부터는 신입만, 인원이 차면 누구나 개표하고, 늦은 표는 받지 않는다', async () => {
    await post({ host: HOST, votes: [v('aaaa')] }); expect((await post({ host: HOST, open: true })).open).toBe(false)
    await post({ votes: [v('bbbb')] }); expect((await post({ open: true })).open).toBe(false); expect((await post({ host: 'f'.repeat(16), open: true })).open).toBe(false)
    expect((await post({ votes: [v('cccc')], open: true })).open).toBe(true)
    const late = await post({ votes: [v('dddd'), v('aaaa', 63, 9)] }); expect(late.n).toBe(3); expect(late.votes![0]).toEqual(v('aaaa'))
  })
  it('서른 명까지만 받는다', async () => {
    const many = Array.from({ length: 30 }, (_, k) => v(`a${String(k).padStart(3, '0')}`)); await post({ host: HOST, votes: many })
    expect((await post({ votes: [v('zzzz')] })).n).toBe(30); await post({ votes: [v('a000', 5, 1)] }); expect((await post({ open: true })).votes![0].no).toBe(5)
  })
  it('모양이 다른 요청과 다른 사이트의 요청을 막는다', async () => {
    for (const b of ['', 'null', '[]', '{"key":"3"}', JSON.stringify({ key: KEY, votes: [v('AAAA')] }), JSON.stringify({ key: KEY, votes: [v('aaaa', 64)] }), JSON.stringify({ key: KEY, votes: {} }), JSON.stringify({ key: KEY, x: 'x'.repeat(4000) })]) expect((await raw(b)).status).toBe(400)
    expect((await raw('{}', 'short')).status).toBe(404); expect((await raw('{}', ROOM, 'https://evil.example')).status).toBe(403); expect((await raw('{}', ROOM, 'https://evil.example')).headers.get('access-control-allow-origin')).toBeNull()
    await post({ host: HOST }); expect((await post({ key: `5${KEY.slice(1)}` })).status).toBe(409)
    env.LIMIT = { limit: async () => ({ success: false }) }; expect((await post({})).status).toBe(429)
  })
  it('30일이 지난 투표만 지운다', async () => {
    await post({ host: HOST, votes: [v('aaaa')] }); await server.scheduled(0, env); expect((await post({})).n).toBe(1)
    await env.DB.prepare('UPDATE rooms SET made = ?').bind(Date.now() - KEEP - 1000).run(); await server.scheduled(0, env); expect((await post({})).status).toBe(404)
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM votes').first()).toEqual({ n: 0 })
  })
})
