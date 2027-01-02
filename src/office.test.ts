// @ts-expect-error 시험에서만 쓰는 노드 모듈
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error 타입이 없는 빌드 스크립트
import { officeNow, unfit } from '../scripts/office.mjs'
// @ts-expect-error 위와 같다.
import { weeks } from '../scripts/facts.mjs'
import { MANY, PICKS, RANKS, SAFE, SLOTS, cast, count, fill, idOf, merge, pack, points, rankOf, swap, unpack, type Office, type Round, type Vote } from './office'
import { first } from './office-home'

const d = officeNow() as Office, name = (id: string) => d.items.find(i => i.id === id)!, flat = (s: string) => s.toLowerCase().replace(/\s/g, '')
const KINDS = d.kinds.map(k => k.id)
const clash = (ids: string[]) => ids.some((a, x) => ids.some((b, y) => x !== y && flat(name(a).name).includes(flat(name(b).name))))

describe('선반 채우기', () => {
  it('고른 종류로만 12칸을 겹치지 않게 채운다', () => {
    for (const kinds of [['snack'], KINDS, ['drink', 'coffee'], ['meal']]) for (let s = 1; s <= 40; s++) {
      const shelf = fill(d, kinds, s)
      expect(new Set(shelf).size).toBe(SLOTS); expect(clash(shelf)).toBe(false)
      expect(shelf.every(id => kinds.includes(d.asked[name(id).ask].kind))).toBe(true)
    }
  })
  it('여러 AI가 말한 것 8칸을 앞에, 한 곳만 말한 것 4칸을 뒤에 둔다', () => {
    const many = fill(d, KINDS, 3).map(id => name(id).n >= MANY)
    expect(many).toEqual([...Array(SAFE).fill(true), ...Array(SLOTS - SAFE).fill(false)])
  })
  it('같은 씨앗이면 첫 HTML과 화면의 선반이 같다', () => expect(fill(d, ['snack'], 1)).toEqual(fill(d, ['snack'], 1)))
  it('남길 것은 두고, 피할 것은 모자랄 때만 쓴다', () => {
    const before = fill(d, KINDS, 5), keep = before.slice(0, 5), next = fill(d, KINDS, 6, keep, before.slice(5))
    expect(keep.every(id => next.includes(id))).toBe(true); expect(next.some(id => before.slice(5).includes(id))).toBe(false)
    expect(fill(d, ['snack'], 6, [], d.items.map(i => i.id))).toHaveLength(SLOTS)
  })
  it('같은 종류와 묶음에서 바꾸고, 본 것은 나중에 다시 보여 준다', () => {
    let shelf = fill(d, ['snack'], 1); const passed: string[] = []
    for (let k = 0; k < 30; k++) { const id = shelf[11], to = swap(d, shelf, id, passed)!; expect(name(to).n < MANY).toBe(true); if (k < 8) expect(passed).not.toContain(to); passed.push(id); shelf = shelf.map(x => (x === id ? to : x)); expect(clash(shelf)).toBe(false) }
  })
})
describe('투표', () => {
  const shelf = fill(d, ['snack'], 1).slice(0, PICKS), r = (votes: Vote[], goal = 3): Round => ({ goal, shelf, votes })
  const poll = (...no: number[]) => no.map((n, k) => ({ who: `a00${k}`, rev: 0, no: n })), lost = (votes: Vote[]) => shelf.map(id => count(r(votes)).find(f => f.id === id)!.out)
  it('링크로 보내고 그대로 읽는다', () => {
    const x = r(poll(1, 32, 63)); expect(unpack(`#${pack(x)}`)).toEqual(x)
    const full = r(Array.from({ length: 30 }, (_, k) => ({ who: `a${String(k).padStart(3, '0')}`, rev: 1, no: 63 })), 10); expect(unpack(pack(full))).toEqual(full); expect(pack(full).length).toBeLessThan(300)
  })
  it('따로 온 표를 합치고, 고친 표는 한 번만 센다', () => {
    const a = cast([], 'aaaa', 2), b = cast([], 'bbbb', 2), again = cast(a, 'aaaa', 0)
    expect(merge(a, b)).toHaveLength(2); expect(merge(again, b, a)).toEqual(merge(a, b, again)); expect(merge(a, b, again).map(v => v.no)).toEqual([0, 2])
  })
  it('절반 이상이 빼면 탈락한다', () => {
    expect(lost(poll(1, 0, 0))).toEqual(Array(6).fill(false)); expect(lost(poll(1, 1, 0))[0]).toBe(true); expect(lost(poll(1, 1, 0, 0))[0]).toBe(true); expect(lost([])).toEqual(Array(6).fill(false))
  })
  it('아슬아슬한 것을 마지막에 부른다', () => { const f = count(r(poll(0b11, 0b01, 0b01, 0, 0))); expect(f.at(-1)).toMatchObject({ id: shelf[0], no: 3, out: true }); expect(f[0].no).toBe(0) })
  it('한 곳만 말한 것이 살아남으면 2점이고, 점수로 승진한다', () => {
    const one = d.items.find(i => i.n === 1)!.id, two = d.items.find(i => i.n > 1)!.id, f = (id: string, out = false) => ({ id, no: 0, out })
    expect(points(d, [f(one), f(two), f(one, true)])).toBe(3); expect([0, 3, 4, 12, 999].map(rankOf)).toEqual([0, 0, 1, 2, RANKS.length - 1])
  })
  it('잘리거나 꾸민 링크는 읽지 않는다', () => { for (const x of ['', '#', '#v2-', '#v2-3abc', `#${pack(r([])).replace('v2', 'v1')}`, `#${pack(r([]))}-12`, `#${pack(r([], 4))}`, `#v2-3${shelf[0].repeat(6)}`, '#v2-<script>']) expect(unpack(x)).toBeNull() })
})
describe('이번 주 데이터', () => {
  // 새 주를 받는 자동 작업이 이 시험을 거친다. 주마다 답이 달라도 선반이 차야 한다.
  it('보관한 모든 주의 답으로도 12칸을 채운다', () => {
    for (const w of weeks) { const o = officeNow(w) as Office; for (const kinds of [['snack'], KINDS]) for (let s = 1; s <= 20; s++) expect(fill(o, kinds, s), w).toHaveLength(SLOTS); for (const k of KINDS) expect(fill(o, [k], 1).length, `${w} ${k}`).toBeGreaterThanOrEqual(8) }
  })
  it('먹을거리 질문 17개를 모두 쓰고 종류마다 12칸 안팎을 채울 만큼 있다', () => {
    expect(d.asked).toHaveLength(17); for (const k of KINDS) expect(fill(d, [k], 1).length).toBeGreaterThanOrEqual(8)
  })
  it('번호가 겹치지 않고, 말한 AI 수가 물은 AI 수를 넘지 않는다', () => {
    const ids = [...d.items, ...d.old].map(i => i.id); expect(new Set(ids).size).toBe(ids.length); expect(ids.every(x => /^[0-9a-z]{7}$/.test(x))).toBe(true); expect(idOf('빈츠')).toBe(idOf('빈츠'))
    expect(d.items.every(i => i.n >= 1 && i.n <= i.of && (!i.log || (i.log.length === d.span && i.log.at(-1) === i.n)))).toBe(true)
  })
  it('파는 곳, 묶음, 외국 상품명과 긴 제목은 선반에 두지 않는다', () => {
    expect(d.items.filter(i => unfit(i.name))).toEqual([])
    expect(['GS25', '롯데웰푸드몰', '과자몰 31종 간식박스', '타야스 투바나 초콜릿 1kg', '닥터유 브랜드', 'Skittles', '빈츠', '드림 카카오 82%', '마이구미'].map(unfit)).toEqual(['shop', 'shop', 'bundle', 'bundle', 'bundle', 'foreign', null, null, null])
  })
  it('포장 사진은 파일이 있고 선반의 이름과 이어진다', () => { const pics = d.items.filter(i => i.pic); expect(pics.every(i => existsSync(`public/food/${i.pic!.file}`) && i.pic!.file.startsWith(i.id))).toBe(true) })
  it('첫 HTML에 12칸과 질문 원문 17개, 출처가 있다', () => {
    const html = first(d); expect(html.match(/class="slot/g)).toHaveLength(SLOTS); expect(new Set(html.match(/genrank\.com\/ko-kr\/q\/[\w-]+/g)).size).toBe(17); expect(html).toContain('출처: GenRank.com')
  })
})
