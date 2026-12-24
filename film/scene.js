// 모든 프레임은 seek(초) 하나로 정해진다. DATA는 film.mjs가 넣는다.
const B = (n) => 0.02 + n * 0.64537; // 음악 92.97 BPM의 박자
const clamp = (x) => Math.max(0, Math.min(1, x));
const E = { out: (p) => 1 - (1 - p) ** 3, io: (p) => (p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2), in: (p) => p ** 2.4,
  back: (p) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2 };
const run = (t, a, d, e = 'out') => E[e](clamp((t - a) / d));
const $ = (s) => document.querySelector(s);
const el = (cls, parent, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent.append(d); return d; };
const place = (d, x, y, s = 1, r = 0, sx = 1) => { d.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg) scale(${s * sx},${s})`; };

const world = $('#world'), over = $('#over'), layer = $('#bags');
const T = { tap: B(6), flip: B(11), sort: B(17), list: B(22), end: B(27), total: B(33) };
const table = el('tablebox', world);
const picks = DATA.allergens.map((a, i) => { const d = el('pickbtn', world, `<img src="${IMG}/img/${DATA.icons[i]}.webp">${a}`); d.style.left = `${420 + i * 220}px`; return d; });

// 봉지 14개는 처음부터 끝까지 같은 것이다.
const groups = { gone: [], aside: [], table: [] };
DATA.snacks.forEach((s) => groups[s.where].push(s));
const hero = DATA.snacks.find((s) => s.name === '눈사람 우유바');
const bags = DATA.snacks.map((s, i) => {
  const x = 390 + (i % 7) * 190, y = 480 + Math.floor(i / 7) * 300, r = [-4, 3, -2, 5, -3, 2, 4][i % 7];
  const a = i * 2.4, m = [];
  const at = 0.0 + ((i * 5) % 14) * 0.075 - 0.25;
  m.push({ t: at, d: .5, x, y, s: 1.5, r, e: 'back' });
  const g = groups[s.where], k = g.indexOf(s);
  if (s.where === 'gone') m.push({ t: T.tap + .38 + k * .12, d: .55, x: x < 960 ? -300 : 2220, y: y - 120, s: 1.5, r: x < 960 ? -70 : 70, e: 'in' });
  if (s.where === 'aside') m.push({ t: T.tap + 1.45 + k * .1, d: .5, x: x < 960 ? -300 : 2220, y: y + 160, s: 1.5, r: x < 960 ? -40 : 40, e: 'in' });
  if (s.where === 'table') {
    m.push({ t: T.tap + 2.15 + k * .05, d: .18, y: y - 46, e: 'out' }, { t: T.tap + 2.33 + k * .05, d: .2, y, e: 'in' });
    m.push({ t: T.flip - .32 + k * .03, d: .4, y: 1300, r: r * 4, e: 'in' });
  }
  if (s === hero) m.push({ t: T.flip - .1, d: 0, x: 960, y: -400, s: 3.6, r: -14 }, { t: T.flip - .08, d: .5, y: 610, r: 0, e: 'back' });
  const col = { gone: 380, aside: 960, table: 1540 }[s.where], w = s.where === 'table' ? 3 : 2;
  const cx = col + (k % w - (w - 1) / 2) * (w === 3 ? 150 : 200), cy = 520 + Math.floor(k / w) * 250;
  if (s !== hero) m.push({ t: T.sort - .02, d: 0, x: cx, y: 1300, s: 1.3, r: -r * 3 });
  m.push({ t: T.sort + (s === hero ? .02 : .1 + i * .045), d: .5, x: cx, y: cy, s: 1.3, r: r / 2, e: 'back' });
  if (s.where === 'table') {
    m.push({ t: T.list - .12 + k * .05, d: .5, x: 215, y: 421 + k * 96, s: .56, r: 0, e: 'io' });
    m.push({ t: T.end - .1 + k * .06, d: .6, x: 330 + k * 252, y: 845, s: 1.5, r, e: 'back' });
  } else m.push({ t: T.list - .3 + k * .03, d: .4, y: 1350, e: 'in' });
  const d = el('bag', layer, `<img src="${IMG}${s.picture}">`);
  return { s, d, start: { x: 960 + Math.cos(a) * 1300, y: 620 + Math.sin(a) * 900, s: 1.9, r: r * 12 }, m };
});
const pose = (b, t) => { let p = { ...b.start };
  for (const m of b.m) { if (t < m.t) break; const k = m.d ? E[m.e || 'out'](clamp((t - m.t) / m.d)) : 1;
    for (const f of ['x', 'y', 's', 'r']) if (m[f] !== undefined) p[f] += (m[f] - p[f]) * k; }
  return p; };

const cols = [['들어 있음', '치워요', 380, 'red'], ['혼입 주의 · 확인 못 함', '따로 빼요', 960, ''], ['표기에 없음', '남겨요', 1540, '']]
  .map(([a, b, x, c]) => { const d = el(`col ${c}`, over, `<b>${a}</b><span>${b}</span>`); d.dataset.x = x; return d; });
const card = el('card back', over, `<h2><img src="${IMG}${hero.picture}">${hero.name} 뒷면</h2>${DATA.allergens.map((k) => `<p class="row" data-v="${hero.status[k]}"><b>${k}</b><span>${hero.status[k]}</span></p>`).join('')}<p class="raw">원재료 <i>${hero.raw.replace(/원유|연유/g, '<mark>$&</mark>')}</i></p>`);
const list = el('card list', over, `<h2>장보기 목록</h2>${groups.table.map((s) => `<p>${s.name}</p>`).join('')}`);
const note = el('card note', over, `<h2>알림장 문장</h2><p></p><div class="copy">문장 복사</div><em>복사했어요.</em>`);
const brand = el('brand', over, '<img src="' + IMG + '/img/goodybag.webp"><h1>지우는 못 먹어요</h1><p>AI가 추천한 과자, 못 먹는 봉지는 치우고 고르세요</p>');
const tip = el('tip', $('#top'));
const caps = [
  [.1, B(4) - .1, 'AI가 추천한 생일 간식'],
  [B(4), T.tap + .3, '그런데 지우는 <mark>우유</mark>를 못 먹어요'],
  [T.tap + .45, T.flip - .2, null],
  [T.flip + .1, T.sort - .15, '봉지 뒷면 표기를 읽고'],
  [T.sort + .05, T.list - .2, '모르면 모른다고 말해요'],
  [T.list, T.end - .2, '장보기 목록과 알림장까지'],
].map(([a, b, h]) => ({ a, b, h, d: el('cap', over, h ?? '') }));

window.DURATION = T.total;
window.EVENTS = { tap: T.tap, land: bags.map((b) => b.m[0].t + .3), fly: bags.filter((b) => b.s.where !== 'table').map((b) => b.m[1].t),
  flip: [T.flip + .3, B(13), T.sort - .22], sort: bags.map((b, i) => T.sort + .35 + i * .045), type: [T.list + .5, B(26) - .1], copy: B(26), end: groups.table.map((_, k) => T.end + .25 + k * .06) };
window.seek = (t) => {
  const zi = run(t, B(4) + .05, .75, 'io') - run(t, T.tap + .12, .5, 'io'), z = 1 + 1.7 * zi;
  const fx = 520, fy = 262, sx = fx + (960 - fx) * zi, sy = fy + (600 - fy) * zi;
  world.style.transform = layer.style.transform = `translate(${sx - z * fx}px,${sy - z * fy}px) scale(${z})`;
  const gone = run(t, T.flip - .25, .4, 'in');
  table.style.transform = `translateY(${gone * 900}px)`; table.style.visibility = gone < 1 ? 'visible' : 'hidden';
  picks.forEach((d, i) => { const on = i === 0 && t >= T.tap; d.classList.toggle('on', on);
    const press = i === 0 ? Math.max(0, 1 - Math.abs(t - T.tap) / .12) : 0;
    d.style.transform = `translateY(${-gone * 420}px) scale(${1 - press * .1})`; d.style.visibility = gone < 1 ? 'visible' : 'hidden'; });
  const c1 = run(t, B(13), .16, 'in'), c2 = run(t, B(13) + .16, .26, 'out'), c3 = run(t, T.sort - .3, .14, 'in'), c4 = run(t, T.sort - .16, .16, 'out');
  for (const b of bags) { const p = pose(b, t), q = pose(b, t - 1 / 60), v = Math.hypot(p.x - q.x, p.y - q.y);
    const flip = b.s === hero && t > T.flip ? Math.max(1 - c1, c4) : 1;
    place(b.d, p.x, p.y, p.s, p.r, Math.max(flip, .001));
    b.d.style.filter = v > 24 ? `blur(${Math.min(7, v * .05)}px)` : 'none'; }
  const cs = c2 * (1 - c3); card.style.visibility = cs > 0 ? 'visible' : 'hidden'; place(card, 960, 610, 1, 0, Math.max(cs, .001));
  card.querySelectorAll('.row').forEach((r, i) => { const k = run(t, B(13) + .3 + i * .07, .25); r.style.opacity = k; r.style.transform = `translateX(${(1 - k) * 40}px)`;
    r.style.setProperty('--hi', r.dataset.v === '들어 있음' ? run(t, B(14) + .15 + i * .06, .3, 'io') : 0); });
  card.querySelectorAll('mark').forEach((m, i) => m.style.setProperty('--hi', run(t, B(15) + i * .15, .3, 'io')));
  cols.forEach((d, i) => { const k = run(t, T.sort + .05 + i * .08, .4), o = run(t, T.list - .3, .25, 'in');
    d.style.opacity = k * (1 - o); d.style.transform = `translate(${d.dataset.x - 270}px,${280 + (1 - k) * 60}px)`; d.style.visibility = k * (1 - o) > 0 ? 'visible' : 'hidden'; });
  const l = run(t, T.list - .02, .45), lo = run(t, T.end - .25, .25, 'in');
  for (const [d, x, w] of [[list, 120, 0], [note, 830, .1]]) { const k = run(t, T.list - .02 + w, .45); d.style.opacity = k * (1 - lo); d.style.visibility = k * (1 - lo) > 0 ? 'visible' : 'hidden'; d.style.transform = `translate(${x}px,${270 + (1 - k) * 70}px)`; }
  list.querySelectorAll('p').forEach((p, i) => { p.style.opacity = run(t, T.list + .3 + i * .05, .25); });
  const typed = Math.round(clamp((t - T.list - .5) / (B(26) - .1 - T.list - .5)) * DATA.note.length);
  note.querySelector('p').textContent = DATA.note.slice(0, typed);
  const cp = Math.max(0, 1 - Math.abs(t - B(26)) / .12); note.querySelector('.copy').style.transform = `scale(${1 - cp * .08})`;
  note.querySelector('.copy').classList.toggle('on', t >= B(26)); note.querySelector('em').style.opacity = run(t, B(26) + .08, .15);
  const b1 = run(t, T.end + .1, .5), b2 = run(t, T.end + .5, .5); brand.style.visibility = b1 > 0 ? 'visible' : 'hidden';
  brand.children[0].style.cssText = `opacity:${b1};transform:translateY(${(1 - b1) * 80}px) scale(${.8 + .2 * b1})`; brand.children[1].style.cssText = `opacity:${b1};transform:translateY(${(1 - b1) * 50}px)`; brand.children[2].style.cssText = `opacity:${b2};transform:translateY(${(1 - b2) * 24}px)`;
  // 손가락 표시: 우유 버튼과 문장 복사 버튼
  const h1 = run(t, T.tap - .55, .45, 'io'), h2 = run(t, B(26) - .5, .4, 'io'), first = t < T.tap + .3;
  const hx = first ? 1400 - 390 * h1 : 1500 - 440 * h2, hy = first ? 1150 - 500 * h1 : 1150 - 230 * h2, show = first ? h1 * (1 - run(t, T.tap + .1, .2)) : h2 * (1 - run(t, B(26) + .15, .2));
  place(tip, hx, hy, 1 - .2 * Math.max(cp, Math.max(0, 1 - Math.abs(t - T.tap) / .12))); tip.style.opacity = show;
  for (const c of caps) { const i = run(t, c.a, .22), o = run(t, c.b - .02, .14, 'in'); c.d.style.opacity = i * (1 - o); c.d.style.visibility = i * (1 - o) > 0 ? 'visible' : 'hidden';
    c.d.style.transform = `translateY(${(1 - i) * 18}px)`;
    if (c.h === null) { const n = 14 - bags.filter((b) => b.s.where !== 'table' && t > b.m[1].t + .2).length; c.d.innerHTML = `<mark>${n}</mark>봉지가 남았어요`; } }
};
