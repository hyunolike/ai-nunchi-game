// GenRank.com API를 부르는 유일한 곳. 키는 환경변수로만 받고 게임에는 들어가지 않는다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const sleep = ms => new Promise(done => setTimeout(done, ms))
export class ApiError extends Error {
  constructor(message, { status = 0, code = '', retry = false } = {}) { super(message); Object.assign(this, { status, code, retry }) }
}

/**
 * 받은 응답을 dir에 저장해 두고, 다시 물을 때는 ETag로 바뀐 것만 받는다.
 * keep이 참이면(지난 주처럼 더 바뀌지 않는 응답) 저장된 것을 그대로 쓴다.
 */
export function client({ key = process.env.GENRANK_API_KEY, base = process.env.GENRANK_API_BASE ?? 'https://www.genrank.com/api/v2', dir = 'cache/api', perMinute = Number(process.env.GENRANK_PER_MINUTE ?? 28), timeout = 20_000, tries = 3, wait = sleep, log = console.error } = {}) {
  let next = 0
  const left = { day: null, month: null, calls: 0 }
  async function call(path, etag) {
    if (!key) throw new ApiError('GENRANK_API_KEY가 없습니다.', { code: 'NO_KEY' })
    const now = Date.now(), at = Math.max(now, next)
    next = at + 60_000 / perMinute
    await wait(at - now)
    left.calls++
    let res
    try {
      res = await fetch(base + path, { headers: { Authorization: `Bearer ${key}`, ...(etag ? { 'If-None-Match': etag } : {}) }, signal: AbortSignal.timeout(timeout) })
    } catch (e) {
      throw new ApiError(e.name === 'TimeoutError' ? `${timeout / 1000}초 안에 응답이 없습니다.` : '연결하지 못했습니다.', { code: e.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK', retry: true })
    }
    left.day = res.headers.get('x-quota-remaining') ?? left.day
    left.month = res.headers.get('x-quota-month-remaining') ?? left.month
    if (res.status === 304) return { same: true }
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      const seconds = Number(res.headers.get('retry-after')) || 5
      throw Object.assign(new ApiError(`응답 ${res.status} ${body?.code ?? ''}`.trim(), { status: res.status, code: body?.code ?? '', retry: res.status === 503 || res.status >= 500 || (res.status === 429 && body?.code !== 'QUOTA_EXCEEDED') }), { seconds })
    }
    if (!body || typeof body !== 'object') throw new ApiError('빈 응답입니다.', { status: res.status, code: 'EMPTY', retry: true })
    return { body, etag: res.headers.get('etag') }
  }
  async function get(path, name, { keep = false } = {}) {
    const file = `${dir}/${name}.json`
    const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
    if (saved && keep) return saved.body
    for (let n = 1; ; n++) {
      try {
        const got = await call(path, saved?.etag)
        if (got.same) return saved.body
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, JSON.stringify(got))
        return got.body
      } catch (e) {
        if (!e.retry || n >= tries) throw e
        log(`${path.split('?')[0]}: ${e.message} 다시 시도합니다(${n}/${tries - 1}).`)
        // 서버가 알려 준 시간만큼 쉰다. 1분을 넘겨 기다리지는 않는다.
        await wait(Math.min(61, e.seconds ?? 2 ** n) * 1000)
      }
    }
  }
  return { get, left }
}
