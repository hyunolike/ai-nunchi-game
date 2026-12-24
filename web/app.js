import { place, object, note } from './table.js';
const $ = (s) => document.querySelector(s);
const snacks = JSON.parse($('#data').textContent);
const items = new Map([...document.querySelectorAll('#table > li')].map((li) => [li.dataset.id, li]));
const picked = new Set();
let left = snacks;

function update() {
  const p = [...document.querySelectorAll('.pick button')].map((b) => b.dataset.a).filter((a) => picked.has(a));
  const by = { table: [], aside: [], gone: [] };
  for (const s of snacks) by[place(s.status, p)].push(s);
  left = by.table;
  for (const [where, list] of Object.entries(by)) for (const s of list) {
    const li = items.get(s.id);
    li.classList.toggle('off', where !== 'table');
    li.inert = where !== 'table';
  }
  $('#headline').innerHTML = p.length ? `지우는 ${object(p)} 못 먹어요.<br>${left.length}봉지가 남았어요.` : '지우는 우유를 못 먹어요.<br>몇 봉지가 남을까요?';
  $('#count').innerHTML = p.length ? `<b>${left.length}</b>봉지 남음 · ${by.gone.length}봉지 치움 · ${by.aside.length}봉지 따로 뺌` : `<b>${snacks.length}</b>봉지가 식탁에 있어요`;
  $('#empty').hidden = left.length > 0;
  $('#aside').hidden = !by.aside.length;
  $('#aside ul').replaceChildren(...by.aside.map((s) => {
    const why = p.some((k) => s.status[k] === '확인 못 함') ? '확인 못 함' : '혼입 주의';
    const li = document.createElement('li'); const b = document.createElement('button');
    b.type = 'button'; b.textContent = s.name; b.onclick = () => flip(s);
    li.append(b, ` ${why}`); return li;
  }));
  $('#done').hidden = !p.length || !left.length;
  $('#list').textContent = left.map((s) => `□ ${s.name}`).join('\n');
  $('#note').textContent = p.length && left.length ? note(p, left.map((s) => s.name)) : '';
  $('#said').textContent = '';
}
function flip(s) {
  $('#backname').textContent = `${s.name} 뒷면`;
  $('#back div').replaceChildren(document.querySelector(`template[data-back="${CSS.escape(s.id)}"]`).content.cloneNode(true));
  $('#back').showModal();
}
for (const b of document.querySelectorAll('.pick button')) b.onclick = () => {
  const on = !picked.delete(b.dataset.a); if (on) picked.add(b.dataset.a);
  b.setAttribute('aria-pressed', on); update();
};
for (const s of snacks) items.get(s.id).querySelector('a').onclick = (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); flip(s);
};
$('#back').onclick = (e) => { if (e.target === $('#back')) $('#back').close(); };
$('[data-copy]').onclick = async () => {
  try { await navigator.clipboard.writeText($('#note').textContent); $('#said').textContent = '복사했어요.'; }
  catch { getSelection().selectAllChildren($('#note')); $('#said').textContent = '문장을 선택했어요. 길게 눌러 복사하세요.'; }
};
$('[data-save]').onclick = () => {
  const text = `장보기 목록\n${$('#list').textContent}\n\n사기 전에 봉지 뒷면을 확인하세요.\n출처: GenRank.com, 한국식품안전관리인증원\n`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = '생일간식.txt'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
