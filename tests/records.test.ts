import { describe, expect, it } from 'vitest'
import million from '../src/million.json' with { type: 'json' }
import book from '../src/records.json' with { type: 'json' }
// @ts-expect-error 타입이 없는 스크립트
import { boxOffice, buildRecords, flights, parkVisitors, storeCount, unknownNames } from '../scripts/records.mjs'

const row = (areaNm: string, all: number | null, acntgYr = '2024') => ({ areaNm, acntgYr, allFrcsDmsCnt: all, frcsCnt: all, dmsCnt: 0 })

describe('매장 수 세기', () => {
  it('전체 줄이 있으면 그 값을 쓰고 지역과 두 번 더하지 않는다', () => {
    expect(storeCount([row('전체', 30), row('서울', 20), row('부산', 10)])).toEqual({ value: 30, asOf: '2024' })
  })
  it('비었거나 0이면 기록이 없는 것으로 본다. 아직 내지 않은 정보공개서가 0으로 온다', () => {
    expect(storeCount([])).toBeNull()
    expect(storeCount([row('전체', 0), row('서울', 0)])).toBeNull()
    expect(storeCount([row('전체', null), row('서울', null)])).toBeNull()
  })
  it('전체 줄이 없거나 회계연도가 섞이면 멈춘다', () => {
    expect(() => storeCount([row('서울', 20)])).toThrow('전체')
    expect(() => storeCount([row('전체', 20), row('서울', 20, '2023')])).toThrow('회계연도')
  })
})

describe('게임에 싣는 기록', () => {
  const file = { source: { measure: '매장 수', unit: '곳', provider: '공정거래위원회', url: 'u' }, values: { a: { name: '가', value: 5, asOf: '2024' }, b1: { name: '나', value: 3, asOf: '2024' }, b2: { name: '나', value: 4, asOf: '2024' }, z: { name: '안 씀', value: 9, asOf: '2024' } } }
  const match = (checked: string | null, names: object) => ({ q: { source: 'ftc', checked, names } })
  it('사람이 확인한 문제만 싣고, 쓰지 않기로 한 이름과 안 쓰는 값은 뺀다', () => {
    const names = { 가: 'a', 다: null }
    expect(buildRecords(match('2026-12-27', names), { ftc: file })).toEqual({ sources: { ftc: file.source }, values: { ftc: { a: { value: 5, asOf: '2024' } } }, questions: { q: { source: 'ftc', names: { 가: 'a' } } } })
    expect(buildRecords(match(null, names), { ftc: file })).toEqual({ sources: {}, values: {}, questions: {} })
  })
  it('본사가 둘로 나뉘어 등록된 브랜드는 더한다', () => {
    const r = buildRecords(match('2026-12-27', { 나: ['b1', 'b2'] }), { ftc: file })
    expect(r.questions.q.names).toEqual({ 나: 'b1+b2' })
    expect(r.values.ftc['b1+b2']).toEqual({ value: 7, asOf: '2024' })
  })
  it('기록을 받지 못한 이름은 뺀다. 둘 중 하나만 없어도 반쪽 숫자를 쓰지 않는다', () => {
    expect(buildRecords(match('2026-12-27', { 가: 'a', 라: 'none', 나: ['b1', 'none'] }), { ftc: file }).questions.q.names).toEqual({ 가: 'a' })
  })
})

describe('새로 나온 이름', () => {
  it('확인한 문제의 답에 연결표에 없는 이름이 있으면 알려 준다. 안 쓰기로 정한 이름은 빼고, 확인 전 문제는 보지 않는다', () => {
    const names = { 가: 'a', 다: null }, questions = [{ slug: 'q', said: [['가', '나'], null, ['나', '다']] }, { slug: 'other', said: [['라']] }]
    expect(unknownNames({ q: { source: 'ftc', checked: '2026-12-27', names } }, questions)).toEqual({ q: ['나'] })
    expect(unknownNames({ q: { source: 'ftc', checked: null, names } }, questions)).toEqual({})
  })
})

describe('인천공항 승객 수', () => {
  const head = '년도,월,항공사(ICAO),항공사(IATA),항공사명,국제_국내,노선,국가,공항,도착_출발,정기_부정기,여객_화물,운항(편),유임승객(명),무임승객(명),환승객(명)'
  const line = (o: { month?: string; name?: string; where?: string; nation?: string; regular?: string; kind?: string; paid?: number; year?: string }) => `${o.year ?? '2026년'},${o.month ?? '01월'},X,X,${o.name ?? '가항공'},${o.where ?? '국제'},노선,${o.nation ?? '일본'},NRT,도착,${o.regular ?? '정기'},${o.kind ?? '여객'},1 ,${o.paid ?? 10} ,2 ,3 `
  const csv = (...l: string[]) => '\ufeff' + [head, ...l].join('\r\n') + '\r\n'
  it('유임, 무임, 환승 승객을 항공사별과 나라별로 더한다', () => {
    const { air, nation } = flights(csv(line({}), line({ month: '02월', nation: '대만' }), line({ name: '나항공' })))
    expect(air).toEqual({ 가항공: { name: '가항공', value: 30, asOf: '2026년 1~2월' }, 나항공: { name: '나항공', value: 15, asOf: '2026년 1~2월' } })
    expect(nation.일본.value).toBe(30)
  })
  it('국내선, 화물기, 전세기는 세지 않는다', () => {
    const { air } = flights(csv(line({}), line({ where: '국내', nation: '한국' }), line({ kind: '화물' }), line({ regular: '부정기', name: '전세기' })))
    expect(Object.keys(air)).toEqual(['가항공'])
    expect(air.가항공.value).toBe(15)
  })
  it('칸이 바뀌었거나, 두 해가 섞였거나, 달이 비면 멈춘다', () => {
    expect(() => flights(csv(line({})).replace('환승객(명)', '환승'))).toThrow('칸')
    expect(() => flights(csv(line({}), line({ year: '2025년' })))).toThrow('1월부터')
    expect(() => flights(csv(line({}), line({ month: '03월' })))).toThrow('1월부터')
  })
})

describe('게임에 실린 연결', () => {
  it('외국 항공사 문제에는 국내 항공사가 없고, 티웨이항공의 두 이름은 하나다', () => {
    const q = Object.values(book.questions), home = ['대한항공', '아시아나항공', '제주항공', '진에어', '티웨이항공', '에어부산', '에어서울', '에어프레미아', '이스타항공', '에어로케이', '파라타항공']
    const foreign = q.filter(x => x.source === 'foreign')
    expect(foreign).toHaveLength(4)
    for (const x of foreign) expect(Object.keys(x.names).filter(n => home.includes(n))).toEqual([])
    const budget = book.questions['budget-airlines-offer-value-ko'].names as Record<string, string>
    expect(budget.트리니티항공).toBe(budget.티웨이항공)
  })
  it('외국 영화는 「90초 천만 영화」에 들어가지 않는다', () => {
    expect(million.films.map(f => f.name)).not.toContain('아바타')
    expect(million.films).toHaveLength(25)
  })
})

describe('영화 관객 수와 국립공원 탐방객 수', () => {
  const tr = (title: string, date: string, people: string) => `<tr id="tr_1"><td>1</td><td><a>${title}</a></td><td>${date}</td><td>1,000</td><td>${people}</td><td>9</td></tr>`
  it('역대 박스오피스 표에서 제목, 개봉 연도, 관객 수를 읽고 겹친 줄은 한 번만 쓴다', () => {
    const html = `<table>${tr('명량', '2014-07-30', '17,613,682')}${tr('명량', '2014-07-30', '17,613,682')}${tr('장화, 홍련', '2003-06-13', '3,146,217')}</table>`
    expect(boxOffice(html)).toEqual({ '명량(2014)': { name: '명량', year: 2014, value: 17613682 }, '장화, 홍련(2003)': { name: '장화, 홍련', year: 2003, value: 3146217 } })
  })
  it('전국 집계가 아닌 2003년 전 개봉작은 빼고, 읽을 것이 없으면 멈춘다', () => {
    expect(boxOffice(`<table>${tr('엽기적인 그녀', '2001-07-27', '1,735,692')}${tr('명량', '2014-07-30', '17,613,682')}</table>`)).not.toHaveProperty('엽기적인 그녀(2001)')
    expect(() => boxOffice('<table></table>')).toThrow('박스오피스')
  })
  it('국립공원 표에서 한 해의 값만 꺼낸다', () => {
    expect(parkVisitors('\ufeff기준연도,국립공원명,탐방객수\r\n2024,북한산,7\r\n2025,북한산,7533114\r\n2025,설악산,1870405\r\n', '2025')).toEqual({ 북한산: { name: '북한산', value: 7533114, asOf: '2025' }, 설악산: { name: '설악산', value: 1870405, asOf: '2025' } })
    expect(() => parkVisitors('기준연도,국립공원명,탐방객수\n2024,북한산,7', '2025')).toThrow('2025')
  })
})
