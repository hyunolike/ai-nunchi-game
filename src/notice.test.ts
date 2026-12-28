import { describe, expect, it, vi } from 'vitest'
import { NOTICE, patiently } from './notice'

describe('느림, 빔, 실패 안내', () => {
  it('상황마다 다른 말을 한다', () => { expect(new Set(Object.values(NOTICE)).size).toBe(Object.keys(NOTICE).length) })
  it('받는 중, 느릴 때, 끝났을 때를 차례로 알린다', async () => {
    vi.useFakeTimers()
    const told: string[] = [], job = patiently(new Promise(done => setTimeout(() => done('ok'), 5000)), t => told.push(t))
    await vi.advanceTimersByTimeAsync(5000)
    expect(await job).toBe('ok')
    expect(told).toEqual([NOTICE.loading, NOTICE.slow, ''])
    vi.useRealTimers()
  })
  it('실패하면 실패라고 알리고 오류를 넘긴다', async () => {
    const told: string[] = []
    await expect(patiently(Promise.reject(new Error('x')), t => told.push(t))).rejects.toThrow('x')
    expect(told.at(-1)).toBe(NOTICE.failed)
  })
})
