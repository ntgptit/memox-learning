import { parseTimestampMs } from './ebook-merge'
import type { EbookSeriesSummary, EbookSummary } from './ebook-models'

export type EbookShelfFilter = 'all' | 'library'

export interface EbookSeriesGroup {
  seriesId: string
  title: string
  description: string | null
  books: EbookSummary[]
}

export function isBookDownloaded(book: Pick<EbookSummary, 'inLibrary' | 'downloadedOnDevice'>): boolean {
  return book.inLibrary && book.downloadedOnDevice
}

export function isBookDownloadIncomplete(book: Pick<EbookSummary, 'inLibrary' | 'downloadedOnDevice'>): boolean {
  return book.inLibrary && !book.downloadedOnDevice
}

export function hasReadingProgress(book: Pick<EbookSummary, 'completionPct' | 'lastChapterId'>): boolean {
  return book.lastChapterId !== null || book.completionPct > 0
}

export function pickContinueEbook(books: readonly EbookSummary[]): EbookSummary | null {
  const candidates = books
    .map((book, index) => ({ book, index }))
    .filter(({ book }) => hasReadingProgress(book))

  if (candidates.length === 0) return null

  candidates.sort((a, b) => {
    const timeDiff = parseTimestampMs(b.book.lastReadAt) - parseTimestampMs(a.book.lastReadAt)
    if (timeDiff !== 0) return timeDiff
    const pctDiff = b.book.completionPct - a.book.completionPct
    if (pctDiff !== 0) return pctDiff
    return a.index - b.index
  })

  return candidates[0]?.book ?? null
}

export interface EbookShelfStage {
  kind: 'continue' | 'start'
  book: EbookSummary
}

export function pickStageEbook(books: readonly EbookSummary[]): EbookShelfStage | null {
  const inProgress = pickContinueEbook(books)
  if (inProgress !== null) return { kind: 'continue', book: inProgress }
  const withLessons = books.filter((book) => book.chapterCount > 0)
  const invited = withLessons.find(isBookDownloaded) ?? withLessons[0]
  return invited === undefined ? null : { kind: 'start', book: invited }
}

export function extractDistinctLevels(books: readonly EbookSummary[]): string[] {
  const seen = new Set<string>()
  const levels: string[] = []
  for (const book of books) {
    const level = book.level?.trim() ?? ''
    if (level !== '' && !seen.has(level)) {
      seen.add(level)
      levels.push(level)
    }
  }
  return levels
}

export function filterShelfBooks(
  books: readonly EbookSummary[],
  filter: EbookShelfFilter,
  levelFilter: string | null,
): EbookSummary[] {
  return books.filter((book) => {
    if (filter === 'library' && !isBookDownloaded(book)) return false
    if (levelFilter !== null && (book.level?.trim() ?? '') !== levelFilter) return false
    return true
  })
}

export function groupBooksBySeries(
  books: readonly EbookSummary[],
  seriesList: readonly EbookSeriesSummary[] = [],
): EbookSeriesGroup[] {
  const seriesById = new Map(seriesList.map((series) => [series.id, series]))
  const groups = new Map<string, EbookSeriesGroup>()
  for (const book of books) {
    const key = book.seriesId || book.seriesTitle || book.id
    const existing = groups.get(key)
    if (existing !== undefined) {
      existing.books.push(book)
      continue
    }
    const meta = seriesById.get(book.seriesId)
    groups.set(key, {
      seriesId: key,
      title: book.seriesTitle || meta?.title || '',
      description: meta?.description ?? null,
      books: [book],
    })
  }
  return [...groups.values()]
}
