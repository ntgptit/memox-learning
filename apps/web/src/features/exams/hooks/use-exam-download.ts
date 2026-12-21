import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { EXAM_CONTENT_STREAM } from '@/infrastructure/powersync/sync-stream-names'
import { useSyncStreams } from '@/infrastructure/powersync/sync-streams'
import { useStreamExpiry } from '@/infrastructure/powersync/use-stream-expiry'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { createLogger } from '@/shared/logging/logger'

import { readMediaUrls } from '../data/exam-attempts'
import { readDownloadSize } from '../data/exam-local-store'
import { cachedVersionEntry, cacheVersionMedia, evictVersionMedia, ExamStorageQuotaError, inspectOfflineMediaBudget, type MediaCacheProgress, type OfflineMediaBudget } from '../data/exam-media-cache'
import { readVersionMediaIds } from '../data/exam-media-ids'
import { KEPT_CONTENT_TTL_SECONDS, PASSING_CONTENT_TTL_SECONDS } from './use-exam-backend'

const log = createLogger('exam-download')

const CONTENT_TABLES = ['exam_version_contents', 'exam_version_keys', 'exam_version_transcripts'] as const

export type ExamDownloadState =
  | { status: 'checking' }
  | { status: 'onDevice'; bytes: number; kept: boolean }
  | { status: 'missing'; online: boolean }
  | { status: 'fetching'; keep: boolean; waiting: boolean }
  | { status: 'failed'; online: boolean }

export type ExamMediaCacheError = 'quota' | 'failed'

export interface ExamDownload {
  state: ExamDownloadState
  fetch: (keep: boolean) => Promise<boolean>
  remove: () => Promise<void>
  mediaProgress: MediaCacheProgress | null
  mediaCached: boolean
  offlineMediaBytes: number
  mediaError: ExamMediaCacheError | null
  cacheMedia: () => Promise<void>
  checkSoftLimit: (additionalBytes?: number) => Promise<OfflineMediaBudget>
}

export function keptOnDevice(expiresAtMs: number | null | undefined, nowMs: number): boolean {
  if (expiresAtMs === null || expiresAtMs === undefined) return true
  return expiresAtMs - nowMs > PASSING_CONTENT_TTL_SECONDS * 1000
}

export function useExamDownload(versionId: string | null): ExamDownload {
  const database = useLocalDatabase()
  const streams = useSyncStreams()
  const online = useOnlineStatus()
  const size = useLiveRead(
    database,
    async (db) => ({ versionId, bytes: versionId === null ? null : await readDownloadSize(db, versionId) }),
    CONTENT_TABLES,
    50,
    versionId,
  )
  const [fetching, setFetching] = useState<{ versionId: string; keep: boolean } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const running = useRef<AbortController | null>(null)
  const media = useOfflineMedia(versionId)
  const kept = useStreamExpiry(EXAM_CONTENT_STREAM, versionId === null ? null : { version_id: versionId }, keptOnDevice)

  useEffect(() => () => running.current?.abort(), [versionId])

  const fetch = useCallback(
    async (keep: boolean): Promise<boolean> => {
      if (streams === null || versionId === null) return false
      running.current?.abort()
      const controller = new AbortController()
      running.current = controller
      setFailed(null)
      setFetching({ versionId, keep })
      try {
        await streams.fetch(EXAM_CONTENT_STREAM, { version_id: versionId }, keep ? KEPT_CONTENT_TTL_SECONDS : PASSING_CONTENT_TTL_SECONDS, controller.signal)
        if (controller.signal.aborted) return false
        if (keep) await media.cacheMedia()
        return !controller.signal.aborted
      } catch (error) {
        if (!controller.signal.aborted) {
          log.warn('fetching the exam content failed', error)
          setFailed(versionId)
        }
        return false
      } finally {
        if (running.current === controller) {
          running.current = null
          setFetching(null)
        }
      }
    },
    [streams, versionId, media],
  )

  const remove = useCallback(async () => {
    if (streams === null || versionId === null) return
    running.current?.abort()
    await streams.evict(EXAM_CONTENT_STREAM, { version_id: versionId })
    await media.evictMedia()
  }, [streams, versionId, media])

  let state: ExamDownloadState
  if (versionId === null || size.status === 'loading' || (size.status === 'ready' && size.data.versionId !== versionId)) state = { status: 'checking' }
  else if (size.status === 'ready' && size.data.bytes !== null) state = { status: 'onDevice', bytes: size.data.bytes, kept }
  else if (fetching !== null && fetching.versionId === versionId) state = { status: 'fetching', keep: fetching.keep, waiting: !online }
  else if (failed === versionId) state = { status: 'failed', online }
  else state = { status: 'missing', online }
  return {
    state,
    fetch,
    remove,
    mediaProgress: media.progress,
    mediaCached: media.cached,
    offlineMediaBytes: media.bytes,
    mediaError: media.error,
    cacheMedia: media.cacheMedia,
    checkSoftLimit: inspectOfflineMediaBudget,
  }
}

interface OfflineMedia {
  progress: MediaCacheProgress | null
  cached: boolean
  bytes: number
  error: ExamMediaCacheError | null
  cacheMedia: () => Promise<void>
  evictMedia: () => Promise<void>
}

function useOfflineMedia(versionId: string | null): OfflineMedia {
  const database = useLocalDatabase()
  const [revision, setRevision] = useState(0)
  const [progress, setProgress] = useState<MediaCacheProgress | null>(null)
  const [error, setError] = useState<{ versionId: string; kind: ExamMediaCacheError } | null>(null)
  const running = useRef<AbortController | null>(null)

  useEffect(() => () => running.current?.abort(), [versionId])

  const entry = useMemo(() => (versionId !== null && revision >= 0 ? cachedVersionEntry(versionId) : null), [versionId, revision])

  const cacheMedia = useCallback(async () => {
    const client = getSupabaseClient()
    if (versionId === null || database === null || client === null) return
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller
    setError(null)
    try {
      const ids = await readVersionMediaIds(database, versionId)
      if (ids.length === 0 || controller.signal.aborted) return
      const urls = await readMediaUrls(client, ids)
      if (controller.signal.aborted) return
      const outcome = await cacheVersionMedia(urls, versionId, {
        signal: controller.signal,
        expectedCount: ids.length,
        onProgress: (next) => setProgress(controller.signal.aborted ? null : next),
      })
      if (outcome.failedCount > 0 || Object.keys(urls).length < ids.length) setError({ versionId, kind: 'failed' })
    } catch (failure) {
      if (controller.signal.aborted) return
      log.warn('caching the exam media failed', failure)
      setError({ versionId, kind: failure instanceof ExamStorageQuotaError ? 'quota' : 'failed' })
    } finally {
      if (running.current === controller) {
        running.current = null
        setProgress(null)
      }
      setRevision((value) => value + 1)
    }
  }, [database, versionId])

  const evictMedia = useCallback(async () => {
    if (versionId === null) return
    running.current?.abort()
    try {
      await evictVersionMedia(versionId)
    } catch (failure) {
      log.warn('removing the exam media failed', failure)
    } finally {
      setRevision((value) => value + 1)
    }
  }, [versionId])

  return useMemo(
    () => ({
      progress: progress !== null && progress.versionId === versionId ? progress : null,
      cached: entry !== null && entry.complete !== false,
      bytes: entry?.bytes ?? 0,
      error: error !== null && error.versionId === versionId ? error.kind : entry !== null && entry.complete === false ? 'failed' : null,
      cacheMedia,
      evictMedia,
    }),
    [progress, versionId, entry, error, cacheMedia, evictMedia],
  )
}
