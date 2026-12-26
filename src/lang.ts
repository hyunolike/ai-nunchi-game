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
export const PLACES: Record<Lang, [string, string]> = { ko: ['/', '한국어'], en: ['/en/', 'English'], ja: ['/ja/', '日本語'] }
/** 지금 보고 있지 않은 두 언어판으로 가는 링크 */
export const others = (attr = '', now: Lang = LANG) => (Object.keys(PLACES) as Lang[]).filter(l => l !== now).map(l => `<a ${attr}href="${PLACES[l][0]}" lang="${l}" hreflang="${l}">${PLACES[l][1]}</a>`)
