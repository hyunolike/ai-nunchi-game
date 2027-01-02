// 탕비실 채우기의 포장 사진을 미리 받는다. 이름이 똑같은 상품만 잇는다. 새 이름이 늘면 사람이 실행하고 사진을 눈으로 확인한다.
// 알레르기 표기는 비어 있거나 옛것일 수 있어 일부러 싣지 않는다.
// 자료: 한국식품안전관리인증원 HACCP 제품이미지 및 포장지표기정보(공공데이터포털 15033307, 이용허락범위 제한 없음). node --env-file=.env scripts/photos.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const key = process.env.DATA_GO_KR_KEY; if (!key) throw new Error('DATA_GO_KR_KEY가 없습니다.')
const { items } = JSON.parse(readFileSync('data/office.json', 'utf8')), FILE = 'data/photos.json'
const photos = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
const MAKERS = /^(해태|롯데|오리온|농심|크라운|팔도|오뚜기|삼양)/, same = s => s.toLowerCase().replace(/\s/g, '').replace(MAKERS, '')
const known = s => (s && !/알\s*수\s*없음|해당\s*없음/.test(s) ? s.replace(/\s+/g, ' ').trim() : undefined)
const failed = [], todo = items.filter(i => !photos[i.id] && same(i.name))
const ask = async name => {
  const r = await fetch('https://apis.data.go.kr/B553748/CertImgListServiceV3/getCertImgListServiceV3?' + new URLSearchParams({ serviceKey: key, prdlstNm: name, returnType: 'json', numOfRows: '50', pageNo: '1' }), { signal: AbortSignal.timeout(12000) })
  if (!r.ok) throw new Error(`${r.status}`)
  return ((await r.json()).body.items ?? []).map(x => x.item)
}
async function one({ id, name }) {
  // 자료마다 띄어쓰기와 제조사 이름이 달라 세 가지로 찾는다. 고를 때는 그것을 뺀 나머지가 똑같아야 한다.
  let x
  for (const q of new Set([name, name.replace(/\s/g, ''), name.replace(MAKERS, '').trim()])) if ((x = (await ask(q)).find(x => x.imgurl1 && same(x.prdlstNm) === same(name)))) break
  if (!x) return
  const pic = Buffer.from(await (await fetch(x.imgurl1.replace('http:', 'https:'), { signal: AbortSignal.timeout(12000) })).arrayBuffer())
  const ext = pic[0] === 0xff && pic[1] === 0xd8 ? 'jpg' : pic.subarray(1, 4).toString() === 'PNG' ? 'png' : null; if (!ext) return
  writeFileSync(`public/food/${id}.${ext}`, pic)
  photos[id] = { name, file: `${id}.${ext}`, size: known(x.capacity), report: x.prdlstReportNo }
}
mkdirSync('public/food', { recursive: true })
await Promise.all(Array.from({ length: 8 }, async () => { for (let i; (i = todo.shift());) await one(i).catch(() => failed.push(i.name)) }))
writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(photos).sort()), null, 1) + '\n')
console.log(`사진 ${Object.keys(photos).length}개, 받지 못한 이름 ${failed.length}개: ${failed.join(', ')}`)
