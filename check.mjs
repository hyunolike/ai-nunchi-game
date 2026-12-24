// 「지우는 못 먹어요」 1단계 검증: AI가 추천한 과자를 포장지 표기 자료에서 찾을 수 있는가?
// 실행: node --env-file=.env check.mjs        (Node 20 이상, 설치할 패키지 없음)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const GENRANK = process.env.GENRANK_BASE || 'https://www.genrank.com/api/v2';
const LABEL = process.env.LABEL_BASE ||
  'https://apis.data.go.kr/B553748/CertImgListServiceV3/getCertImgListServiceV3';
const CATEGORIES = ['products-food-snacks', 'products-food-frozen', 'products-food-chocolate'];
export const ALLERGENS = {
  우유: /우유|유당|유청|분유|(?<!자)연유|(?<!두)유크림|생크림|가공크림|유단백|카제인|카세인|요구르트|요거트|(?<!땅콩|피넛|카카오|코코아)버터(?!넛)|치즈/,
  계란: /계란|달걀|난류|알류|난백|난황/,
  밀: /(?<!메)밀(?!크|감|봉|폐|도|키|리)|소맥|(?<!옥수수\s?)글루텐/,
  대두: /대두|(?<!땅)콩/,
  땅콩: /땅콩/,
};
const MAKERS = ['롯데웰푸드', '롯데제과', '롯데', '오리온', '해태제과', '해태', '크라운제과', '크라운',
  '농심', '빙그레', '삼양식품', '삼양', '오뚜기', '상하목장', '매일유업', '남양유업', '서울우유', '동서식품', 'CJ제일제당', '풀무원', '청우식품', '청우'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const norm = (s) => String(s ?? '').normalize('NFC').toLowerCase()
  .replace(/\d+(\.\d+)?\s*(kg|g|ml|l|개입|개|봉지|봉|입)(?![a-z가-힣])/g, '')
  .replace(/[^0-9a-z가-힣]/g, '');
export function stripMaker(name) {
  const t = String(name).trim();
  const m = MAKERS.find((x) => t.startsWith(x) && norm(t.slice(x.length)).length >= 2);
  return m ? t.slice(m.length) : t;
}
export const isMaker = (name) => MAKERS.some((m) => norm(m) === norm(name));

// 정확: 이름이 같음 / 후보: 한쪽 이름이 다른 쪽에 들어 있음(사람 확인 필요) / 없음
export function match(name, labels) {
  const q = norm(stripMaker(name));
  if (q.length < 2) return { level: '없음', hits: [] };
  const exact = labels.filter((l) => l.key === q || l.full === norm(name));
  if (exact.length) return { level: '정확', hits: exact };
  if (q.length < 3) return { level: '없음', hits: [] };
  const near = labels.filter((l) => l.key.includes(q) || (l.key.length >= 3 && q.includes(l.key)))
    .sort((a, b) => Math.abs(a.key.length - q.length) - Math.abs(b.key.length - q.length));
  return near.length ? { level: '후보', hits: near.slice(0, 5) } : { level: '없음', hits: [] };
}
// 표기에 있으면 '있음', 표기 칸이 비었으면 '모름'. '안전'이라는 판정은 만들지 않는다.
export function allergens(l) {
  const known = Boolean(l.allergy || l.raw);
  // '같은 시설에서 제조' 문장은 원료가 아니라 혼입 주의이므로 따로 센다.
  const parts = `${l.allergy}\n${l.raw}`.split(/[.\n;]|\s\/\s|(?<=함유)/);
  const shared = parts.filter((t) => /시설|혼입|라인/.test(t)).join(' ');
  const text = parts.filter((t) => !/시설|혼입|라인/.test(t)).join(' ');
  return Object.fromEntries(Object.entries(ALLERGENS)
    .map(([k, re]) => [k, !known ? '모름' : re.test(text) ? '있음' : re.test(shared) ? '혼입 주의' : '표기에 없음']));
}

// 이름이 같은 제품이 여럿이면 가장 조심스러운 표기를 따른다.
const CAUTION = ['있음', '혼입 주의', '모름', '표기에 없음'];
export const mergeAllergens = (hits) => Object.fromEntries(Object.keys(ALLERGENS).map((k) =>
  [k, CAUTION.find((c) => hits.some((h) => allergens(h)[k] === c))]));

const redact = (s) => [process.env.GENRANK_API_KEY, process.env.DATA_GO_KR_KEY].filter(Boolean)
  .reduce((t, k) => t.replaceAll(k, '[키]').replaceAll(encodeURIComponent(k), '[키]'), String(s));

async function getJson(url, headers, what) {
  let last = '';
  for (const wait of [0, 3000, 10000, 30000]) {
    if (wait) await sleep(wait);
    let res, text;
    try {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(40000) });
      text = await res.text();
    } catch (e) { last = `연결 문제 (${e.cause?.code || e.name})`; continue; }
    if (res.ok) {
      try { return JSON.parse(text); } catch { last = `JSON이 아닌 응답: ${text.slice(0, 200)}`; }
      if (/NOT_REGISTERED|EXPIRED|ACCESS_DENIED/.test(text)) break;
      continue;
    }
    last = `HTTP ${res.status}: ${text.slice(0, 200)}`;
    if (/QUOTA_EXCEEDED/.test(text) || (res.status !== 429 && res.status < 500)) break;
  }
  throw new Error(redact(`${what} 실패. ${last}`));
}

async function genrank() {
  const h = { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` };
  const questions = new Map();
  for (const c of CATEGORIES) {
    const d = await getJson(`${GENRANK}/categories/${c}/questions?language=ko&limit=200`, h, `질문 목록(${c})`);
    for (const q of d.questions ?? []) if (!q.status || q.status === 'active') questions.set(q.slug, q.text);
  }
  const slugs = [...questions.keys()].slice(0, 50);
  if (!slugs.length) throw new Error('질문을 하나도 받지 못했습니다. 카테고리 이름이 바뀌었는지 확인하세요.');
  if (questions.size > slugs.length) console.log(`주의: 질문 ${questions.size}개 중 앞의 ${slugs.length}개만 씁니다. 뒤쪽 카테고리가 빠질 수 있습니다.`);
  console.log(`질문 ${slugs.length}개의 최신 답변을 받습니다. (하루 한도에서 질문 수만큼 차감)`);
  return getJson(`${GENRANK}/questions/results?slugs=${slugs.join(',')}&language=ko`, h, '답변');
}

async function labels() {
  const cache = 'cache/labels.json';
  try { return JSON.parse(await readFile(cache, 'utf8')); } catch { /* 처음 실행 */ }
  // 포털의 '일반 인증키'는 인코딩/디코딩 두 종류라 어느 쪽을 넣어도 되게 맞춘다.
  let key = process.env.DATA_GO_KR_KEY;
  if (/%[0-9a-f]{2}/i.test(key)) key = decodeURIComponent(key);
  const rows = [];
  for (let page = 1, total = Infinity; rows.length < total && page <= 1000; page++) {
    const q = new URLSearchParams({ serviceKey: key, returnType: 'json', pageNo: page, numOfRows: 100 });
    const d = await getJson(`${LABEL}?${q}`, {}, `포장지 자료 ${page}쪽`);
    const body = d.body ?? d.response?.body;
    if (!body) throw new Error(redact(`포장지 자료 응답 오류: ${JSON.stringify(d).slice(0, 200)}`));
    total = Number(body.totalCount) || 0;
    let items = body.items ?? [];
    if (!Array.isArray(items)) items = [items.item ?? []].flat();
    if (!items.length) {
      if (rows.length < total) throw new Error(`포장지 자료가 중간에 끊겼습니다: ${rows.length}/${total}개`);
      break;
    }
    for (const x of items.map((i) => i.item ?? i)) {
      const v = (k) => (x[k] && x[k] !== '알수없음' ? String(x[k]).trim() : '');
      rows.push({ name: v('prdlstNm'), maker: v('manufacture'), kind: v('prdkind'), allergy: v('allergy'), raw: v('rawmtrl'), no: v('prdlstReportNo') });
    }
    if (page === 1 || page % 20 === 0) console.log(`포장지 자료 ${rows.length}/${total}개`);
    await sleep(100);
  }
  if (!rows.length) throw new Error('포장지 자료를 하나도 받지 못했습니다.');
  await mkdir('cache', { recursive: true });
  await writeFile(cache, JSON.stringify(rows));
  return rows;
}

const csv = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-');

export function analyse(data, rawLabels) {
  const ls = rawLabels.filter((l) => l.name).map((l) => ({ ...l, key: norm(stripMaker(l.name)), full: norm(l.name) }));
  const names = new Map(); let answers = 0, mention = 0; const weeks = new Set();
  for (const r of data.results ?? []) {
    if (r.week_start) weeks.add(r.week_start);
    for (const a of r.responses ?? []) {
      if (a.status && a.status !== 'ok') continue;
      answers++;
      if (/알레르기|알러지/.test(a.response_text ?? '')) mention++;
      for (const e of a.entities ?? []) {
        if (!e.name || isMaker(e.name)) continue;
        const n = names.get(norm(stripMaker(e.name))) ?? { name: e.name, roles: new Set(), models: new Set(), slugs: new Set() };
        if (e.role) n.roles.add(e.role);
        n.models.add(a.model_id); n.slugs.add(r.question?.slug);
        names.set(norm(stripMaker(e.name)), n);
      }
    }
  }
  const out = [...names.values()].map((n) => {
    const m = match(n.name, ls);
    return { ...n, ...m, al: m.hits[0] ? mergeAllergens(m.level === '정확' ? m.hits : m.hits.slice(0, 1)) : null };
  }).sort((a, b) => b.models.size - a.models.size || a.name.localeCompare(b.name, 'ko'));
  return { out, answers, mention, weeks: [...weeks], labelCount: ls.length };
}

async function main() {
  for (const k of ['GENRANK_API_KEY', 'DATA_GO_KR_KEY'])
    if (!process.env[k]) throw new Error(`.env 파일에 ${k} 값이 없습니다. env.example을 참고하세요.`);
  const data = await genrank();
  const { out, answers, mention, weeks, labelCount } = analyse(data, await labels());
  const n = (l) => out.filter((o) => o.level === l).length;
  const exact = out.filter((o) => o.level === '정확');
  const lines = [
    `측정 주: ${weeks.join(', ')} / 출처: GenRank.com, 한국식품안전관리인증원`,
    `질문 ${data.results?.length ?? 0}개, 답변 ${answers}개, 알레르기를 언급한 답변 ${mention}개 (${pct(mention, answers)})`,
    `포장지 자료 ${labelCount}개`,
    '',
    `AI가 말한 이름 ${out.length}개 (제조사 이름만 말한 것은 뺐고, 브랜드나 가게 이름은 섞여 있을 수 있음)`,
    `  정확히 찾음  ${n('정확')}개 (${pct(n('정확'), out.length)})`,
    `  후보 있음    ${n('후보')}개 (${pct(n('후보'), out.length)})  <- 사람이 확인해야 함`,
    `  찾지 못함    ${n('없음')}개 (${pct(n('없음'), out.length)})`,
    `  대조율은 ${pct(n('정확'), out.length)} ~ ${pct(n('정확') + n('후보'), out.length)} 사이 (기준 60%)`,
    '',
    `정확히 찾은 ${exact.length}개의 포장지 표기`,
    ...Object.keys(ALLERGENS).map((k) => `  ${k}: 있음 ${exact.filter((o) => o.al[k] === '있음').length}개, 혼입 주의 ${exact.filter((o) => o.al[k] === '혼입 주의').length}개, 표기에 없음 ${exact.filter((o) => o.al[k] === '표기에 없음').length}개, 모름 ${exact.filter((o) => o.al[k] === '모름').length}개`),
  ];
  const head = ['AI가 말한 이름', '구분', '추천한 AI 수', '결과', '찾은 제품', '제조사', '알레르기 표기', ...Object.keys(ALLERGENS), '사람 확인(제품 맞음/아님/제품 아님)'];
  const rows = out.map((o) => [o.name, [...o.roles].join('/'), o.models.size, o.level, o.hits.map((h) => h.name).join(' | '),
    o.hits[0]?.maker, o.hits[0]?.allergy, ...Object.keys(ALLERGENS).map((k) => o.al?.[k] ?? ''), '']);
  await mkdir('result', { recursive: true });
  await writeFile('result/summary.txt', lines.join('\n') + '\n');
  await writeFile('result/products.csv', '\ufeff' + [head, ...rows].map((r) => r.map(csv).join(',')).join('\r\n'));
  console.log('\n' + lines.join('\n') + '\n\nresult/summary.txt, result/products.csv 저장 완료');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => { console.error(`\n[오류] ${redact(e.message)}`); process.exit(1); });
