/** 받침이 있으면 앞, 없으면 뒤 조사. 한글로 끝나지 않는 이름은 받침이 없는 것으로 본다. */
export function josa(word: string, a: string, b: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00
  return c >= 0 && c <= 11171 && c % 28 ? a : b
}
