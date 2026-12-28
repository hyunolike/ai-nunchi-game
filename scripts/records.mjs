// 「진짜 1등 찾기」와 「90초 천만 영화」의 채점에 쓰는 공공데이터를 받는다. 손으로만 실행하고, 게임과 매일 도는 작업은 부르지 않는다.
// pnpm records 는 셋을 모두, pnpm records kobis 는 하나만 받는다. (ftc 매장 수, kobis 관객 수, knps 국립공원 탐방객 수)
// 어느 이름이 어느 대상인지는 data/records/match.json에서 사람이 정한다. 비슷한 이름을 자동으로 잇지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** 정보공개서 기준연도. 새 해의 값은 본사마다 내는 때가 달라, 연결표의 브랜드가 모두 들어온 뒤에 올린다. */
const YEAR = '2025'
const BASE = 'https://apis.data.go.kr/1130000'

/** 한 브랜드의 지역별 줄에서 전체 매장 수를 꺼낸다. 아직 내지 않은 곳은 0이나 빈 값으로 온다. */
export function storeCount(rows) {
  if (!rows.length) return null
  if (new Set(rows.map(r => r.acntgYr)).size > 1) throw new Error('한 브랜드에 여러 회계연도가 섞여 있습니다.')
  const all = rows.find(r => r.areaNm === '전체')
  if (!all) throw new Error('전체 줄이 없습니다.')
  return all.allFrcsDmsCnt > 0 ? { value: Number(all.allFrcsDmsCnt), asOf: all.acntgYr } : null
}

/** 천만 관객. 이 수를 넘은 한국 영화는 연결표에 없어도 모두 남긴다. */
export const MILLIONS = 10_000_000
/** 이보다 앞서 개봉한 영화는 전국 관객 수가 아니라서 쓰지 않는다. */
const SINCE = 2003
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
/** 영화진흥위원회 역대 박스오피스 화면의 표. 칸은 순위, 영화명, 개봉일, 매출액, 관객수, 스크린수 순서다. */
export function boxOffice(html) {
  const out = {}
  for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const [rank, name, date, , people] = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => plain(m[1])), year = Number(date?.slice(0, 4)), value = Number(people?.replaceAll(',', ''))
    if (/^\d+$/.test(rank) && name && year >= SINCE && value > 0) out[`${name}(${year})`] = { name, year, value }
  }
  if (!Object.keys(out).length) throw new Error('역대 박스오피스 표를 읽지 못했습니다.')
  return out
}

/** 국립공원공단의 연도별 탐방객 수 CSV에서 한 해의 값 */
export function parkVisitors(csv, year) {
  const rows = csv.replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(r => r[0] === year)
  if (!rows.length) throw new Error(`${year}년 탐방객 수가 없습니다.`)
  return Object.fromEntries(rows.map(([, name, n]) => [name, { name, value: Number(n), asOf: year }]))
}

/** 「90초 천만 영화」의 목록. also는 사람들이 줄여 부르는 이름이다. */
export function buildMillion({ source, values }, also, slug) {
  const films = Object.entries(values).filter(([, v]) => v.value >= MILLIONS).sort((a, b) => b[1].value - a[1].value)
  return { slug, asOf: films[0][1].asOf, provider: source.provider, url: source.url, films: films.map(([id, { name, year, value }]) => ({ name, year, value, also: also[id] ?? [] })) }
}

/** 사람이 확인한 연결(checked)과 받은 숫자를 합쳐 게임이 쓰는 모양으로 만든다. */
export function buildRecords(match, files) {
  const out = { sources: {}, values: {}, questions: {} }
  for (const [slug, { source, checked, names }] of Object.entries(match)) {
    if (!checked) continue
    const kept = {}
    for (const [name, to] of Object.entries(names)) {
      const ids = to === null ? [] : [to].flat(), got = ids.map(id => files[source].values[id])
      if (!ids.length || got.some(v => !v)) continue
      const id = ids.join('+')
      kept[name] = id
      ;(out.values[source] ??= {})[id] = { value: got.reduce((n, v) => n + v.value, 0), asOf: got[0].asOf }
    }
    out.sources[source] = files[source].source
    out.questions[slug] = { source, names: kept }
  }
  return out
}

/** 이번 주 답에 새로 나와 아직 사람이 확인하지 않은 이름. 확인하기 전까지 게임에 나오지 않는다. */
export function unknownNames(match, questions) {
  return Object.fromEntries(questions.flatMap(q => {
    const known = match[q.slug]
    const left = known?.checked ? [...new Set(q.said.flatMap(l => l ?? []))].filter(n => !(n in known.names)) : []
    return left.length ? [[q.slug, left]] : []
  }))
}

async function stores(ids, key) {
  // 오류에 주소가 섞여도 키가 화면에 나오지 않게 한다.
  const hide = e => String(e).replaceAll(key, '***').replaceAll(encodeURIComponent(key), '***')
  const ask = async (path, extra) => {
    for (let i = 0; ; i++) try {
      const res = await fetch(`${BASE}/${path}?serviceKey=${encodeURIComponent(key)}&resultType=json&jngBizCrtraYr=${YEAR}&${extra}`, { signal: AbortSignal.timeout(20_000) })
      const body = await res.json()
      if (body.resultCode !== '00') throw new Error(`${body.resultCode} ${body.resultMsg}`)
      return body
    } catch (e) { if (i === 2) throw new Error(`${path}: ${hide(e)}`) }
  }
  const page = n => ask('FftcBrandRlsInfo2_Service/getBrandinfo', `pageNo=${n}&numOfRows=1000`)
  const first = await page(1), brands = new Map(first.items.map(b => [b.brandMnno, b]))
  const run = async (list, work) => { const left = [...list]; await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await work(left.shift()) })) }
  await run(Array.from({ length: Math.ceil(first.totalCount / 1000) - 1 }, (_, i) => i + 2), async n => { for (const b of (await page(n)).items) brands.set(b.brandMnno, b) })
  const values = {}, none = []
  await run(ids, async id => {
    const brand = brands.get(id)
    if (!brand) return none.push(id)
    const count = storeCount((await ask('FftcBrandFrcsDropInfo3_Service/getbrandFrcsDmsstus2', `pageNo=1&numOfRows=100&brandMnno=${id}`)).items ?? [])
    if (count) values[id] = { name: brand.brandNm, corp: brand.corpNm, ...count }
    else none.push(id)
  })
  return { none, values: Object.fromEntries(Object.entries(values).sort(([a], [b]) => (a < b ? -1 : 1))) }
}

const get = async url => {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60_000) })
  if (!res.ok) throw new Error(`${new URL(url).hostname} 응답 ${res.status}`)
  return res
}
/** 출처마다 { source, 그 밖의 값, values }를 만든다. ids는 연결표에 있는 관리번호다. */
const JOBS = {
  async ftc(ids) {
    const key = process.env.DATA_GO_KR_KEY
    if (!key) throw new Error('.env에 DATA_GO_KR_KEY가 없습니다.')
    const { values, none } = await stores(ids, key)
    return { none, year: YEAR, values, source: { ask: '이 여섯 곳 중 매장이 가장 많은 곳은?', of: '여섯 곳', measure: '매장 수', unit: '곳', about: '가맹점과 직영점을 더한 수', when: '{} 회계연도', provider: '공정거래위원회 가맹정보', url: 'https://www.data.go.kr/data/15125490/openapi.do' } }
  },
  async kobis(ids) {
    const url = 'https://www.kobis.or.kr/kobis/business/stat/offc/findFormerBoxOfficeList.do'
    const all = boxOffice(await (await get(`${url}?loadEnd=0&searchType=search&sMultiMovieYn=&sRepNationCd=K`)).text())
    const asOf = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
    const kept = Object.entries(all).filter(([id, v]) => ids.includes(id) || v.value >= MILLIONS).sort((a, b) => b[1].value - a[1].value)
    return { none: ids.filter(id => !all[id]), values: Object.fromEntries(kept.map(([id, v]) => [id, { ...v, asOf }])), source: { ask: '이 여섯 편 중 관객이 가장 많은 영화는?', of: '여섯 편', measure: '관객 수', unit: '명', about: '전국 극장의 누적 관객 수', when: '{} 기준', provider: '영화진흥위원회 역대 박스오피스', url } }
  },
  async knps(ids) {
    const year = '2025', home = 'https://www.data.go.kr', id = '15178892'
    const page = await (await get(`${home}/data/${id}/fileData.do`)).text(), detail = page.match(new RegExp(`fn_fileDataDown\\('${id}', '(uddi:[0-9a-f-]+)'`))?.[1]
    if (!detail) throw new Error('국립공원 파일의 주소를 찾지 못했습니다.')
    const file = await (await get(`${home}/tcs/dss/selectFileDataDownload.do?publicDataPk=${id}&publicDataDetailPk=${detail}&fileExtsn=csv`)).json()
    const all = parkVisitors(await (await get(`${home}/cmm/cmm/fileDownload.do?atchFileId=${file.atchFileId}&fileDetailSn=${file.fileDetailSn}`)).text(), year)
    return { none: ids.filter(x => !all[x]), year, values: Object.fromEntries(Object.entries(all).filter(([x]) => ids.includes(x))), source: { ask: '이 여섯 곳 중 한 해 탐방객이 가장 많은 국립공원은?', of: '여섯 곳', measure: '탐방객 수', unit: '명', about: '계절을 나누지 않은 한 해 전체의 수', when: '{}년 한 해', provider: '국립공원공단 탐방객 현황', url: `${home}/data/${id}/fileData.do` } }
  },
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const match = JSON.parse(readFileSync('data/records/match.json', 'utf8')), want = process.argv.slice(2)
  for (const name of want.length ? want : Object.keys(JOBS)) {
    const ids = [...new Set(Object.values(match).filter(q => q.source === name).flatMap(q => Object.values(q.names).flat()).filter(Boolean))].sort()
    // 하나라도 받지 못하면 그 출처의 이전 파일이 그대로 남는다.
    try {
      const { none, source, ...rest } = await JOBS[name](ids)
      writeFileSync(`data/records/${name}.json`, JSON.stringify({ source, ...rest }, null, 1) + '\n')
      console.log(`${source.provider}: ${Object.keys(rest.values).length}개${none.length ? `, 기록 없음 ${none.join(', ')}` : ''}`)
    } catch (e) { console.error(`${name}: ${e.message}`); process.exitCode = 1 }
  }
}
