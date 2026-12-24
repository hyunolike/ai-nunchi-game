// 식탁 화면을 dist/에 만든다.  node build.mjs [--serve]
// 지금은 예시 데이터만 쓴다. 대조율을 통과하면 실제 데이터를 같은 view()에 넣는다.
import { mkdir, writeFile, copyFile, rm, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { analyse, ALLERGENS, norm } from './check.mjs';

const WORD = { 있음: '들어 있음', '혼입 주의': '혼입 주의', '표기에 없음': '표기에 없음', 모름: '확인 못 함' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// 이름이 정확히 맞은 제품만 판정한다. '후보'는 다른 제품일 수 있으므로 확인 못 함으로 둔다.
export function view(data, labels) {
  const { out, weeks } = analyse(data, labels);
  const snacks = out.map((o) => {
    const ok = o.level === '정확';
    const slugs = [...o.slugs].filter(Boolean);
    return { id: norm(o.name), name: o.name, ai: o.models.size, slugs,
      kind: slugs.some((s) => /frozen/.test(s)) ? 'ice' : slugs.some((s) => /choco/.test(s)) ? 'choco' : 'bag',
      label: ok ? (o.hits[0].allergy || '') : '', raw: ok ? (o.hits[0].raw || '') : '',
      status: Object.fromEntries(Object.keys(ALLERGENS).map((k) => [k, ok ? WORD[o.al[k]] : '확인 못 함'])) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  return { week: weeks.sort().at(-1) ?? '', snacks };
}

const COLORS = ['#e4572e', '#2e86ab', '#5b8e3e', '#c9437a', '#7a5cc2', '#c77d0a', '#1f8a80'];
const hue = (id) => COLORS[[...id].reduce((n, c) => n + c.codePointAt(0), 0) % COLORS.length];
const lines = (name) => { const w = name.split(' '); const m = Math.ceil(w.length / 2); return [w.slice(0, m).join(' '), w.slice(m).join(' ')].filter(Boolean); };
export function art(s) {
  const c = hue(s.id);
  const shape = {
    bag: `<path d="M14 12l6-6 7 6 7-6 7 6 7-6 7 6 7-6 7 6 7-6 7 6 7-6 3 6v116l-6 6-7-6-7 6-7-6-7 6-7-6-7 6-7-6-7 6-7-6-7 6-6-6z" fill="${c}"/><path d="M24 26c-3 30-3 62 0 92" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    choco: `<rect x="12" y="14" width="86" height="112" rx="5" fill="${c}"/><path d="M12 32h86M12 108h86" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>`,
    ice: `<rect x="47" y="112" width="16" height="26" rx="7" fill="#d9a566"/><path d="M16 50a39 42 0 0 1 78 0v60a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8z" fill="${c}"/><path d="M28 48a26 28 0 0 1 14-22" stroke="#fff" stroke-opacity=".5" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  }[s.kind];
  const t = lines(s.name);
  return `<svg viewBox="0 0 110 142" aria-hidden="true">${shape}<rect x="16" y="${t.length > 1 ? 52 : 58}" width="78" height="${t.length > 1 ? 40 : 26}" rx="4" fill="#fffdf7"/>${t.map((l, i) => `<text x="55" y="${(t.length > 1 ? 69 : 76) + i * 16}" text-anchor="middle" font-size="${l.length > 5 ? 11 : 13}" font-weight="700" fill="#2b2118">${esc(l)}</text>`).join('')}</svg>`;
}

const page = ({ title, desc, body, root, sample, week }) => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${sample ? '<meta name="robots" content="noindex">' : ''}
<link rel="stylesheet" href="${root}style.css"></head><body>
${sample ? '<p class="sample">화면 확인용 예시입니다. 제품과 알레르기 표기는 모두 지어낸 것입니다.</p>' : ''}
${body}
<footer><p>${sample ? '예시 데이터 · 측정 주 표시 자리' : 'AI 추천 측정 주'}: ${esc(week)} · 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>
<p>포장지 표기 출처: <a href="https://www.data.go.kr/data/15033307/openapi.do">한국식품안전관리인증원</a></p>
<p>표기를 옮긴 자료라 실제 제품과 다를 수 있습니다. 사기 전에 봉지 뒷면을 꼭 확인하세요.</p></footer></body></html>`;

const source = (s, sample) => sample ? '예시라 원문 링크가 없습니다.'
  : s.slugs.map((q) => `<a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(q)}">GenRank.com 원문 보기</a>`).join(' · ');
const back = (s, week, sample) => `<table><caption>포장지 표기</caption>${Object.entries(s.status).map(([k, v]) => `<tr><th scope="row">${k}</th><td data-s="${v}">${v}</td></tr>`).join('')}</table>
<dl><dt>알레르기 표기</dt><dd>${esc(s.label) || '적힌 내용 없음'}</dd><dt>원재료</dt><dd>${esc(s.raw) || '자료 없음'}</dd>
<dt>추천한 AI</dt><dd>6곳 중 ${s.ai}곳 (측정 주 ${esc(week)})</dd><dt>원문</dt><dd>${source(s, sample)}</dd></dl>`;

export function render({ week, snacks }, sample) {
  const files = {};
  const body = `<main><header><p class="brand">지우는 못 먹어요</p>
<h1 id="headline">지우는 우유를 못 먹어요.<br>몇 봉지가 남을까요?</h1>
<p>이번 주 AI 6곳이 추천한 과자입니다. 못 먹는 것을 누르면 식탁에서 치웁니다.</p></header>
<div class="pick" role="group" aria-label="못 먹는 것 고르기">${Object.keys(ALLERGENS).map((k) => `<button type="button" aria-pressed="false" data-a="${k}">${k}</button>`).join('')}</div>
<p id="count" role="status"><b>${snacks.length}</b>봉지가 식탁에 있어요</p>
<ul id="table">${snacks.map((s) => `<li data-id="${esc(s.id)}"><a href="snack/${encodeURIComponent(s.id)}/" aria-label="${esc(s.name)} 뒷면 보기">${art(s)}</a></li>`).join('')}</ul>
<p id="empty" hidden>식탁에 남은 과자가 없어요. 고른 것을 줄이거나 과일처럼 포장 없는 간식을 생각해 보세요.</p>
<section id="aside" hidden><h2>따로 빼 둔 봉지</h2><p>혼입 주의 표시가 있거나 자료에서 확인하지 못했습니다.</p><ul></ul></section>
<section id="done" hidden><h2>남은 과자로 마무리하기</h2>
<h3>장보기 목록</h3><pre id="list"></pre><button type="button" data-save>목록 저장</button>
<h3>알림장 문장</h3><p id="note"></p><button type="button" data-copy>문장 복사</button><span id="said" role="status"></span></section>
<dialog id="back" aria-labelledby="backname"><h2 id="backname"></h2><div></div><form method="dialog"><button>닫기</button></form></dialog></main>
<script type="application/json" id="data">${JSON.stringify(snacks.map(({ id, name, status }) => ({ id, name, status }))).replace(/</g, '\\u003c')}</script>
${snacks.map((s) => `<template data-back="${esc(s.id)}">${back(s, week, sample)}</template>`).join('')}
<script type="module" src="app.js"></script>`;
  files['index.html'] = page({ title: '지우는 못 먹어요 | 생일 간식 고르기', desc: 'AI가 추천한 과자 중 알레르기가 있는 아이가 못 먹는 봉지를 식탁에서 치워 보세요.', body, root: '', sample, week });
  for (const s of snacks) files[`snack/${s.id}/index.html`] = page({ title: `${s.name} 알레르기 표기 | 지우는 못 먹어요`,
    desc: `${s.name} 포장지 표기: ${Object.entries(s.status).map(([k, v]) => `${k} ${v}`).join(', ')}`,
    body: `<main class="one"><p><a href="../../">식탁으로 돌아가기</a></p><h1>${esc(s.name)}</h1><div class="pack">${art(s)}</div>${back(s, week, sample)}</main>`, root: '../../', sample, week });
  return files;
}

async function main() {
  const { genrank, labels } = await import('./sample.mjs');
  await rm('dist', { recursive: true, force: true });
  const files = render(view(genrank, labels), true);
  for (const [f, html] of Object.entries(files)) {
    await mkdir(`dist/${f}`.replace(/\/[^/]+$/, ''), { recursive: true });
    await writeFile(`dist/${f}`, html);
  }
  for (const f of ['style.css', 'app.js', 'table.js']) await copyFile(`web/${f}`, `dist/${f}`);
  console.log(`dist/에 ${Object.keys(files).length}쪽을 만들었습니다. (예시 데이터)`);
  if (!process.argv.includes('--serve')) return;
  const type = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
  createServer(async (q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try {
      if (p.includes('..')) throw 0;
      const b = await readFile(`dist${p}`);
      r.writeHead(200, { 'content-type': `${type[p.split('.').pop()] ?? 'text/plain'}; charset=utf-8` }).end(b);
    } catch { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('없는 쪽입니다.'); }
  }).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
