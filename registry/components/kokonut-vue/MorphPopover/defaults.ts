/** Stands in for a request so the demo shows its sending state. */
export function pretendSend(): Promise<void> {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, 700)
  })
}
