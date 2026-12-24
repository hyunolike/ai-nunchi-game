import Phaser from 'phaser'
import rig from './rig.json'

export type Mood = 'idle' | 'happy' | 'sad' | 'fight' | 'alert'
type PartName = 'key' | 'legL' | 'legR' | 'body' | 'armL' | 'armR' | 'head'
const RAD = Math.PI / 180
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** 발바닥이 기준점인 캐릭터. 점프, 착지, 기분을 맡는다. */
abstract class Actor extends Phaser.GameObjects.Container {
  mood: Mood = 'idle'
  protected air = 0
  protected readonly inner: Phaser.GameObjects.Container
  private readonly shadow: Phaser.GameObjects.Ellipse
  private readonly seed = Math.random() * 1000
  private lift = 0

  constructor(scene: Phaser.Scene, readonly tall: number, wide: number) {
    super(scene, 0, 0)
    this.shadow = scene.add.ellipse(0, 0, wide * 0.7, tall * 0.1, 0x000000, 0.22)
    this.inner = scene.add.container(0, 0)
    this.add([this.shadow, this.inner])
    scene.add.existing(this)
  }

  /** 보이는 키를 맞추는 배율 */
  scaleFor(height: number) { return height / this.tall }

  /** 움츠렸다가 포물선으로 뛰고, 닿을 때 납작해졌다 펴진다. */
  async hop(x: number, y: number, height: number, ms: number, arc: number, flip = false) {
    const scale = this.scaleFor(height)
    this.scene.tweens.killTweensOf([this, this.inner])
    this.inner.setAngle(0)
    if (calm) { this.setPosition(x, y).setScale(scale); return }
    const from = { x: this.x, y: this.y, s: this.scale }, side = x < from.x ? -1 : 1
    await this.squash(1.18, 0.78, 90)
    await new Promise<void>(done => this.scene.tweens.addCounter({
      from: 0, to: 1, duration: ms, ease: 'Sine.easeInOut',
      onUpdate: tween => {
        const t = tween.getValue() ?? 0
        this.air = Math.sin(Math.PI * t)
        this.lift = this.air * arc
        this.setPosition(from.x + (x - from.x) * t, from.y + (y - from.y) * t).setScale(from.s + (scale - from.s) * t)
        this.inner.setScale(1 - this.air * 0.08, 1 + this.air * 0.14).setAngle(flip ? side * 360 * t : side * 14 * Math.sin(Math.PI * 2 * t))
      },
      onComplete: () => { this.air = 0; this.lift = 0; this.inner.setAngle(0); done() },
    }))
    void this.squash(1.28, 0.68, 80)
  }

  /** 뛰기 전에 박자에 맞춰 움츠린다. */
  nod() { if (!calm && !this.air) void this.squash(1.1, 0.86, 70) }

  private async squash(sx: number, sy: number, ms: number) {
    await new Promise<void>(done => this.scene.tweens.add({ targets: this.inner, scaleX: sx, scaleY: sy, duration: ms, yoyo: true, ease: 'Quad.easeOut', onComplete: () => done() }))
  }

  animate(time: number) {
    const t = calm ? 0 : time + this.seed
    this.inner.y = -this.lift / this.scale
    this.shadow.setScale(1 - this.air * 0.45).setAlpha(1 - this.air * 0.6)
    if (this.mood === 'alert' && !this.air) this.inner.y -= this.tall * 0.1
    if (this.mood === 'happy' && !this.air) this.inner.y -= Math.abs(Math.sin(t / 130)) * this.tall * 0.09
    this.inner.x = this.mood === 'fight' && !this.air ? Math.sin(t / 34) * this.tall * 0.05 : 0
    this.pose(t)
  }

  protected abstract pose(t: number): void
}

export class Robot extends Actor {
  private readonly parts = {} as Record<PartName, Phaser.GameObjects.Image>
  private readonly rest = {} as Record<PartName, number>

  static preload(scene: Phaser.Scene) { rig.forEach((_, k) => scene.load.image(`rig${k}`, `rig-${k}.webp`)) }

  constructor(scene: Phaser.Scene, k: number) {
    const { w, h, parts } = rig[k]
    super(scene, h, w)
    const texture = scene.textures.get(`rig${k}`), middle = w * 0.44
    // 고개나 다리가 들릴 때 틈이 비지 않게 어두운 속을 받친다.
    const neck = parts.head[7], hip = parts.body[7]
    this.inner.add([scene.add.rectangle(0, neck - h, w * 0.26, h * 0.09, 0x3a2a24), scene.add.rectangle(0, hip - h, w * 0.4, h * 0.05, 0x3a2a24)])
    for (const name of ['key', 'legL', 'legR', 'body', 'armL', 'armR', 'head'] as PartName[]) {
      const [sx, sy, ox, oy, pw, ph, px, py] = parts[name]
      if (!texture.has(name)) texture.add(name, 0, sx, sy, pw, ph)
      const image = scene.add.image(px - middle, py - h, `rig${k}`, name).setOrigin((px - ox) / pw, (py - oy) / ph)
      this.parts[name] = image
      this.rest[name] = image.y
      this.inner.add(image)
    }
  }

  protected pose(t: number) {
    const p = this.parts, swing = Math.sin(t / 420), alert = this.mood === 'alert' && !this.air, up = this.mood === 'happy' || alert || this.air > 0.15
    const fight = this.mood === 'fight' && !this.air, sad = this.mood === 'sad'
    // 태엽은 늘 돌고, 신나거나 뛸 때 더 빨리 돈다.
    p.key.scaleY = Math.cos(t / (up || fight ? 55 : 210))
    p.head.rotation = RAD * (fight ? Math.sin(t / 45) * 11 : sad ? 13 + swing * 2 : up ? Math.sin(t / 110) * 9 : swing * 4)
    p.head.y = this.rest.head + (sad ? 7 : Math.max(0, Math.sin(t / 210)) * 3)
    const wave = Math.sin(t / 70) * 14
    p.armL.rotation = RAD * (up ? 140 + wave : fight ? 70 + Math.sin(t / 38) * 45 : sad ? -4 : 5 + swing * 8)
    p.armR.rotation = RAD * (up ? -140 + wave : fight ? -70 + Math.cos(t / 38) * 45 : sad ? 4 : -5 + swing * 8)
    const kick = this.air ? 34 * this.air : 0
    p.legL.rotation = RAD * kick
    p.legR.rotation = RAD * -kick
  }
}

export type Face = 'bored' | 'happy' | 'shock'
/** 고양이는 표정마다 그림이 있어 통째로 숨 쉬고 구부러진다. */
export class Cat extends Actor {
  private readonly body2: Phaser.GameObjects.Image

  static preload(scene: Phaser.Scene) { for (const f of ['bored', 'happy', 'shock']) scene.load.image(`cat-${f}`, `cat-${f}.webp`) }

  constructor(scene: Phaser.Scene) {
    const { width, height } = scene.textures.get('cat-bored').getSourceImage()
    super(scene, height, width)
    this.body2 = scene.add.image(0, 0, 'cat-bored').setOrigin(0.5, 1)
    this.inner.add(this.body2)
  }

  face(to: Face) {
    this.body2.setTexture(`cat-${to}`)
    this.mood = to === 'happy' ? 'happy' : 'idle'
  }

  protected pose(t: number) {
    const breath = Math.sin(t / 480), shaking = this.body2.texture.key === 'cat-shock'
    this.body2.setScale(1 - breath * 0.012, 1 + breath * 0.022)
    this.body2.rotation = RAD * (shaking ? Math.sin(t / 28) * 2.2 : this.mood === 'happy' ? Math.sin(t / 130) * 6 : Math.sin(t / 900) * 1.6)
  }
}
