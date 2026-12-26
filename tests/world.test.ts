import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import * as en from '../scripts/names-en.mjs'
// @ts-expect-error 타입이 없는 스크립트
import * as ja from '../scripts/names-ja.mjs'
import { fold } from '../src/fold'
import { COUNTS } from '../src/lang'

type Q = { slug: string; theme: string; text: string; answers: string[][]; duds: string[]; said: (string[] | null)[]; links: Record<string, string> }
type Game = { week: string; themes: Record<string, string>; names: string[]; questions: Q[] }
const read = (lang: string) => JSON.parse(readFileSync(`src/data.${lang}.json`, 'utf8')) as Game
const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[’'\s・〜~]/g, '').toLowerCase()
const hangul = (list: string[]) => list.filter(n => /[가-힣]/.test(n))

describe.each([['en', en, 'en-us'], ['ja', ja, 'ja-jp']] as const)('%s 언어판', (lang, names, at) => {
  const game = read(lang)
  it('한국어판이 알리는 문제 수가 실제와 같다', () => { expect(COUNTS[lang]).toBe(game.questions.length) })
  it('이야기마다 나흘 동안 겹치지 않을 만큼 문제가 있고, 한글이 없다', () => {
    for (const t of Object.keys(game.themes)) expect(game.questions.filter(q => q.theme === t).length, t).toBeGreaterThanOrEqual(12)
    expect(game.names).toHaveLength(6)
    expect(hangul(game.questions.flatMap(q => [q.text, ...q.answers.flat(), ...q.duds]))).toEqual([])
  })
  it('꽝은 어떤 AI의 답에도, 부호나 악센트가 다른 표기로도 없다', () => {
    for (const q of game.questions) { const said = q.said.flatMap(l => l ?? []).map(plain); for (const d of q.duds) expect(said, `${q.text} ${d}`).not.toContain(plain(d)) }
  })
  it('작품을 묻는데 방송사가, 먹을 것을 묻는데 가게가 딱지로 나오지 않는다', () => {
    for (const q of game.questions) for (const n of [...q.answers.flat(), ...q.duds]) expect(names.offTopic(q.text), `${q.text} ${n}`).not.toContain(n)
  })
  it('딱지마다 GenRank 원문 주소가 있다', () => {
    for (const q of game.questions) for (const n of new Set(q.answers.flat())) expect(q.links[n], n).toBeTruthy()
  })
  it('보관한 주마다 답한 AI 여섯이 있다', () => {
    for (const f of readdirSync(`data/${lang}`).filter(f => /^\d/.test(f))) expect(JSON.parse(readFileSync(`data/${lang}/${f}`, 'utf8')).models).toHaveLength(6)
  })
  it('스티커와 고양이 이름에 한글이 없고, 기록을 따로 둔다', async () => {
    vi.stubGlobal('location', { pathname: `/${lang}/` })
    vi.resetModules()
    const { GOALS } = await import('../src/stickers'), { STAGES } = await import('../src/evolve'), { shelf } = await import('../src/lang'), { LATEST, pageOf } = await import('../src/data')
    expect(hangul([...GOALS.flatMap(g => [g.name, g.how]), ...STAGES.map(x => x.name)])).toEqual([])
    const kept: Record<string, string> = {}, store = shelf({ getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v } } as Storage)!
    store.setItem('a', '1')
    expect(kept).toEqual({ [`a.${lang}`]: '1' })
    expect(LATEST.week).toBe(game.week)
    expect(pageOf(LATEST.questions[0])).toContain(`https://www.genrank.com/${at}/q/`)
  })
})
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

it('다른 표기를 이름 하나로 묶는다', () => {
  expect(['악의 꽃', 'Hunter x Hunter', 'Cidade de Deus', 'Lay’s Classic'].map(n => en.clean(n))).toEqual(['Flower of Evil', 'Hunter × Hunter', 'City of God', "Lay's Classic"])
  expect(en.spellings("Grey's Anatomy")).toContain('Grey’s Anatomy')
  expect(['ヨドバシ.com', 'HANA（音楽グループ）', '本格炒め炒飯®', '新潟県・佐渡島'].map(n => ja.clean(n))).toEqual(['ヨドバシカメラ', 'HANA', '本格炒め炒飯', '佐渡島'])
})
it('긴 일본어 이름은 가운뎃점이나 글자 종류가 바뀌는 곳에서 두 줄이 된다', () => {
  expect(fold('ローリング・ストーンズ', true)).toEqual(['ローリング・', 'ストーンズ'])
  expect(fold('東京ディズニーランド', true)?.join('')).toBe('東京ディズニーランド')
  expect(fold('Attack on Titan')).toEqual(['Attack', 'on Titan'])
  expect(fold('Rebelde')).toBeNull()
  for (const q of read('ja').questions) for (const n of [...q.answers.flat(), ...q.duds]) expect(fold(n, true)?.[1] ?? '', n).not.toMatch(/^[ーっゃゅょッャュョ・、。！？」]/)
})
it('일본어판 글꼴에 질문, 딱지, 화면의 글자가 모두 있다. 없으면 scripts/font-ja.py를 다시 돌린다', () => {
  const have = new Set(readFileSync('assets/fonts/nunchi-dot-jp.txt', 'utf8')), src = readdirSync('src').filter(f => f.endsWith('.ts')).map(f => readFileSync(`src/${f}`, 'utf8')).join('')
  const need = new Set((src + read('ja').questions.flatMap(q => [q.text, ...q.answers.flat(), ...q.duds]).join('')).match(/[ぁ-ゖァ-ヺ一-鿿々〆ー！？「」、。・：]/g))
  expect([...need].filter(c => !have.has(c))).toEqual([])
})
