import type { SupabaseClient } from '@supabase/supabase-js'

import { jsonIds, queryAll } from '@/infrastructure/powersync/sql-statement'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { ChapterExerciseStats, ExerciseAnswerStatRow } from '../domain/ebook-exercise-progress'

import {
  computeExerciseStatsByChapter,
  indexRevisionDocument,
  readCachedPracticeItems,
} from './ebook-exercise-index-cache'
import {
  selectEbookAnswerStats,
  selectEbookRevisionDocuments,
  type EbookAnswerStatRow,
} from './statements'

type Reader = Pick<SqlExecutor, 'getAll'>

export const ONLINE_ANSWER_STAT_SELECT =
  'chapter_id, block_id, item_id, exercise_version, is_checked, client_event_at, deleted_at'

export interface OnlineAnswerStatRow {
  chapter_id: string
  block_id: string
  item_id: string
  exercise_version: number
  is_checked: boolean
  client_event_at: string
  deleted_at: string | null
}

export function mapOnlineAnswerStat(row: OnlineAnswerStatRow): ExerciseAnswerStatRow {
  return {
    chapterId: row.chapter_id,
    blockId: row.block_id,
    itemId: row.item_id,
    exerciseVersion: Number(row.exercise_version),
    isChecked: Boolean(row.is_checked),
    clientEventAt: row.client_event_at,
    deletedAt: row.deleted_at,
  }
}

function mapLocalAnswerStat(row: EbookAnswerStatRow): ExerciseAnswerStatRow {
  return {
    chapterId: row.chapter_id,
    blockId: row.block_id,
    itemId: row.item_id,
    exerciseVersion: Number(row.exercise_version),
    isChecked: row.is_checked === 1,
    clientEventAt: row.client_event_at,
    deletedAt: row.deleted_at,
  }
}

export async function readLocalExerciseStats(
  database: Reader,
  ebookId: string | null,
  chapters: readonly { id: string; publishedRevisionId: string | null }[],
): Promise<Map<string, ChapterExerciseStats>> {
  const unindexedRevisionIds = chapters
    .map((chapter) => chapter.publishedRevisionId)
    .filter((id): id is string => id !== null && readCachedPracticeItems(id) === null)
  const [revisionRows, answerRows] = await Promise.all([
    unindexedRevisionIds.length === 0 ? [] : queryAll(database, selectEbookRevisionDocuments, [jsonIds(unindexedRevisionIds)]),
    queryAll(database, selectEbookAnswerStats, [ebookId]),
  ])
  for (const rev of revisionRows) indexRevisionDocument(rev.id, rev.document_json)
  return computeExerciseStatsByChapter(chapters, answerRows.map(mapLocalAnswerStat))
}

export async function resolveOnlineDetailExerciseStats(
  client: SupabaseClient,
  ebookId: string,
  chapters: readonly { id: string; published_revision_id: string | null }[],
  rawAnswers: readonly OnlineAnswerStatRow[],
): Promise<Map<string, ChapterExerciseStats>> {
  const missingRevIds = new Set(
    chapters
      .map((row) => row.published_revision_id)
      .filter((id): id is string => id !== null && readCachedPracticeItems(id) === null),
  )
  if (missingRevIds.size > 0) {
    const revRes = await client
      .from('ebook_chapter_revisions')
      .select('id, chapter_id, document_json')
      .eq('ebook_id', ebookId)
    if (!revRes.error) {
      for (const rev of (revRes.data ?? []) as Array<{ id: string; document_json: unknown }>) {
        if (missingRevIds.has(rev.id)) indexRevisionDocument(rev.id, rev.document_json)
      }
    }
  }
  return computeExerciseStatsByChapter(
    chapters.map((row) => ({ id: row.id, publishedRevisionId: row.published_revision_id })),
    rawAnswers.map(mapOnlineAnswerStat),
  )
}
