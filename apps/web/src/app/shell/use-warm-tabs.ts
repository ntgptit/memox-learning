import { useEffect, useState } from 'react'

import { useWarmDeckList } from '@/features/catalogue'
import { useWarmExamHub } from '@/features/exams'
import { useWarmStories } from '@/features/stories'
import { useWarmOpenSessions } from '@/features/study'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'

const IDLE_TIMEOUT_MS = 2000

function useIdleAfterMount(): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(() => setIdle(true), { timeout: IDLE_TIMEOUT_MS })
      return () => window.cancelIdleCallback(handle)
    }
    const timer = window.setTimeout(() => setIdle(true), IDLE_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return idle
}

export function useWarmTabs(): void {
  const database = useLocalDatabase()
  const idle = useIdleAfterMount()
  useWarmDeckList(database, idle)
  useWarmOpenSessions(database, idle)
  useWarmStories(database, idle)
  useWarmExamHub(idle)
}
