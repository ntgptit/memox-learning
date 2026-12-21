import {
  collectPracticeExerciseItems,
  migrateEbookDocument,
  type PracticeExerciseItem,
} from '@memox/ebook-templates/schema'

import { answerEventStamp, compareAnswerEvents } from './ebook-progress'

export interface ExerciseAnswerStatRow {
  chapterId: string
  blockId: string
  itemId: string
  exerciseVersion: number
  isChecked: boolean
  clientEventAt: string
  deletedAt: string | null
}

export interface ChapterExerciseStats {
  exerciseChecked: number
  exerciseTotal: number
}

export interface ChapterCompletionLike {
  completionPct: number
  exerciseChecked?: number
  exerciseTotal?: number
}

export function extractPracticeItemsFromDocument(raw: unknown): PracticeExerciseItem[] {
  let parsed: unknown = raw
  if (typeof raw === 'string') {
    if (raw.trim().length <= 2) return []
    try {
      parsed = JSON.parse(raw) as unknown
    } catch {
      return []
    }
  }
  if (typeof parsed !== 'object' || parsed === null) return []
  const migrated = migrateEbookDocument(parsed, { tolerateUnknownBlocks: true })
  if (!migrated.ok) return []
  return collectPracticeExerciseItems(migrated.document)
}

export function computeChapterExerciseStats(
  items: readonly PracticeExerciseItem[],
  answerRows: readonly ExerciseAnswerStatRow[],
): ChapterExerciseStats {
  if (items.length === 0) return { exerciseChecked: 0, exerciseTotal: 0 }
  const latestByKey = new Map<string, ExerciseAnswerStatRow>()
  for (const row of answerRows) {
    const key = `${row.blockId}:${row.itemId}:${String(row.exerciseVersion)}`
    const prev = latestByKey.get(key)
    if (prev === undefined || compareAnswerEvents(answerEventStamp(row), answerEventStamp(prev)) >= 0) {
      latestByKey.set(key, row)
    }
  }
  let checked = 0
  for (const item of items) {
    const key = `${item.blockId}:${item.itemId}:${String(item.exerciseVersion)}`
    const latest = latestByKey.get(key)
    if (latest !== undefined && latest.deletedAt === null && latest.isChecked) {
      checked += 1
    }
  }
  return { exerciseChecked: checked, exerciseTotal: items.length }
}

export function isChapterFinished(chapter: ChapterCompletionLike): boolean {
  const reading = Number.isFinite(chapter.completionPct) ? Math.min(100, Math.max(0, chapter.completionPct)) : 0
  if (reading < 100) return false
  const total = Math.max(0, Math.trunc(chapter.exerciseTotal ?? 0))
  if (total === 0) return true
  const checked = Math.max(0, Math.trunc(chapter.exerciseChecked ?? 0))
  return checked >= total
}

export function sumBookExerciseStats(
  chapters: readonly Pick<ChapterCompletionLike, 'exerciseChecked' | 'exerciseTotal'>[],
): ChapterExerciseStats {
  let exerciseChecked = 0
  let exerciseTotal = 0
  for (const ch of chapters) {
    const total = Math.max(0, Math.trunc(ch.exerciseTotal ?? 0))
    const checked = Math.min(total, Math.max(0, Math.trunc(ch.exerciseChecked ?? 0)))
    exerciseTotal += total
    exerciseChecked += checked
  }
  return { exerciseChecked, exerciseTotal }
}

export function computeBookExercisePct(checked: number, total: number): number {
  if (total <= 0) return 0
  if (checked >= total) return 100
  return Math.min(99, Math.max(0, Math.round((checked / total) * 100)))
}
