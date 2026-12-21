import { useCallback, useEffect, useState } from 'react'

import { readPreferences, savePreference } from '@/features/preferences'
import { useCanSpeak } from '@/shared/hooks/use-can-speak'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { DEFAULT_SPEECH_RATE, setSpeechRate } from '@/shared/lib/speech'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('speech-controls')

export function useSpeechControls(database: SqlDatabase | null, ownerId: string, language: string | undefined): { canRead: boolean; rate: number; setRate: (rate: number) => void } {
  const t = useT()
  const toast = useToast()
  const canRead = useCanSpeak(language)
  const [rate, setRateState] = useState(DEFAULT_SPEECH_RATE)

  useEffect(() => {
    if (database === null) return
    let current = true
    readPreferences(database).then(
      (values) => current && setRateState(values['speech.rate']),
      (error: unknown) => log.error('reading the speech rate failed', error),
    )
    return () => {
      current = false
    }
  }, [database])

  const setRate = useCallback(
    (next: number) => {
      setRateState(next)
      setSpeechRate(next)
      if (database === null) return
      savePreference(database, ownerId, 'speech.rate', next).catch((error: unknown) => {
        log.error('saving speech.rate failed', error)
        toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
      })
    },
    [database, ownerId, t, toast],
  )

  return { canRead, rate, setRate }
}
