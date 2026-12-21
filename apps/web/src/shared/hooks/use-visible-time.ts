import { useEffect, useRef } from 'react'

export interface VisibleTimeOptions {
  enabled: boolean
  now?: () => number
}

export function useVisibleTime(onSegment: (ms: number, endedAt: Date) => void, { enabled, now = Date.now }: VisibleTimeOptions): void {
  const onSegmentRef = useRef(onSegment)
  const nowRef = useRef(now)
  useEffect(() => {
    onSegmentRef.current = onSegment
    nowRef.current = now
  })

  useEffect(() => {
    if (!enabled) return
    const segment: { startedAt: number | null } = { startedAt: null }
    const start = () => {
      if (segment.startedAt === null && document.visibilityState === 'visible') segment.startedAt = nowRef.current()
    }
    const stop = () => {
      if (segment.startedAt === null) return
      const endedAt = nowRef.current()
      const elapsed = endedAt - segment.startedAt
      segment.startedAt = null
      if (elapsed > 0) onSegmentRef.current(elapsed, new Date(endedAt))
    }
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop())
    start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [enabled])
}
