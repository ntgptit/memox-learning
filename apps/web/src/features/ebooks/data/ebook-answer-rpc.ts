import type { SupabaseClient } from '@supabase/supabase-js'
import type { EbookAnswerValue } from '@memox/ebook-templates/schema'

import { isPermanentPostgrestError } from '@/infrastructure/powersync/upload-rejection'
import { parseEbookAnswerEventResult, type EbookAnswerEventResult } from '@/infrastructure/supabase/ebook-answer-result'
import { errorCode } from '@/shared/errors/error-code'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { GradedAnswerSnapshot, ResetAnswerTarget } from '../domain/ebook-answer-session'

import {
  markEbookBlockChecked,
  saveEbookAnswer,
  tombstoneEbookBlockAnswers,
  type TombstoneAnswerSeed,
} from './ebook-writes'

type TransactionalWriter = Pick<SqlDatabase, 'writeTransaction'>

export interface RecordOnlineEbookAnswerInput {
  ebookId: string
  chapterId: string
  revisionId: string
  exerciseVersion: number
  blockId: string
  itemId: string
  value: EbookAnswerValue
  isChecked: boolean
  isCorrect: boolean | null
  clientEventAt: string
  deletedAt: string | null
  clientEventId: string
}

export async function recordOnlineEbookAnswer(
  client: SupabaseClient,
  input: RecordOnlineEbookAnswerInput,
): Promise<EbookAnswerEventResult> {
  const { data, error } = await client.rpc('fc_ebooks_record_answer_event', {
    p_ebook_id: input.ebookId,
    p_chapter_id: input.chapterId,
    p_revision_id: input.revisionId,
    p_exercise_version: input.exerciseVersion,
    p_block_id: input.blockId,
    p_item_id: input.itemId,
    p_answer_json: input.value,
    p_is_checked: input.isChecked,
    p_is_correct: input.isCorrect,
    p_client_event_at: input.clientEventAt,
    p_deleted_at: input.deletedAt,
    p_client_event_id: input.clientEventId,
  })
  if (error) throw error
  return parseEbookAnswerEventResult(data)
}

export type EbookAnswerPersistence = 'server' | 'device' | 'skipped'

export interface EbookAnswerPersistenceTarget {
  offlineStatus: 'online' | 'offline'
  client: SupabaseClient | null
  database: TransactionalWriter | null
  userId: string | null
  onServerError?: (error: unknown) => void
}

export class EbookAnswerSaveError extends Error {
  readonly failedItemIds: readonly string[]
  readonly reason: unknown

  constructor(reason: unknown, failedItemIds: readonly string[]) {
    super(reason instanceof Error ? reason.message : String(reason))
    this.name = 'EbookAnswerSaveError'
    this.reason = reason
    this.failedItemIds = failedItemIds
  }
}

export function failedAnswerItemIds(error: unknown): ReadonlySet<string> | null {
  return error instanceof EbookAnswerSaveError ? new Set(error.failedItemIds) : null
}

function isRejectedByServer(error: unknown): boolean {
  return isPermanentPostgrestError(errorCode(error))
}

async function persistWithFallback<T extends { itemId: string }>(
  target: EbookAnswerPersistenceTarget,
  items: readonly T[],
  writeServerItem: (client: SupabaseClient, item: T) => Promise<unknown>,
  writeDevice: (database: TransactionalWriter, userId: string, items: readonly T[]) => Promise<unknown>,
): Promise<EbookAnswerPersistence> {
  const idsOf = (list: readonly T[]) => list.map((item) => item.itemId)
  const canWriteDevice = target.database !== null && target.userId !== null
  let pending = items
  if (target.offlineStatus === 'online' && target.client !== null) {
    let written = 0
    try {
      for (const item of items) {
        await writeServerItem(target.client, item)
        written += 1
      }
      return 'server'
    } catch (error: unknown) {
      pending = items.slice(written)
      if (!canWriteDevice || isRejectedByServer(error)) throw new EbookAnswerSaveError(error, idsOf(pending))
      target.onServerError?.(error)
    }
  }
  if (target.database === null || target.userId === null) return 'skipped'
  try {
    await writeDevice(target.database, target.userId, pending)
  } catch (error: unknown) {
    throw new EbookAnswerSaveError(error, idsOf(pending))
  }
  return 'device'
}

export interface PersistEbookAnswerInput {
  ebookId: string
  chapterId: string
  revisionId: string
  exerciseVersion: number
  blockId: string
  itemId: string
  value: EbookAnswerValue
  clientEventAt: string
  clientEventId: string
}

export function persistEbookAnswer(
  target: EbookAnswerPersistenceTarget,
  input: PersistEbookAnswerInput,
): Promise<EbookAnswerPersistence> {
  return persistWithFallback(
    target,
    [input],
    (client, item) => recordOnlineEbookAnswer(client, { ...item, isChecked: false, isCorrect: null, deletedAt: null }),
    (database, userId) =>
      saveEbookAnswer(database, {
        userId,
        ebookId: input.ebookId,
        chapterId: input.chapterId,
        revisionId: input.revisionId,
        exerciseVersion: input.exerciseVersion,
        blockId: input.blockId,
        itemId: input.itemId,
        value: input.value,
        isChecked: false,
        isCorrect: null,
        now: input.clientEventAt,
        clientEventId: input.clientEventId,
      }),
  )
}

export interface PersistEbookBlockCheckedInput {
  ebookId: string
  chapterId: string
  revisionId: string | undefined
  blockId: string
  exerciseVersion: number
  items: readonly GradedAnswerSnapshot[]
  clientEventAt: string
  clientEventId: string
}

export async function persistEbookBlockChecked(
  target: EbookAnswerPersistenceTarget,
  input: PersistEbookBlockCheckedInput,
): Promise<EbookAnswerPersistence> {
  if (input.items.length === 0 || input.revisionId === undefined) return 'skipped'
  const revisionId = input.revisionId
  return persistWithFallback(
    target,
    input.items,
    (client, item) =>
      recordOnlineEbookAnswer(client, {
        ebookId: input.ebookId,
        chapterId: input.chapterId,
        revisionId,
        exerciseVersion: input.exerciseVersion,
        blockId: input.blockId,
        itemId: item.itemId,
        value: item.value,
        isChecked: true,
        isCorrect: item.isCorrect,
        clientEventAt: input.clientEventAt,
        deletedAt: null,
        clientEventId: input.clientEventId,
      }),
    (database, userId, items) =>
      markEbookBlockChecked(database, {
        userId,
        ebookId: input.ebookId,
        chapterId: input.chapterId,
        revisionId,
        blockId: input.blockId,
        exerciseVersion: input.exerciseVersion,
        itemGrades: items,
        now: input.clientEventAt,
        clientEventId: input.clientEventId,
      }),
  )
}

export interface PersistEbookBlockResetInput {
  ebookId: string
  chapterId: string
  revisionId: string | undefined
  blockId: string
  exerciseVersion: number
  targets: readonly ResetAnswerTarget[]
  clientEventAt: string
  clientEventId: string
}

export async function persistEbookBlockReset(
  target: EbookAnswerPersistenceTarget,
  input: PersistEbookBlockResetInput,
): Promise<EbookAnswerPersistence> {
  const targets = input.targets.filter((item) => item.exerciseVersion === input.exerciseVersion)
  if (targets.length === 0 || input.revisionId === undefined) return 'skipped'
  const revisionId = input.revisionId
  return persistWithFallback(
    target,
    targets,
    (client, item) =>
      recordOnlineEbookAnswer(client, {
        ebookId: input.ebookId,
        chapterId: input.chapterId,
        revisionId,
        exerciseVersion: item.exerciseVersion,
        blockId: input.blockId,
        itemId: item.itemId,
        value: item.value,
        isChecked: false,
        isCorrect: null,
        clientEventAt: input.clientEventAt,
        deletedAt: input.clientEventAt,
        clientEventId: input.clientEventId,
      }),
    (database, userId, items) => {
      const seeds: TombstoneAnswerSeed[] = items.map((item) => ({
        userId,
        ebookId: input.ebookId,
        revisionId,
        itemId: item.itemId,
        exerciseVersion: item.exerciseVersion,
        value: item.value,
      }))
      return tombstoneEbookBlockAnswers(database, input.chapterId, input.blockId, input.clientEventAt, seeds, input.clientEventId)
    },
  )
}
