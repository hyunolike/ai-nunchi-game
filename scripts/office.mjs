// 탕비실 채우기가 쓸 먹을거리 이름을 모은다. pnpm data가 data/office.json으로 저장한다. API를 부르지 않는다.
import { existsSync, readFileSync } from 'node:fs'
import { idOf } from '../src/office.ts'
import { changed, weekly, weeks } from './facts.mjs'
import { clean, flat } from './names.mjs'

// 이름이 똑같은 상품의 포장 사진(scripts/photos.mjs). 없으면 사진을 보여 주지 않는다.
const photos = existsSync('data/photos.json') ? JSON.parse(readFileSync('data/photos.json', 'utf8')) : {}
const pic = id => (photos[id] ? { pic: { file: photos[id].file, ...(photos[id].size ? { size: photos[id].size } : {}) } } : {})
export const KINDS = [['snack', '과자'], ['sweet', '초콜릿, 젤리'], ['drink', '음료'], ['coffee', '커피'], ['meal', '한 끼'], ['ice', '아이스크림']]
// [질문, 종류, 이름 옆에 붙일 말, 그림, 여러 AI가 말한 것만 쓸지]
const ASKED = [
  ['food-snacks-best-office-snack', 'snack', '과자', 'bag'],
  ['chocolates-offer-quality-price-ko', 'sweet', '초콜릿', 'choco'], ['food-chocolate-best-jelly-candy', 'sweet', '젤리', 'jelly'], ['chocolates-gifting-ko', 'sweet', '선물용 초콜릿', 'choco', true], ['chocolate-candy-brands-ko', 'sweet', '초콜릿, 캔디 브랜드', 'choco', true],
  ['food-softdrinks-best-sparkling-water', 'drink', '탄산수', 'bottle'], ['food-softdrinks-best-sparkling-water-2', 'drink', '탄산수', 'bottle'], ['food-softdrinks-transactional-zero-soda', 'drink', '제로 음료', 'can'], ['soft-drinks-juices-ko', 'drink', '음료, 주스', 'can'],
  ['food-coffee-best-capsule-coffee', 'coffee', '캡슐 커피', 'cup'], ['coffee-brands-ko', 'coffee', '커피 브랜드', 'cup', true],
  ['food-instant-best-spicy-ramen', 'meal', '라면', 'bowl'], ['food-instant-best-instant-rice', 'meal', '즉석밥', 'rice'], ['food-instant-best-frozen-meal-3', 'meal', '냉동식품', 'frozen'], ['food-instant-best-convenience-store-food', 'meal', '편의점 도시락', 'lunch'],
  ['food-frozen-best-premium-2', 'ice', '아이스크림', 'ice'], ['food-frozen-best-premium', 'ice', '아이스크림', 'ice'],
]
const SHOPS = new Set(['GS25', 'CU', '세븐일레븐', '이마트24', '미니스톱', '포켓CU', '우리동네GS', '코스트코', '이마트', '홈플러스', '롯데마트', '쿠팡', '다이소', '마켓컬리', '컬리', '네이버 쇼핑', '무인양품'].map(flat))
/** 선반에 둘 수 없는 이름이면 까닭을 돌려준다. */
export function unfit(name) {
  if (SHOPS.has(flat(name)) || /몰$/.test(name)) return 'shop'
  if (/세트|묶음|박스|패키지|컬렉션|콜렉션|셀렉션|모음|브랜드$|팩$|[/+]|\d\s*(개|종|입|p|캡슐|피스|k?g|m?l|리터)(?![a-z가-힣])/i.test(name)) return 'bundle'
  if (!/[가-힣]/.test(name)) return 'foreign'
  return flat(name).length > 16 ? 'long' : null
}
function gather(week) {
  const { questions } = weekly(week), { seen = {}, weeks: span = [] } = changed(week), by = new Map(), dropped = new Set()
  ASKED.forEach(([slug, , , , shared], ask) => {
    const q = questions[slug]; if (!q) return
    const lists = Object.values(q.answers).filter(Boolean), said = new Map()
    lists.forEach((l, k) => l.forEach(({ n }) => { const name = clean(n), x = said.get(flat(name)) ?? { name, ais: new Set(), raw: new Set() }; x.ais.add(k); x.raw.add(n); said.set(flat(name), x) }))
    for (const [key, x] of said) {
      if (unfit(x.name)) { dropped.add(key); continue }
      const log = [...x.raw].map(n => seen[slug]?.[n]).find(l => l?.length === span.length && l.every(Boolean) && l.at(-1)[0] > 0)
      const n = log?.at(-1)[0] ?? x.ais.size, of = log?.at(-1)[1] ?? lists.length
      if (shared && n < 2) continue
      if (!by.has(key) || by.get(key).n < n) by.set(key, { id: idOf(key), name: x.name, ask, n, of, ...(log ? { log: log.map(([k]) => k) } : {}), ...pic(idOf(key)) })
    }
  })
  return { items: [...by.values()], dropped: dropped.size, span }
}
export function officeNow(week = weeks.at(-1)) {
  const prev = weeks[weeks.indexOf(week) - 1], now = gather(week), have = new Set(now.items.map(i => i.id)), { questions } = weekly(week)
  if (have.size !== now.items.length) throw new Error('이름 두 개의 번호가 같습니다.')
  const old = prev ? gather(prev).items.filter(i => !have.has(i.id)).map(({ id, name, ask }) => ({ id, name, ask })) : []
  const slugs = ASKED.map(a => a[0])
  const moves = (changed(week).moves ?? []).filter(m => slugs.includes(m.slug)).map(m => ({ name: m.name, from: m.from, to: m.to, asked: slugs.indexOf(m.slug) }))
  return { week, prev, span: now.span.length, models: weekly(week).models.length, kinds: KINDS.map(([id, name]) => ({ id, name })), asked: ASKED.map(([slug, kind, word, art]) => ({ slug, text: questions[slug]?.text ?? (prev && weekly(prev).questions[slug]?.text) ?? word, kind, word, art })), dropped: now.dropped, moves, items: now.items, old }
}
