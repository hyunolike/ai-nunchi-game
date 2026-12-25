/** 주소가 /en/으로 시작하면 영어판이다. 정적 페이지를 만드는 스크립트에는 location이 없어 한국어가 된다. */
export const EN = typeof location !== 'undefined' && /^\/en(\/|$)/.test(location.pathname)
/** 같은 자리에 쓰는 두 언어의 글 */
export const t = <T>(ko: T, en: T): T => (EN ? en : ko)
/** 영어판의 기록과 스티커는 따로 모은다. 상대 로봇과 고르는 이야기가 다르기 때문이다. */
export const shelf = (store: Storage | undefined): Storage | undefined => (EN && store ? { getItem: (k: string) => store.getItem(`${k}.en`), setItem: (k: string, v: string) => store.setItem(`${k}.en`, v) } as Storage : store)
/** 1 point, 2 points */
export const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
