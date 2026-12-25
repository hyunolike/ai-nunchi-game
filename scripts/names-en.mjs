// 영어 답변의 이름을 정리하는 규칙. names.mjs와 같은 일을 영어로 한다.
import { flat } from './names.mjs'
// 앞의 이름으로 묶는다. GenRank가 한글로 준 이름도 여기서 영어로 바꾼다.
const SAME = [
  ['Flower of Evil', '악의 꽃'], ['Steins;Gate', '슈타인즈 게이트'], ['The Matrix', '매트릭스'], ['Inception', '인셉션'], ['Hunter × Hunter', 'Hunter x Hunter', '헌터×헌터', 'HUNTER×HUNTER'], ['Spy × Family', 'Spy x Family', '스파이 패밀리'],
  ['City of God', 'Cidade de Deus'], ['Central Station', 'Central do Brasil'], ['Wild Tales', 'Relatos salvajes'], ['TXT', 'TOMORROW X TOGETHER', 'Tomorrow X Together'], ['Betty, la Fea', 'Yo Soy Betty, la Fea', 'Yo soy Betty, la fea'], ['Star Wars', 'Star Wars franchise'], ['Marvel (MCU)', 'Marvel Cinematic Universe'],
  ["Zapp's Voodoo", "Zapp's"], ['E.T.', 'E.T. the Extra-Terrestrial'], ['Terminator 2', 'Terminator 2: Judgment Day'], ['Avatar (Airbender)', 'Avatar: The Last Airbender'], ['Buffy', 'Buffy the Vampire Slayer'], ['Attorney Woo', 'Extraordinary Attorney Woo'], ['Monty Python', "Monty Python's Flying Circus", 'Monty Python’s Flying Circus'], ['Mr. Show', 'Mr. Show with Bob and David'],
]
// 작품을 묻는데 보는 곳을 말했거나, 과자를 묻는데 파는 곳을 말한 것
const OFF = [
  [/drama|telenovela|sitcom|comedy|series|shows?\b|anime|films?|movies/i, 'Netflix', 'Hulu', 'Max', 'HBO', 'HBO Max', 'Apple TV+', 'Apple TV', 'Peacock', 'Disney+', 'Prime Video', 'Amazon Prime Video', 'Crunchyroll', 'Viki', 'Paramount+', 'YouTube', 'tvN', 'JTBC', 'SBS', 'KBS', 'MBC', 'A24', 'NBC', 'FX', 'Comedy Central', 'TelevisaUnivision', 'Telemundo', 'Televisa', 'ViX'],
  [/snack|chips/i, 'Costco', 'Walmart', "Trader Joe's", 'Trader Joe’s', 'Aldi', 'Target', 'Amazon', 'Kirkland Signature'],
]
const known = new Map(SAME.flatMap(names => names.map(n => [flat(n), names])))
// 따옴표 모양과 악센트만 다른 표기도 같은 이름으로 본다. 말한 이름을 꽝이라고 하지 않기 위해서다.
export const spellings = name => [...new Set((known.get(flat(name)) ?? [name]).flatMap(n => [n, n.replace(/'/g, '’'), n.normalize('NFD').replace(/\p{M}/gu, '')]))]
export const clean = name => { const whole = known.get(flat(name)); return whole ? whole[0] : spellings(name.replace(/\s*[([].*?[)\]]\s*/g, ' ').replace(/\s+/g, ' ').replace(/’/g, "'").trim())[0] }
export const offTopic = text => OFF.flatMap(([when, ...names]) => (when.test(text) ? names.map(clean) : []))
