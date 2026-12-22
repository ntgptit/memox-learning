import { useCallback, useEffect, useMemo, useRef } from 'react'

import { createAudioBackgroundStrategy, type AudioBackgroundPolicy } from '@/shared/lib/audio-background'

export interface AudioBackgroundOptions {
  hold: () => void
  policy?: AudioBackgroundPolicy
}

function isHidden(): boolean {
  return document.visibilityState === 'hidden'
}

export function useAudioBackground({ hold, policy }: AudioBackgroundOptions): { mayStart: () => boolean } {
  const strategy = useMemo(() => createAudioBackgroundStrategy(policy), [policy])
  const holdRef = useRef(hold)
  useEffect(() => {
    holdRef.current = hold
  })

  useEffect(() => {
    const onVisibility = () => {
      if (isHidden()) strategy.onHidden({ hold: () => holdRef.current() })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [strategy])

  const mayStart = useCallback(() => strategy.mayStart(isHidden()), [strategy])
  return { mayStart }
}
