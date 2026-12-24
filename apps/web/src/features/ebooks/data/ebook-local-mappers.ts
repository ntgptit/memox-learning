import { parseTitleTranslations } from '../domain/chapter-title'
import type { ChapterExerciseStats } from '../domain/ebook-exercise-progress'
import type {
  EbookChapterProgress,
  EbookChapterSummary,
  EbookSummary,
} from '../domain/ebook-models'
import type { StoredEbookAnswerRow } from '../domain/ebook-progress'

import type {
  EbookAnswerRow,
  EbookCatalogueRow,
  EbookChapterProgressRow,
  EbookChapterRow,
} from './statements'

export function mapLocalSummary(
  row: EbookCatalogueRow,
  downloadedOnDevice: boolean,
  stats?: ChapterExerciseStats,
): EbookSummary {
  return {
    id: row.id,
    seriesId: row.series_id,
    seriesTitle: row.series_title,
    slug: row.slug,
    title: row.title,
    level: row.level,
    templateKey: row.template_key,
    fidelityTier: row.fidelity_tier,
    sourceLanguageId: row.source_language_id,
    coverMediaId: row.cover_media_id,
    chapterCount: Number(row.chapter_count),
    inLibrary: row.in_library === 1,
    downloadedOnDevice,
    lastChapterId: row.last_chapter_id,
    lastReadAt: row.last_read_at,
    completionPct: Number(row.completion_pct ?? 0),
    exerciseChecked: stats?.exerciseChecked ?? 0,
    exerciseTotal: stats?.exerciseTotal ?? 0,
  }
}

export function mapLocalChapter(row: EbookChapterRow, stats?: ChapterExerciseStats): EbookChapterSummary {
  return {
    id: row.id,
    ebookId: row.ebook_id,
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    titleTranslations: parseTitleTranslations(row.title_translations),
    pageLabelRange: row.page_label_range,
    publishedRevisionId: row.published_revision_id,
    estimatedSizeBytes: row.estimated_size_bytes === null ? null : Number(row.estimated_size_bytes),
    completionPct: Number(row.completion_pct ?? 0),
    exerciseChecked: stats?.exerciseChecked ?? 0,
    exerciseTotal: stats?.exerciseTotal ?? 0,
    lastReadAt: row.last_read_at,
  }
}

export function mapLocalChapterProgress(row: EbookChapterProgressRow): EbookChapterProgress {
  return {
    chapterId: row.chapter_id,
    revisionId: row.revision_id,
    pageId: row.page_id,
    blockId: row.block_id,
    charOffset: Number(row.char_offset ?? 0),
    blockPosition: row.block_position === null ? null : Number(row.block_position),
    completionPct: Number(row.completion_pct ?? 0),
    readAt: row.read_at,
  }
}

export function mapLocalStoredAnswer(row: EbookAnswerRow): StoredEbookAnswerRow {
  return {
    blockId: row.block_id,
    itemId: row.item_id,
    exerciseVersion: Number(row.exercise_version),
    answerJson: row.answer_json,
    isChecked: row.is_checked === 1,
    clientEventAt: row.client_event_at,
    deletedAt: row.deleted_at,
  }
}
