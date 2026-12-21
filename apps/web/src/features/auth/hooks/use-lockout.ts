import { useCallback, useState } from 'react'

import { useCountdown } from '@/shared/hooks/use-countdown'

import { retryAfterSeconds } from '../domain/auth-forms'

export interface Lockout {
  locked: boolean
  secondsLeft: number
  total: number | null
  start: (error: unknown) => void
  clear: () => void
}

export function useLockout(): Lockout {
  const countdown = useCountdown(0)
  const [total, setTotal] = useState<number | null>(null)
  const { restart, stop } = countdown

  const start = useCallback(
    (error: unknown) => {
      const seconds = retryAfterSeconds(error)
      if (seconds === null) return
      setTotal(seconds)
      restart(seconds)
    },
    [restart],
  )
  const clear = useCallback(() => {
    setTotal(null)
    stop()
  }, [stop])

  return { locked: countdown.left > 0, secondsLeft: countdown.left, total, start, clear }
}
