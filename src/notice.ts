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
