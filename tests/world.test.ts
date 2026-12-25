import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { clean, offTopic, spellings } from '../scripts/names-en.mjs'

type Q = { slug: string; theme: string; text: string; answers: string[][]; duds: string[]; said: (string[] | null)[]; links: Record<string, string> }
const game = JSON.parse(readFileSync('src/data.en.json', 'utf8')) as { week: string; themes: Record<string, string>; names: string[]; questions: Q[] }
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'\s]/g, '').toLowerCase()

it('나라마다 나흘 동안 겹치지 않을 만큼 문제가 있고, 한글이 없다', () => {
  for (const t of Object.keys(game.themes)) expect(game.questions.filter(q => q.theme === t).length, t).toBeGreaterThanOrEqual(12)
  expect(game.names).toHaveLength(6)
  expect(game.questions.flatMap(q => [q.text, ...q.answers.flat(), ...q.duds]).filter(n => /[가-힣]/.test(n))).toEqual([])
})
it('꽝은 어떤 AI의 답에도, 따옴표나 악센트가 다른 표기로도 없다', () => {
  for (const q of game.questions) { const said = q.said.flatMap(l => l ?? []).map(plain); for (const d of q.duds) expect(said, `${q.text} ${d}`).not.toContain(plain(d)) }
})
it('작품을 묻는데 방송사가, 과자를 묻는데 가게가 딱지로 나오지 않는다', () => {
  for (const q of game.questions) for (const n of [...q.answers.flat(), ...q.duds]) expect(offTopic(q.text), `${q.text} ${n}`).not.toContain(n)
})
it('딱지마다 GenRank 원문 주소가 있다', () => {
  for (const q of game.questions) for (const n of new Set(q.answers.flat())) expect(q.links[n], n).toBeTruthy()
})
it('한글과 다른 표기를 영어 이름 하나로 묶는다', () => {
  expect(['악의 꽃', 'Hunter x Hunter', 'Cidade de Deus', 'Lay’s Classic'].map(n => clean(n))).toEqual(['Flower of Evil', 'Hunter × Hunter', 'City of God', "Lay's Classic"])
  expect(spellings("Grey's Anatomy")).toContain('Grey’s Anatomy')
})
it('보관한 주마다 영어 측정에 답한 AI 여섯이 있다', () => {
  for (const f of readdirSync('data/en').filter(f => /^\d/.test(f))) expect(JSON.parse(readFileSync(`data/en/${f}`, 'utf8')).models).toHaveLength(6)
})

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })
it('영어판에서는 스티커와 고양이 이름에 한글이 없고, 기록을 따로 둔다', async () => {
  vi.stubGlobal('location', { pathname: '/en/' })
  vi.resetModules()
  const { GOALS } = await import('../src/stickers'), { STAGES } = await import('../src/evolve'), { shelf } = await import('../src/lang'), { LATEST, pageOf } = await import('../src/data')
  expect([...GOALS.flatMap(g => [g.name, g.how]), ...STAGES.map(x => x.name)].filter(x => /[가-힣]/.test(x))).toEqual([])
  const kept: Record<string, string> = {}, store = shelf({ getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v } } as Storage)!
  store.setItem('a', '1')
  expect(kept).toEqual({ 'a.en': '1' })
  expect(LATEST.week).toBe(game.week)
  expect(pageOf(LATEST.questions[0])).toMatch(/^https:\/\/www\.genrank\.com\/en-us\/q\//)
})
