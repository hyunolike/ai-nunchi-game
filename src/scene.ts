import Phaser from 'phaser'
import { AIS } from './rules'

export type Box = { x: number; y: number; w: number; h: number }
type View = { box: Phaser.GameObjects.Container; paper: Phaser.GameObjects.Image; cover: Phaser.GameObjects.Container; name: Phaser.GameObjects.Text; label: Phaser.GameObjects.Text; under: Phaser.GameObjects.Container; size: Box }

const INK = '#2a2522', BLUE = '#24549c'
const COVERS = ['pink', 'mustard', 'blue', 'green']
const SCRAPS = [0xe79aa0, 0xe3a22c, 0x8fabd8, 0xb4d2a2]
const FONT = 'Jua, "Pretendard Variable", sans-serif'
const POP = '"Bagel Fat One", Jua, sans-serif'
const dpr = Math.min(window.devicePixelRatio || 1, 3)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** 종이 딱지 그림과 효과만 맡는다. 누르는 버튼과 규칙은 바깥에 있다. */
export class Board extends Phaser.Scene {
  muted = false
  private views: View[] = []
  private ready!: () => void
  readonly started = new Promise<void>(done => { this.ready = done })

  constructor() { super('board') }

  preload() {
    this.load.setPath(`${import.meta.env.BASE_URL}art/`)
    for (const c of COVERS) this.load.image(c, `ticket-${c}.webp`)
    this.load.image('open', 'ticket-open.webp').image('star', 'star.webp')
  }

  create() {
    const g = this.make.graphics({}, false)
    g.fillStyle(0xffffff).fillPoints([{ x: 0, y: 2 }, { x: 9, y: 0 }, { x: 11, y: 6 }, { x: 4, y: 8 }].map(p => new Phaser.Math.Vector2(p.x * dpr, p.y * dpr)), true)
    g.generateTexture('scrap', 12 * dpr, 9 * dpr).destroy()
    this.ready()
  }

  private run(targets: object | object[], config: object, ms: number, delay = 0) {
    return new Promise<void>(done => this.tweens.add({ targets, ...config, duration: calm ? 1 : ms, delay: calm ? 0 : delay, onComplete: () => done() }))
  }

  private get audio() {
    const ctx = (this.sound as Phaser.Sound.WebAudioSoundManager).context
    if (this.muted || !ctx) return
    void ctx.resume()
    return ctx
  }

  tone(hz: number, at = 0, type: OscillatorType = 'triangle', length = 0.18, volume = 0.12) {
    const ctx = this.audio
    if (!ctx) return
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + at
    osc.type = type
    osc.frequency.value = hz
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + length)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + length)
  }

  /** 종이가 찢어지는 소리. 잡음을 잘게 끊어 만든다. */
  private rip(length = 0.2, volume = 0.28) {
    const ctx = this.audio
    if (!ctx) return
    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate), data = buffer.getChannelData(0)
    let grain = 1
    for (let i = 0; i < data.length; i++) {
      if (i % 220 === 0) grain = 0.25 + Math.random() * 0.75
      data[i] = (Math.random() * 2 - 1) * grain * (1 - i / data.length)
    }
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
    source.buffer = buffer
    filter.type = 'highpass'
    filter.frequency.value = 1500
    gain.gain.value = volume
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start()
  }

  private text(value: string, size: number, color = INK, fontFamily = FONT) {
    return this.add.text(0, 0, value, { fontFamily, fontSize: `${size * dpr}px`, color, padding: { y: 3 * dpr } }).setOrigin(0.5)
  }

  async deal(names: string[], boxes: Box[]) {
    this.views.forEach(v => v.box.destroy())
    this.views = []
    // 글꼴이 글자 묶음별로 나뉘어 있어 이번에 쓸 글자를 먼저 받는다.
    await Promise.allSettled([document.fonts.load('20px Jua', names.join('')), document.fonts.load('40px "Bagel Fat One"', '꽝')])
    this.views = names.map((value, i) => {
      const paper = this.add.image(0, 0, 'open')
      const label = this.text(value, 17)
      const under = this.add.container(0, 0, [label])
      const cover = this.add.container(0, 0, [this.add.image(0, 0, COVERS[(i * 3 + (i >> 2)) % 4]), this.text(value, 21)])
      const box = this.add.container(0, 0, [paper, under, cover])
      return { box, paper, under, cover, label, name: cover.list[1] as Phaser.GameObjects.Text, size: boxes[i] }
    })
    this.place(boxes)
    this.views.forEach((v, i) => {
      const { y, angle } = v.box
      v.box.setY(y - 40 * dpr).setAlpha(0).setAngle(angle + 8)
      void this.run(v.box, { y, alpha: 1, angle, ease: 'Bounce.easeOut' }, 340, i * 45)
      this.tone(150 + (i % 3) * 25, i * 0.045 + 0.12, 'sine', 0.05, 0.2)
    })
  }

  place(boxes: Box[]) {
    this.views.forEach((v, i) => {
      const b = boxes[i]
      this.tweens.killTweensOf(v.box)
      v.size = { x: b.x * dpr, y: b.y * dpr, w: b.w * dpr, h: b.h * dpr }
      // 손으로 붙인 판처럼 조금씩 비뚤게 놓는다.
      v.box.setPosition(v.size.x + v.size.w / 2, v.size.y + v.size.h / 2).setAngle([-1.2, 0.8, 0.6, -0.9, -0.5, 1.1, 1, -0.7][i % 8]).setAlpha(1)
      for (const image of [v.paper, v.cover.list[0] as Phaser.GameObjects.Image]) image.setDisplaySize(v.size.w, v.size.h)
      for (const t of [v.name, v.label]) t.setScale(Math.min(1, (v.size.w - 34 * dpr) / t.width))
    })
  }

  private async tear(v: View, ms = 260) {
    const i = this.views.indexOf(v)
    this.box(v)
    if (!calm) this.scraps(v.box.x + v.size.w * 0.3, v.box.y, SCRAPS[COVERS.indexOf((v.cover.list[0] as Phaser.GameObjects.Image).texture.key)], ms > 200 ? 9 : 3)
    await this.run(v.cover, { x: (i % 2 ? 1 : -1) * v.size.w * 0.75, y: -v.size.h * 0.55, angle: i % 2 ? 24 : -24, alpha: 0, ease: 'Quad.easeOut' }, ms)
    v.cover.setVisible(false)
  }

  private box(v: View) { this.children.bringToTop(v.box) }

  private slots(v: View) {
    v.label.y = -v.size.h * 0.19
    const gap = Math.min(23 * dpr, v.size.w / 7.4)
    return Array.from({ length: AIS }, (_, k) => {
      const x = (k - 2.5) * gap, y = v.size.h * 0.2
      v.under.add(this.add.circle(x, y, gap * 0.38).setStrokeStyle(dpr, 0x2a2522, 0.28))
      return { x, y, d: gap * 0.98 }
    })
  }

  private stamp(v: View, s: { x: number; y: number; d: number }) {
    const star = this.add.image(s.x, s.y, 'star').setDisplaySize(s.d, s.d).setAngle(Phaser.Math.Between(-18, 18))
    v.under.add(star)
    return star
  }

  async hit(i: number, ais: number[]) {
    const v = this.views[i]
    this.rip()
    const slots = this.slots(v)
    await this.tear(v)
    for (const [n] of ais.entries()) {
      const star = this.stamp(v, slots[n]), scale = star.scale
      this.tone(110, 0, 'sine', 0.09, 0.4)
      this.tone(440 * 2 ** ([0, 2, 4, 7, 9, 12][n] / 12), 0, 'triangle', 0.16, 0.09)
      star.setScale(scale * 2.6).setAlpha(0.3)
      await this.run(star, { scale, alpha: 1, ease: 'Quad.easeIn' }, 95)
      if (!calm) this.tweens.add({ targets: v.box, scale: { from: 0.965, to: 1 }, duration: 80 })
    }
  }

  private blank(v: View, size: number) {
    v.label.y = -v.size.h * 0.27
    v.label.setScale(v.label.scale * 0.85)
    const word = this.text('꽝', size, BLUE, POP).setY(v.size.h * 0.13).setAngle(-6)
    v.under.add(word)
    return word
  }

  async dud(i: number) {
    const v = this.views[i], angle = v.box.angle
    // 뜯기 전에 잠깐 뜸을 들인다.
    this.rip(0.08, 0.12)
    await this.run(v.box, { angle: { from: angle - 2, to: angle + 2 }, yoyo: true, repeat: 2 }, 60)
    v.box.setAngle(angle)
    const word = this.blank(v, 40)
    this.rip()
    await this.tear(v, 420)
    this.tone(98, 0, 'sawtooth', 0.4, 0.14)
    this.tone(73, 0.12, 'sawtooth', 0.55, 0.14)
    if (calm) return
    this.tweens.add({ targets: word, scale: { from: 1.7, to: 1 }, duration: 200, ease: 'Back.easeOut' })
    this.cameras.main.shake(260, 0.012)
    await new Promise(done => setTimeout(done, 480))
  }

  /** 끝난 판에서 뜯지 않은 딱지를 마저 뜯어 보여 준다. */
  async rest(cards: { i: number; ais: number[] }[]) {
    if (cards.length) this.rip(0.45, 0.14)
    await Promise.all(cards.map(async ({ i, ais }, n) => {
      const v = this.views[i]
      if (ais.length) { const slots = this.slots(v); ais.forEach((_, k) => this.stamp(v, slots[k])) }
      else this.blank(v, 32)
      await new Promise(done => setTimeout(done, calm ? 0 : n * 60))
      await this.tear(v, 190)
      v.box.setAlpha(0.72)
    }))
  }

  win() {
    ;[523, 659, 784, 1047].forEach((hz, i) => this.tone(hz, i * 0.09))
    if (!calm) SCRAPS.forEach((c, i) => this.scraps(this.scale.width * (0.2 + i * 0.2), this.scale.height * 0.5, c, 16))
  }

  private scraps(x: number, y: number, tint: number, count: number) {
    const p = this.add.particles(x, y, 'scrap', { speed: { min: 60 * dpr, max: 300 * dpr }, angle: { min: 200, max: 340 }, gravityY: 760 * dpr, lifespan: 1000, rotate: { start: 0, end: 400 }, scale: { min: 0.5, max: 1.1 }, tint, emitting: false })
    p.explode(count)
    this.time.delayedCall(1200, () => p.destroy())
  }
}

export async function mount(parent: HTMLElement) {
  const board = new Board()
  const size = () => ({ width: Math.round(parent.clientWidth * dpr), height: Math.round(parent.clientHeight * dpr) })
  const game = new Phaser.Game({ type: Phaser.AUTO, parent, transparent: true, banner: false, ...size(), scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr }, input: { mouse: false, touch: false, keyboard: false }, scene: board })
  await board.started
  return { board, game, resize: () => { const s = size(); game.scale.resize(s.width, s.height) } }
}
