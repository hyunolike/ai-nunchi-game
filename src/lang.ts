export type Lang = 'ko' | 'en' | 'ja'
/** 주소가 /en/이면 영어판, /ja/면 일본어판이다. 정적 페이지를 만드는 스크립트에는 location이 없어 한국어가 된다. */
export const LANG: Lang = (typeof location !== 'undefined' && (location.pathname.match(/^\/(en|ja)(\/|$)/)?.[1] as Lang | undefined)) || 'ko'
/** 같은 자리에 쓰는 세 언어의 글. 하나라도 빠지면 타입 검사가 실패한다. */
export const t = <T>(ko: T, en: T, ja: T): T => ({ ko, en, ja })[LANG]
/** 다른 언어판의 기록과 스티커는 따로 모은다. 상대 로봇과 고르는 이야기가 다르기 때문이다. */
export const shelf = (store: Storage | undefined): Storage | undefined => (LANG !== 'ko' && store ? { getItem: (k: string) => store.getItem(`${k}.${LANG}`), setItem: (k: string, v: string) => store.setItem(`${k}.${LANG}`, v) } as Storage : store)
/** 1 point, 2 points */
export const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
/** 언어판의 주소와 그 언어로 쓴 이름 */
export const PLACES: Record<Lang, [string, string]> = { ko: ['/play/', '한국어'], en: ['/en/', 'English'], ja: ['/ja/', '日本語'] }
/** 지금 보고 있지 않은 두 언어판으로 가는 링크 */
export const others = (attr = '', now: Lang = LANG) => (Object.keys(PLACES) as Lang[]).filter(l => l !== now).map(l => `<a ${attr}href="${PLACES[l][0]}" lang="${l}" hreflang="${l}">${PLACES[l][1]}</a>`)
/** 한국어판에서 다른 언어판을 알리는 글. 번역이 아니라는 것과 문제 수를 말한다. 문제 수는 world.test.ts가 데이터와 견준다. */
export const COUNTS = { en: 70, ja: 109 }
export const abroad = `<nav class="abroad" aria-label="다른 언어로 물은 문제"><a href="/en/"><b>K-POP을 영어로?</b>북미 영어로 물은 AI의 답 ${COUNTS.en}문제</a><a href="/ja/"><b>애니를 일본어로?</b>일본어로 물은 AI의 답 ${COUNTS.ja}문제</a></nav>`
export const ABROAD = LANG === 'ko' ? abroad : ''
/** 한국어 첫 화면의 언어 단추 밑에 붙는 한마디 */
export const HINTS = LANG === 'ko' ? { en: `<small lang="ko">K-POP ${COUNTS.en}문제</small>`, ja: `<small lang="ko">애니 ${COUNTS.ja}문제</small>` } : { en: '', ja: '' }
