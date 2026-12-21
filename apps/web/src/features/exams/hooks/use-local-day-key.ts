import { differenceInMilliseconds } from 'date-fns/differenceInMilliseconds'
import { startOfTomorrow } from 'date-fns/startOfTomorrow'
import { useEffect, useState } from 'react'

import { studyDayKey } from '@/shared/lib/dates'

const AFTER_MIDNIGHT_MS = 1_000

function currentDayKey(): string {
  return studyDayKey(new Date())
}

function msUntilNextDay(): number {
  return differenceInMilliseconds(startOfTomorrow(), new Date()) + AFTER_MIDNIGHT_MS
}

export function useLocalDayKey(): string {
  const [dayKey, setDayKey] = useState(currentDayKey)

  useEffect(() => {
    const refresh = () => setDayKey(currentDayKey())
    const timer = setTimeout(refresh, msUntilNextDay())
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', refresh)
    }
  }, [dayKey])

  return dayKey
}
