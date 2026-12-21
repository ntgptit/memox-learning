import { useCallback, useEffect, useState } from 'react'

export interface Countdown {
  left: number
  restart: (seconds?: number) => void
  stop: () => void
}

export function useCountdown(defaultSeconds: number): Countdown {
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (endsAt === null) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= endsAt) setEndsAt(null)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [endsAt])

  const restart = useCallback(
    (seconds = defaultSeconds) => {
      const current = Date.now()
      setNow(current)
      setEndsAt(current + seconds * 1000)
    },
    [defaultSeconds],
  )
  const stop = useCallback(() => setEndsAt(null), [])

  const left = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000))
  return { left, restart, stop }
}
