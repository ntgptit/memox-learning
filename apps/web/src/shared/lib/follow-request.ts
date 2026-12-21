export type RequestFollower<T> = Readonly<{
  onAnswer(value: T): void
  onFailure(error: unknown): void
  onSlow(): void
}>

export function followRequest<T>(request: Promise<T>, slowAfterMs: number, follower: RequestFollower<T>): () => void {
  let stopped = false
  let settled = false
  const timer = setTimeout(() => {
    if (!stopped && !settled) follower.onSlow()
  }, slowAfterMs)
  request.then(
    (value) => {
      settled = true
      clearTimeout(timer)
      if (!stopped) follower.onAnswer(value)
    },
    (error: unknown) => {
      settled = true
      clearTimeout(timer)
      if (!stopped) follower.onFailure(error)
    },
  )
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
