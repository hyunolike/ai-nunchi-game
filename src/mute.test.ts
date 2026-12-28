import { expect, test } from 'vitest'
import { isMuted, setMuted } from './mute'

const shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage }
test('소리 설정을 기억하고, 다시 켜면 지운다', () => {
  const s = shelf()
  expect(isMuted(s)).toBe(false)
  setMuted(s, true); expect(isMuted(s)).toBe(true)
  setMuted(s, false); expect(isMuted(s)).toBe(false)
})
test('저장할 수 없는 기기에서도 멈추지 않는다', () => {
  const full = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') }, removeItem: () => { throw new Error('x') } } as unknown as Storage
  expect(isMuted(undefined)).toBe(false); expect(isMuted(full)).toBe(false)
  expect(() => { setMuted(full, true); setMuted(undefined, true) }).not.toThrow()
})
