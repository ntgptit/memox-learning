import { useEffect, useMemo } from 'react'

import { useLiveRead, warmLiveRead, type LiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import type { ResumableSessionSummary } from '../ui/session-resume-dialog'

import type { SessionLanguagePair } from '../domain/session-state'
import { readOpenRootSessionPairs, readOpenSessionDeckIds, readResumableSession, RESUMABLE_TABLES, type ResumableSessionInfo } from '../data/resumable-session'

export function useResumableSession(database: (SqlDatabase & TableChangeSource) | null, deckId: string | null): LiveRead<ResumableSessionInfo | null> {
  return useLiveRead(database, (db) => readResumableSession(db, deckId), RESUMABLE_TABLES, undefined, null, `resumable:${deckId ?? ''}`)
}

export function useOpenSessionDeckIds(database: (SqlDatabase & TableChangeSource) | null): ReadonlySet<string> | null {
  const read = useLiveRead(database, readOpenSessionDeckIds, RESUMABLE_TABLES, undefined, null, 'open-sessions')
  return useMemo(() => (read.status === 'loading' ? null : new Set(read.status === 'ready' ? read.data : [])), [read])
}

export function useOpenRootSessionPairs(database: (SqlDatabase & TableChangeSource) | null): readonly SessionLanguagePair[] | null {
  const read = useLiveRead(database, readOpenRootSessionPairs, RESUMABLE_TABLES, undefined, null, 'open-root-sessions')
  return useMemo(() => (read.status === 'loading' ? null : read.status === 'ready' ? read.data : []), [read])
}

export function useResumeSummary(): (info: ResumableSessionInfo) => ResumableSessionSummary {
  const t = useT()
  return (info) => ({ deckName: info.deckName ?? t('deck.root.name'), stepLabel: t(`study.step.${info.step}`), learningPercent: info.learningPercent })
}

export function useWarmOpenSessions(database: (SqlDatabase & TableChangeSource) | null, enabled: boolean): void {
  useEffect(() => {
    if (database === null || !enabled) return
    void warmLiveRead(database, 'open-sessions', readOpenSessionDeckIds)
    void warmLiveRead(database, 'open-root-sessions', readOpenRootSessionPairs)
  }, [database, enabled])
}
