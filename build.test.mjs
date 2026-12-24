import test from 'node:test';
import assert from 'node:assert/strict';
import { view, render } from './build.mjs';
import { place, object, note } from './web/table.js';
import { genrank, labels } from './sample.mjs';
const v = view(genrank, labels);
const find = (n) => v.snacks.find((s) => s.name === n);

test('봉지를 식탁, 따로, 치움으로 나눈다', () => {
  assert.equal(place(find('눈사람 우유바').status, ['우유']), 'gone');
  assert.equal(place(find('달토끼 쌀과자').status, ['우유']), 'table');
  assert.equal(place(find('바삭바삭 감자별').status, ['우유']), 'aside');
  assert.equal(place(find('바삭바삭 감자별').status, ['우유', '밀']), 'gone');
  assert.equal(place(find('신상 매콤링').status, ['우유']), 'aside');
});
test('이름이 비슷하기만 한 제품은 확인 못 함이다', () => {
  const near = view(genrank, [{ name: '신상 매콤링 치즈맛', allergy: '밀 함유', raw: '' }]).snacks.find((s) => s.name === '신상 매콤링');
  assert.ok(Object.values(near.status).every((x) => x === '확인 못 함'));
});
test('화면과 문장에 안전하다고 쓰지 않는다', () => {
  const all = Object.values(render(v, false)).join('') + note(['우유'], ['가']);
  assert.ok(!/안전(?!관리인증원)/.test(all));
  assert.ok(all.includes('GenRank.com'));
});
test('조사를 맞춘다', () => { assert.equal(object(['우유']), '우유를'); assert.equal(object(['우유', '밀']), '우유, 밀을'); });
test('이름에 든 기호가 화면을 깨지 않는다', () => {
  const bad = structuredClone(v); bad.snacks[0].name = '</script><img src=x>';
  assert.ok(!render(bad, true)['index.html'].includes('<img'));
});
