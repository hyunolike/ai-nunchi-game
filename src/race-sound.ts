/** 미니카의 소리. 녹음 파일 없이 옛 오락기처럼 그때그때 만든다. 가락은 이 게임을 위해 새로 지었다. */
type Ctx = BaseAudioContext
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
let hiss: AudioBuffer | undefined
function noise(c: Ctx) {
  if (hiss?.sampleRate === c.sampleRate) return hiss
  hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const a = hiss.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  return hiss
}
/** 삐 소리 하나. to를 주면 그 높이로 미끄러진다. */
export function beep(c: Ctx, out: AudioNode, at: number, note: number, sec: number, vol: number, wave: OscillatorType = 'square', to = note) {
  const o = c.createOscillator(), g = c.createGain(); o.type = wave; o.frequency.setValueAtTime(hz(note), at); if (to !== note) o.frequency.exponentialRampToValueAtTime(hz(to), at + sec)
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.005); g.gain.setValueAtTime(vol, at + sec * 0.5); g.gain.linearRampToValueAtTime(0, at + sec); o.connect(g).connect(out); o.start(at); o.stop(at + sec + 0.02)
}
export function puff(c: Ctx, out: AudioNode, at: number, sec: number, vol: number, from: number, to: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + sec)
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + sec); s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + sec)
}
// 여덟 마디. 0은 쉼이다.
const LEAD = [76, 0, 76, 79, 81, 0, 79, 76, 77, 0, 77, 81, 84, 0, 81, 77, 79, 0, 79, 83, 86, 0, 83, 79, 84, 83, 81, 79, 76, 0, 79, 0, 76, 0, 76, 79, 81, 0, 84, 81, 77, 0, 81, 84, 86, 0, 84, 81, 83, 0, 86, 83, 79, 0, 83, 86, 88, 0, 86, 84, 81, 0, 0, 0]
const BASS = [45, 41, 43, 48, 45, 41, 43, 45]
export function step(c: Ctx, out: AudioNode, i: number, at: number, len: number) {
  const n = LEAD[i % 64], root = BASS[(i >> 3) % 8]
  if (n) beep(c, out, at, n, len * 0.8, 0.05)
  beep(c, out, at, root + (i % 2 ? 12 : 0), len * 0.7, 0.11, 'triangle')
  if (i % 8 === 0 || i % 8 === 5) beep(c, out, at, 45, 0.09, 0.2, 'sine', 26)
  if (i % 8 === 4) puff(c, out, at, 0.09, 0.12, 2400, 1500); else if (i % 2) puff(c, out, at, 0.03, 0.05, 7000, 6000)
}
export const EFFECT: Record<string, (c: Ctx, o: AudioNode, t: number, n?: number) => void> = {
  count: (c, o, t) => beep(c, o, t, 69, 0.14, 0.16), go: (c, o, t) => beep(c, o, t, 81, 0.4, 0.18),
  tell: (c, o, t, n = 1) => beep(c, o, t, 70 + n * 2, 0.08, 0.22),
  hit: (c, o, t) => { beep(c, o, t, 50, 0.28, 0.34, 'triangle', 26); puff(c, o, t, 0.25, 0.5, 1200, 200) },
  bump: (c, o, t) => beep(c, o, t, 57, 0.07, 0.2, 'square', 50),
  boost: (c, o, t) => { beep(c, o, t, 64, 0.3, 0.2, 'square', 88); puff(c, o, t, 0.5, 0.35, 600, 5000) },
  free: (c, o, t) => { [76, 81, 88].forEach((n, i) => beep(c, o, t + i * 0.06, n, 0.12, 0.13)); puff(c, o, t, 0.6, 0.35, 500, 4500) },
  jam: (c, o, t) => { for (const d of [0, 0.16]) { beep(c, o, t + d, 58, 0.12, 0.1); beep(c, o, t + d, 62, 0.12, 0.1) } },
  pass: (c, o, t) => { puff(c, o, t, 0.22, 0.4, 3500, 500); beep(c, o, t, 83, 0.07, 0.17); beep(c, o, t + 0.07, 88, 0.1, 0.17) },
  right: (c, o, t) => { [79, 84, 88, 91].forEach((n, i) => beep(c, o, t + i * 0.05, n, 0.12, 0.15)); puff(c, o, t, 0.5, 0.3, 600, 5000) },
  wrong: (c, o, t) => { beep(c, o, t, 58, 0.12, 0.12); beep(c, o, t + 0.13, 53, 0.2, 0.12) },
  crash: (c, o, t) => { puff(c, o, t, 0.16, 0.55, 3200, 400); beep(c, o, t, 45, 0.14, 0.3, 'triangle', 30); beep(c, o, t, 93, 0.05, 0.08) },
  shoot: (c, o, t) => { beep(c, o, t, 96, 0.3, 0.16, 'square', 62); puff(c, o, t, 0.3, 0.3, 5000, 900) },
  alarm: (c, o, t) => { for (let i = 0; i < 4; i++) beep(c, o, t + i * 0.13, i % 2 ? 84 : 90, 0.09, 0.17) },
  drop: (c, o, t) => beep(c, o, t, 74, 0.14, 0.18, 'triangle', 55),
  guard: (c, o, t) => { beep(c, o, t, 88, 0.1, 0.16, 'triangle'); beep(c, o, t + 0.08, 95, 0.25, 0.16, 'triangle') },
  close: (c, o, t) => { puff(c, o, t, 0.18, 0.4, 5500, 900); beep(c, o, t, 90, 0.06, 0.1) },
  win: (c, o, t) => { [72, 76, 79, 84, 79, 84].forEach((n, i) => { beep(c, o, t + i * 0.11, n, i === 5 ? 0.6 : 0.1, 0.13); beep(c, o, t + i * 0.11, n - 12, i === 5 ? 0.6 : 0.1, 0.12, 'triangle') }) },
  end: (c, o, t) => [79, 76, 72].forEach((n, i) => beep(c, o, t + i * 0.16, n, i === 2 ? 0.45 : 0.14, 0.13)),
}
/** 장난감 모터 소리. 빠를수록 높고 바람 소리가 커진다. */
export function motor(c: Ctx, out: AudioNode) {
  const a = c.createOscillator(), b = c.createOscillator(), low = c.createBiquadFilter(), g = c.createGain(), w = c.createBufferSource(), wf = c.createBiquadFilter(), wg = c.createGain()
  a.type = 'sawtooth'; b.type = 'square'; low.type = 'lowpass'; low.frequency.value = 900; g.gain.value = 0; w.buffer = noise(c); w.loop = true; wf.type = 'bandpass'; wf.frequency.value = 1400; wg.gain.value = 0
  a.connect(low); b.connect(low); low.connect(g).connect(out); w.connect(wf).connect(wg).connect(out); a.start(); b.start(); w.start()
  return (v: number, at: number) => {
    const f = 55 + v * 0.26, go = Math.min(1, v / 200)
    a.frequency.setTargetAtTime(f, at, 0.06); b.frequency.setTargetAtTime(f * 2.01, at, 0.06); low.frequency.setTargetAtTime(500 + v * 1.6, at, 0.08)
    g.gain.setTargetAtTime(0.05 * go, at, 0.05); wg.gain.setTargetAtTime(Math.max(0, v - 380) * 0.0009, at, 0.12); wf.frequency.setTargetAtTime(800 + v * 2.5, at, 0.12)
  }
}
/** 한꺼번에 울려도 찢어지지 않게 눌러 준다. */
export function mixer(c: Ctx) { const m = c.createGain(), k = c.createDynamicsCompressor(); m.gain.value = 0.8; k.threshold.value = -14; k.ratio.value = 6; m.connect(k).connect(c.destination); return m }

let ctx: AudioContext | undefined, out: GainNode, set: ReturnType<typeof motor>, off = false, beat = 0, next = 0, timer = 0, pace = 0.2
const play = (name: string, n?: number) => { if (ctx) EFFECT[name](ctx, out, ctx.currentTime + 0.01, n) }
function song() {
  if (!ctx) return
  if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05 // 화면을 떠났다 오면 밀린 박자는 버린다.
  while (next < ctx.currentTime + 0.15) { step(ctx, out, beat++, next, pace); next += pace }
}
const hush = () => { clearInterval(timer); timer = 0; if (ctx) set(0, ctx.currentTime) }
export const sound = {
  /** 단추를 누른 순간에 불러야 소리가 허용된다. */
  start() { try { if (!ctx) { ctx = new AudioContext(); out = mixer(ctx); out.gain.value = off ? 0 : 0.8; set = motor(ctx, out) } void ctx.resume().catch(() => {}) } catch { ctx = undefined } hush() },
  count: () => play('count'),
  go() { play('go'); if (!ctx) return; beat = 0; pace = 0.2; next = ctx.currentTime + 0.1; clearInterval(timer); timer = window.setInterval(song, 40) },
  /** 마지막 구간에서는 가락이 빨라진다. */
  run(v: number, last: boolean) { if (ctx) set(v, ctx.currentTime); pace = last ? 0.165 : 0.2 },
  tell: (n: number) => play('tell', n), hit: () => play('hit'), bump: () => play('bump'), boost: () => play('boost'), free: () => play('free'), jam: () => play('jam'), fx: (n: 'right' | 'wrong' | 'crash' | 'shoot' | 'alarm' | 'drop' | 'guard' | 'close') => play(n), pass: () => play('pass'),
  goal(first: boolean) { hush(); play(first ? 'win' : 'end') },
  /** 놀이를 그만두면 울리던 소리까지 멈춘다. */
  stop() { hush(); if (ctx) void ctx.suspend().catch(() => {}) },
  pause(hidden: boolean) { if (ctx) void (hidden ? ctx.suspend() : ctx.resume()).catch(() => {}) },
}
/** 소리 단추를 따른다. 도중에 꺼도 바로 조용해진다. */
export function quiet(now: boolean) { if (now === off) return; off = now; if (ctx) out.gain.setTargetAtTime(off ? 0 : 0.8, ctx.currentTime, 0.02) }
