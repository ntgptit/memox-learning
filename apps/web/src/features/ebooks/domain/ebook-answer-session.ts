import type { EbookAnswerState } from '@memox/ebook-templates/renderer'
import {
  collectPageMaterialBlocks,
  collectReplayCues,
  gradeExerciseBlock,
  isExerciseBlock,
  type EbookAnswerValue,
  type EbookChapterDocument,
  type EbookExerciseBlock,
  type EbookPageModel,
} from '@memox/ebook-templates/schema'

import {
  answerEventStamp,
  compareAnswerEvents,
  parseAnswerValue,
  type AnswerEventStamp,
  type StoredEbookAnswerRow,
} from './ebook-progress'

export interface SessionAnswerEntry {
  blockId: string
  itemId: string
  exerciseVersion: number
  state: EbookAnswerState | null
  eventMs: number
}

export interface SessionAnswerBag {
  scopeKey: string
  map: Record<string, SessionAnswerEntry>
}

export interface StoredAnswerTimings {
  bySessionKey: ReadonlyMap<string, AnswerEventStamp>
  maxMs: number
}

export interface ResetAnswerTarget {
  itemId: string
  exerciseVersion: number
  value: EbookAnswerValue
}

export interface GradedAnswerSnapshot {
  itemId: string
  value: EbookAnswerValue
  isCorrect: boolean | null
}

export function answerSessionKey(blockId: string, itemId: string, exerciseVersion: number): string {
  return `${blockId}:${itemId}:${String(exerciseVersion)}`
}

export function nextMonotonicTimestamp(prevMs: number, nowMs: number = Date.now()): { ms: number; iso: string } {
  const nextMs = Math.max(nowMs, prevMs + 1)
  return { ms: nextMs, iso: new Date(nextMs).toISOString() }
}

export function computeStoredAnswerTimings(rows: readonly StoredEbookAnswerRow[]): StoredAnswerTimings {
  const bySessionKey = new Map<string, AnswerEventStamp>()
  let maxMs = 0
  for (const row of rows) {
    const stamp = answerEventStamp(row)
    if (stamp.ms > maxMs) maxMs = stamp.ms
    const key = answerSessionKey(row.blockId, row.itemId, row.exerciseVersion)
    const prev = bySessionKey.get(key)
    if (prev === undefined || compareAnswerEvents(stamp, prev) > 0) bySessionKey.set(key, stamp)
  }
  return { bySessionKey, maxMs }
}

export function overlaySessionAnswers(
  storedMerged: Readonly<Record<string, EbookAnswerState>>,
  storedTimings: StoredAnswerTimings,
  sessionMap: Readonly<Record<string, SessionAnswerEntry>>,
  currentVersions?: ReadonlyMap<string, number>,
): Record<string, EbookAnswerState> {
  const merged: Record<string, EbookAnswerState> = { ...storedMerged }
  const appliedByItemKey = new Map<string, AnswerEventStamp>()

  for (const [sessionKey, entry] of Object.entries(sessionMap)) {
    const currentVersion = currentVersions?.get(entry.blockId)
    if (currentVersion !== undefined && currentVersion !== entry.exerciseVersion) continue
    const entryStamp: AnswerEventStamp = { ms: entry.eventMs, deleted: entry.state === null }
    const storedStamp = storedTimings.bySessionKey.get(sessionKey)
    if (storedStamp !== undefined && compareAnswerEvents(storedStamp, entryStamp) > 0) continue

    const itemKey = `${entry.blockId}:${entry.itemId}`
    const prevApplied = appliedByItemKey.get(itemKey)
    if (prevApplied !== undefined && compareAnswerEvents(entryStamp, prevApplied) < 0) continue
    appliedByItemKey.set(itemKey, entryStamp)

    if (entry.state === null) {
      const current = merged[itemKey]
      if (current === undefined || current.exerciseVersion === entry.exerciseVersion) {
        delete merged[itemKey]
      }
    } else {
      merged[itemKey] = entry.state
    }
  }

  return merged
}

export function isBlankAnswer(value: EbookAnswerValue): boolean {
  switch (value.kind) {
    case 'text':
      return value.value.trim().length === 0
    case 'choice':
    case 'order':
      return value.optionIds.length === 0
    case 'match':
      return value.optionId === null || value.optionId.length === 0
  }
}

const UNCHECKABLE_STATUSES = new Set(['unanswered', 'unavailable_media'])

function findExerciseBlockWithPage(
  document: EbookChapterDocument | null,
  blockId: string,
): { block: EbookExerciseBlock; page: EbookPageModel } | null {
  if (document === null) return null
  for (const page of document.pages) {
    for (const block of page.blocks) {
      if (block.blockId === blockId && isExerciseBlock(block)) return { block, page }
    }
  }
  return null
}

export function gradeAnsweredBlockItems(
  document: EbookChapterDocument | null,
  blockId: string,
  exerciseVersion: number,
  answers: Readonly<Record<string, EbookAnswerState>>,
  mediaContext: {
    availableMediaAssetIds?: ReadonlySet<string>
    availableTrackKeys?: ReadonlySet<string>
  },
): GradedAnswerSnapshot[] {
  const prefix = `${blockId}:`
  const byItem: Record<string, EbookAnswerValue> = {}
  for (const [key, entry] of Object.entries(answers)) {
    if (!key.startsWith(prefix)) continue
    if (entry.outdated || entry.exerciseVersion !== exerciseVersion) continue
    byItem[key.slice(prefix.length)] = entry.value
  }
  const itemIds = Object.keys(byItem).filter((itemId) => !isBlankAnswer(byItem[itemId] as EbookAnswerValue))
  if (itemIds.length === 0) return []
  const found = findExerciseBlockWithPage(document, blockId)
  if (document === null || found === null) {
    return itemIds.map((itemId) => ({
      itemId,
      value: byItem[itemId] as EbookAnswerValue,
      isCorrect: null,
    }))
  }
  const graded = gradeExerciseBlock(found.block, byItem, {
    ...mediaContext,
    replayCues: collectReplayCues(document),
    materialBlocksById: collectPageMaterialBlocks(found.page),
  })
  const statusByItemId = new Map(graded.items.map((item) => [item.itemId, item.status]))
  return itemIds
    .filter((itemId) => !UNCHECKABLE_STATUSES.has(statusByItemId.get(itemId) ?? 'unanswered'))
    .map((itemId) => {
      const status = statusByItemId.get(itemId)
      return {
        itemId,
        value: byItem[itemId] as EbookAnswerValue,
        isCorrect: status === 'correct' ? true : status === 'incorrect' ? false : null,
      }
    })
}

export function collectBlockResetTargets(
  blockId: string,
  exerciseVersion: number,
  answers: Readonly<Record<string, EbookAnswerState>>,
  storedRows: readonly StoredEbookAnswerRow[],
): ResetAnswerTarget[] {
  const prefix = `${blockId}:`
  const byKey = new Map<string, ResetAnswerTarget>()

  for (const [key, entry] of Object.entries(answers)) {
    if (!key.startsWith(prefix) || entry.exerciseVersion !== exerciseVersion) continue
    const itemId = key.slice(prefix.length)
    byKey.set(`${itemId}:${String(entry.exerciseVersion)}`, {
      itemId,
      exerciseVersion: entry.exerciseVersion,
      value: entry.value,
    })
  }

  for (const row of storedRows) {
    if (row.blockId !== blockId || row.deletedAt !== null || row.exerciseVersion !== exerciseVersion) continue
    const dedupeKey = `${row.itemId}:${String(row.exerciseVersion)}`
    if (byKey.has(dedupeKey)) continue
    const value = parseAnswerValue(row.answerJson)
    if (value === null) continue
    byKey.set(dedupeKey, {
      itemId: row.itemId,
      exerciseVersion: row.exerciseVersion,
      value,
    })
  }

  return [...byKey.values()]
}

export function selectRollbackEntries(
  current: SessionAnswerBag,
  scopeKey: string,
  entries: readonly SessionAnswerEntry[],
  eventMs: number,
): SessionAnswerEntry[] {
  if (current.scopeKey !== scopeKey) return []
  return entries.filter(
    (entry) => current.map[answerSessionKey(entry.blockId, entry.itemId, entry.exerciseVersion)]?.eventMs === eventMs,
  )
}
