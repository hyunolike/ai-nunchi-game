/** 이 기기에만 남는 기록. 저장할 수 없는 브라우저에서도 게임은 그대로 된다. */
export type Result = { score: number; place: number; marks: string; name: string; week?: string; theme?: string }
type Days = Record<string, Result>
const KEY = 'ai-nunchi.days.v1'

export const shift = (day: string, by: number) => new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10)

export function load(store: Pick<Storage, 'getItem'> | undefined): Days {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? '{}')
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch { return {} }
}

/** 하루의 첫 결과만 공식 기록으로 남긴다. */
export function keep(store: Pick<Storage, 'getItem' | 'setItem'> | undefined, day: string, result: Result): Days {
  const days = load(store)
  if (days[day]) return days
  const next = Object.fromEntries(Object.entries({ ...days, [day]: result }).sort().slice(-400))
  try { store?.setItem(KEY, JSON.stringify(next)) } catch { /* 저장 공간이 막혀 있으면 이번만 보여 준다 */ }
  return next
}

/** 오늘까지, 아직 안 했다면 어제까지 이어진 날 수 */
export function streak(days: Days, today: string) {
  let day = days[today] ? today : shift(today, -1), n = 0
  while (days[day]) { n++; day = shift(day, -1) }
  return n
}

const TODAY = 'ai-nunchi.themes.v1'
type Today = { day: string; done: Days; top: number }
/** 오늘 끝낸 테마와 지금까지 가장 높은 테마 점수 */
export function themes(store: Pick<Storage, 'getItem'> | undefined, day: string): Today {
  try {
    const raw = JSON.parse(store?.getItem(TODAY) ?? '{}') as Partial<Today>, top = Number(raw?.top) || 0
    return raw?.day === day && raw.done && typeof raw.done === 'object' ? { day, done: raw.done, top } : { day, done: {}, top }
  } catch { return { day, done: {}, top: 0 } }
}
/** 테마마다 하루의 첫 결과만 남긴다. */
export function keepTheme(store: Pick<Storage, 'getItem' | 'setItem'> | undefined, day: string, theme: string, result: Result): Today {
  const was = themes(store, day)
  if (was.done[theme]) return was
  const next = { day, done: { ...was.done, [theme]: result }, top: Math.max(was.top, result.score) }
  try { store?.setItem(TODAY, JSON.stringify(next)) } catch { /* 저장 공간이 막혀 있으면 이번만 보여 준다 */ }
  return next
}
