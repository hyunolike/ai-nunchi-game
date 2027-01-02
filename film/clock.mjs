// 게임 화면을 한 장면씩 찍기 위한 시계. 촬영 코드가 브라우저 안에 넣는다.
/** 화면의 시계를 우리가 넘긴다. window.__day를 넣으면 그 시각을 씨앗으로 문제가 뽑힌다. 그래야 찍는 속도와 상관없이 움직임이 고르다. */
export function clock(start) {
  let now = 0, id = 0, real = performance.now(), live = true, seed = 7
  const jobs = new Map(), now0 = performance.now.bind(performance), tick = setInterval, D = Date, base = D.parse(start)
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  performance.now = () => now
  window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(base + now) } static now() { return window.__day ?? Math.round(base + now) } }
  window.setTimeout = (f, ms = 0, ...a) => { jobs.set(++id, { f: () => f(...a), at: now + Math.max(1, ms) }); return id }
  window.setInterval = (f, ms = 0, ...a) => { jobs.set(++id, { f: () => f(...a), at: now + Math.max(4, ms), gap: Math.max(4, ms) }); return id }
  window.requestAnimationFrame = f => { jobs.set(++id, { f, frame: true }); return id }
  window.clearTimeout = window.clearInterval = window.cancelAnimationFrame = i => { jobs.delete(i) }
  const seen = new WeakMap()
  const step = ms => {
    now += ms
    for (const [i, j] of [...jobs]) if (!j.frame && j.at <= now && jobs.has(i)) { if (j.gap) j.at += j.gap; else jobs.delete(i); j.f() }
    for (const [i, j] of [...jobs]) if (j.frame && jobs.has(i)) { jobs.delete(i); j.f(now) }
    if (!live) for (const a of document.getAnimations()) { if (!seen.has(a)) { a.pause(); seen.set(a, a.currentTime ?? 0) } else { seen.set(a, seen.get(a) + ms); a.currentTime = seen.get(a) } }
  }
  tick(() => { const t = now0(), d = t - real; real = t; if (live) step(d) }, 8)
  window.__hold = () => { live = false; step(60000 - now) }
  window.__step = async ms => { step(ms); for (let i = 0; i < 12; i++) await Promise.resolve() }
  window.__now = () => now
  // 부드러운 스크롤은 브라우저가 따로 돌려서 직접 움직인다.
  const glide = to => { const from = scrollY, t0 = now, go = t => { const p = Math.min(1, (t - t0) / 620), e = 1 - (1 - p) ** 3; scroll({ top: from + (to - from) * e, behavior: 'instant' }); if (p < 1) requestAnimationFrame(go) }; requestAnimationFrame(go) }
  window.__glide = glide
  Element.prototype.scrollIntoView = function () { const r = this.getBoundingClientRect(); glide(Math.max(0, scrollY + r.bottom - innerHeight + 84)) }
  window.scrollTo = o => glide(o.top ?? 0)
  // 게임 소리를 언제 어떤 음으로 냈는지 적어 둔다.
  const log = window.__sound = [], P = BaseAudioContext.prototype
  Object.defineProperty(P, 'currentTime', { get: () => now / 1000 })
  const osc = P.createOscillator, buf = P.createBufferSource, gain = P.createGain
  let last
  P.createGain = function () { const g = gain.call(this), set = g.gain.setValueAtTime.bind(g.gain); g.gain.setValueAtTime = (v, t) => { if (last) last.volume = v; return set(v, t) }; return g }
  // 미리 만든 효과음은 받은 순서대로 이름을 붙인다.
  const got = window.fetch, names = new WeakMap(), decode = P.decodeAudioData
  window.fetch = async (...a) => { const r = await got(...a), m = /sfx\/(\w+)\.mp3/.exec(String(a[0])); if (m) { const read = r.arrayBuffer.bind(r); r.arrayBuffer = async () => { const x = await read(); names.set(x, m[1]); return x } } return r }
  P.decodeAudioData = async function (x, ...a) { const n = names.get(x), clip = await decode.call(this, x, ...a); if (n) clip.__name = n; return clip }
  P.createOscillator = function () { const o = osc.call(this), e = last = { kind: 'tone' }, stop = o.stop.bind(o), hz = o.frequency, set = hz.setValueAtTime.bind(hz), ramp = hz.exponentialRampToValueAtTime.bind(hz); hz.setValueAtTime = (v, t) => { e.hz = v; return set(v, t) }; hz.exponentialRampToValueAtTime = (v, t) => { e.to = v; return ramp(v, t) }; o.start = t => { e.at = t; e.hz ??= hz.value; e.type = o.type; log.push(e) }; o.stop = t => { e.length = t - e.at }; void stop; return o }
  P.createBufferSource = function () { const b = buf.call(this); b.stop = () => {}; b.start = () => { const d = b.buffer?.duration ?? 0, name = b.buffer?.__name; if (name) log.push({ kind: 'sfx', name, rate: b.playbackRate.value, at: now / 1000 }); else if (d > 0.05) log.push({ kind: 'rip', at: now / 1000, length: d }) }; return b }
}
