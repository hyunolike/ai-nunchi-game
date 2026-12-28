/**
 * 「안 본 영화 지도」의 계산. 두 함수는 글자로 바뀌어 /map/ 페이지에도 들어가므로 바깥 것을 쓰지 않는다.
 * said는 AI마다 말한 순서대로 놓은 이름이다. 답하지 않은 AI는 null이다.
 */
type Said = (string[] | null)[]

/** AI마다 처음으로 안 본 영화가 나오는 자리. at이 0이면 답이 없거나 모두 본 것이다. */
export function reach(said: Said, seen: string[]) {
  return said.map((l, k) => {
    const list = l ?? [], i = list.findIndex(n => !seen.includes(n))
    return { k, at: i + 1, name: list[i] ?? null, of: list.length }
  })
}
/** AI에게 그대로 붙여 넣을 말. 너무 길어지지 않게 스무 편까지만 적는다. */
export function askAgain(text: string, seen: string[]) {
  return seen.length ? `${text} 이미 본 영화는 빼고 알려 줘: ${seen.slice(0, 20).map(n => `「${n}」`).join(', ')}` : text
}
