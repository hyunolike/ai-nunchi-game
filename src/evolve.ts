import { t } from './lang'

/** 모은 스티커 수에 따라 자라는 고양이. 단계를 따로 저장하지 않아 스티커와 어긋나지 않는다. */
export const STAGES = [
  { at: 0, name: t('길냥이', 'Alley Cat', 'のらねこ') },
  { at: 3, name: t('눈치냥', 'Nunchi Cat', 'ヌンチねこ') },
  { at: 8, name: t('탐정냥', 'Detective Cat', '探偵ねこ') },
  { at: 13, name: t('도사냥', 'Sage Cat', '仙人ねこ') },
  { at: 18, name: t('눈치왕', 'Nunchi King', 'ヌンチ王') },
]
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
