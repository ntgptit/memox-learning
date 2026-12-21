import { useCallback, useEffect, useMemo, useState } from 'react'

import { usePublishedMediaUrls } from '@/features/media'
import { useLocalDatabase, type LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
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
import {
  extractDistinctLevels,
  filterShelfBooks,
  groupBooksBySeries,
  isBookDownloaded,
  pickContinueEbook,
  type EbookSeriesGroup,
  type EbookShelfFilter,
} from '../domain/ebook-shelf-model'

export type { EbookShelfFilter }

export interface UseEbookShelfResult {
  status: 'loading' | 'ready' | 'error'
  filter: EbookShelfFilter
  setFilter: (next: EbookShelfFilter) => void
  levelFilter: string | null
  setLevelFilter: (next: string | null) => void
  clearFilters: () => void
  allBooks: EbookSummary[]
  filteredBooks: EbookSummary[]
  downloadedBooks: EbookSummary[]
  downloadedCount: number
  libraryBooks: EbookSummary[]
  libraryCount: number
  levels: string[]
  continueBook: EbookSummary | null
  seriesGroups: EbookSeriesGroup[]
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
  const [filter, setFilter] = useState<EbookShelfFilter>('all')
  const [levelFilter, setLevelFilter] = useState<string | null>(null)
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
        if (!controller.signal.aborted) setOnlineState({ attempt, epoch: localEpoch, status: 'ready', data })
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
  const onlineFresh = onlineState !== null && onlineState.attempt === attempt
  const onlineIsFresh = onlineState !== null && onlineState.epoch === localEpoch

  const { status, allBooks, seriesList } = useMemo((): {
    status: 'loading' | 'ready' | 'error'
    allBooks: EbookSummary[]
    seriesList: EbookSeriesSummary[]
  } => {
    if (client === null) {
      return { status: read.status, allBooks: localBooks, seriesList: localSeries }
    }
    if (!onlineFresh) {
      return { status: 'loading', allBooks: EMPTY_BOOKS, seriesList: EMPTY_SERIES }
    }
    if (onlineState.status === 'ready') {
      return {
        status: 'ready',
        allBooks: mergeShelfBooks(onlineState.data.books, localBooks, {
          onlineChapters: onlineState.data.chapters,
          localChapters,
          localRevisionIds,
          onlineIsFresh,
        }),
        seriesList: onlineState.data.series,
      }
    }
    if (database !== null && read.status === 'loading') {
      return { status: 'loading', allBooks: EMPTY_BOOKS, seriesList: EMPTY_SERIES }
    }
    if (localBooks.length > 0) {
      return { status: 'ready', allBooks: localBooks, seriesList: localSeries }
    }
    return { status: 'error', allBooks: EMPTY_BOOKS, seriesList: EMPTY_SERIES }
  }, [client, database, localBooks, localChapters, localRevisionIds, localSeries, onlineFresh, onlineIsFresh, onlineState, read.status])

  const levels = useMemo(() => extractDistinctLevels(allBooks), [allBooks])
  const activeLevelFilter = levelFilter !== null && levels.includes(levelFilter) ? levelFilter : null
  const downloadedBooks = useMemo(() => allBooks.filter(isBookDownloaded), [allBooks])
  const downloadedCount = downloadedBooks.length
  const filteredBooks = useMemo(
    () => filterShelfBooks(allBooks, filter, activeLevelFilter),
    [allBooks, filter, activeLevelFilter],
  )
  const continueBook = useMemo(() => pickContinueEbook(allBooks), [allBooks])
  const seriesGroups = useMemo(() => groupBooksBySeries(filteredBooks, seriesList), [filteredBooks, seriesList])

  const coverUrls = usePublishedMediaUrls(allBooks.map((book) => book.coverMediaId))

  const clearFilters = useCallback(() => {
    setFilter('all')
    setLevelFilter(null)
  }, [])

  const retry = useCallback(() => setAttempt((prev) => prev + 1), [])

  return {
    status,
    filter,
    setFilter,
    levelFilter: activeLevelFilter,
    setLevelFilter,
    clearFilters,
    allBooks,
    filteredBooks,
    downloadedBooks,
    downloadedCount,
    libraryBooks: downloadedBooks,
    libraryCount: downloadedCount,
    levels,
    continueBook,
    seriesGroups,
    coverUrls,
    retry,
  }
}
