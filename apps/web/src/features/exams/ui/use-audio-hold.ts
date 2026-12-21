import { useCallback, useEffect, type RefObject } from 'react'

export interface AudioHoldOptions {
  audio: RefObject<HTMLAudioElement | null>
  readyRef: RefObject<boolean>
  onPositionChangeRef: RefObject<((seconds: number, immediate: boolean) => void) | undefined>
  paused: boolean
}

export function isAppHidden(): boolean {
  return document.visibilityState === 'hidden'
}

export function isInterruptedPlay(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function useAudioHold({ audio, readyRef, onPositionChangeRef, paused }: AudioHoldOptions): void {
  const hold = useCallback(() => {
    const element = audio.current
    if (element === null) return
    if (!element.paused) element.pause()
    if (readyRef.current && element.currentTime > 0) onPositionChangeRef.current?.(element.currentTime, true)
  }, [audio, readyRef, onPositionChangeRef])

  useEffect(() => {
    if (paused) hold()
  }, [paused, hold])

  useEffect(() => {
    const onVisibility = () => {
      if (isAppHidden()) hold()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [hold])
}
