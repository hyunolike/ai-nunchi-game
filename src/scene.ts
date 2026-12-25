import Phaser from 'phaser'
import { Cat, Robot, type Face } from './actor'
import { headFile } from './evolve'
import { t } from './lang'
import { AIS, colorOf } from './rules'

export type Box = { x: number; y: number; w: number; h: number }
type View = { box: Phaser.GameObjects.Container; shade: Phaser.GameObjects.Image; paper: Phaser.GameObjects.Image; cover: Phaser.GameObjects.Container; name: Phaser.GameObjects.Text; label: Phaser.GameObjects.Text; under: Phaser.GameObjects.Container; size: Box }

const INK = '#2a2522', BLUE = '#24549c'
const COVERS = ['pink', 'mustard', 'blue', 'green']
/** 색을 구분하기 어려워도 알 수 있게 색마다 모양을 함께 쓴다. */
export const MARKS = ['♥', '▲', '●', '■']
const SCRAPS = [0xe8705a, 0xf2b92f, 0x9cc3f5, 0x1f6f5c]
/** 어두운 청록 딱지에만 밝은 글자를 쓴다. */
const PRINT = [INK, INK, INK, '#fff4dc']
const FONT = 'Galmuri11, "Pretendard Variable", sans-serif'
const dpr = Math.min(window.devicePixelRatio || 1, 3)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
/** 평소 빠르기. 원래 움직임의 1.8배로, 구경하는 시간을 줄인다. */
const BASE = 1.8

/** 종이 딱지 그림과 효과만 맡는다. 누르는 버튼과 규칙은 바깥에 있다. */
export class Board extends Phaser.Scene {
  muted = false
  private speed = BASE
  private views: View[] = []
  /** 0은 고양이(나), 1부터 AI 로봇 */
  private cast: (Cat | Robot)[] = []
  /** 지금 올라가 있는 딱지와 그 안에서의 자리. 없으면 무대에 있다. */
  private spots: ({ ticket: number; dx: number } | null)[] = []
  private seats: Box[] = []
  private notes: Phaser.GameObjects.Text[] = []
  private ready!: () => void
  readonly started = new Promise<void>(done => { this.ready = done })

  /** level은 고양이가 자란 단계 */
  constructor(private readonly level: number) { super('board') }

  preload() {
    this.load.setPath(`${import.meta.env.BASE_URL}art/`)
    for (const c of COVERS) this.load.image(c, `ticket-${c}.webp`)
    this.load.image('burst', 'burst.webp').image('smoke', 'smoke.webp')
    this.load.image('open', 'ticket-open.webp').image('star', 'star.webp').image('me', headFile(this.level))
    Robot.preload(this)
    Cat.preload(this, this.level)
  }

  create() {
    const g = this.make.graphics({}, false)
    g.fillStyle(0xffffff).fillPoints([{ x: 0, y: 2 }, { x: 9, y: 0 }, { x: 11, y: 6 }, { x: 4, y: 8 }].map(p => new Phaser.Math.Vector2(p.x * dpr, p.y * dpr)), true)
    g.generateTexture('scrap', 12 * dpr, 9 * dpr).destroy()
    this.cast = [new Cat(this), ...Array.from({ length: AIS }, (_, k) => new Robot(this, k))]
    this.cast.forEach((a, i) => a.setDepth(10 + i))
    this.pace()
    this.ready()
  }

  update(time: number) { this.cast.forEach(a => a.animate(time)) }

  face(to: Face) { (this.cast[0] as Cat).face(to) }

  /** 로봇끼리 하는 차례는 조금 빠르게, 건너뛰면 아주 빠르게 돌린다. */
  /** 값이 없으면 평소 빠르기로 돌아간다. */
  pace(speed = BASE) { this.speed = speed; this.tweens.timeScale = speed }
  private pause(ms: number) { return new Promise<void>(done => setTimeout(done, calm ? 0 : ms / this.speed)) }

  /** 손을 올린 딱지의 색을 노리는 로봇만 번쩍 손을 든다. 로봇 번호는 0부터다. */
  watch(ticket: number | null, robots: number[]) {
    this.cast.forEach((a, i) => { if (i && a.mood !== 'fight') { a.mood = robots.includes(i - 1) ? 'alert' : 'idle'; a.setAlpha(ticket === null || robots.includes(i - 1) ? 1 : 0.45) } })
    this.views.forEach((v, i) => { this.tweens.killTweensOf(v.box); v.box.setScale(i === ticket ? 1.045 : 1).setAlpha(1).setAngle(0).setY(v.size.y + v.size.h / 2 - (i === ticket ? 3 * dpr : 0)) })
  }

  beat(n: number) { this.cast.forEach(a => a.nod()); this.tone([330, 392, 523][n], 0, 'triangle', 0.1, 0.1) }

  /** 엿본 답안지. 딱지 겉면에 말한 순서를 붙이고, 뜯으면 함께 사라진다. */
  peek(k: number, tickets: number[]) {
    tickets.forEach((i, n) => {
      const v = this.views[i]
      if (!v.cover.visible) return
      const size = Math.min(1, v.size.h / (80 * dpr))
      const tag = this.add.container(-v.size.w * 0.37, -v.size.h * 0.27, [this.add.circle(0, 0, 13 * dpr, 0xfff4dc).setStrokeStyle(2 * dpr, 0x2a2522), this.text(`${n + 1}`, 18, INK)])
      const head = this.add.image(20 * dpr, 0, `rig${k}`, 'head')
      tag.add(head.setScale((22 * dpr) / head.height))
      v.cover.add(tag)
      void this.run(tag, { scale: { from: 0, to: size }, ease: 'Back.easeOut' }, 260, n * 90)
      this.tone(660 + n * 80, n * 0.09, 'triangle', 0.1, 0.09)
    })
  }

  /** 무대나 딱지 위에서 설 자리와 키 */
  private stand(i: number) {
    const spot = this.spots[i], tall = i ? 1 : 1.12
    if (spot) {
      const v = this.views[spot.ticket]
      return { x: v.box.x - v.size.w * 0.1 + spot.dx, y: v.box.y - v.size.h * 0.24, height: Math.min(42 * dpr, v.size.h * 0.54) * tall }
    }
    const s = this.seats[i]
    return { x: (s.x + s.w / 2) * dpr, y: (s.y + s.h) * dpr, height: Math.min(s.h * 0.98, i ? 60 : 84) * dpr }
  }

  /** 처음 등장할 때와 새 판에 무대로 돌아간다. */
  async enter(seats: Box[]) {
    const first = !this.seats.length
    this.seats = seats
    await Promise.all(this.cast.map(async (a, i) => {
      const away = this.spots[i] !== null
      this.spots[i] = null
      if (i) a.mood = 'idle'
      const to = this.stand(i)
      if (first) a.setPosition(to.x + (i ? 260 : -200) * dpr, to.y).setScale(a.scaleFor(to.height))
      if (!first && !away) return
      await this.pause(i * 60)
      await a.hop(to.x, to.y, to.height, first ? 460 : 380, 46 * dpr)
    }))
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

  private text(value: string, size: number, color = INK) {
    // 픽셀 글꼴은 12의 배수 크기에서만 칸이 맞는다.
    return this.add.text(0, 0, value, { fontFamily: FONT, fontStyle: 'bold', fontSize: `${Math.max(1, Math.round((size * dpr) / 12)) * 12}px`, color, padding: { y: 2 * dpr } }).setOrigin(0.5)
  }

  /** 글자가 넘치면 줄인다. 픽셀 글꼴은 한 단계씩 작은 크기로 바꾼다. */
  private fit(t: Phaser.GameObjects.Text, wide: number, fold: boolean) {
    const full = (t.getData('full') as number | undefined) ?? parseInt(String(t.style.fontSize))
    t.setData('full', full)
    // 한 줄로 14보다 작아질 이름은 두 줄로 나눠 크게 쓴다. 뒤집힌 뒤에는 별이 들어가므로 한 줄로 둔다.
    const shrink = (from: number) => { let now = from; t.setFontSize(now); while (t.width > wide && now > 12) t.setFontSize(now -= 12); return now }
    const name = (t.getData('name') as string | undefined) ?? t.text
    t.setData('name', name).setText(name)
    const size = shrink(full)
    // 뒤집힌 딱지의 이름은 한 줄로 읽을 수 없을 만큼 길 때만 두 줄로 나눈다.
    const tiny = !fold && size < 10 * dpr
    if (size >= 14 * dpr || !(fold || tiny) || !name.includes(' ')) return
    const words = name.split(' '), cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
    t.setText(cuts.sort((a, b) => Math.max(...a.map(x => x.length)) - Math.max(...b.map(x => x.length)))[0]).setAlign('center')
    shrink(Math.max(12, Math.floor(((tiny ? 12 : 16) * dpr) / 12) * 12))
    if (tiny) t.setLineSpacing(-4 * dpr)
  }

  async deal(names: string[], boxes: Box[]) {
    ;[...this.notes, ...this.views.map(v => v.box)].forEach(o => o.destroy())
    this.views = []
    this.notes = []
    // 글꼴이 글자 묶음별로 나뉘어 있어 이번에 쓸 글자를 먼저 받는다.
    // 글꼴이 늦으면 기본 글꼴로 그려서 게임이 멈추지 않게 한다.
    await Promise.race([new Promise(done => setTimeout(done, 1500)), Promise.allSettled([document.fonts.load('700 12px Galmuri11', names.join(''))])])
    this.views = names.map((value, i) => {
      const paper = this.add.image(0, 0, 'open')
      const label = this.text(value, 17)
      const under = this.add.container(0, 0, [label])
      const cover = this.add.container(0, 0, [this.add.image(0, 0, COVERS[colorOf(i)]), this.text(value, 21, PRINT[colorOf(i)]), this.text(MARKS[colorOf(i)], 25, PRINT[colorOf(i)])])
      const shade = this.add.image(0, 0, COVERS[colorOf(i)]).setTint(0x2a2522).setTintMode(Phaser.TintModes.FILL).setAlpha(0.28)
      const box = this.add.container(0, 0, [shade, paper, under, cover])
      return { box, shade, paper, under, cover, label, name: cover.list[1] as Phaser.GameObjects.Text, size: boxes[i] }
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
      const from = { x: v.box.x, y: v.box.y }
      this.tweens.killTweensOf(v.box)
      v.size = { x: b.x * dpr, y: b.y * dpr, w: b.w * dpr, h: b.h * dpr }
      v.box.setPosition(v.size.x + v.size.w / 2, v.size.y + v.size.h / 2).setAngle(0).setAlpha(1)
      for (const o of this.notes) if (from.x && Math.abs(o.x - from.x) < v.size.w / 2 && Math.abs(o.y - from.y) < v.size.h * 0.56) o.setPosition(o.x + v.box.x - from.x, o.y + v.box.y - from.y)
      for (const image of [v.shade, v.paper, v.cover.list[0] as Phaser.GameObjects.Image]) image.setDisplaySize(v.size.w, v.size.h)
      ;(v.cover.list[2] as Phaser.GameObjects.Text).setPosition(0, -v.size.h * 0.23).setScale(Math.min(1, (v.size.h * 0.3) / (25 * dpr)))
      v.shade.setPosition(1.5 * dpr, 3.5 * dpr)
      v.name.y = v.size.h * 0.18
      for (const t of [v.name, v.label]) this.fit(t, v.size.w - 20 * dpr, t === v.name && v.size.h > 62 * dpr)
      if (v.name.text.includes('\n')) { v.name.y = v.size.h * 0.13; (v.cover.list[2] as Phaser.GameObjects.Text).setY(-v.size.h * 0.32).setScale(Math.min(1, (v.size.h * 0.2) / (25 * dpr))) }
    })
  }

  /** 처음 온 사람에게 골라 볼 만한 딱지를 들썩여 알려 준다. */
  nudge(tickets: number[]) {
    if (calm) return
    for (const i of tickets) this.tweens.add({ targets: this.views[i].cover, scale: 1.05, angle: 2, duration: 170, yoyo: true, repeat: 5, repeatDelay: 90 })
  }

  /** 화면 크기가 바뀌면 캐릭터도 제자리에 다시 세운다. */
  regroup(seats: Box[]) {
    this.seats = seats
    this.cast.forEach((a, i) => { const to = this.stand(i); this.tweens.killTweensOf(a); a.setPosition(to.x, to.y).setScale(a.scaleFor(to.height)) })
  }

  private async tear(v: View, ms = 260) {
    const i = this.views.indexOf(v)
    if (!calm) this.scraps(v.box.x + v.size.w * 0.3, v.box.y, SCRAPS[COVERS.indexOf((v.cover.list[0] as Phaser.GameObjects.Image).texture.key)], ms > 200 ? 9 : 3)
    await this.run(v.cover, { x: (i % 2 ? 1 : -1) * v.size.w * 0.75, y: -v.size.h * 0.55, angle: i % 2 ? 24 : -24, alpha: 0, ease: 'Quad.easeOut' }, ms)
    v.cover.setVisible(false)
  }

  private slots(v: View) {
    v.label.y = -v.size.h * 0.09
    const gap = Math.min(23 * dpr, v.size.w / 7.4)
    return Array.from({ length: AIS }, (_, k) => {
      const x = (k - 2.5) * gap, y = v.size.h * 0.25
      v.under.add(this.add.image(x, y, 'star').setDisplaySize(gap * 0.9, gap * 0.9).setTint(0x3b211c).setTintMode(Phaser.TintModes.FILL).setAlpha(0.14))
      return { x, y, d: gap * 0.98 }
    })
  }

  private stamp(v: View, s: { x: number; y: number; d: number }) {
    const star = this.add.image(s.x, s.y, 'star').setDisplaySize(s.d, s.d).setAngle(Phaser.Math.Between(-18, 18))
    v.under.add(star)
    return star
  }

  /** 나와 AI가 고른 딱지로 동시에 뛰어든다. picks[0]은 나, 나머지는 AI 순서다. undefined면 제자리에 둔다. */
  async gather(picks: (number | null | undefined)[]) {
    const count = (to: number) => picks.filter(p => p === to).length
    const crowd = new Map<number, number>()
    this.notes.forEach(n => n.destroy())
    this.notes = []
    picks.forEach((to, i) => {
      if (to === undefined) return
      if (to === null) { this.spots[i] = null; return }
      const n = crowd.get(to) ?? 0, people = count(to)
      crowd.set(to, n + 1)
      const gap = Math.min(25 * dpr, (this.views[to].size.w * 0.6) / Math.max(1, people - 1))
      this.spots[i] = { ticket: to, dx: (n - (people - 1) / 2) * gap }
    })
    await Promise.all(this.cast.map(async (a, i) => {
      if (picks[i] === undefined) return
      a.mood = 'idle'
      await this.pause(i * 45)
      const to = this.stand(i)
      this.tone(260 + i * 40, 0.08, 'triangle', 0.12, 0.08)
      await a.hop(to.x, to.y, to.height, 430, 78 * dpr, i % 3 === 1)
      if (picks[i] === null) { a.mood = 'sad'; return }
      a.mood = count(picks[i]!) > 1 ? 'fight' : 'idle'
      this.tone(95 + i * 6, 0, 'sine', 0.1, 0.3)
      const v = this.views[picks[i]!]
      if (!calm) this.tweens.add({ targets: v.box, scaleX: 1.04, scaleY: 0.92, duration: 60, yoyo: true })
    }))
    await this.pause(520)
  }

  /** 누가 골랐는지 딱지에 작은 얼굴로 남긴다. */
  sticker(picks: (number | null | undefined)[]) {
    for (const to of new Set(picks.filter(p => p !== null && p !== undefined))) {
      const who = picks.flatMap((p, i) => (p === to ? [i] : [])), v = this.views[to]
      who.forEach((i, n) => {
        const face = i ? this.add.image(0, 0, `rig${i - 1}`, 'head') : this.add.image(0, 0, 'me')
        const gap = Math.min(19 * dpr, (v.size.w * 0.55) / who.length)
        face.setScale((17 * dpr) / face.height).setPosition(-v.size.w * 0.1 + (n - (who.length - 1) / 2) * gap, -v.size.h * 0.36)
        v.under.add(face)
      })
    }
  }

  /** 딱지에서 별이 튀어나와 내 점수로 날아간다. */
  async collect(from: number, count: number, to: { x: number; y: number }, landed: (share: number) => void) {
    const v = this.views[from]
    // 큰 점수일 때만 판이 흔들려 숫자보다 먼저 크기를 알린다.
    if (!calm && count >= 8) this.cameras.main.shake(180, Math.min(0.012, count * 0.0008))
    const stars = Math.min(12, count)
    await Promise.all(Array.from({ length: stars }, async (_, i) => {
      const s = this.add.image(v.box.x, v.box.y, 'star').setDisplaySize(24 * dpr, 24 * dpr).setDepth(40), size = s.scale
      await this.run(s, { x: v.box.x + Phaser.Math.Between(-46, 46) * dpr, y: v.box.y - Phaser.Math.Between(18, 60) * dpr, scale: size * 1.3, ease: 'Quad.easeOut' }, 190, i * 34)
      await this.run(s, { x: to.x * dpr, y: to.y * dpr, scale: size * 0.7, angle: 200, ease: 'Quad.easeIn' }, 300)
      this.tone(620 + i * 55, 0, 'triangle', 0.09, 0.08)
      landed((i + 1) / stars)
      s.destroy()
    }))
  }

  /** 결과에 맞춰 기분을 바꾼다. */
  react(gains: number[], picks: (number | null | undefined)[]) {
    this.cast.forEach((a, i) => {
      if (!i || picks[i] === null || picks[i] === undefined) return
      a.mood = picks.filter(p => p === picks[i]).length === 1 && gains[i] ? 'happy' : 'idle'
    })
  }

  /** 고른 딱지를 한꺼번에 뜯고 도장을 찍는다. */
  async open(cards: { i: number; stars: number }[]) {
    if (cards.length) this.rip()
    await Promise.all(cards.map(async ({ i, stars }, lead) => {
      const v = this.views[i], slots = this.slots(v)
      await this.tear(v)
      for (let n = 0; n < stars; n++) {
        const star = this.stamp(v, slots[n]), scale = star.scale
        if (!lead) {
          this.tone(110, 0, 'sine', 0.09, 0.4)
          this.tone(440 * 2 ** ([0, 2, 4, 7, 9, 12][n] / 12), 0, 'triangle', 0.16, 0.09)
        }
        star.setScale(scale * 2.6).setAlpha(0.3)
        await this.run(star, { scale, alpha: 1, ease: 'Quad.easeIn' }, 90)
      }
    }))
  }

  /** 딱지마다 한 명이 가져간 점수를 띄운다. */
  async gain(notes: { i: number; text: string; mine: boolean }[]) {
    await Promise.all(notes.map(({ i, text, mine }) => {
      const v = this.views[i]
      const t = this.text(text, mine ? 30 : 20, mine ? '#c23028' : INK).setDepth(30).setStroke('#fff4dc', (mine ? 7 : 5) * dpr)
      t.setPosition(v.box.x + v.size.w * 0.37, v.box.y - v.size.h * 0.42)
      this.notes.push(t)
      return this.run(t, { scale: { from: 0, to: 1 }, angle: { from: -20, to: 6 }, ease: 'Back.easeOut' }, 260)
    }))
  }

  private blank(v: View, size: number) {
    v.label.y = -v.size.h * 0.13
    const word = this.text(t('꽝', 'DUD'), size, BLUE).setY(v.size.h * 0.23).setAngle(-6)
    v.under.add(word)
    return word
  }

  /** 혼자 맞힌 딱지 위에서 터지는 도장. 별이 날아가는 동안 함께 나온다. */
  async hit(i: number, text: string) {
    const v = this.views[i], w = Math.min(v.size.w * 0.98, 190 * dpr), half = this.scale.width
    const back = this.add.image(0, 0, 'burst'), word = this.text(text, 27, '#b3271f').setStroke('#fff4dc', 6 * dpr)
    back.setScale(w / back.width)
    word.setScale(Math.min(1, (w * 0.7) / word.width))
    const x = Phaser.Math.Clamp(v.box.x, w / 2, half - w / 2)
    const box = this.add.container(x, v.box.y - v.size.h * 0.1, [back, word]).setDepth(29).setAngle(-7)
    if (!calm) {
      SCRAPS.forEach(c => this.scraps(x, v.box.y, c, 5))
      await this.run(box, { scale: { from: 1.9, to: 1 }, alpha: { from: 0.2, to: 1 }, ease: 'Back.easeOut' }, 240)
      this.cameras.main.shake(90, 0.005)
    }
    await this.pause(560)
    await this.run(box, { alpha: 0, scale: 1.12 }, 200)
    box.destroy()
  }

  async dud(i: number, sound?: () => void) {
    const v = this.views[i], angle = v.box.angle
    // 뜯기 전에 잠깐 뜸을 들인다.
    this.rip(0.08, 0.12)
    await this.run(v.box, { angle: { from: angle - 2, to: angle + 2 }, yoyo: true, repeat: 2 }, 60)
    v.box.setAngle(angle)
    const word = this.blank(v, 33)
    this.rip()
    await this.tear(v, 420)
    if (sound) sound()
    if (calm) return
    const smoke = this.add.image(v.box.x, v.box.y, 'smoke').setDepth(8), full = (v.size.w * 1.25) / smoke.width
    this.tweens.add({ targets: smoke, scale: { from: full * 0.4, to: full }, alpha: { from: 1, to: 0 }, angle: 8, duration: 900, ease: 'Quad.easeOut', onComplete: () => smoke.destroy() })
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
      else this.blank(v, 30)
      await this.pause(n * 60)
      await this.tear(v, 190)
      v.box.setAlpha(0.72)
    }))
  }

  private scraps(x: number, y: number, tint: number, count: number) {
    const p = this.add.particles(x, y, 'scrap', { speed: { min: 60 * dpr, max: 300 * dpr }, angle: { min: 200, max: 340 }, gravityY: 760 * dpr, lifespan: 1000, rotate: { start: 0, end: 400 }, scale: { min: 0.5, max: 1.1 }, tint, emitting: false })
    p.explode(count)
    this.time.delayedCall(1200, () => p.destroy())
  }
}

export async function mount(parent: HTMLElement, level = 0) {
  const board = new Board(level)
  const size = () => ({ width: Math.round(parent.clientWidth * dpr), height: Math.round(parent.clientHeight * dpr) })
  const game = new Phaser.Game({ type: Phaser.AUTO, parent, transparent: true, pixelArt: true, banner: false, ...size(), scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr }, input: { mouse: false, touch: false, keyboard: false }, scene: board })
  await board.started
  return { board, game, resize: () => { const s = size(); game.scale.resize(s.width, s.height) } }
}
