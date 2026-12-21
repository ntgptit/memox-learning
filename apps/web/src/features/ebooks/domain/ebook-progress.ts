import type { EbookAnswerState } from '@memox/ebook-templates/renderer'
import { isExerciseBlock, type EbookAnswerValue, type EbookChapterDocument } from '@memox/ebook-templates/schema'

import { computeAnchorCompletionPct } from './reading-anchor'

export interface StoredEbookAnswerRow {
  blockId: string
  itemId: string
  exerciseVersion: number
  answerJson: string
  isChecked: boolean
  clientEventAt: string
  deletedAt: string | null
}

export function ebookAnswerRowId(
  userId: string,
  chapterId: string,
  blockId: string,
  itemId: string,
  exerciseVersion: number,
): string {
  return `${userId}:${chapterId}:${blockId}:${itemId}:${String(exerciseVersion)}`
}

export function ebookLibraryRowId(userId: string, ebookId: string): string {
  return `${userId}:${ebookId}`
}

export function ebookBookProgressRowId(userId: string, ebookId: string): string {
  return `${userId}:${ebookId}`
}

export function ebookChapterProgressRowId(userId: string, chapterId: string): string {
  return `${userId}:${chapterId}`
}

export function extractExerciseVersions(document: EbookChapterDocument): ReadonlyMap<string, number> {
  const map = new Map<string, number>()
  for (const page of document.pages) {
    for (const block of page.blocks) {
      if (isExerciseBlock(block)) {
        map.set(block.blockId, block.exerciseVersion)
      }
    }
  }
  return map
}

export function parseTimestampMs(iso: string | null | undefined): number {
  if (iso === null || iso === undefined || iso.length === 0) return 0
  const parsed = Date.parse(iso)
  return Number.isNaN(parsed) ? 0 : parsed
}

export function answerEventMs(row: Pick<StoredEbookAnswerRow, 'clientEventAt' | 'deletedAt'>): number {
  const eventMs = parseTimestampMs(row.clientEventAt)
  if (row.deletedAt === null) return eventMs
  return Math.max(eventMs, parseTimestampMs(row.deletedAt))
}

export interface AnswerEventStamp {
  ms: number
  deleted: boolean
}

export function answerEventStamp(row: Pick<StoredEbookAnswerRow, 'clientEventAt' | 'deletedAt'>): AnswerEventStamp {
  return { ms: answerEventMs(row), deleted: row.deletedAt !== null }
}

export function compareAnswerEvents(a: AnswerEventStamp, b: AnswerEventStamp): number {
  if (a.ms !== b.ms) return a.ms - b.ms
  if (a.deleted === b.deleted) return 0
  return a.deleted ? 1 : -1
}

export function parseAnswerValue(raw: string): EbookAnswerValue | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed !== 'object' || parsed === null || !('kind' in parsed)) return null
    return parsed as EbookAnswerValue
  } catch {
    return null
  }
}

export function mergeRevisionAnswers(
  rows: readonly StoredEbookAnswerRow[],
  document: EbookChapterDocument,
): Record<string, EbookAnswerState> {
  const versions = extractExerciseVersions(document)
  const chosen = new Map<
    string,
    { row: StoredEbookAnswerRow; value: EbookAnswerValue | null; matchesCurrent: boolean; eventMs: number }
  >()

  for (const row of rows) {
    const value = row.deletedAt === null ? parseAnswerValue(row.answerJson) : null
    if (row.deletedAt === null && value === null) continue
    const key = `${row.blockId}:${row.itemId}`
    const currentVersion = versions.get(row.blockId)
    const matchesCurrent = currentVersion === undefined || row.exerciseVersion === currentVersion
    const eventMs = answerEventMs(row)
    const existing = chosen.get(key)
    if (existing === undefined) {
      chosen.set(key, { row, value, matchesCurrent, eventMs })
      continue
    }
    if (matchesCurrent && !existing.matchesCurrent) {
      chosen.set(key, { row, value, matchesCurrent, eventMs })
      continue
    }
    if (matchesCurrent === existing.matchesCurrent && eventMs >= existing.eventMs) {
      chosen.set(key, { row, value, matchesCurrent, eventMs })
    }
  }

  const result: Record<string, EbookAnswerState> = {}
  for (const [key, entry] of chosen.entries()) {
    if (entry.row.deletedAt !== null || entry.value === null) continue
    result[key] = {
      value: entry.value,
      exerciseVersion: entry.row.exerciseVersion,
      checked: entry.row.isChecked,
      outdated: !entry.matchesCurrent,
    }
  }
  return result
}

export function computeChapterCompletion(
  blockPosition: number,
  totalBlocks: number,
  previousPct: number | null = null,
): number {
  const current = computeAnchorCompletionPct(blockPosition, totalBlocks)
  const prior = previousPct === null || !Number.isFinite(previousPct) ? 0 : Math.min(100, Math.max(0, Math.round(previousPct)))
  return Math.max(prior, current)
}

function clampChapterPct(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
}

function isChapterReadingFinished(chapter: { completionPct: number }): boolean {
  return clampChapterPct(chapter.completionPct) >= 100
}

export function isBookFinished(
  chapters: readonly { completionPct: number; exerciseChecked?: number; exerciseTotal?: number }[],
): boolean {
  return (
    chapters.length > 0 &&
    chapters.every((ch) => {
      if (!isChapterReadingFinished(ch)) return false
      const total = Math.max(0, Math.trunc(ch.exerciseTotal ?? 0))
      if (total === 0) return true
      return Math.max(0, Math.trunc(ch.exerciseChecked ?? 0)) >= total
    })
  )
}

export function computeBookCompletionPct(chapters: readonly { completionPct: number }[]): number {
  if (chapters.length === 0) return 0
  if (chapters.every(isChapterReadingFinished)) return 100
  const total = chapters.reduce((sum, ch) => sum + clampChapterPct(ch.completionPct), 0)
  return Math.min(99, Math.round(total / chapters.length))
}
