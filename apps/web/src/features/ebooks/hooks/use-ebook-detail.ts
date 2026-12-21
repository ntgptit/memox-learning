import { useCallback, useEffect, useMemo, useState } from 'react'

import { usePublishedMediaUrls } from '@/features/media'
import { EBOOK_CONTENT_STREAM } from '@/infrastructure/powersync/sync-stream-names'
import { useSyncStreams } from '@/infrastructure/powersync/sync-streams'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useChangeEpoch } from '@/shared/hooks/use-change-epoch'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { fetchOnlineEbookDetail, isNetworkUnavailableError } from '../data/ebook-online-api'
import {
  EBOOK_CATALOGUE_TABLES,
  isEbookDownloadedOnDevice,
  readEbookDetail,
  readEbookLocalLibraryState,
  readEbookLocalRevisionIds,
  removeEbookFromLibrary,
} from '../data/ebook-repository'
import { mergeEbookDetail } from '../domain/ebook-merge'
import type { EbookDetailData } from '../domain/ebook-models'
import { resolveDetailResume } from '../domain/ebook-resume'

import { useEbookOfflineDownload } from './use-ebook-offline-download'

export function ebookLanguageStorageKey(ebookId: string): string {
  return `memox.ebook.lang.${ebookId}`
}

function readStoredLanguageId(ebookId: string): number | null {
  try {
    const raw = window.localStorage.getItem(ebookLanguageStorageKey(ebookId))
    if (raw === null) return null
    const parsed = Number(raw)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function writeStoredLanguageId(ebookId: string, languageId: number): void {
  try {
    window.localStorage.setItem(ebookLanguageStorageKey(ebookId), String(languageId))
  } catch {
    return
  }
}

const EMPTY_REVISIONS: ReadonlySet<string> = new Set()

type OnlineDetailState =
  | { key: string; epoch: number; status: 'ready'; data: EbookDetailData | null }
  | { key: string; epoch: number; status: 'error'; error: unknown }

export interface UseEbookDetailResult {
  status: 'loading' | 'ready' | 'notFound' | 'offline' | 'error'
  detail: EbookDetailData | null
  coverUrl: string | null
  libraryBusy: boolean
  downloadedOnDevice: boolean
  removeConfirmOpen: boolean
  selectedLanguageId: number | null
  resumeChapterId: string | null
  isResuming: boolean
  onSelectLanguage: (languageId: number) => void
  onDownloadOffline: () => void
  onRequestRemoveDownload: () => void
  onConfirmRemoveDownload: () => void
  onCancelRemoveDownload: () => void
  retry: () => void
}

export function useEbookDetail(ebookId: string): UseEbookDetailResult {
  const t = useT()
  const toast = useToast()
  const database = useLocalDatabase()
  const client = getSupabaseClient()
  const streams = useSyncStreams()
  const [attempt, setAttempt] = useState(0)
  const [removeBusy, setRemoveBusy] = useState(false)
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false)
  const [onlineState, setOnlineState] = useState<OnlineDetailState | null>(null)
  const [pickedLanguage, setPickedLanguage] = useState<{ ebookId: string; languageId: number | null }>(() => ({
    ebookId,
    languageId: readStoredLanguageId(ebookId),
  }))

  const requestKey = `${ebookId}:${String(attempt)}`

  const load = useCallback(
    async (db: LocalDatabase) => {
      const [detail, localInLibrary, downloadedOnDevice, localRevisionIds] = await Promise.all([
        readEbookDetail(db, ebookId),
        readEbookLocalLibraryState(db, ebookId),
        isEbookDownloadedOnDevice(db, ebookId),
        readEbookLocalRevisionIds(db, ebookId),
      ])
      return { ebookId, detail, localInLibrary, downloadedOnDevice, localRevisionIds }
    },
    [ebookId],
  )
  const read = useLiveRead(database, load, EBOOK_CATALOGUE_TABLES, 50, requestKey)
  const localEpoch = useChangeEpoch(
    read.status === 'ready' && read.data.ebookId === ebookId
      ? (read.data.detail?.chapters ?? []).map((chapter) => `${chapter.id}@${chapter.publishedRevisionId ?? ''}`).join('|')
      : null,
  )

  useEffect(() => {
    if (client === null) return
    const controller = new AbortController()
    void fetchOnlineEbookDetail(client, ebookId)
      .then((data) => {
        if (!controller.signal.aborted) setOnlineState({ key: requestKey, epoch: localEpoch, status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setOnlineState((previous) =>
          previous !== null && previous.key === requestKey && previous.status === 'ready'
            ? previous
            : { key: requestKey, epoch: localEpoch, status: 'error', error },
        )
      })
    return () => {
      controller.abort()
    }
  }, [client, ebookId, localEpoch, requestKey])

  const localFresh = read.status === 'ready' && read.data.ebookId === ebookId
  const localDetail = localFresh ? read.data.detail : null
  const localInLibrary = localFresh ? read.data.localInLibrary : null
  const localDownloadedOnDevice = localFresh ? read.data.downloadedOnDevice : false
  const localRevisionIds = localFresh ? read.data.localRevisionIds : EMPTY_REVISIONS
  const onlineFresh = onlineState !== null && onlineState.key === requestKey
  const onlineIsFresh = onlineState !== null && onlineState.epoch === localEpoch

  const { status, detail } = useMemo((): {
    status: UseEbookDetailResult['status']
    detail: EbookDetailData | null
  } => {
    if (client === null) {
      if (read.status === 'error') return { status: 'error', detail: null }
      if (!localFresh) return { status: 'loading', detail: null }
      if (localDetail === null) return { status: 'notFound', detail: null }
      return { status: 'ready', detail: localDetail }
    }
    if (!onlineFresh) {
      return { status: 'loading', detail: null }
    }
    if (onlineState.status === 'ready') {
      if (onlineState.data === null) return { status: 'notFound', detail: null }
      return { status: 'ready', detail: mergeEbookDetail(onlineState.data, localDetail, localInLibrary, localRevisionIds, { onlineIsFresh }) }
    }
    if (database !== null && read.status === 'loading') {
      return { status: 'loading', detail: null }
    }
    if (localDetail !== null && (localDetail.ebook.inLibrary || localInLibrary === true) && localDownloadedOnDevice) {
      return { status: 'ready', detail: localDetail }
    }
    if (isNetworkUnavailableError(onlineState.error)) {
      return { status: 'offline', detail: null }
    }
    return { status: 'error', detail: null }
  }, [
    client,
    database,
    localDetail,
    localDownloadedOnDevice,
    localFresh,
    localInLibrary,
    localRevisionIds,
    onlineFresh,
    onlineIsFresh,
    onlineState,
    read.status,
  ])

  const downloadedOnDevice = detail?.ebook.downloadedOnDevice ?? false

  const coverMediaId = detail?.ebook.coverMediaId ?? null

  const coverUrls = usePublishedMediaUrls([coverMediaId])
  const coverUrl = coverMediaId === null ? null : (coverUrls[coverMediaId] ?? null)
  const activePickedLanguageId =
    pickedLanguage.ebookId === ebookId ? pickedLanguage.languageId : readStoredLanguageId(ebookId)

  const selectedLanguageId = useMemo(() => {
    const available = detail?.translationLanguages ?? []
    if (available.length === 0) return null
    if (activePickedLanguageId !== null && available.some((lang) => lang.languageId === activePickedLanguageId)) {
      return activePickedLanguageId
    }
    return available[0]?.languageId ?? null
  }, [activePickedLanguageId, detail])

  const onSelectLanguage = useCallback(
    (languageId: number) => {
      setPickedLanguage({ ebookId, languageId })
      writeStoredLanguageId(ebookId, languageId)
    },
    [ebookId],
  )

  const download = useEbookOfflineDownload(ebookId, detail?.ebook.templateKey ?? null)
  const libraryBusy = removeBusy || download.phase === 'downloading'
  const startDownload = download.start
  const onDownloadOffline = useCallback(() => {
    if (detail === null || libraryBusy) return
    startDownload()
  }, [detail, libraryBusy, startDownload])

  const onRequestRemoveDownload = useCallback(() => {
    if (libraryBusy || detail === null || !detail.ebook.inLibrary) return
    setRemoveConfirmOpen(true)
  }, [detail, libraryBusy])

  const onCancelRemoveDownload = useCallback(() => {
    setRemoveConfirmOpen(false)
  }, [])

  const onConfirmRemoveDownload = useCallback(() => {
    setRemoveConfirmOpen(false)
    if (database === null || detail === null || libraryBusy) return
    setRemoveBusy(true)
    void removeEbookFromLibrary(database, ebookId)
      .then(() => {
        if (streams !== null) {
          void streams.evict(EBOOK_CONTENT_STREAM, { ebook_id: ebookId }).catch(() => undefined)
        }
        toast.add({ title: t('ebooks.detail.removedFromLibrary'), type: 'success' })
      })
      .catch(() => {
        toast.add({ title: t('ebooks.detail.libraryError'), type: 'error', priority: 'high' })
      })
      .finally(() => {
        setRemoveBusy(false)
      })
  }, [database, detail, ebookId, libraryBusy, streams, t, toast])

  const resume = useMemo(() => resolveDetailResume(detail), [detail])
  const resumeChapterId = resume.chapterId
  const isResuming = resume.isResuming

  const retry = useCallback(() => setAttempt((prev) => prev + 1), [])

  return {
    status,
    detail,
    coverUrl,
    libraryBusy,
    downloadedOnDevice,
    removeConfirmOpen,
    selectedLanguageId,
    resumeChapterId,
    isResuming,
    onSelectLanguage,
    onDownloadOffline,
    onRequestRemoveDownload,
    onConfirmRemoveDownload,
    onCancelRemoveDownload,
    retry,
  }
}
