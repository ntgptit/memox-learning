export interface AudioElementLike {
  src: string
  currentTime: number
  readyState?: number
  play: () => Promise<void> | void
  pause: () => void
  addEventListener: (event: string, listener: () => void) => void
  removeEventListener: (event: string, listener: () => void) => void
}

export function assignAudioSource(element: AudioElementLike, url: string): boolean {
  if (element.src === url) return false
  element.src = url
  return true
}

export function seekAudioStart(element: AudioElementLike, startSeconds: number): void {
  element.currentTime = startSeconds
}

export function waitForAudioMetadata(
  element: AudioElementLike,
  signal: AbortSignal,
): Promise<'ready' | 'error' | 'aborted'> {
  if (signal.aborted) return Promise.resolve('aborted')
  if ((element.readyState ?? 1) >= 1) return Promise.resolve('ready')
  return new Promise((resolve) => {
    const cleanup = () => {
      element.removeEventListener('loadedmetadata', onReady)
      element.removeEventListener('error', onError)
      signal.removeEventListener('abort', onAbort)
    }
    const onReady = () => {
      cleanup()
      resolve('ready')
    }
    const onError = () => {
      cleanup()
      resolve('error')
    }
    const onAbort = () => {
      cleanup()
      resolve('aborted')
    }
    element.addEventListener('loadedmetadata', onReady)
    element.addEventListener('error', onError)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export function attachPlaybackListeners(element: AudioElementLike, listeners: Readonly<Record<string, () => void>>): () => void {
  const entries = Object.entries(listeners)
  for (const [event, listener] of entries) element.addEventListener(event, listener)
  return () => {
    for (const [event, listener] of entries) element.removeEventListener(event, listener)
  }
}
