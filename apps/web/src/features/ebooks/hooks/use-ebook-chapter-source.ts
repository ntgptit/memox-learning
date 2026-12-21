import { useCallback, useEffect, useMemo, useState } from 'react'

import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { fetchOnlineEbookChapterBundle, isNetworkUnavailableError } from '../data/ebook-online-api'
import {
  EBOOK_CONTENT_TABLES,
  EBOOK_READER_OVERLAY_TABLES,
  readEbookChapterBundle,
  readEbookChapterLocalOverlay,
} from '../data/ebook-repository'
import { mergeChapterBundle, mergeStoredAnswers } from '../domain/ebook-merge'
import type { EbookChapterBundle } from '../domain/ebook-models'
import type { StoredEbookAnswerRow } from '../domain/ebook-progress'

const EMPTY_ANSWERS: StoredEbookAnswerRow[] = []

type OnlineChapterState =
  | { key: string; status: 'ready'; data: { bundle: EbookChapterBundle; answers: StoredEbookAnswerRow[] } | null }
  | { key: string; status: 'error'; error: unknown }

export interface EbookChapterSourceResult {
  sourceStatus: 'loading' | 'ready' | 'notFound' | 'offline' | 'error'
  bundle: EbookChapterBundle | null
  storedAnswerRows: StoredEbookAnswerRow[]
  offlineStatus: 'offline' | 'online'
  downloadedOnDevice: boolean
}

function useConnectivityRefreshToken(): number {
  const [token, setToken] = useState(0)
  useEffect(() => {
    const bump = () => {
      if (window.document.visibilityState === 'hidden') return
      setToken((prev) => prev + 1)
    }
    window.addEventListener('online', bump)
    window.document.addEventListener('visibilitychange', bump)
    return () => {
      window.removeEventListener('online', bump)
      window.document.removeEventListener('visibilitychange', bump)
    }
  }, [])
  return token
}

export function useEbookChapterSource(
  ebookId: string,
  chapterId: string,
  attempt: number,
): EbookChapterSourceResult {
  const database = useLocalDatabase()
  const client = getSupabaseClient()
  const [onlineState, setOnlineState] = useState<OnlineChapterState | null>(null)
  const requestKey = `${ebookId}:${chapterId}:${String(attempt)}`
  const refreshToken = useConnectivityRefreshToken()

  const loadContent = useCallback(
    async (db: LocalDatabase) => {
      const result = await readEbookChapterBundle(db, ebookId, chapterId)
      return { ebookId, chapterId, result }
    },
    [ebookId, chapterId],
  )
  const loadOverlay = useCallback(
    async (db: LocalDatabase) => {
      const overlay = await readEbookChapterLocalOverlay(db, ebookId, chapterId)
      return { ebookId, chapterId, overlay }
    },
    [ebookId, chapterId],
  )

  const contentRead = useLiveRead(database, loadContent, EBOOK_CONTENT_TABLES, 50, requestKey)
  const overlayRead = useLiveRead(database, loadOverlay, EBOOK_READER_OVERLAY_TABLES, 50, requestKey)

  const contentFresh =
    contentRead.status === 'ready' && contentRead.data.ebookId === ebookId && contentRead.data.chapterId === chapterId
  const overlayFresh =
    overlayRead.status === 'ready' && overlayRead.data.ebookId === ebookId && overlayRead.data.chapterId === chapterId

  const localResult = contentFresh ? contentRead.data.result : null
  const localOverlay = overlayFresh ? overlayRead.data.overlay : null
  const contentSettled = database === null || contentFresh || contentRead.status === 'error'
  const overlaySettled = database === null || overlayFresh || overlayRead.status === 'error'
  const localSettled = contentSettled && overlaySettled

  const localInLibrary = localOverlay?.inLibrary ?? localResult?.bundle.ebook.inLibrary ?? false
  const hasLocalDownloadedCopy =
    localResult !== null && localResult.bundle.revision !== null && (localInLibrary || client === null)

  useEffect(() => {
    if (client === null || !localSettled || hasLocalDownloadedCopy) return
    const controller = new AbortController()
    void fetchOnlineEbookChapterBundle(client, ebookId, chapterId)
      .then((data) => {
        if (!controller.signal.aborted) setOnlineState({ key: requestKey, status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setOnlineState({ key: requestKey, status: 'error', error })
      })
    return () => {
      controller.abort()
    }
  }, [chapterId, client, ebookId, hasLocalDownloadedCopy, localSettled, refreshToken, requestKey])

  const onlineFresh = onlineState !== null && onlineState.key === requestKey

  const source = useMemo((): Omit<EbookChapterSourceResult, 'downloadedOnDevice'> => {
    if (hasLocalDownloadedCopy && localResult !== null) {
      return {
        sourceStatus: 'ready',
        bundle: mergeChapterBundle(
          localResult.bundle,
          localOverlay?.inLibrary ?? null,
          localOverlay?.chapterProgress ?? null,
        ),
        storedAnswerRows: localOverlay?.answers ?? localResult.answers,
        offlineStatus: 'offline',
      }
    }
    if (client === null) {
      if (contentRead.status === 'error' || overlayRead.status === 'error') {
        return { sourceStatus: 'error', bundle: null, storedAnswerRows: EMPTY_ANSWERS, offlineStatus: 'offline' }
      }
      if (!contentFresh || !overlayFresh) {
        return { sourceStatus: 'loading', bundle: null, storedAnswerRows: EMPTY_ANSWERS, offlineStatus: 'offline' }
      }
      if (localResult === null) {
        return { sourceStatus: 'notFound', bundle: null, storedAnswerRows: EMPTY_ANSWERS, offlineStatus: 'offline' }
      }
      return {
        sourceStatus: 'ready',
        bundle: mergeChapterBundle(
          localResult.bundle,
          localOverlay?.inLibrary ?? null,
          localOverlay?.chapterProgress ?? null,
        ),
        storedAnswerRows: localOverlay?.answers ?? localResult.answers,
        offlineStatus: 'offline',
      }
    }
    if (!localSettled || !onlineFresh) {
      return { sourceStatus: 'loading', bundle: null, storedAnswerRows: EMPTY_ANSWERS, offlineStatus: 'online' }
    }
    if (onlineState.status === 'error') {
      return {
        sourceStatus: isNetworkUnavailableError(onlineState.error) ? 'offline' : 'error',
        bundle: null,
        storedAnswerRows: EMPTY_ANSWERS,
        offlineStatus: 'online',
      }
    }
    if (onlineState.data === null) {
      return { sourceStatus: 'notFound', bundle: null, storedAnswerRows: EMPTY_ANSWERS, offlineStatus: 'online' }
    }
    return {
      sourceStatus: 'ready',
      bundle: mergeChapterBundle(
        onlineState.data.bundle,
        localOverlay?.inLibrary ?? null,
        localOverlay?.chapterProgress ?? null,
      ),
      storedAnswerRows: mergeStoredAnswers(onlineState.data.answers, localOverlay?.answers ?? EMPTY_ANSWERS),
      offlineStatus: 'online',
    }
  }, [
    client,
    contentFresh,
    contentRead.status,
    hasLocalDownloadedCopy,
    localOverlay,
    localResult,
    localSettled,
    onlineFresh,
    onlineState,
    overlayFresh,
    overlayRead.status,
  ])
  return useMemo(() => ({ ...source, downloadedOnDevice: hasLocalDownloadedCopy }), [hasLocalDownloadedCopy, source])
}
