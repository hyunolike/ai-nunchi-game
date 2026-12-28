import type { Why } from './data'
import { t as L } from './lang'

/** 화면에서 기다리거나 막혔을 때 하는 말. 느림, 빔, 실패를 서로 다르게 알린다. */
export const NOTICE = {
  loading: '받는 중이에요…',
  slow: '연결이 느려요. 조금만 더 기다려 주세요.',
  failed: '받지 못했어요. 연결을 확인하고 다시 눌러 주세요.',
  empty: '오늘의 문제를 빼면 낼 문제가 모자라서 오늘은 쉬는 게임이 있어요. 내일 다시 열려요.',
}
const SLOW_AFTER = 3000
/** 일이 끝날 때까지 상황을 알린다. 3초가 넘으면 느리다고 말하고, 실패하면 알린 뒤 오류를 그대로 넘긴다. */
export async function patiently<T>(work: Promise<T>, tell: (text: string) => void): Promise<T> {
  tell(NOTICE.loading)
  const timer = setTimeout(() => tell(NOTICE.slow), SLOW_AFTER)
  try {
    const got = await work
    tell('')
    return got
  } catch (e) { tell(NOTICE.failed); throw e }
  finally { clearTimeout(timer) }
}
/** 이번 주 문제를 받지 못한 까닭과, 대신 어느 주 문제로 노는지 */
export const weekNotice = (why: Why, want: string, have: string) => ({
  slow: L(`연결이 느려 ${want} 문제가 아직 오지 않았어요. ${have} 문제로 먼저 할 수 있어요.`, `The connection is slow, so the questions for ${want} haven’t arrived. You can play ${have} meanwhile.`, `通信に時間がかかり、${want}の問題がまだ届きません。先に${have}の問題で遊べます。`),
  empty: L(`${want} 문제가 비어 있어요. 채워질 때까지 ${have} 문제로 놀아요.`, `The questions for ${want} came back empty, so we’re using ${have}.`, `${want}の問題が空だったので、${have}の問題で遊びます。`),
  failed: L(`${want} 문제를 받지 못했어요. 지금은 ${have} 문제로 놀아요.`, `Couldn’t load the questions for ${want}, so we’re using ${have}.`, `${want}の問題を読み込めなかったので、${have}の問題で遊びます。`),
})[why]
