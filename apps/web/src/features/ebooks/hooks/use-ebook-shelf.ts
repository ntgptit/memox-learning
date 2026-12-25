import { useCallback, useEffect, useMemo, useState } from 'react'

import { usePublishedMediaUrls } from '@/features/media'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { cachedRemoteRead, rememberRemoteRead } from '@/shared/hooks/remote-read-cache'
import { useChangeEpoch } from '@/shared/hooks/use-change-epoch'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { fetchOnlineEbookShelf } from '../data/ebook-online-api'
import {
  EBOOK_CATALOGUE_TABLES,
  readEbookShelf,
  type EbookShelfData,
  type LocalEbookShelfData,
} from '../data/ebook-repository'
import { mergeShelfBooks } from '../domain/ebook-merge'
import type { EbookChapterState, EbookSeriesSummary, EbookSummary } from '../domain/ebook-models'

export interface UseEbookShelfResult {
  status: 'loading' | 'ready' | 'error'
  localReady: boolean
  books: EbookSummary[]
  series: EbookSeriesSummary[]
  coverUrls: Readonly<Record<string, string>>
  retry: () => void
}

type OnlineShelfState =
  | { attempt: number; epoch: number; status: 'ready'; data: EbookShelfData }
  | { attempt: number; epoch: number; status: 'error'; error: unknown }

const EMPTY_BOOKS: EbookSummary[] = []
const EMPTY_SERIES: EbookSeriesSummary[] = []
const EMPTY_CHAPTERS: EbookChapterState[] = []
const EMPTY_REVISIONS: ReadonlySet<string> = new Set()

function chapterSignature(chapters: readonly EbookChapterState[]): string {
  return chapters.map((chapter) => `${chapter.ebookId}/${chapter.id}@${chapter.publishedRevisionId ?? ''}`).join('|')
}

export function useEbookShelf(): UseEbookShelfResult {
  const database = useLocalDatabase()
  const client = getSupabaseClient()
  const [attempt, setAttempt] = useState(0)
  const [onlineState, setOnlineState] = useState<OnlineShelfState | null>(null)

  const load = useCallback((db: LocalDatabase): Promise<LocalEbookShelfData> => readEbookShelf(db), [])
  const read = useLiveRead(database, load, EBOOK_CATALOGUE_TABLES, 50, attempt, 'ebook-shelf')
  const localEpoch = useChangeEpoch(read.status === 'ready' ? chapterSignature(read.data.chapters) : null)

  useEffect(() => {
    if (client === null) return
    const controller = new AbortController()
    void fetchOnlineEbookShelf(client)
      .then((data) => {
        if (controller.signal.aborted) return
        rememberRemoteRead(client, fetchOnlineEbookShelf, data)
        setOnlineState({ attempt, epoch: localEpoch, status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setOnlineState((previous) =>
          previous !== null && previous.attempt === attempt && previous.status === 'ready'
            ? previous
            : { attempt, epoch: localEpoch, status: 'error', error },
        )
      })
    return () => {
      controller.abort()
    }
  }, [attempt, client, localEpoch])

  const localBooks = useMemo(() => (read.status === 'ready' ? read.data.books : EMPTY_BOOKS), [read])
  const localSeries = useMemo(() => (read.status === 'ready' ? read.data.series : EMPTY_SERIES), [read])
  const localChapters = read.status === 'ready' ? read.data.chapters : EMPTY_CHAPTERS
  const localRevisionIds = read.status === 'ready' ? read.data.localRevisionIds : EMPTY_REVISIONS
  const answered = onlineState !== null && onlineState.attempt === attempt ? onlineState : null
  const shownOnline = answered?.status === 'ready' ? answered.data : (cachedRemoteRead<EbookShelfData>(client, fetchOnlineEbookShelf)?.value ?? null)
  const onlineIsFresh = answered?.status === 'ready' && answered.epoch === localEpoch
  const onlinePending = answered === null
  const localPending = database !== null && read.status === 'loading'

  const { status, allBooks, seriesList } = useMemo((): {
    status: 'loading' | 'ready' | 'error'
    allBooks: EbookSummary[]
    seriesList: EbookSeriesSummary[]
  } => {
    if (client === null) {
      return { status: read.status, allBooks: localBooks, seriesList: localSeries }
    }
    if (shownOnline !== null) {
      return {
        status: 'ready',
        allBooks: mergeShelfBooks(shownOnline.books, localBooks, {
          onlineChapters: shownOnline.chapters,
          localChapters,
          localRevisionIds,
          onlineIsFresh,
        }),
        seriesList: shownOnline.series,
      }
    }
    if (localBooks.length > 0) {
      return { status: 'ready', allBooks: localBooks, seriesList: localSeries }
    }
    if (onlinePending || localPending) {
      return { status: 'loading', allBooks: EMPTY_BOOKS, seriesList: EMPTY_SERIES }
    }
    return { status: 'error', allBooks: EMPTY_BOOKS, seriesList: EMPTY_SERIES }
  }, [client, localBooks, localChapters, localPending, localRevisionIds, localSeries, onlineIsFresh, onlinePending, read.status, shownOnline])

  const coverUrls = usePublishedMediaUrls(allBooks.map((book) => book.coverMediaId))
  const retry = useCallback(() => setAttempt((prev) => prev + 1), [])

  return { status, localReady: read.status === 'ready', books: allBooks, series: seriesList, coverUrls, retry }
}
