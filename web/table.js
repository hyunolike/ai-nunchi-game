// 고른 알레르기에 따라 봉지가 갈 곳을 정한다. 하나라도 들어 있으면 치우고,
// 혼입 주의나 확인 못 함이 섞이면 따로 뺀다. 모두 '표기에 없음'일 때만 식탁에 남긴다.
export function place(status, picked) {
  const v = picked.map((k) => status[k]);
  if (v.includes('들어 있음')) return 'gone';
  return v.every((x) => x === '표기에 없음') ? 'table' : 'aside';
}
const JOSA = { 우유: '를', 계란: '을', 밀: '을', 대두: '를', 땅콩: '을' };
export const object = (picked) => picked.join(', ') + JOSA[picked.at(-1)];
export const note = (picked, names) => `생일 간식으로 ${names.join(', ')} 중에서 준비하려고 합니다. ` +
  `포장지 표기 자료에서 ${picked.join(', ')} 표기가 있거나 확인되지 않은 제품은 뺐고, 보내기 전에 봉지 뒷면도 확인하겠습니다. ` +
  '못 먹는 것이 있는 친구가 더 있으면 알려 주세요.';
