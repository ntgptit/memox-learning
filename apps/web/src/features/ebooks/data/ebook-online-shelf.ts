import { sumBookExerciseStats, type ExerciseAnswerStatRow } from '../domain/ebook-exercise-progress'
import type { EbookChapterState } from '../domain/ebook-models'
import { computeBookCompletionPct } from '../domain/ebook-progress'

import { computeExerciseStatsByChapter } from './ebook-exercise-index-cache'

import {
  buildBookSummary,
  mapSeriesSummary,
  resolveOnlineResumeEvent,
  type OnlineBookProgressRow,
  type OnlineBookRow,
  type OnlineChapterProgressRow,
  type OnlineLibraryRow,
  type OnlineSeriesRow,
} from './ebook-online-mappers'
import type { EbookShelfData } from './ebook-repository'

export interface OnlineShelfChapterRow {
  id: string
  ebook_id: string
  published_revision_id: string | null
}

export interface OnlineShelfInput {
  series: readonly OnlineSeriesRow[]
  books: readonly OnlineBookRow[]
  chapters: readonly OnlineShelfChapterRow[]
  library: readonly OnlineLibraryRow[]
  bookProgress: readonly OnlineBookProgressRow[]
  chapterProgress: readonly OnlineChapterProgressRow[]
  answerStats?: readonly ExerciseAnswerStatRow[]
}

export function assembleOnlineShelf(input: OnlineShelfInput): EbookShelfData {
  const seriesRows = input.series
  const seriesById = new Map(seriesRows.map((row) => [row.id, row]))
  const inLibrarySet = new Set(
    input.library
      .filter((row) => row.deleted_at === null)
      .map((row) => row.ebook_id),
  )

  const bookProgressGroups = new Map<string, OnlineBookProgressRow[]>()
  for (const row of input.bookProgress) {
    const group = bookProgressGroups.get(row.ebook_id) ?? []
    group.push(row)
    bookProgressGroups.set(row.ebook_id, group)
  }

  const chapterPctById = new Map<string, number>()
  const chapterProgressGroups = new Map<string, OnlineChapterProgressRow[]>()
  for (const row of input.chapterProgress) {
    const prev = chapterPctById.get(row.chapter_id) ?? 0
    chapterPctById.set(row.chapter_id, Math.max(prev, Number(row.completion_pct ?? 0)))
    chapterProgressGroups.set(row.ebook_id, [...(chapterProgressGroups.get(row.ebook_id) ?? []), row])
  }

  const statsByChapter = computeExerciseStatsByChapter(
    input.chapters.map((row) => ({ id: row.id, publishedRevisionId: row.published_revision_id })),
    input.answerStats ?? [],
  )
  const chaptersByBook = new Map<string, EbookChapterState[]>()
  const readableIdsByBook = new Map<string, Set<string>>()
  for (const row of input.chapters) {
    const list = chaptersByBook.get(row.ebook_id) ?? []
    const stats = statsByChapter.get(row.id)
    list.push({
      id: row.id,
      ebookId: row.ebook_id,
      publishedRevisionId: row.published_revision_id,
      completionPct: chapterPctById.get(row.id) ?? 0,
      exerciseChecked: stats?.exerciseChecked ?? 0,
      exerciseTotal: stats?.exerciseTotal ?? 0,
    })
    chaptersByBook.set(row.ebook_id, list)
    const readable = readableIdsByBook.get(row.ebook_id) ?? new Set<string>()
    if (row.published_revision_id !== null) readable.add(row.id)
    readableIdsByBook.set(row.ebook_id, readable)
  }

  const books = input.books
    .map((row) => {
      const parentSeries = seriesById.get(row.series_id)
      const chapters = chaptersByBook.get(row.id) ?? []
      const completionPct = computeBookCompletionPct(chapters)
      const resume = resolveOnlineResumeEvent(
        bookProgressGroups.get(row.id) ?? [],
        chapterProgressGroups.get(row.id) ?? [],
        readableIdsByBook.get(row.id) ?? new Set<string>(),
      )
      return {
        sortOrder: parentSeries ? Number(parentSeries.sort_order) : 9999,
        summary: buildBookSummary(
          row,
          parentSeries?.title ?? '',
          chapters.length,
          inLibrarySet.has(row.id),
          completionPct,
          resume,
          sumBookExerciseStats(chapters),
        ),
      }
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.summary.title.localeCompare(b.summary.title))
    .map((entry) => entry.summary)

  const visibleBookIds = new Set(input.books.map((row) => row.id))
  const chapters = [...chaptersByBook.entries()]
    .filter(([ebookId]) => visibleBookIds.has(ebookId))
    .flatMap(([, list]) => list)
  return { series: seriesRows.map(mapSeriesSummary), books, chapters }
}
