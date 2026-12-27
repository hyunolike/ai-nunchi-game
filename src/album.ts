import { AI_NAMES } from './data'
import { STAGES, ahead, catFile, headFile, levelOf } from './evolve'
import { t, s } from './lang'
import { GOALS, IDS, next, robotId, type book } from './stickers'

const art = `${import.meta.env.BASE_URL}art/`
type Book = ReturnType<typeof book>
const label = (id: string) => GOALS.find(g => g.id === id)?.name ?? `${AI_NAMES[IDS.indexOf(id)]}${t(' 로봇', '', '')}`
export const how = (id: string) => GOALS.find(g => g.id === id)?.how ?? t('이 로봇보다 높은 점수를 얻으면 받아요. 한 게임에 한 장', 'Outscore this robot. One robot sticker per game', 'このロボットより高い点を取るともらえます。1ゲームに1枚')
const picture = (id: string) => `${art}st-${id}.webp`
const sticker = (id: string) => `<img class="stk" src="${picture(id)}" alt="" width="96" height="96">`

/** 이번에 새로 받은 스티커. 하나씩 붙는다. */
export const fresh = (ids: string[]) => (ids.length ? `<section class="fresh"><h2>${t(`새 스티커 ${ids.length}장!`, `${s(ids.length, 'new sticker')}!`, `新しいシール${ids.length}枚！`)}</h2><ul>${ids.map((id, i) => `<li style="--n:${i}">${sticker(id)}<span>${label(id)}</span></li>`).join('')}</ul></section>` : '')

/** 모은 스티커 수 */
export const count = (b: Book) => IDS.filter(id => b.got[id]).length
/** 다음 진화까지 남은 수 */
export const growth = (b: Book) => { const n = ahead(count(b)); return n ? t(`${n.name}까지 스티커 ${n.left}장`, `${s(n.left, 'sticker')} to ${n.name}`, `${n.name}まであと${n.left}枚`) : t('눈치왕까지 다 자랐어요!', 'Fully evolved!', 'ヌンチ王まで育ちました！') }

/** 첫 화면에서 고양이가 얼마나 자랐는지 한 줄로 보여 준다. */
export function growing(b: Book) {
  const have = count(b), level = levelOf(have), from = STAGES[level].at, to = STAGES[level + 1]?.at ?? from
  return `<div class="growing-bar"><img src="${art}${headFile(level)}" alt=""><p><b>${STAGES[level].name}</b> ${growth(b)}<span style="--w:${to > from ? (have - from) / (to - from) : 1}"></span></p></div>`
}

/** 모은 스티커와 아직 빈 자리. 빈 자리를 누르면 받는 방법이 나온다. */
export function album(b: Book, open = false) {
  const have = count(b), level = levelOf(have)
  const order = [...GOALS.map(g => g.id), ...IDS.filter(id => id.startsWith(robotId(0).slice(0, 6)))]
  return `<details class="album"${open ? ' open' : ''}><summary>${t('내 스티커판', 'My stickers', 'シール帳')} <b>${have} / ${IDS.length}</b></summary>
    <ol class="stages">${STAGES.map((x, i) => `<li class="${i <= level ? 'has' : ''}${i === level ? ' now' : ''}"${i === level ? ' aria-current="true"' : ''}><img src="${art}${catFile(i, 'bored')}" alt=""><span>${x.name}</span><small>${i ? t(`${x.at}장`, `${x.at}`, `${x.at}枚`) : t('시작', 'Start', '最初')}</small></li>`).join('')}</ol>
    <p class="grow">${growth(b)}</p>
    <ul>${order.map(id => `<li><button data-id="${id}" class="${b.got[id] ? 'has' : ''}" aria-label="${label(id)}, ${b.got[id] ? t('받음', 'collected', 'ゲット済み') : t('아직 없음', 'not yet', 'まだ')}">${sticker(id)}</button></li>`).join('')}</ul>
    <p class="how" role="status">${t('스티커를 누르면 받는 방법이 나와요.', 'Tap a sticker to see how to get it.', 'シールを押すと、もらいかたが出ます。')}</p></details>`
}
export function wireAlbum(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.album button').forEach(b => {
    b.onclick = () => {
      root.querySelectorAll('.album .on').forEach(x => x.classList.remove('on'))
      b.classList.add('on')
      root.querySelector('.album .how')!.innerHTML = `<b>${label(b.dataset.id!)}</b> ${how(b.dataset.id!)}`
    }
  })
}
export function goal(b: Book) {
  const n = next(b)
  return n ? `<div class="goal">${sticker(n.id)}<p><small>${t('다음에 노릴 스티커', 'Next sticker', '次にねらうシール')}</small><b>${n.name}</b>${n.how}<em>${growth(b)}</em></p></div>` : `<p class="goal all">${t(`스티커 ${IDS.length}장을 모두 모았어요!`, `You have all ${IDS.length} stickers!`, `シール${IDS.length}枚をぜんぶ集めました！`)}</p>`
}
/** 1등부터 3등까지 서는 시상대 */
export const podium = (top: { k: number }[], level = 0) => `<div class="podium" aria-hidden="true"><img class="steps" src="${art}podium.webp" alt="">${top.slice(0, 3).map((x, n) => `<img class="p${n + 1}${x.k < 0 ? ' cat' : ''}" src="${art}${x.k < 0 ? catFile(level, 'happy') : `robot-${x.k}${n ? '' : '-up'}.webp`}" alt="">`).join('')}</div>`
/** 종이 조각이 떨어진다. 자리와 빠르기는 순서로 정한다. */
export const confetti = () => `<div class="confetti" aria-hidden="true">${Array.from({ length: 44 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${((i * 13) % 17) * 70}ms;--s:${1500 + ((i * 29) % 11) * 110}ms;--r:${(i * 83) % 360}deg" class="k${i % 5}"></i>`).join('')}</div>`
