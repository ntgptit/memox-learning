import type { PracticeExerciseItem } from '@memox/ebook-templates/schema'

import {
  computeChapterExerciseStats,
  extractPracticeItemsFromDocument,
  type ChapterExerciseStats,
  type ExerciseAnswerStatRow,
} from '../domain/ebook-exercise-progress'

const STORAGE_KEY = 'memox.ebook.exerciseIndex.v1'
const MAX_CACHED_REVISIONS = 500

type CompactItem = readonly [blockId: string, itemId: string, exerciseVersion: number]

const memoryCache = new Map<string, readonly PracticeExerciseItem[]>()
let hydrated = false

function decodeCompact(raw: unknown): PracticeExerciseItem[] | null {
  if (!Array.isArray(raw)) return null
  const out: PracticeExerciseItem[] = []
  for (const entry of raw) {
    if (!Array.isArray(entry) || entry.length !== 3) return null
    const [blockId, itemId, exerciseVersion] = entry as unknown[]
    if (typeof blockId !== 'string' || typeof itemId !== 'string' || typeof exerciseVersion !== 'number') return null
    out.push({ blockId, itemId, exerciseVersion })
  }
  return out
}

function hydrateFromStorage(): void {
  if (hydrated) return
  hydrated = true
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed !== 'object' || parsed === null) return
    for (const [revId, entries] of Object.entries(parsed as Record<string, unknown>)) {
      const items = decodeCompact(entries)
      if (items !== null) memoryCache.set(revId, items)
    }
  } catch {
    return
  }
}

function flushToStorage(): void {
  if (typeof window === 'undefined') return
  try {
    const keys = [...memoryCache.keys()]
    const kept = keys.length > MAX_CACHED_REVISIONS ? keys.slice(keys.length - MAX_CACHED_REVISIONS) : keys
    const out: Record<string, CompactItem[]> = {}
    for (const revId of kept) {
      const items = memoryCache.get(revId)
      if (items !== undefined) {
        out[revId] = items.map((item) => [item.blockId, item.itemId, item.exerciseVersion])
      }
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(out))
  } catch {
    return
  }
}

export function readCachedPracticeItems(revisionId: string | null | undefined): readonly PracticeExerciseItem[] | null {
  if (typeof revisionId !== 'string' || revisionId.length === 0) return null
  hydrateFromStorage()
  return memoryCache.get(revisionId) ?? null
}

export function indexRevisionDocument(revisionId: string, rawDocument: unknown): readonly PracticeExerciseItem[] {
  hydrateFromStorage()
  const existing = memoryCache.get(revisionId)
  if (existing !== undefined) return existing
  const isMeaningful =
    typeof rawDocument === 'string'
      ? rawDocument.trim().length > 2
      : typeof rawDocument === 'object' && rawDocument !== null && Object.keys(rawDocument as Record<string, unknown>).length > 0
  if (!isMeaningful) return []
  const items = extractPracticeItemsFromDocument(rawDocument)
  memoryCache.set(revisionId, items)
  flushToStorage()
  return items
}

export function computeExerciseStatsByChapter(
  chapters: readonly { id: string; publishedRevisionId: string | null }[],
  answerRows: readonly ExerciseAnswerStatRow[],
): Map<string, ChapterExerciseStats> {
  const answersByChapter = new Map<string, ExerciseAnswerStatRow[]>()
  for (const row of answerRows) {
    const list = answersByChapter.get(row.chapterId)
    if (list === undefined) answersByChapter.set(row.chapterId, [row])
    else list.push(row)
  }
  const result = new Map<string, ChapterExerciseStats>()
  for (const chapter of chapters) {
    const items = readCachedPracticeItems(chapter.publishedRevisionId)
    if (items === null) continue
    result.set(chapter.id, computeChapterExerciseStats(items, answersByChapter.get(chapter.id) ?? []))
  }
  return result
}
