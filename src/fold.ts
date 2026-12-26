/** 딱지의 긴 이름을 두 줄로 나눈다. 띄어 쓰지 않는 일본어 이름은 가운뎃점이나 글자 종류가 바뀌는 곳에서 나눈다. */
const wide = (s: string) => [...s].reduce((n, c) => n + (/[\x20-\x7e]/.test(c) ? 0.55 : 1), 0)
const kind = (c: string) => (/[\x21-\x7e]/.test(c) ? 'a' : /[ァ-ヺー]/.test(c) ? 'k' : /[ぁ-ゖ]/.test(c) ? 'h' : 'c')
const longest = (lines: string[]) => Math.max(...lines.map(wide))

export function fold(name: string, unspaced = false): string[] | null {
  const words = name.split(' ')
  const spaced = words.slice(1).map((_, i) => ({ lines: [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')], cost: 0 }))
  const inside = unspaced ? [...name].map((c, i, all) => ({ c, i, p: all[i - 1] })).filter(({ c, i, p }) => i > 1 && i < [...name].length - 1 && c !== ' ' && p !== ' ' && !/[ー〜～ぁぃぅぇぉっゃゅょァィゥェォッャュョ・、。：！!？?」』）)＆]/.test(c) && !/[「『（(]/.test(p) && !(kind(c) === 'a' && kind(p) === 'a'))
    .map(({ c, i, p }) => ({ lines: [[...name].slice(0, i).join(''), [...name].slice(i).join('')], cost: /[・、。：！＆]/.test(p) ? 0.2 : kind(c) !== kind(p) && kind(c) !== 'h' ? 0.8 : 2.5 })) : []
  return [...spaced, ...inside].map(x => ({ ...x, cost: x.cost + longest(x.lines) })).sort((a, b) => a.cost - b.cost)[0]?.lines ?? null
}
