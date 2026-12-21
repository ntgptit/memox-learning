import { useEffect } from 'react'

interface WakeLockSentinelLike extends EventTarget {
  release: () => Promise<void>
}

interface WakeLockApi {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>
}

export function useWakeLock(active = true): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return
    const api = (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock
    if (api === undefined) return
    let sentinel: WakeLockSentinelLike | null = null
    let alive = true

    const acquire = () => {
      if (!alive || sentinel !== null || document.visibilityState !== 'visible') return
      api.request('screen').then(
        (lock) => {
          if (!alive) return void lock.release().catch(() => undefined)
          sentinel = lock
          lock.addEventListener('release', () => {
            if (sentinel === lock) sentinel = null
          })
        },
        () => undefined,
      )
    }

    acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', acquire)
      const held = sentinel
      sentinel = null
      if (held !== null) held.release().catch(() => undefined)
    }
  }, [active])
}
