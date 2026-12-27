// 「진짜 1등 찾기」의 채점에 쓰는 공공데이터를 받는다. 손으로만 실행하고(pnpm records), 게임과 매일 도는 작업은 부르지 않는다.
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.DATA_GO_KR_KEY
  if (!key) { console.error('.env에 DATA_GO_KR_KEY가 없습니다.'); process.exit(1) }
  const match = JSON.parse(readFileSync('data/records/match.json', 'utf8'))
  const ids = [...new Set(Object.values(match).filter(q => q.source === 'ftc').flatMap(q => Object.values(q.names).flat()).filter(Boolean))].sort()
  // 하나라도 받지 못하면 여기서 멈춰 이전 파일이 그대로 남는다.
  const { values, none } = await stores(ids, key).catch(e => { console.error(e.message); process.exit(1) })
  const source = { ask: '이 여섯 곳 중 매장이 가장 많은 곳은?', measure: '매장 수', unit: '곳', about: '가맹점과 직영점을 더한 수', provider: '공정거래위원회 가맹정보', url: 'https://www.data.go.kr/data/15125490/openapi.do' }
  writeFileSync('data/records/ftc.json', JSON.stringify({ source, year: YEAR, values }, null, 1) + '\n')
  console.log(`가맹정보 ${YEAR}년 기준 브랜드 ${Object.keys(values).length}개${none.length ? `, 기록 없음 ${none.join(' ')}` : ''}`)
}
