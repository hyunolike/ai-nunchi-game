/** 처음 온 사람에게 보여 주는 한 화면 안내. 첫 HTML(scripts/build-pages.mjs)에도 같은 내용이 들어간다. */
import type { Lang } from './lang'
const pic = (n: string) => `<img src="/art/${n}.webp" alt="">`
/** 보기의 점수. guide.test.ts가 게임 규칙과 같은지 본다. */
export const SAMPLE = { stars: 4, crowd: 3, shared: 1, alone: 8 }
const stars = pic('star').repeat(SAMPLE.stars)

/** 영어판의 같은 안내 */
export const GUIDE_EN = `<h2>How to play</h2>
<ol>
  <li><div class="see bots">${[0, 1, 2, 3, 4, 5].map(k => pic(`robot-${k}`)).join('')}</div><p><b>What did the AIs say?</b>Each robot picks what a real AI actually answered. Pick a name you think AIs said.</p></li>
  <li><div class="see aims"><span><i class="c2">●</i>${pic('robot-1')}</span><span><i class="c2">●</i>${pic('robot-3')}</span><u>→</u><span class="mine"><i class="c1">▲</i>${pic('me')}</span></div><p><b>Dodge the robots</b>The color above a robot is the card color it will pick. Go where fewer are going.</p></li>
  <li><div class="see pay"><div><span>${pic('robot-1')}${pic('me')}${pic('robot-3')}</span><em>${stars}</em><b>${SAMPLE.shared} pt</b></div><div class="won"><span>${pic('me')}</span><em>${stars}</em><b>${SAMPLE.alone} pts!</b></div></div><p><b>Share and split. Alone, double!</b>Stars show how many AIs said that name.</p></li>
</ol>
<p class="dud"><b>Watch out for duds!</b> Two names were said by no AI. Hit one and the round is worth 0. Pick up to three cards, or stop any time to keep your points.</p>`

export const GUIDE = `<h2>이렇게 해요</h2>
<ol>
  <li><div class="see bots">${[0, 1, 2, 3, 4, 5].map(k => pic(`robot-${k}`)).join('')}</div><p><b>AI가 뭐라고 답했을까?</b>로봇 여섯은 진짜 AI가 한 답대로 골라요. 나도 AI가 말했을 이름을 하나 골라요.</p></li>
  <li><div class="see aims"><span><i class="c2">●</i>${pic('robot-1')}</span><span><i class="c2">●</i>${pic('robot-3')}</span><u>→</u><span class="mine"><i class="c1">▲</i>${pic('me')}</span></div><p><b>로봇이 노리는 색은 피해요</b>머리 위의 색이 로봇이 고를 딱지 색이에요. 덜 몰린 색을 골라요.</p></li>
  <li><div class="see pay"><div><span>${pic('robot-1')}${pic('me')}${pic('robot-3')}</span><em>${stars}</em><b>${SAMPLE.shared}점</b></div><div class="won"><span>${pic('me')}</span><em>${stars}</em><b>${SAMPLE.alone}점!</b></div></div><p><b>겹치면 나누고, 혼자면 2배!</b>별은 그 이름을 말한 AI 수예요.</p></li>
</ol>
<p class="dud"><b>꽝 조심!</b> 어떤 AI도 말하지 않은 이름이 두 장 있어요. 뽑으면 그 판은 0점. 세 장까지 고르고, 언제든 멈춰서 점수를 챙겨요.</p>`

/** 일본어판의 같은 안내 */
export const GUIDE_JA = `<h2>あそびかた</h2>
<ol>
  <li><div class="see bots">${[0, 1, 2, 3, 4, 5].map(k => pic(`robot-${k}`)).join('')}</div><p><b>AIは何と答えた？</b>6体のロボットは、本物のAIの回答どおりに選びます。AIが挙げていそうな名前を選びましょう。</p></li>
  <li><div class="see aims"><span><i class="c2">●</i>${pic('robot-1')}</span><span><i class="c2">●</i>${pic('robot-3')}</span><u>→</u><span class="mine"><i class="c1">▲</i>${pic('me')}</span></div><p><b>ロボットの狙う色をよけよう</b>頭の上の色が、ロボットの選ぶ札の色です。すいている色を選びましょう。</p></li>
  <li><div class="see pay"><div><span>${pic('robot-1')}${pic('me')}${pic('robot-3')}</span><em>${stars}</em><b>${SAMPLE.shared}点</b></div><div class="won"><span>${pic('me')}</span><em>${stars}</em><b>${SAMPLE.alone}点！</b></div></div><p><b>かぶれば山分け、ひとりなら2倍！</b>星は、その名前を挙げたAIの数です。</p></li>
</ol>
<p class="dud"><b>ハズレに注意！</b> どのAIも挙げていない名前が2枚あります。引くとその回は0点。3枚まで選べて、いつでもやめて点を持ち帰れます。</p>`

export const GUIDES = { ko: GUIDE, en: GUIDE_EN, ja: GUIDE_JA }
const TITLE = { ko: '게임 방법', en: 'How to play', ja: 'あそびかた' }, GO = { ko: ['알겠어요', '알겠어요, 시작!'], en: ['Got it', "Got it, let's play!"], ja: ['わかった', 'わかった、始める！'] }

const KEY = 'ai-nunchi.guide.v1'
export const seen = (store?: Storage) => { try { return !!store?.getItem(KEY) } catch { return true } }

/** 안내를 띄운다. start가 있으면 다 본 뒤 바로 게임을 시작한다. */
export function showGuide(store: Storage | undefined, start?: () => void, lang: Lang = 'ko') {
  document.querySelector('#guide')?.remove()
  const box = document.createElement('dialog')
  box.id = 'guide'
  box.className = 'guide'
  box.setAttribute('aria-label', TITLE[lang])
  box.innerHTML = `${GUIDES[lang]}<button id="go" class="main" autofocus>${GO[lang][start ? 1 : 0]}</button>`
  document.body.append(box)
  box.onclose = () => box.remove()
  box.onclick = e => { if (e.target === box) box.close() }
  box.querySelector<HTMLButtonElement>('#go')!.onclick = () => {
    try { store?.setItem(KEY, '1') } catch { /* 저장하지 못하면 다음에 한 번 더 보일 뿐이다. */ }
    box.close()
    start?.()
  }
  box.showModal()
}
