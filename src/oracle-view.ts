import type { GameSet } from './data'
import type { Question } from './rules'
import { bets, type Bet as Duel } from './foresee'
import { BETS, opensOn, predict, predictions, said, settle, type Bet, type Prediction } from './oracle'
import { esc, link, weekText } from './recap'
import { josa } from './words'

const day = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`
const source = (slug: string) => link(`https://www.genrank.com/ko-kr/q/${slug}`, '이 질문의 GenRank.com 원문')
/** 새 답이 나오는 날. 이미 지났으면 측정이 늦어지는 중이다. */
const when = (week: string, today: string) => (opensOn(week) > today ? `${day(opensOn(week))}에 새 답이 나오면` : '새 답이 들어오면')
const placed = (p: Prediction, today: string) => `<p><b>「${esc(p.name)}」 ${BETS[p.bet]}</b>에 걸었어요. ${when(p.week, today)} 첫 화면에서 알려 드려요.</p><a class="cal" href="/weekly.ics">매주 화요일 달력 알림 받기</a>`

/** 결과 화면에서 다음 주를 걸게 한다. */
export function oracleBox(q: Question, name: string, week: string, store: Storage | undefined, today: string) {
  const { n, of } = said(q, name), mine = predictions(store).find(p => p.slug === q.url && p.name === name && p.week === week)
  return `<section class="oracle"><h2>다음 주에는 AI 몇 곳이 말할까요?</h2><p>이번 주에는 답한 ${of}곳 중 <b>${n}곳</b>이 「${esc(name)}」${josa(name, '을', '를')} 말했어요.</p><div class="bets" role="group" aria-label="다음 주 예언">${(Object.keys(BETS) as Bet[]).map(b => `<button data-bet="${b}" aria-pressed="${mine?.bet === b}">${BETS[b]}</button>`).join('')}</div><div class="placed" role="status">${mine ? placed(mine, today) : ''}</div></section>`
}
export function wireOracle(app: HTMLElement, q: Question, name: string, week: string, store: Storage | undefined, today: string) {
  const all = app.querySelectorAll<HTMLElement>('[data-bet]')
  all.forEach(b => { b.onclick = () => {
    const p = predict(store, { slug: q.url ?? '', name, week, n: said(q, name).n, bet: b.dataset.bet as Bet })
    all.forEach(x => x.setAttribute('aria-pressed', `${x === b}`))
    app.querySelector('.placed')!.innerHTML = placed(p, today)
  } })
}
/** 첫 화면에 보이는 내 예언. 가장 최근에 건 셋만 보이고, 채점한 것에는 원문을 붙인다. */
export function oracleNews(set: GameSet, store: Storage | undefined, today: string) {
  const list = predictions(store).slice(-3).reverse().map(p => ({ p, r: settle(p, set.week, set.questions) }))
  // 두 이름 가운데 하나에 건 것. 새 주가 열렸으면 채점표를 받은 뒤 이 줄을 바꾼다(tellBets).
  const duels = bets(store).map((b, i) => ({ b, i })).slice(-3).reverse()
  if (!list.length && !duels.length) return ''
  const duel = ({ b, i }: { b: Duel; i: number }) => `<li data-duel="${i}"><b>「${esc(b.names[b.pick])}」${josa(b.names[b.pick], '이', '가')} 「${esc(b.names[1 - b.pick])}」보다 많이</b><small>지금은 둘 다 ${b.n}곳. ${when(b.week, today)} 알려 드려요. ${source(b.slug)}</small></li>`
  const line = ({ p, r }: (typeof list)[number]) => {
    const name = `「${esc(p.name)}」`
    if (r.state === 'wait') return `<li><b>${name} ${BETS[p.bet]}</b><small>지금 ${p.n}곳. ${when(p.week, today)} 알려 드려요. ${source(p.slug)}</small></li>`
    if (r.state === 'gone') return `<li><b>${name}</b><small>이번 주 문제에 같은 질문이 없어 확인하지 못했어요. ${source(p.slug)}</small></li>`
    if (!('n' in r)) return ''
    return `<li class="${r.state}"><b>${name} ${r.state === 'hit' ? '맞혔어요!' : '빗나갔어요'}</b><small>${BETS[p.bet]}에 걸었고, ${p.n}곳에서 ${r.n}곳이 됐어요(답한 ${r.of}곳). ${weekText(set.week)}, ${source(p.slug)}</small></li>`
  }
  return `<section class="sheet oracle news"><h2>내가 건 예언</h2><ul>${duels.map(duel).join('')}${list.map(line).join('')}</ul></section>`
}
/** 새 주가 열렸으면 채점표를 받아 두 이름 예언의 줄을 결과로 바꾼다. 받지 못하면 기다리는 줄이 그대로 남는다. */
export async function tellBets(app: HTMLElement, store: Storage | undefined, week: string) {
  if (!bets(store).some(b => b.week < week)) return
  const { toldBets } = await import('./foresee-view').catch(() => ({ toldBets: () => [] as (string | null)[] }))
  toldBets(store, week).forEach((html, i) => { const li = app.querySelector(`[data-duel="${i}"]`); if (li && html) li.innerHTML = html })
}
