// 실행: node --test   (키와 네트워크가 필요 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { allergens, mergeAllergens, analyse } from './check.mjs';
const of = (allergy, raw = '') => allergens({ allergy, raw });

test('원재료에만 적힌 우유 성분을 놓치지 않는다', () => {
  for (const raw of ['연유', '가공크림', '생크림', '유크림', '카제인나트륨', '혼합분유', '유단백'])
    assert.equal(of('', raw).우유, '있음', raw);
  for (const raw of ['자연유래향료', '두유크림']) assert.equal(of('', raw).우유, '표기에 없음', raw);
});
test('글루텐은 밀로 보고 옥수수글루텐은 제외한다', () => {
  assert.equal(of('', '글루텐').밀, '있음');
  assert.equal(of('', '옥수수글루텐').밀, '표기에 없음');
});
test('들어 있는 원료와 혼입 주의를 나눈다', () => {
  for (const s of ['우유, 밀 함유. 땅콩을 사용한 제품과 같은 시설에서 제조', '우유,밀 / 땅콩 혼입 가능']) {
    const r = of(s);
    assert.deepEqual([r.우유, r.밀, r.땅콩, r.계란], ['있음', '있음', '혼입 주의', '표기에 없음'], s);
  }
});
test('표기가 비어 있으면 모름이다', () => assert.equal(of('').우유, '모름'));
test('같은 이름이 여럿이면 가장 조심스러운 표기를 따른다', () => {
  const hits = [{ allergy: '밀 함유', raw: '' }, { allergy: '우유 함유', raw: '' }];
  assert.equal(mergeAllergens(hits).우유, '있음');
  assert.equal(mergeAllergens([hits[0], { allergy: '', raw: '' }]).우유, '모름');
});
test('답변 분석에서도 같은 이름의 표기를 합친다', () => {
  const data = { results: [{ week_start: '2026-12-20', question: { slug: 'q' }, responses: [
    { status: 'ok', model_id: 'm', response_text: '', entities: [{ name: '농심 새우깡' }, { name: '농심' }] }] }] };
  const { out } = analyse(data, [{ name: '새우깡', allergy: '밀 함유', raw: '' }, { name: '새우깡', allergy: '우유 함유', raw: '' }]);
  assert.equal(out.length, 1);
  assert.equal(out[0].level, '정확');
  assert.equal(out[0].al.우유, '있음');
});
