import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 스크립트
import { mapNow, sharedBy, told } from '../scripts/map.mjs'
import data from '../data/map.json'
import { askAgain, reach } from './map'

describe('AI가 말한 영화인지', () => {
  it('표기가 조금 다르거나 시리즈로 말했어도 말한 것으로 친다', () => {
    expect(told('신과함께-죄와 벌', ['신과함께: 죄와 벌'])).toBe(true)
    expect(told('범죄도시', ['범죄도시 시리즈'])).toBe(true)
  })
  it('한 글자 이름은 똑같을 때만 같은 영화다', () => {
    expect(told('엑시트', ['시'])).toBe(false)
    expect(told('시', ['시'])).toBe(true)
  })
})
describe('어디부터 읽을까', () => {
  const said = [['가', '나', '다'], ['나', '가'], null, []]
  it('본 영화를 건너뛰고 처음으로 안 본 영화가 나오는 자리', () => {
    expect(reach(said, ['가'])).toEqual([{ k: 0, at: 2, name: '나', of: 3 }, { k: 1, at: 1, name: '나', of: 2 }, { k: 2, at: 0, name: null, of: 0 }, { k: 3, at: 0, name: null, of: 0 }])
  })
  it('모두 본 답은 자리가 없다', () => expect(reach([['가']], ['가'])[0]).toEqual({ k: 0, at: 0, name: null, of: 1 }))
})
describe('다시 물을 말', () => {
  it('본 영화를 빼 달라고 붙이고, 본 것이 없으면 질문만 남긴다', () => {
    expect(askAgain('한국 영화 추천해 줘', ['가', '나'])).toBe('한국 영화 추천해 줘 이미 본 영화는 빼고 알려 줘: 「가」, 「나」')
    expect(askAgain('뭐가 좋아?', [])).toBe('뭐가 좋아?')
  })
  it('너무 길어지지 않게 스무 편까지만 적는다', () => expect(askAgain('ㄱ', Array.from({ length: 30 }, (_, i) => `${i}편`)).match(/「/g)).toHaveLength(20))
})
describe('저장한 지도', () => {
  it('주별 답과 공공데이터에서 다시 센 값과 같다', () => expect(data).toEqual(mapNow()))
  it('같은 답 안에서 뒤로 갈수록 다른 AI와 덜 겹친다', () => {
    expect(sharedBy([{ said: [['가', '나'], ['가', '다'], ['가']] }], 2)).toEqual({ answers: 2, share: [100, 0] })
    expect(data.shared.share[7]).toBeLessThan(data.shared.share[0])
  })
  it('지도 밖의 영화는 이번 주 한국 영화 답에 없다', () => {
    const said = data.asked.flatMap(a => a.said.flatMap(l => l ?? []))
    for (const f of data.outside.films) expect(told(f.name, said)).toBe(false)
    expect(data.outside.of).toBe(100)
  })
})
