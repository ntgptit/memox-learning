import type { EbookAnswerValue } from '@memox/ebook-templates/schema'

import { execute, jsonIds, queryOptional } from '@/infrastructure/powersync/sql-statement'
import { newId } from '@/shared/lib/ids'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import {
  answerEventStamp,
  compareAnswerEvents,
  ebookAnswerRowId,
  ebookBookProgressRowId,
  ebookChapterProgressRowId,
  ebookLibraryRowId,
} from '../domain/ebook-progress'

import {
  insertEbookAnswer,
  insertEbookAnswerTombstone,
  insertEbookBookProgress,
  insertEbookChapterProgress,
  insertEbookLibraryEntry,
  selectEbookAnswerById,
  selectEbookBookProgress,
  selectEbookChapterProgress,
  selectEbookLibraryEntry,
  updateEbookAnswer,
  updateEbookBlockAnswersChecked,
  updateEbookBlockAnswersTombstone,
  updateEbookBookProgress,
  updateEbookChapterProgress,
  updateEbookLibraryEntry,
} from './statements'

type TransactionalWriter = Pick<SqlDatabase, 'writeTransaction'>

function isStoredEventNewer(
  existing: { client_event_at: string | null; deleted_at: string | null },
  incomingAt: string,
  incomingDeleted: boolean,
): boolean {
  const stored = answerEventStamp({ clientEventAt: existing.client_event_at ?? '', deletedAt: existing.deleted_at })
  return compareAnswerEvents(stored, answerEventStamp({ clientEventAt: incomingAt, deletedAt: incomingDeleted ? incomingAt : null })) > 0
}

export async function addEbookToLibrary(
  database: TransactionalWriter,
  userId: string,
  ebookId: string,
  now: string = new Date().toISOString(),
): Promise<void> {
  await database.writeTransaction(async (tx) => {
    const existing = await queryOptional(tx, selectEbookLibraryEntry, [ebookId])
    if (existing === null) {
      await execute(tx, insertEbookLibraryEntry, [ebookLibraryRowId(userId, ebookId), userId, ebookId, now])
      return
    }
    if (existing.deleted_at === null) return
    await execute(tx, updateEbookLibraryEntry, [existing.id, null, now])
  })
}

export async function removeEbookFromLibrary(
  database: TransactionalWriter,
  ebookId: string,
  now: string = new Date().toISOString(),
): Promise<void> {
  await database.writeTransaction(async (tx) => {
    const existing = await queryOptional(tx, selectEbookLibraryEntry, [ebookId])
    if (existing === null || existing.deleted_at !== null) return
    await execute(tx, updateEbookLibraryEntry, [existing.id, now, now])
  })
}

export interface SaveReadingAnchorParams {
  userId: string
  ebookId: string
  chapterId: string
  revisionId: string | null
  pageId: string | null
  blockId: string | null
  charOffset: number
  blockPosition: number
  completionPct: number
  now?: string
}

export async function saveEbookReadingAnchor(
  database: TransactionalWriter,
  params: SaveReadingAnchorParams,
): Promise<void> {
  const now = params.now ?? new Date().toISOString()
  await database.writeTransaction(async (tx) => {
    const chapterRow = await queryOptional(tx, selectEbookChapterProgress, [params.chapterId])
    if (chapterRow === null) {
      await execute(tx, insertEbookChapterProgress, [
        ebookChapterProgressRowId(params.userId, params.chapterId),
        params.userId,
        params.ebookId,
        params.chapterId,
        params.revisionId,
        params.pageId,
        params.blockId,
        params.charOffset,
        params.blockPosition,
        params.completionPct,
        now,
        now,
      ])
    } else {
      await execute(tx, updateEbookChapterProgress, [
        chapterRow.id,
        params.revisionId,
        params.pageId,
        params.blockId,
        params.charOffset,
        params.blockPosition,
        params.completionPct,
        now,
        now,
      ])
    }

    const bookRow = await queryOptional(tx, selectEbookBookProgress, [params.ebookId])
    if (bookRow === null) {
      await execute(tx, insertEbookBookProgress, [
        ebookBookProgressRowId(params.userId, params.ebookId),
        params.userId,
        params.ebookId,
        params.chapterId,
        params.pageId,
        params.blockId,
        now,
        now,
      ])
      return
    }
    await execute(tx, updateEbookBookProgress, [bookRow.id, params.chapterId, params.pageId, params.blockId, now, now])
  })
}

export interface SaveEbookAnswerParams {
  userId: string
  ebookId: string
  chapterId: string
  revisionId: string
  exerciseVersion: number
  blockId: string
  itemId: string
  value: EbookAnswerValue
  isChecked: boolean
  isCorrect: boolean | null
  now?: string
  clientEventId?: string
}

export async function saveEbookAnswer(
  database: TransactionalWriter,
  params: SaveEbookAnswerParams,
): Promise<string> {
  const now = params.now ?? new Date().toISOString()
  const clientEventId = params.clientEventId ?? newId()
  const rowId = ebookAnswerRowId(params.userId, params.chapterId, params.blockId, params.itemId, params.exerciseVersion)
  const answerJson = JSON.stringify(params.value)
  const isChecked = params.isChecked ? 1 : 0
  const isCorrect = params.isCorrect === null ? null : params.isCorrect ? 1 : 0
  await database.writeTransaction(async (tx) => {
    const existing = await queryOptional(tx, selectEbookAnswerById, [rowId])
    if (existing === null) {
      await execute(tx, insertEbookAnswer, [
        rowId,
        params.userId,
        params.ebookId,
        params.chapterId,
        params.revisionId,
        params.exerciseVersion,
        params.blockId,
        params.itemId,
        answerJson,
        isChecked,
        isCorrect,
        now,
        clientEventId,
      ])
      return
    }
    if (isStoredEventNewer(existing, now, false)) return
    await execute(tx, updateEbookAnswer, [rowId, params.revisionId, answerJson, isChecked, isCorrect, now, clientEventId])
  })
  return rowId
}

export interface CheckedItemGrade {
  itemId: string
  isCorrect: boolean | null
  value?: EbookAnswerValue
}

export interface MarkEbookBlockCheckedParams {
  userId?: string
  ebookId?: string
  chapterId: string
  revisionId?: string
  blockId: string
  exerciseVersion: number
  itemGrades: readonly CheckedItemGrade[]
  now?: string
  clientEventId?: string
}

export async function markEbookBlockChecked(
  database: TransactionalWriter,
  params: MarkEbookBlockCheckedParams,
): Promise<void> {
  const now = params.now ?? new Date().toISOString()
  const clientEventId = params.clientEventId ?? newId()
  await database.writeTransaction(async (tx) => {
    for (const item of params.itemGrades) {
      const isCorrect = item.isCorrect === null ? null : item.isCorrect ? 1 : 0
      if (
        params.userId !== undefined &&
        params.ebookId !== undefined &&
        params.revisionId !== undefined &&
        item.value !== undefined
      ) {
        const rowId = ebookAnswerRowId(
          params.userId,
          params.chapterId,
          params.blockId,
          item.itemId,
          params.exerciseVersion,
        )
        const answerJson = JSON.stringify(item.value)
        const existing = await queryOptional(tx, selectEbookAnswerById, [rowId])
        if (existing === null) {
          await execute(tx, insertEbookAnswer, [
            rowId,
            params.userId,
            params.ebookId,
            params.chapterId,
            params.revisionId,
            params.exerciseVersion,
            params.blockId,
            item.itemId,
            answerJson,
            1,
            isCorrect,
            now,
            clientEventId,
          ])
        } else if (!isStoredEventNewer(existing, now, false)) {
          await execute(tx, updateEbookAnswer, [rowId, params.revisionId, answerJson, 1, isCorrect, now, clientEventId])
        }
        continue
      }
      await execute(tx, updateEbookBlockAnswersChecked, [
        params.chapterId,
        params.blockId,
        params.exerciseVersion,
        item.itemId,
        isCorrect,
        now,
        clientEventId,
      ])
    }
  })
}

export interface TombstoneAnswerSeed {
  userId: string
  ebookId: string
  revisionId: string
  itemId: string
  exerciseVersion: number
  value: EbookAnswerValue
}

export async function tombstoneEbookBlockAnswers(
  database: TransactionalWriter,
  chapterId: string,
  blockId: string,
  now: string = new Date().toISOString(),
  seedItems: readonly TombstoneAnswerSeed[] = [],
  clientEventId: string = newId(),
): Promise<void> {
  await database.writeTransaction(async (tx) => {
    const liveItemIds = new Map<string, { userId: string; exerciseVersion: number; itemIds: string[] }>()
    for (const seed of seedItems) {
      const rowId = ebookAnswerRowId(seed.userId, chapterId, blockId, seed.itemId, seed.exerciseVersion)
      const existing = await queryOptional(tx, selectEbookAnswerById, [rowId])
      if (existing === null) {
        await execute(tx, insertEbookAnswerTombstone, [
          rowId,
          seed.userId,
          seed.ebookId,
          chapterId,
          seed.revisionId,
          seed.exerciseVersion,
          blockId,
          seed.itemId,
          JSON.stringify(seed.value),
          now,
          clientEventId,
        ])
        continue
      }
      if (isStoredEventNewer(existing, now, true)) continue
      const groupKey = `${seed.userId}:${String(seed.exerciseVersion)}`
      const group = liveItemIds.get(groupKey) ?? { userId: seed.userId, exerciseVersion: seed.exerciseVersion, itemIds: [] }
      group.itemIds.push(seed.itemId)
      liveItemIds.set(groupKey, group)
    }
    for (const group of liveItemIds.values()) {
      await execute(tx, updateEbookBlockAnswersTombstone, [
        group.userId,
        chapterId,
        blockId,
        group.exerciseVersion,
        jsonIds(group.itemIds),
        now,
        clientEventId,
      ])
    }
  })
}
