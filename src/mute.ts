/** 소리 설정. 끈 것만 이 기기에 남기고, 저장하지 못해도 그 자리에서는 된다. */
const KEY = 'ai-nunchi.mute.v1'
export function isMuted(store: Storage | undefined) { try { return store?.getItem(KEY) === '1' } catch { return false } }
export function setMuted(store: Storage | undefined, off: boolean) { try { if (off) store?.setItem(KEY, '1'); else store?.removeItem(KEY) } catch { /* 이번에만 적용된다 */ } }
