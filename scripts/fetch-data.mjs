// 이번 주 질문과 답변을 받는다. 새 주의 데이터를 받으려면 cache/를 지우고 실행한다.
import { CATEGORIES, get } from './genrank.mjs'
const slugs = new Set()
for (const c of CATEGORIES) for (const q of (await get(`/categories/${c}/questions?language=ko&limit=200`, `q-${c}`)).questions) if (q.status === 'active') slugs.add(q.slug)
const all = [...slugs]
for (let i = 0; i < all.length; i += 10) await get(`/questions/results?slugs=${all.slice(i, i + 10).map(encodeURIComponent).join(',')}&language=ko`, `res-${i / 10}`)
console.log(`질문 ${all.length}개, 남은 호출 ${get.left ?? '확인 안 함(저장된 응답 사용)'}`)
