import type { Vote } from './office'

/** 표를 모으는 서버. 닿지 않으면 null을 돌려주고, 화면은 표를 링크에 담는 방법으로 이어 간다. */
export const API = 'https://nunchi-vote.tistory-live-ranking.workers.dev'
/** votes는 개표한 뒤에만 온다. */
export type State = { n: number; open: boolean; votes?: Vote[] }
export async function call(room: string, body: { key: string; host?: string; votes?: Vote[]; open?: boolean }): Promise<State | null> {
  try {
    const r = await fetch(`${API}/r/${room}`, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(5000) })
    return r.ok ? ((await r.json()) as State) : null
  } catch { return null }
}
/** 짐작할 수 없는 번호 */
export const code = (long: number) => { let s = ''; while (s.length < long) for (const b of crypto.getRandomValues(new Uint8Array(long))) if (b < 252 && s.length < long) s += (b % 36).toString(36); return s }
