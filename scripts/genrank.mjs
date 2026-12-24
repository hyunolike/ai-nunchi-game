// GenRank.com API 응답을 cache/에 저장하며 받는다. 키는 이 스크립트에서만 쓰고 게임에는 들어가지 않는다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const BASE = 'https://www.genrank.com/api/v2'
const KEY = process.env.GENRANK_API_KEY
let last = 0

export async function get(path, name) {
  const file = `cache/${name}.json`
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  if (!KEY) throw new Error('.env에 GENRANK_API_KEY가 없습니다.')
  // 1분에 30번까지라 2.1초 간격을 지킨다.
  await new Promise(done => setTimeout(done, Math.max(0, last + 2100 - Date.now())))
  last = Date.now()
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`${path.split('?')[0]} 응답 ${res.status}`)
  const body = await res.json()
  mkdirSync('cache', { recursive: true })
  writeFileSync(file, JSON.stringify(body))
  get.left = res.headers.get('x-quota-remaining')
  return body
}
export const CATEGORIES = ['products-food-snacks', 'products-food-instant', 'products-food-coffee', 'products-food-chocolate', 'products-food-softdrinks', 'products-food-frozen', 'services-restaurant-brands', 'products-fashion-shoes', 'products-fashion-luggage', 'products-beauty-suncare', 'products-beauty-haircare', 'products-beauty-oral', 'products-baby-toys', 'products-baby-boardgames', 'products-home-appliances-small', 'products-home-vacuums', 'products-home-air', 'products-electronics-audio', 'products-office-pens', 'products-pets-cat-food', 'products-sports-running', 'services-travel-airlines', 'software-ecommerce-shopping', 'software-entertainment-videostreaming', 'software-entertainment-webtoon', 'software-lifestyle-navigation', 'content-gaming-mobile']
