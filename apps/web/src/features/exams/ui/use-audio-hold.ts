import { useCallback, useEffect, type RefObject } from 'react'

import { useAudioBackground } from '@/shared/hooks/use-audio-background'

export interface AudioHoldOptions {
  audio: RefObject<HTMLAudioElement | null>
  readyRef: RefObject<boolean>
  onPositionChangeRef: RefObject<((seconds: number, immediate: boolean) => void) | undefined>
  paused: boolean
}

export function isInterruptedPlay(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function useAudioHold({ audio, readyRef, onPositionChangeRef, paused }: AudioHoldOptions): { mayStart: () => boolean } {
  const hold = useCallback(() => {
    const element = audio.current
    if (element === null) return
    if (!element.paused) element.pause()
    if (readyRef.current && element.currentTime > 0) onPositionChangeRef.current?.(element.currentTime, true)
  }, [audio, readyRef, onPositionChangeRef])

  useEffect(() => {
    if (paused) hold()
  }, [paused, hold])

  return useAudioBackground({ hold, policy: 'pause-and-hold' })
}
