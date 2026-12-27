import { expect, it } from 'vitest'
import { STAGES, ahead, catFile, levelOf, type Mood } from './evolve'
import { IDS } from './stickers'

it('스티커 수가 닿는 때에만 자라고, 전부 모으기 전에 끝까지 자란다', () => {
  expect([0, 2, 3, 7, 8, 12, 13, 17, 18].map(levelOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4])
  // 다른 언어판의 18장으로도 끝까지 자란다.
  expect(STAGES.at(-1)!.at).toBe(18)
  expect(IDS.length).toBeGreaterThanOrEqual(18)
})
it('다음 모습까지 남은 수를 말하고, 다 자라면 말하지 않는다', () => {
  expect([ahead(0), ahead(5), ahead(17), ahead(18)]).toEqual([{ name: '눈치냥', left: 3 }, { name: '탐정냥', left: 3 }, { name: '눈치왕', left: 1 }, undefined])
})
it('단계와 표정마다 그림이 있다', () => {
  const files = Object.keys(import.meta.glob('../public/art/cat-*.webp'))
  for (const level of STAGES.keys()) for (const mood of ['bored', 'happy', 'shock'] as Mood[]) expect(files).toContain(`../public/art/${catFile(level, mood)}`)
})
