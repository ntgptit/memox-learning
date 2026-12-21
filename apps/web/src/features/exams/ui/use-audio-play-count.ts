import { useCallback, useState } from 'react'

import { browserDraftStorage } from '@/shared/lib/device-draft'

const PLAY_COUNT_PREFIX = 'memox:exam-audio-plays:v1:'

function readPlayCount(key: string | undefined): number {
  if (key === undefined) return 0
  try {
    const count = Number(browserDraftStorage()?.getItem(`${PLAY_COUNT_PREFIX}${key}`) ?? '0')
    return Number.isInteger(count) && count > 0 ? count : 0
  } catch {
    return 0
  }
}

function writePlayCount(key: string | undefined, count: number): void {
  if (key === undefined) return
  try {
    browserDraftStorage()?.setItem(`${PLAY_COUNT_PREFIX}${key}`, String(Math.max(0, Math.trunc(count))))
  } catch {
    return
  }
}

export function useAudioPlayCount(key: string | undefined): readonly [number, () => void] {
  const [count, setCount] = useState(() => readPlayCount(key))
  const addPlay = useCallback(() => {
    setCount((previous) => {
      const next = previous + 1
      writePlayCount(key, next)
      return next
    })
  }, [key])
  return [count, addPlay] as const
}
