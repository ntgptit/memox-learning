import { useCallback, useMemo } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { listMistakeVault, MISTAKE_VAULT_TABLES, removeMistakeEntry, reviewMistakeEntry } from '../data/exam-mistake-store'
import { sortMistakesForReview, summarizeMistakeVault, type MistakeVaultEntry, type MistakeVaultSummary } from '../domain/mistake-srs'

export type MistakeVaultStatus = 'loading' | 'error' | 'ready'

export interface MistakeVault {
  status: MistakeVaultStatus
  entries: readonly MistakeVaultEntry[]
  due: readonly MistakeVaultEntry[]
  summary: MistakeVaultSummary
  review: (entryId: string, correct: boolean) => Promise<MistakeVaultEntry | null>
  remove: (entryId: string) => Promise<void>
}

const NO_ENTRIES: readonly MistakeVaultEntry[] = []

export function useMistakeVault(now: () => Date = () => new Date()): MistakeVault {
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const load = useCallback((db: LocalDatabase) => (userId === null ? Promise.resolve([]) : listMistakeVault(db, userId)), [userId])
  const read = useLiveRead(userId === null ? null : database, load, MISTAKE_VAULT_TABLES, 100, userId)
  const entries = read.status === 'ready' ? read.data : NO_ENTRIES
  const nowMs = now().getTime()
  const sorted = useMemo(() => sortMistakesForReview(entries, nowMs), [entries, nowMs])
  const summary = useMemo(() => summarizeMistakeVault(entries, nowMs), [entries, nowMs])
  const due = useMemo(() => sorted.filter((entry) => entry.masteredAt === null && Date.parse(entry.nextReviewAt) <= nowMs), [sorted, nowMs])

  const review = useCallback(
    async (entryId: string, correct: boolean) => {
      if (database === null || userId === null) return null
      return reviewMistakeEntry(database, userId, entryId, correct, now().toISOString())
    },
    [database, userId, now],
  )
  const remove = useCallback(
    async (entryId: string) => {
      if (database === null || userId === null) return
      await removeMistakeEntry(database, userId, entryId)
    },
    [database, userId],
  )

  return { status: userId === null ? 'loading' : read.status, entries: sorted, due, summary, review, remove }
}
