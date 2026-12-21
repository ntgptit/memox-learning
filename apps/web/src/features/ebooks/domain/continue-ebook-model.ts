import { computeBookCompletionPct, isBookFinished, parseTimestampMs } from './ebook-progress'
import { pickResumeEvent, readableChapterIdsOf, type ResumeCandidate } from './ebook-resume'

export interface ContinueReadingEbook {
  ebookId: string
  title: string
  seriesTitle: string
  level: string | null
  coverMediaId: string | null
  chapterId: string
  chapterNumber: number
  chapterTitle: string
  chapterCount: number
  completionPct: number
  readAt?: string
  firstChapterId?: string | null
  isFinished?: boolean
}

export interface ContinueEbookBookSource {
  id: string
  title: string
  seriesTitle: string
  level: string | null
  coverMediaId: string | null
}

export interface ContinueEbookChapterSource {
  id: string
  ebookId: string
  chapterNumber: number
  title: string
  publishedRevisionId: string | null
}

export interface ContinueEbookProgressSource {
  ebookId: string
  chapterId: string | null
  readAt: string | null
  updatedAt: string | null
}

export interface ContinueEbookChapterProgressSource extends ContinueEbookProgressSource {
  completionPct: number
}

export interface ContinueEbookSource {
  books: readonly ContinueEbookBookSource[]
  chapters: readonly ContinueEbookChapterSource[]
  bookProgress: readonly ContinueEbookProgressSource[]
  chapterProgress: readonly ContinueEbookChapterProgressSource[]
}

function groupBy<T>(rows: readonly T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const key = keyOf(row)
    const group = groups.get(key)
    if (group === undefined) groups.set(key, [row])
    else group.push(row)
  }
  return groups
}

function compareChapters(a: ContinueEbookChapterSource, b: ContinueEbookChapterSource): number {
  return a.chapterNumber - b.chapterNumber || a.title.localeCompare(b.title)
}

export function firstReadableChapterId(chapters: readonly ContinueEbookChapterSource[]): string | null {
  const sorted = [...chapters].sort(compareChapters)
  return (sorted.find((chapter) => chapter.publishedRevisionId !== null) ?? sorted[0])?.id ?? null
}

export function buildContinueEbooks(source: ContinueEbookSource, limit: number): ContinueReadingEbook[] {
  const chaptersByBook = groupBy(source.chapters, (chapter) => chapter.ebookId)
  const bookProgressByBook = groupBy(source.bookProgress, (row) => row.ebookId)
  const chapterProgressByBook = groupBy(source.chapterProgress, (row) => row.ebookId)
  const pctByChapter = new Map<string, number>()
  for (const row of source.chapterProgress) {
    if (row.chapterId === null) continue
    pctByChapter.set(row.chapterId, Math.max(pctByChapter.get(row.chapterId) ?? 0, Number(row.completionPct) || 0))
  }

  const entries: { item: ContinueReadingEbook; ms: number }[] = []
  for (const book of source.books) {
    const chapters = chaptersByBook.get(book.id) ?? []
    if (chapters.length === 0) continue
    const candidates: ResumeCandidate[] = [
      ...(bookProgressByBook.get(book.id) ?? []).map((row) => ({ ...row, source: 'book' as const })),
      ...(chapterProgressByBook.get(book.id) ?? []).map((row) => ({ ...row, source: 'chapter' as const })),
    ]
    const event = pickResumeEvent(candidates, readableChapterIdsOf(chapters))
    const chapter = event === null ? undefined : chapters.find((item) => item.id === event.chapterId)
    if (event === null || chapter === undefined) continue
    const progress = chapters.map((item) => ({ completionPct: pctByChapter.get(item.id) ?? 0 }))
    entries.push({
      ms: parseTimestampMs(event.readAt),
      item: {
        ebookId: book.id,
        title: book.title,
        seriesTitle: book.seriesTitle,
        level: book.level,
        coverMediaId: book.coverMediaId,
        chapterId: chapter.id,
        chapterNumber: chapter.chapterNumber,
        chapterTitle: chapter.title,
        chapterCount: chapters.length,
        completionPct: computeBookCompletionPct(progress),
        readAt: event.readAt ?? '',
        firstChapterId: firstReadableChapterId(chapters),
        isFinished: isBookFinished(progress),
      },
    })
  }
  entries.sort((a, b) => b.ms - a.ms || a.item.ebookId.localeCompare(b.item.ebookId))
  return entries.slice(0, Math.max(0, limit)).map((entry) => entry.item)
}

export interface OnlineContinueEbooks {
  rows: ContinueReadingEbook[]
  readableChapterIdsByBook: ReadonlyMap<string, ReadonlySet<string>>
}

export function readableChapterIdsByBook(
  books: readonly Pick<ContinueEbookBookSource, 'id'>[],
  chapters: readonly ContinueEbookChapterSource[],
): Map<string, Set<string>> {
  const chaptersByBook = groupBy(chapters, (chapter) => chapter.ebookId)
  return new Map(books.map((book) => [book.id, readableChapterIdsOf(chaptersByBook.get(book.id) ?? [])]))
}

function rowMs(row: ContinueReadingEbook): number {
  return parseTimestampMs(row.readAt ?? null)
}

function withReadableFirstChapter(
  row: ContinueReadingEbook,
  readable: ReadonlySet<string> | undefined,
  onlineRow: ContinueReadingEbook | undefined,
): ContinueReadingEbook {
  const firstChapterId = row.firstChapterId ?? null
  if (firstChapterId === null || readable?.has(firstChapterId) === true) return row
  const onlineFirst = onlineRow?.firstChapterId ?? null
  return { ...row, firstChapterId: onlineFirst !== null && readable?.has(onlineFirst) === true ? onlineFirst : row.chapterId }
}

export function reconcileContinueEbooks(
  localRows: readonly ContinueReadingEbook[],
  online: OnlineContinueEbooks | null,
  options: { includeOnlineOnly: boolean; limit: number; freshBookIds?: ReadonlySet<string> },
): readonly ContinueReadingEbook[] {
  const max = Math.max(0, options.limit)
  if (online === null) return localRows.slice(0, max)
  const freshBookIds = options.freshBookIds
  if (!options.includeOnlineOnly && (freshBookIds === undefined || freshBookIds.size === 0)) {
    return localRows.slice(0, max)
  }
  const byBook = new Map<string, ContinueReadingEbook>()
  const isFreshBook = (ebookId: string) => options.includeOnlineOnly || freshBookIds?.has(ebookId) === true
  for (const row of localRows) {
    if (!isFreshBook(row.ebookId)) {
      byBook.set(row.ebookId, row)
      continue
    }
    if (online.readableChapterIdsByBook.get(row.ebookId)?.has(row.chapterId) === true) byBook.set(row.ebookId, row)
  }
  const localBookIds = new Set(localRows.map((row) => row.ebookId))
  const onlineByBook = new Map<string, ContinueReadingEbook>()
  for (const row of online.rows) {
    onlineByBook.set(row.ebookId, row)
    if (!isFreshBook(row.ebookId)) continue
    if (!options.includeOnlineOnly && !localBookIds.has(row.ebookId)) continue
    const current = byBook.get(row.ebookId)
    if (current === undefined || rowMs(row) > rowMs(current)) byBook.set(row.ebookId, row)
  }
  return [...byBook.values()]
    .map((row) =>
      isFreshBook(row.ebookId)
        ? withReadableFirstChapter(row, online.readableChapterIdsByBook.get(row.ebookId), onlineByBook.get(row.ebookId))
        : row,
    )
    .sort((a, b) => rowMs(b) - rowMs(a) || a.ebookId.localeCompare(b.ebookId))
    .slice(0, max)
}
