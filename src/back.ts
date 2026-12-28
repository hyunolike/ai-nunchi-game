type Stack = { readonly state: unknown; pushState(state: unknown, unused: string): void; back(): void }

/** 뒤로 가기를 누르면 사이트를 나가지 않고 첫 화면으로 온다. 게임에 들어갈 때 기록을 하나 쌓고, 단추로 나오면 그 기록을 지운다. */
export function backway(stack: Stack, hear: (run: () => void) => void, home: () => void) {
  let inside = false, leaving = false
  const push = () => stack.pushState({ game: true }, '')
  hear(() => {
    // 기록을 지우는 것은 조금 늦게 끝난다. 그사이 다시 들어갔으면 새로 쌓는다.
    if (leaving) { leaving = false; if (inside) push(); return }
    if (inside) { inside = false; home() }
  })
  const drop = () => { leaving = true; stack.back() }
  // 게임 중에 새로 고치면 첫 화면이 나오므로 남은 기록을 지운다.
  if ((stack.state as { game?: boolean } | null)?.game) drop()
  return {
    enter() { if (inside) return; inside = true; if (!leaving) push() },
    leave() { if (!inside) return; inside = false; if (!leaving) drop() },
  }
}
