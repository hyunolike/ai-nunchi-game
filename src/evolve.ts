/** 모은 스티커 수에 따라 자라는 고양이. 단계를 따로 저장하지 않아 스티커와 어긋나지 않는다. */
export const STAGES = [
  { at: 0, name: '길냥이' },
  { at: 3, name: '눈치냥' },
  { at: 8, name: '탐정냥' },
  { at: 13, name: '도사냥' },
  { at: 18, name: '눈치왕' },
] as const
export type Mood = 'bored' | 'happy' | 'shock'

export const levelOf = (stickers: number) => STAGES.reduce((level, s, i) => (stickers >= s.at ? i : level), 0)
/** 다음 모습과 거기까지 남은 스티커 수. 다 자랐으면 없다. */
export function ahead(stickers: number) {
  const s = STAGES[levelOf(stickers) + 1]
  return s && { name: s.name, left: s.at - stickers }
}
/** 얼굴만 있는 작은 그림 */
export const headFile = (level: number) => `me${level ? `-${level}` : ''}.webp`
export const catFile = (level: number, mood: Mood) => `cat-${level ? `${level}-` : ''}${mood}.webp`
