import { countOfflineEbooks, OFFLINE_EBOOK_TABLES } from '@/features/ebooks'
import { OFFLINE_EXAM_TABLES, readOfflineExamSummary } from '@/features/exams'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

import type { FrameSync } from './use-frame-sync'

export const SYNC_SUMMARY_TABLES = [...OFFLINE_EXAM_TABLES, ...OFFLINE_EBOOK_TABLES] as const

export interface OfflineContent {
  exams: number
  examMediaBytes: number
  ebooks: number
}

export type OfflineContentState = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'ready'; content: OfflineContent }

export type SyncTone = 'ok' | 'busy' | 'warn' | 'danger' | 'muted'

export interface SyncSummary {
  status: SyncStatus | undefined
  tone: SyncTone
  pendingChanges: number
  lastSyncedAt: Date | null
  hasPending: boolean
  offline: OfflineContentState
}

const TONE: Readonly<Record<SyncStatus, SyncTone>> = {
  synced: 'ok',
  syncing: 'busy',
  offline: 'warn',
  localOnly: 'muted',
  error: 'danger',
}

export function syncToneOf(status: SyncStatus | undefined): SyncTone {
  return status === undefined ? 'muted' : TONE[status]
}

export async function readOfflineContent(database: LocalDatabase): Promise<OfflineContent> {
  const [exams, ebooks] = await Promise.all([readOfflineExamSummary(database), countOfflineEbooks(database)])
  return { exams: exams.versions, examMediaBytes: exams.mediaBytes, ebooks }
}

export function syncSummaryOf(frame: Pick<FrameSync, 'status' | 'pendingChanges' | 'lastSyncedAt'>, offline: OfflineContentState): SyncSummary {
  const pendingChanges = Math.max(0, frame.pendingChanges)
  return {
    status: frame.status,
    tone: syncToneOf(frame.status),
    pendingChanges,
    lastSyncedAt: frame.lastSyncedAt,
    hasPending: pendingChanges > 0,
    offline,
  }
}

export function useSyncSummary(frame: Pick<FrameSync, 'status' | 'pendingChanges' | 'lastSyncedAt'>, open: boolean): SyncSummary {
  const database = useLocalDatabase()
  const read = useLiveRead(open ? database : null, readOfflineContent, SYNC_SUMMARY_TABLES, 250)
  const offline: OfflineContentState =
    !open || database === null ? { status: 'idle' } : read.status === 'ready' ? { status: 'ready', content: read.data } : read.status === 'error' ? { status: 'error' } : { status: 'loading' }
  return syncSummaryOf(frame, offline)
}
