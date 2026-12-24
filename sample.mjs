// 화면 개발용 예시 데이터. 제품, 제조사, 표기 내용은 모두 지어낸 것이며 실제 제품과 관계없다.
// 모양은 check.mjs가 읽는 GenRank 응답과 포장지 자료에 맞췄다. 실제 응답과 다르면 check.mjs와 함께 고친다.
const MODELS = ['ai-1', 'ai-2', 'ai-3', 'ai-4', 'ai-5', 'ai-6'];
const P = [ // 이름, 종류, 추천한 AI 수, 알레르기 표기, 원재료 (표기가 null이면 자료에 없는 제품)
  ['달토끼 쌀과자', 'snacks', 5, '대두 함유', '쌀, 식물성유지, 간장분말'],
  ['구름콘 옥수수맛', 'snacks', 6, '우유, 대두 함유', '옥수수, 치즈분말, 식물성유지'],
  ['바삭바삭 감자별', 'snacks', 4, '밀 함유. 우유, 땅콩을 사용한 제품과 같은 시설에서 제조', '감자, 밀가루, 소금'],
  ['꼬마기차 비스킷', 'snacks', 5, '밀, 우유, 계란 함유', '밀가루, 버터, 전란액'],
  ['파도소리 김스낵', 'snacks', 3, '대두 함유', '김, 찹쌀, 식물성유지'],
  ['땅콩마을 볼', 'snacks', 3, '땅콩, 밀, 대두 함유', '땅콩, 밀가루'],
  ['숲속 고구마칩', 'snacks', 2, '', '고구마, 해바라기유, 소금'],
  ['별사탕 한줌', 'snacks', 2, '', '설탕, 포도당'],
  ['신상 매콤링', 'snacks', 2, null, ''],
  ['눈사람 우유바', 'frozen', 5, '우유, 대두 함유', '원유, 연유, 설탕'],
  ['여름밤 수박바', 'frozen', 4, '', '수박농축액, 설탕, 정제수'],
  ['귤나무 샤베트', 'frozen', 3, '', '감귤농축액, 설탕. 우유를 사용한 제품과 같은 시설에서 제조'],
  ['밤하늘 초코볼', 'chocolate', 4, '우유, 대두 함유', '코코아버터, 전지분유'],
  ['바다건너 다크초코', 'chocolate', 3, null, ''],
];
const slug = { snacks: 'sample-food-snacks', frozen: 'sample-food-frozen', chocolate: 'sample-chocolates' };
export const genrank = { results: Object.entries(slug).map(([kind, s]) => ({
  week_start: '2026-12-20', question: { slug: s },
  responses: MODELS.map((m, i) => ({ status: 'ok', model_id: m, response_text: '예시 답변',
    entities: P.filter((p) => p[1] === kind && i < p[2]).map((p) => ({ name: p[0], role: 'product' })) })),
})) };
export const labels = P.filter((p) => p[3] !== null)
  .map(([name, , , allergy, raw]) => ({ name, maker: '예시제과', kind: '과자', allergy, raw, no: '' }));
