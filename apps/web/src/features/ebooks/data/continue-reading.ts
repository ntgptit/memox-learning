import { queryAll, type SqlReader } from '@/infrastructure/powersync/sql-statement'

import type { ContinueReadingEbook } from '../domain/continue-ebook-model'
import { selectContinueReadingEbooks } from './statements'

export type { ContinueReadingEbook }

export const CONTINUE_EBOOK_TABLES = [
  'ebooks',
  'ebook_series',
  'ebook_chapters',
  'user_ebook_book_progress',
  'user_ebook_chapter_progress',
] as const

export const CONTINUE_EBOOK_LIMIT = 4

export async function readContinueEbooks(
  database: SqlReader,
  limit: number = CONTINUE_EBOOK_LIMIT,
): Promise<ContinueReadingEbook[]> {
  const rows = await queryAll(database, selectContinueReadingEbooks, [limit])
  return rows.map((row) => ({
    ebookId: row.ebook_id,
    title: row.title,
    seriesTitle: row.series_title,
    level: row.level,
    coverMediaId: row.cover_media_id,
    chapterId: row.chapter_id,
    chapterNumber: Number(row.chapter_number),
    chapterTitle: row.chapter_title,
    chapterCount: Number(row.chapter_count),
    completionPct: Number(row.completion_pct ?? 0),
    readAt: row.read_stamp ?? '',
    firstChapterId: row.first_chapter_id,
    isFinished: Number(row.is_finished) === 1,
  }))
}
