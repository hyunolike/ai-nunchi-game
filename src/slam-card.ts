import { GRADES, grade, type Card } from './slam'

/** 판이 끝나면 받는 증명서. 기울이고 뒤집는 카드와, 저장하거나 보낼 그림을 만든다. */
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
export const man = (v: number) => { const m = Math.round(v / 1e4), e = Math.floor(m / 1e4); return e ? `${e}억${m % 1e4 ? ` ${(m % 1e4).toLocaleString('ko')}만` : ''}` : `${m.toLocaleString('ko')}만` }
const weekOf = (w: string) => { const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주` }
const stars = (k: number) => '★'.repeat(k + 1)
/** 가장 나중에 잡은 로봇이 주인공이다. 아직 못 잡았으면 첫 상대가 나온다. */
const hero = (c: Card) => c.beat.at(-1) ?? 4
/** 하나도 못 잡았으면 이겼다고 하지 않는다. */
const proof = (c: Card) => (c.beat.length ? 'AI를 이긴 증명서' : 'AI에게 도전한 증명서')
const rows = (c: Card): [string, string][] => [['잡은 로봇', `${c.beat.length} / 6`], ['AI가 놓친 영화', `${c.films}편 찾음`], ['관객 합계', `${man(c.sum)} 명`], ['최고 한 방', c.best ? `「${c.best}」` : '없음']]

export function cardHtml(c: Card, open: boolean) {
  const k = grade(c.beat.length), x = GRADES[k]
  return `<button id="card" class="card g${k}${open ? ' open' : ''}" aria-label="${open ? `${x.name} 카드, ${x.title}. ${esc(rows(c).map(r => r.join(' ')).join(', '))}` : '카드 뒤집기'}"><span class="tilt"><span class="turn">${[-2, 0, 2].map(z => `<span class="core" style="--z:${z}px"></span>`).join('')}<span class="face"><span class="foil"></span><span class="in"><span class="name">${x.title}<i>${stars(k)}</i></span><span class="art"><img class="hero" src="/art/robot-${hero(c)}.webp" alt="">${c.beat.length > 1 ? `<span class="row">${c.beat.slice(0, -1).map(i => `<img src="/art/robot-${i}.webp" alt="">`).join('')}</span>` : ''}<span class="foil"></span></span><dl>${rows(c).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><span class="foot">${weekOf(c.week)} 답변, 출처: GenRank.com</span></span><span class="glare"></span></span><span class="face back"><b>로봇 여섯 잡기</b><img src="/art/robot-${hero(c)}.webp" alt=""><span>${proof(c)}</span></span></span></span></button>`
}
/** 손가락이나 마우스를 따라 기울고, 누르면 뒤집힌다. 세로로 밀면 화면이 그대로 넘어간다. */
export function wireCard(card: HTMLElement, flipped: (first: boolean) => void) {
  let from: [number, number] | null = null, moved = false, first = !card.classList.contains('open')
  const label = card.getAttribute('aria-label')!
  const lean = (e: PointerEvent) => { const b = card.getBoundingClientRect(), at = (v: number) => `${Math.min(1, Math.max(0, v)).toFixed(3)}`; card.classList.add('held'); card.style.setProperty('--x', at((e.clientX - b.left) / b.width)); card.style.setProperty('--y', at((e.clientY - b.top) / b.height)) }
  const rest = () => { from = null; card.classList.remove('held'); card.style.setProperty('--x', '.5'); card.style.setProperty('--y', '.5') }
  card.onpointerdown = e => { from = [e.clientX, e.clientY]; moved = false; card.setPointerCapture(e.pointerId); lean(e) }
  card.onpointermove = e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) moved = true; if (from || e.pointerType === 'mouse') lean(e) }
  card.onpointerup = e => { if (e.pointerType !== 'mouse') rest(); else from = null }
  card.onpointercancel = rest; card.onpointerleave = rest
  card.onclick = e => { if (moved && e.detail) { moved = false; return } const open = card.classList.toggle('open'); flipped(first && open); if (first && open) { first = false; card.setAttribute('aria-label', label === '카드 뒤집기' ? `카드 앞면. ${card.querySelector('.in')!.textContent}` : label) } }
}

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = src })
/** 보내는 그림은 움직이지 않으므로 빛이 흐르다 멈춘 모습으로 그린다. */
async function picture(c: Card): Promise<File | null> {
  const k = grade(c.beat.length), x = GRADES[k], W = 1080, H = 1440, cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')!, line = ['로봇 여섯 잡기', x.title, stars(k), ...rows(c).flat()].join('')
  await Promise.all(['400', '700'].map(w => document.fonts.load(`${w} 48px Galmuri11`, line))).catch(() => {})
  const [shop, ...bots] = await Promise.all([load('/art/shop.webp'), load(`/art/robot-${hero(c)}.webp`), ...c.beat.slice(0, -1).map(i => load(`/art/robot-${i}.webp`))])
  const box = (a: number, b: number, w: number, h: number, color: string | CanvasGradient) => { g.fillStyle = color; g.fillRect(a, b, w, h) }
  const text = (t: string, a: number, b: number, size: number, color: string, align: CanvasTextAlign = 'left', max = 800) => { do { g.font = `700 ${size}px Galmuri11, sans-serif` } while (g.measureText(t).width > max && (size -= 4) > 24); g.fillStyle = color; g.textAlign = align; g.fillText(t, a, b) }
  const shade = (stops: string[], a = 90, b = 60, w = 900, h = 1260) => { const s = g.createLinearGradient(a, b, a + w, b + h); stops.forEach((color, i) => s.addColorStop(i / (stops.length - 1), color)); return s }
  g.imageSmoothingEnabled = false
  box(0, 0, W, H, '#3b211c'); box(102, 84, 900, 1260, '#2a1712')
  box(90, 60, 900, 1260, shade([['#c9a878', '#c9a878'], ['#8d99a3', '#f4f8fa', '#9aa7b1', '#e9eff2'], ['#a86a10', '#ffe48a', '#c98a1c', '#fff0b0'], ['#e2604f', '#ffd05a', '#7cc36a', '#5ab0d8', '#a078d8', '#e2604f']][k]))
  box(132, 102, 816, 1176, '#3b211c'); box(138, 108, 804, 1164, '#fbe9c3')
  text(x.title, 168, 190, 64, '#3b211c', 'left', 560); text(stars(k), 912, 186, 52, '#b8322c', 'right', 220)
  box(162, 220, 756, 536, '#3b211c'); g.drawImage(shop, 0, shop.height * 0.12, shop.width, shop.width * (524 / 744), 168, 226, 744, 524)
  g.drawImage(bots[0], 540 - 224, 262, 448, 400); bots.slice(1).forEach((m, i) => g.drawImage(m, 180 + i * 112, 640, 112, 100))
  rows(c).forEach(([a, b], i) => { const y = 840 + i * 84; box(168, y + 22, 744, 4, '#e3c792'); text(a, 168, y, 40, '#7a5a3c'); text(b, 912, y, 44, '#3b211c', 'right', 400) })
  text(proof(c), 540, 1186, 44, '#b8322c', 'center'); text(`${weekOf(c.week)} 답변, 출처: GenRank.com`, 540, 1242, 28, '#6b4f40', 'center')
  if (k) {
    g.save(); g.beginPath(); g.rect(90, 60, 900, 1260); g.rect(132, 102, 816, 1176); g.rect(168, 226, 744, 524); g.clip('evenodd'); g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = 0.4
    const hues = [[], ['#9fb4c4'], ['#e0a030'], ['#d8453a', '#d0a030', '#4fa050', '#3f90c0', '#8058c0']][k]
    for (let i = -4; i < 14; i++) { g.fillStyle = hues[(i + 50) % hues.length]; const a = i * 130; g.beginPath(); g.moveTo(a, 1320); g.lineTo(a + 80, 1320); g.lineTo(a + 620, 60); g.lineTo(a + 540, 60); g.fill() }
    g.restore()
  }
  text('ai-nunchi-game.hyunolike.dev', 540, 1396, 34, '#fbe9c3', 'center')
  const blob = await new Promise<Blob | null>(ok => cv.toBlob(ok, 'image/png'))
  return blob && new File([blob], 'robot-card.png', { type: 'image/png' })
}
/** 그림을 함께 보낼 수 있으면 보내고, 아니면 이 기기에 저장한다. */
export function saveCard(go: HTMLElement, told: HTMLElement, c: Card) {
  // 누른 뒤에 그리면 브라우저가 공유창을 막을 수 있어 미리 그린다.
  let file: File | null = null
  const drawn = picture(c).then(f => { file = f }).catch(() => {})
  go.onclick = async () => {
    if (!file) await drawn
    if (!file) { told.textContent = '그림을 만들지 못했어요.'; return }
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `AI 6곳이 말하지 않은 영화를 ${c.films}편 찾고 로봇 ${c.beat.length}마리를 잡았어요. ${location.origin}${location.pathname}` })
      const a = document.createElement('a'), url = URL.createObjectURL(file)
      a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); told.textContent = '그림을 저장했어요.'
    } catch (e) { if ((e as Error).name !== 'AbortError') told.textContent = '보내지 못했어요. 다시 눌러 주세요.' }
  }
}
