import { afterEach, describe, expect, it, vi } from 'vitest'
import { LATEST, WEEKS, brandOf, loadWeek, pageOf } from './data'
import raw from './data.json'

afterEach(() => vi.unstubAllGlobals())
const answer = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })))

describe('다른 주의 문제 받기', () => {
  it('실린 주는 받지 않는다', async () => {
    answer({})
    expect(await loadWeek(LATEST.week)).toBe(LATEST)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('모양이 맞으면 쓴다', async () => {
    answer({ ...raw, week: '2026-12-06' })
    expect((await loadWeek('2026-12-06')).questions).toHaveLength(raw.questions.length)
  })
  it('오류, 빈 응답, 다른 주, 모자란 문제는 실패로 친다', async () => {
    for (const [body, status] of [['', 200], ['{}', 200], ['null', 200], ['<html>', 200], [{ ...raw, week: '2026-11-01' }, 200], [{ ...raw, week: '2026-12-06', questions: [] }, 200], ['', 500], ['', 404]] as const) {
      answer(body, status)
      await expect(loadWeek('2026-12-06')).rejects.toThrow()
    }
  })
  it('오류와 빈 응답과 늦은 응답을 가려 알린다', async () => {
    answer('', 503); await expect(loadWeek('2026-12-06')).rejects.toMatchObject({ why: 'failed' })
    answer(''); await expect(loadWeek('2026-12-06')).rejects.toMatchObject({ why: 'empty' })
    answer({ ...raw, week: '2026-12-06', questions: [] }); await expect(loadWeek('2026-12-06')).rejects.toMatchObject({ why: 'empty' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('늦음', 'TimeoutError') })); await expect(loadWeek('2026-12-06')).rejects.toMatchObject({ why: 'slow' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('끊김') })); await expect(loadWeek('2026-12-06')).rejects.toMatchObject({ why: 'failed' })
  })
})

it('딱지마다 GenRank 원문 주소가 있다', () => {
  expect(WEEKS).toContain(LATEST.week)
  for (const q of LATEST.questions) {
    expect(pageOf(q)).toMatch(/^https:\/\/www\.genrank\.com\/ko-kr\/q\/[a-z0-9-]+$/)
    for (const c of q.cards) if (c.ais.length) expect(brandOf(q, c.name), c.name).toMatch(/^https:\/\/www\.genrank\.com\/ko-kr\/e\/[^/ ]+$/)
  }
})
