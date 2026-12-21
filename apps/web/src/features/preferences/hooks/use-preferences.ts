import { useRef } from 'react'

import { PREFERENCE_TABLES, readPreferences, savePreference } from '../data/preferences-repository'
import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('preferences')

type PreferenceKey = Parameters<typeof savePreference>[2]
type PreferenceValue<K extends PreferenceKey> = Parameters<typeof savePreference<K>>[3]

export function usePreferenceValues(database: (SqlDatabase & TableChangeSource) | null) {
  return useLiveRead(database, readPreferences, PREFERENCE_TABLES)
}

export function useSavePreference(database: SqlDatabase | null, ownerId: string) {
  const t = useT()
  const toast = useToast()
  const seqByKey = useRef(new Map<PreferenceKey, number>())
  const committedSeqByKey = useRef(new Map<PreferenceKey, number>())
  return <K extends PreferenceKey>(
    key: K,
    value: PreferenceValue<K>,
    onFailed?: () => void,
    onSucceeded?: (isLatest: boolean) => void,
  ) => {
    const seq = (seqByKey.current.get(key) ?? 0) + 1
    seqByKey.current.set(key, seq)
    if (database === null) {
      log.warn(`cannot save ${key}: database unavailable`)
      toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
      onFailed?.()
      return
    }
    savePreference(database, ownerId, key, value).then(
      () => {
        if (seq > (committedSeqByKey.current.get(key) ?? 0)) {
          committedSeqByKey.current.set(key, seq)
          onSucceeded?.(seqByKey.current.get(key) === seq)
        }
      },
      (error: unknown) => {
        log.error(`saving ${key} failed`, error)
        toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
        if (seqByKey.current.get(key) === seq) onFailed?.()
      },
    )
  }
}

export function usePreferences(database: (SqlDatabase & TableChangeSource) | null, ownerId: string) {
  return { read: usePreferenceValues(database), save: useSavePreference(database, ownerId) }
}
