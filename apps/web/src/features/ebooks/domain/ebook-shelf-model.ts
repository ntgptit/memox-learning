import type { EbookSeriesSummary, EbookSummary } from './ebook-models'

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
