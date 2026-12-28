/** scripts/sounds.py로 만든 효과음. 게임판이 없어진 결과 화면에서도 들리도록 따로 연다. */
const NAMES = ['solo', 'dud', 'stick', 'win', 'grow', 'tick'] as const
type Name = (typeof NAMES)[number]
let ctx: AudioContext | undefined
const clips = new Map<Name, AudioBuffer>()

/** 누르는 순간에 불러야 소리가 허용된다. 받지 못하면 소리만 빠지고 게임은 그대로 된다. */
export function wake() {
  try {
    ctx ??= new AudioContext()
    void ctx.resume().catch(() => {})
  } catch { return }
  const c = ctx
  for (const n of NAMES) if (!clips.has(n)) void fetch(`${import.meta.env.BASE_URL}sfx/${n}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(b => c.decodeAudioData(b)).then(b => clips.set(n, b)).catch(e => console.warn('효과음을 받지 못했습니다.', n, e))
}

/** pitch는 반음 수 */
export function sfx(name: Name, muted: boolean, pitch = 0, volume = 0.8) {
  const clip = clips.get(name)
  if (muted || !ctx || !clip) return
  const source = ctx.createBufferSource(), gain = ctx.createGain()
  source.buffer = clip
  source.playbackRate.value = 2 ** (pitch / 12)
  gain.gain.value = volume
  source.connect(gain).connect(ctx.destination)
  source.start()
}
